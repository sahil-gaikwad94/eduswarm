/**
 * EduSwarm direct LLM client
 * --------------------------
 * The agent runtime is the *preferred* brain, but it is a separate service:
 * when it is cold-starting, sleeping, or erroring, the API still needs a real
 * model path for doubts and chat fallbacks.
 *
 * Bring your own provider (BYO):
 *
 *   LLM_BASE_URL=https://api.your-provider.com/v1
 *   LLM_API_KEY=sk-...
 *   LLM_STRONG_MODEL=deepseek-chat
 *   LLM_FAST_MODEL=qwen-2.5-32b-instruct
 *   LLM_FALLBACK_MODELS=meta-llama/llama-3.3-70b-instruct
 *
 * Any OpenAI-compatible endpoint works (DeepSeek, Groq, NVIDIA NIM, Together,
 * Fireworks, Cerebras, Ollama, vLLM, OpenRouter). The old `OPENROUTER_*`
 * variables remain accepted as aliases so existing deployments keep working.
 *
 * Provider-agnostic rules enforced here:
 *  - OpenRouter-only request fields (`reasoning`) are sent ONLY when the base
 *    URL is actually openrouter.ai;
 *  - `openrouter/free` is appended ONLY for OpenRouter;
 *  - model eligibility never requires OpenRouter's `pricing` object, which
 *    non-OpenRouter endpoints omit (that filter used to drop 100% of models);
 *  - per-model capability flags (`json_object`, `reasoning`) are cached after
 *    the first 400/422 so a picky model costs one retry, not every request.
 */

import {
  BREAKER_HALF_OPEN_AFTER_MS,
  ROUTE_BUDGETS,
  RouterSkippedError,
  RouteAbortedError,
  RouteMissError,
  RouteTransientError,
  createBreakerPersistence,
  createLlmRouter,
  modelClassFor,
  validateResponseText,
  type BreakerPersistence,
  type LlmRouter,
  type ProviderConfig as RouterProviderConfig,
  type ProviderRole,
  type RedisLikePersistence,
  type RouterHealthSnapshot,
} from './llmRouter.js';

export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string | Array<Record<string, unknown>> };
export type LlmResult = { text: string; model: string; provider: string };
export type ModelTier = 'strong' | 'fast' | 'vision';

const CATALOGUE_TTL_MS = 20 * 60 * 1000;
const CATALOGUE_RETRY_MS = 60 * 1000;
const CATALOGUE_TIMEOUT_MS = 8000;
const MIN_CONTEXT = 32_000;
const MIN_PARAMETER_BILLIONS = 8;
const MAX_DISCOVERED = 8;
const LAST_RESORT_MODEL = 'openrouter/free';
const DEFAULT_OPENROUTER_BASE = 'https://openrouter.ai/api/v1';

/** Models that cannot author a lesson: classifiers, media, tiny/experimental. */
const EXCLUDED_ID = /safety|guard|moderat|embed|rerank|lyria|tts|whisper|vision|image|audio|omni|lfm|dolphin|(?:^|[-_/])vl(?:[-_/]|$)|jev|judge|reward|arbiter|classifier/i;

/** Starting order only for OpenRouter — every id is verified against the catalogue. */
const CURATED_MODELS = [
  'qwen/qwen3-next-80b-a3b-instruct:free',
  'meta-llama/llama-3.3-70b-instruct:free',
  'openai/gpt-oss-120b:free',
  'google/gemma-4-31b-it:free',
  'nvidia/nemotron-3-super-120b-a12b:free',
  'nousresearch/hermes-3-llama-3.1-405b:free',
  'nvidia/nemotron-3-ultra-550b-a55b:free',
  'poolside/laguna-m.1:free',
  'openai/gpt-oss-20b:free',
];

const COOLDOWN_MS: Record<string, number> = {
  gone: 6 * 60 * 60 * 1000,        // 404 / 410
  bad_request: 60 * 60 * 1000,     // 400 / 422
  denied: 60 * 60 * 1000,          // 402 / 403
  rate_limited: 2 * 60 * 1000,     // 429
  rate_limited_day: 3 * 60 * 60 * 1000,
  transient: 2 * 60 * 1000,        // 5xx / network / timeout
  unusable: 15 * 60 * 1000,        // empty or unusable output
};

type CatalogueEntry = Record<string, any>;

const catalogue: { entries: Map<string, CatalogueEntry> | null; baseUrl: string; fetchedAt: number; failedAt: number; inFlight: Promise<void> | null } = {
  entries: null,
  baseUrl: '',
  fetchedAt: 0,
  failedAt: 0,
  inFlight: null,
};
const cooldowns = new Map<string, number>();
let lastGood: string | null = null;

/** Per-model request capabilities learned from provider responses (keyed by provider + model). */
const capabilities = new Map<string, { json?: boolean; reasoning?: boolean }>();

function capabilityKey(model: string, baseUrl: string = llmBaseUrl()): string {
  return `${baseUrl}\0${model}`;
}

// ------------------------------------------------------- provider pool state

export type ProviderCircuitState = 'closed' | 'open' | 'half_open';

export type ProviderHealthSnapshot = {
  id: string;
  name: string;
  baseHost: string;
  openrouter: boolean;
  state: ProviderCircuitState;
  consecutiveFailures: number;
  openedAt: number | null;
  openUntil: number | null;
  cooldownRemainingMs: number;
  totalSuccesses: number;
  totalFailures: number;
  lastError: string | null;
};

export type LlmProviderConfig = {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  strongModel: string;
  fastModel: string;
  visionModel: string;
  fallbackModels: string[];
  paidFallbackModel: string;
  openrouter: boolean;
  role: ProviderRole;
  maxTimeoutMs: number;
  /** True for the implicit single provider built from legacy LLM_* variables. */
  legacy: boolean;
};

type ProviderHealth = {
  state: ProviderCircuitState;
  consecutiveFailures: number;
  openedAt: number | null;
  openUntil: number | null;
  totalSuccesses: number;
  totalFailures: number;
  lastError: string | null;
  halfOpenInFlight: boolean;
};

export const PROVIDER_FAILURE_THRESHOLD = 3;
export const PROVIDER_CIRCUIT_COOLDOWN_MS = 60_000;

const providerHealth = new Map<string, ProviderHealth>();
/** Known-good model per pooled provider (legacy single-provider keeps `lastGood`). */
const providerLastGood = new Map<string, string>();

// ------------------------------------------------------- resilient router

let routerInstance: LlmRouter | null = null;
let routerSignature = '';
let routerPersistence: BreakerPersistence | null = null;

function toRouterProviderConfig(provider: LlmProviderConfig): RouterProviderConfig {
  return {
    id: provider.id,
    baseUrl: provider.baseUrl,
    apiKey: provider.apiKey,
    fastModel: provider.fastModel,
    strongModel: provider.strongModel,
    role: provider.role,
    maxTimeoutMs: provider.maxTimeoutMs,
  };
}

function routerConfigSignature(providers: RouterProviderConfig[]): string {
  return providers.map((provider) => [
    provider.id,
    provider.baseUrl,
    provider.apiKey ? 'keyed' : 'anonymous',
    // Model IDs are deliberately excluded: catalogue discovery would
    // otherwise rebuild the router and discard hydrated breaker state.
    provider.role,
    String(provider.maxTimeoutMs),
  ].join('\u0000')).join('\u0001');
}

/**
 * Current cockatiel router for the configured provider pool. Rebuilt only
 * when provider configuration changes (tests mutate env; production is
 * static for the lifetime of the process).
 */
function currentRouter(): LlmRouter {
  const providers = configuredProviders().map(toRouterProviderConfig);
  const signature = routerConfigSignature(providers);
  if (!routerInstance || signature !== routerSignature) {
    routerInstance = createLlmRouter({ providers, persistence: routerPersistence });
    routerSignature = signature;
  }
  return routerInstance;
}

/** Inject/clear the breaker persistence adapter (Redis in production, fake in tests). */
export function setLlmRouterPersistence(persistence: BreakerPersistence | null): void {
  routerPersistence = persistence;
  routerInstance = null;
  routerSignature = '';
}

/** Wire a node-redis / Upstash-like client as the breaker persistence backend. */
export function setLlmRouterPersistenceClient(client: RedisLikePersistence | null): void {
  setLlmRouterPersistence(client ? createBreakerPersistence(client) : null);
}

/** Hydrate breakers from persistence so a cold wake starts with known open routes. */
export async function hydrateLlmRouter(): Promise<void> {
  await currentRouter().ready();
}

/** Blueprint-shaped router health snapshot (no keys, URLs or query params). */
export function llmRouterHealth(): RouterHealthSnapshot {
  const snapshot = currentRouter().health();
  return { ...snapshot, providerPoolConfigured: providerPoolConfigured() };
}

function isProviderTransientError(error: unknown): boolean {
  if (error instanceof RouteTransientError) return true;
  const status = Number((error as any)?.status);
  if (Number.isFinite(status) && status >= 500) return true;
  const kind = String((error as any)?.kind || '').toLowerCase();
  if (!Number.isFinite(status) && kind === 'transient') return true;
  const name = String((error as any)?.name || '');
  if (!Number.isFinite(status) && (name === 'AbortError' || name === 'TimeoutError')) return true;
  return false;
}

function emptyHealth(): ProviderHealth {
  return {
    state: 'closed',
    consecutiveFailures: 0,
    openedAt: null,
    openUntil: null,
    totalSuccesses: 0,
    totalFailures: 0,
    lastError: null,
    halfOpenInFlight: false,
  };
}

function healthFor(id: string): ProviderHealth {
  let health = providerHealth.get(id);
  if (!health) {
    health = emptyHealth();
    providerHealth.set(id, health);
  }
  return health;
}

export function isNonRetryableLlmError(message: string): boolean {
  return /No LLM API key is configured|No AI model is configured|rejected the API key|HTTP 401/i.test(String(message || ''));
}

function splitList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item ?? '').trim()).filter(Boolean);
  return String(value ?? '').split(',').map((part) => part.trim()).filter(Boolean);
}

function firstEnv(...names: string[]): string {
  for (const name of names) {
    const value = String(process.env[name] || '').trim();
    if (value) return value;
  }
  return '';
}

/**
 * Time budgets (env-tunable, read per request so tests/deployments can
 * shorten them without a code change):
 *  - per provider call: LLM_CALL_TIMEOUT_MS (default 600s) — a slow primary
 *    model is abandoned at this cap so fallbacks still get time;
 *  - whole model chain: LLM_TOTAL_BUDGET_MS (default 1200s) — every attempt's
 *    deadline is min(per-call, remaining-total), never a fresh full budget.
 * A caller may pass a tighter `budgetMs` (e.g. doubt's direct fallback after
 * the runtime already burned part of the window) which caps the total.
 */
const CHAT_MAX_TOKENS = 1400;
const DEFAULT_CALL_TIMEOUT_MS = 600_000;
const DEFAULT_TOTAL_BUDGET_MS = 1_200_000;
const MAX_ATTEMPTS = 6;

function parseBudgetMs(raw: string | undefined, fallback: number): number {
  const value = Number(raw);
  // Floor is deliberately tiny (100ms) so tests/probes can shorten budgets
  // via env; production values are 600000/1200000 (render.yaml).
  return Number.isFinite(value) && value >= 100 ? Math.floor(value) : fallback;
}

/** Effective per-call / total budgets for this request. */
export function llmBudgets(): { callTimeoutMs: number; totalBudgetMs: number } {
  return {
    callTimeoutMs: parseBudgetMs(process.env.LLM_CALL_TIMEOUT_MS, DEFAULT_CALL_TIMEOUT_MS),
    totalBudgetMs: parseBudgetMs(process.env.LLM_TOTAL_BUDGET_MS, DEFAULT_TOTAL_BUDGET_MS),
  };
}

/**
 * Milliseconds a single provider attempt may run: the per-call cap bounded by
 * whatever remains of the total chain budget. Pure + exported for tests.
 */
export function attemptBudgetMs(remainingMs: number, callTimeoutMs: number = llmBudgets().callTimeoutMs): number {
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) return 0;
  return Math.min(Math.max(1, Math.floor(callTimeoutMs)), Math.floor(remainingMs));
}

// ------------------------------------------------------------------ config

function normalizeBaseUrl(raw: string): string {
  // Tolerate a base URL pasted with the endpoint already appended, or with a
  // trailing slash — both would otherwise produce /chat/completions twice.
  return raw.trim().replace(/\/chat\/completions\/?$/, '').replace(/\/$/, '');
}

/** True only when the given endpoint is actually OpenRouter. */
export function isOpenRouterUrl(value: string = llmBaseUrl()): boolean {
  try {
    return /(^|\.)openrouter\.ai$/i.test(new URL(value).hostname);
  } catch {
    return /openrouter\.ai/i.test(value);
  }
}

function sanitizeProviderId(value: unknown, fallback: string): string {
  const cleaned = String(value ?? '').trim().replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64);
  return cleaned || fallback;
}

const PROVIDER_ROLES: readonly ProviderRole[] = ['interactive_fast', 'workhorse', 'overflow'];

/** Parse a provider role from env/JSON; unknown values safely default to workhorse. */
export function parseProviderRole(value: unknown): ProviderRole {
  const raw = String(value ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (raw === 'interactive_fast' || raw === 'interactivefast' || raw === 'fast') return 'interactive_fast';
  if (raw === 'overflow' || raw === 'fallback' || raw === 'backup') return 'overflow';
  if (PROVIDER_ROLES.includes(raw as ProviderRole)) return raw as ProviderRole;
  return 'workhorse';
}

function parseMaxTimeoutMs(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
}

function providerFromRaw(raw: unknown, fallbackId: string, seenIds: Set<string>): LlmProviderConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const entry = raw as Record<string, any>;
  const baseRaw = String(entry.baseUrl ?? entry.base_url ?? entry.url ?? entry.endpoint ?? '').trim();
  if (!baseRaw) return null;
  const baseUrl = normalizeBaseUrl(baseRaw);
  if (!/^https?:\/\//i.test(baseUrl)) return null;

  const modelsRaw = entry.models ?? entry.model_list ?? entry.modelList;
  const models = splitList(Array.isArray(modelsRaw) ? modelsRaw : []);
  const strong = String(entry.strongModel ?? entry.strong_model ?? entry.strong ?? entry.model ?? models[0] ?? '').trim();
  const fast = String(entry.fastModel ?? entry.fast_model ?? entry.fast ?? '').trim();
  const vision = String(entry.visionModel ?? entry.vision_model ?? entry.vision ?? '').trim();
  const fallbackRaw = entry.fallbackModels ?? entry.fallback_models ?? entry.fallbacks;
  const fallbacks = fallbackRaw !== undefined ? splitList(fallbackRaw) : models.slice(1);
  const paid = String(entry.paidFallbackModel ?? entry.paid_fallback_model ?? entry.paidFallback ?? '').trim();
  const apiKeyValue = String(entry.apiKey ?? entry.api_key ?? entry.key ?? entry.token ?? '').trim();

  let id = sanitizeProviderId(entry.id ?? entry.name, fallbackId);
  if (seenIds.has(id)) {
    let suffix = 2;
    while (seenIds.has(`${id}-${suffix}`)) suffix += 1;
    id = `${id}-${suffix}`;
  }
  seenIds.add(id);

  return {
    id,
    name: String(entry.name || entry.label || id).trim().slice(0, 120) || id,
    baseUrl,
    apiKey: apiKeyValue,
    strongModel: strong,
    fastModel: fast,
    visionModel: vision,
    fallbackModels: fallbacks.filter((model) => model && model !== strong && model !== fast),
    paidFallbackModel: paid,
    openrouter: isOpenRouterUrl(baseUrl),
    role: parseProviderRole(entry.role ?? entry.provider_role ?? entry.providerRole),
    maxTimeoutMs: parseMaxTimeoutMs(entry.maxTimeoutMs ?? entry.max_timeout_ms ?? entry.maxTimeout ?? entry.max_timeout),
    legacy: false,
  };
}

/**
 * Provider pool parsed from:
 *   1. `LLM_PROVIDERS` — a JSON array of provider objects, or
 *   2. numbered variables `LLM_PROVIDER_1_BASE_URL`, `_API_KEY`,
 *      `_STRONG_MODEL`, `_FAST_MODEL`, `_FALLBACK_MODELS`, ...
 *
 * Returns [] when neither form is configured, which keeps the legacy single
 * `LLM_BASE_URL` / `OPENROUTER_BASE_URL` provider path byte-for-byte intact.
 */
function poolProviders(): LlmProviderConfig[] {
  const seen = new Set<string>();
  const rawJson = String(process.env.LLM_PROVIDERS || '').trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.providers) ? parsed.providers : [];
      const providers = list
        .map((entry: unknown, index: number) => providerFromRaw(entry, `provider-${index + 1}`, seen))
        .filter((provider: LlmProviderConfig | null): provider is LlmProviderConfig => Boolean(provider));
      if (providers.length) return providers;
    } catch {
      // Invalid JSON falls through to numbered vars / legacy config.
    }
  }

  const numbered: LlmProviderConfig[] = [];
  for (let index = 1; index <= 16; index += 1) {
    const prefix = `LLM_PROVIDER_${index}_`;
    const baseUrl = process.env[`${prefix}BASE_URL`] || process.env[`${prefix}URL`] || process.env[`${prefix}ENDPOINT`] || '';
    if (!baseUrl.trim()) continue;
    const built = providerFromRaw({
      id: process.env[`${prefix}ID`] || process.env[`${prefix}NAME`] || `provider-${index}`,
      name: process.env[`${prefix}NAME`] || process.env[`${prefix}ID`] || `provider-${index}`,
      baseUrl,
      apiKey: process.env[`${prefix}API_KEY`],
      strongModel: process.env[`${prefix}STRONG_MODEL`] || process.env[`${prefix}MODEL`],
      fastModel: process.env[`${prefix}FAST_MODEL`],
      visionModel: process.env[`${prefix}VISION_MODEL`],
      fallbackModels: process.env[`${prefix}FALLBACK_MODELS`],
      paidFallbackModel: process.env[`${prefix}PAID_FALLBACK_MODEL`],
      role: process.env[`${prefix}ROLE`] || process.env[`${prefix}PROVIDER_ROLE`],
      maxTimeoutMs: process.env[`${prefix}MAX_TIMEOUT_MS`],
    }, `provider-${index}`, seen);
    if (built) numbered.push(built);
  }
  return numbered;
}

function legacyProvider(): LlmProviderConfig {
  return {
    id: 'legacy',
    name: 'legacy',
    baseUrl: normalizeBaseUrl(firstEnv('LLM_BASE_URL', 'OPENROUTER_BASE_URL') || DEFAULT_OPENROUTER_BASE),
    apiKey: firstEnv('LLM_API_KEY', 'OPENROUTER_API_KEY', 'OPENAI_API_KEY'),
    strongModel: firstEnv('LLM_STRONG_MODEL', 'OPENROUTER_MODEL'),
    fastModel: firstEnv('LLM_FAST_MODEL'),
    visionModel: firstEnv('LLM_VISION_MODEL'),
    fallbackModels: splitList(firstEnv('LLM_FALLBACK_MODELS', 'OPENROUTER_FALLBACK_MODELS')),
    paidFallbackModel: firstEnv('LLM_PAID_FALLBACK_MODEL', 'OPENROUTER_PAID_FALLBACK_MODEL'),
    openrouter: isOpenRouterUrl(firstEnv('LLM_BASE_URL', 'OPENROUTER_BASE_URL') || DEFAULT_OPENROUTER_BASE),
    role: parseProviderRole(firstEnv('LLM_PROVIDER_ROLE')),
    maxTimeoutMs: parseMaxTimeoutMs(firstEnv('LLM_PROVIDER_MAX_TIMEOUT_MS')),
    legacy: true,
  };
}

/** Ordered provider pool (or the single legacy provider when no pool is set). */
export function configuredProviders(): LlmProviderConfig[] {
  const pool = poolProviders();
  return pool.length ? pool : [legacyProvider()];
}

/** True when a multi/multi-entry provider pool is configured via env. */
export function providerPoolConfigured(): boolean {
  return poolProviders().length > 0;
}

export function llmBaseUrl(): string {
  const explicit = firstEnv('LLM_BASE_URL', 'OPENROUTER_BASE_URL');
  if (explicit) return normalizeBaseUrl(explicit);
  const pool = poolProviders();
  if (pool.length) return pool[0].baseUrl;
  return normalizeBaseUrl(DEFAULT_OPENROUTER_BASE);
}

/** Non-secret provider diagnostics for health/status surfaces. */
export function llmProviderInfo(): { baseHost: string; strongModel: string; fastModel: string; providerCount: number } {
  const pool = poolProviders();
  const base = pool.length ? pool[0].baseUrl : llmBaseUrl();
  let baseHost = '';
  try { baseHost = new URL(base).hostname; } catch { baseHost = 'invalid-url'; }
  return {
    baseHost,
    strongModel: pool.length ? pool[0].strongModel : strongModel(),
    fastModel: pool.length ? pool[0].fastModel : fastModel(),
    providerCount: pool.length || 1,
  };
}

export function llmConfigured(): boolean {
  return configuredProviders().some((provider) => Boolean(provider.apiKey));
}

function apiKey(): string {
  const pool = poolProviders();
  if (pool.length) return pool[0].apiKey;
  return firstEnv('LLM_API_KEY', 'OPENROUTER_API_KEY', 'OPENAI_API_KEY');
}

export function strongModel(): string {
  const pool = poolProviders();
  if (pool.length) return pool[0].strongModel;
  return firstEnv('LLM_STRONG_MODEL', 'OPENROUTER_MODEL');
}

export function fastModel(): string {
  const pool = poolProviders();
  if (pool.length) return pool[0].fastModel;
  return firstEnv('LLM_FAST_MODEL');
}

export function visionModel(): string {
  const pool = poolProviders();
  if (pool.length) return pool[0].visionModel || firstEnv('LLM_VISION_MODEL');
  return firstEnv('LLM_VISION_MODEL');
}

export function fallbackModels(): string[] {
  const pool = poolProviders();
  if (pool.length) return [...pool[0].fallbackModels];
  return splitList(firstEnv('LLM_FALLBACK_MODELS', 'OPENROUTER_FALLBACK_MODELS'));
}

function paidFallbackModel(): string {
  const pool = poolProviders();
  if (pool.length) return pool[0].paidFallbackModel;
  return firstEnv('LLM_PAID_FALLBACK_MODEL', 'OPENROUTER_PAID_FALLBACK_MODEL');
}

/** Configured ids in preference order, deduplicated. */
export function configuredModels(tier: ModelTier = 'strong'): string[] {
  const pool = poolProviders();
  if (pool.length) {
    const out: string[] = [];
    for (const provider of pool) {
      const ordered = tier === 'vision'
        ? [provider.visionModel, provider.strongModel, provider.fastModel]
        : tier === 'fast'
          ? [provider.fastModel, provider.strongModel]
          : [provider.strongModel, provider.fastModel];
      for (const model of [...ordered, ...provider.fallbackModels]) {
        if (model && !out.includes(model)) out.push(model);
      }
    }
    return out;
  }
  const strong = strongModel();
  const fast = fastModel();
  const vision = visionModel();
  const ordered = tier === 'vision' ? [vision, strong, fast] : tier === 'fast' ? [fast, strong] : [strong, fast];
  return [...new Set([...ordered, ...fallbackModels()].filter(Boolean))];
}

function providerNameFor(provider: LlmProviderConfig = configuredProviders()[0]): string {
  return provider.openrouter ? 'openrouter' : 'openai-compatible';
}

function providerName(): string {
  const pool = poolProviders();
  if (pool.length) return pool.every((provider) => provider.openrouter) ? 'openrouter' : 'openai-compatible';
  return isOpenRouterUrl() ? 'openrouter' : 'openai-compatible';
}

// ------------------------------------------------------------------ catalogue

function toNumber(value: any): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Parameter count in billions, parsed from metadata or the id. Null = unknown. */
export function parameterBillions(modelId: string, entry?: CatalogueEntry): number | null {
  const declared = toNumber(entry?.parameter_count ?? entry?.top_provider?.parameter_count);
  if (declared) return declared > 1e6 ? declared / 1e9 : declared;
  const sizes = [...modelId.toLowerCase().matchAll(/(?<![a-z0-9.])(\d+(?:\.\d+)?)\s*([bt])(?![a-z0-9])/g)]
    .map((match) => Number(match[1]) * (match[2] === 't' ? 1000 : 1));
  // "80b-a3b" is an 80B model with 3B active parameters: judge it on the total.
  return sizes.length ? Math.max(...sizes) : null;
}

function isExpired(entry: CatalogueEntry): boolean {
  if (entry.deprecated || entry.is_deprecated) return true;
  for (const key of ['expires_at', 'expiry', 'deprecated_at', 'deprecation_date', 'sunset_at']) {
    const raw = entry[key];
    if (!raw) continue;
    const moment = typeof raw === 'number' ? new Date(raw * 1000) : new Date(String(raw));
    if (!Number.isNaN(moment.getTime()) && moment.getTime() <= Date.now()) return true;
  }
  return false;
}

function isFree(entry: CatalogueEntry): boolean {
  return toNumber(entry?.pricing?.prompt) === 0 && toNumber(entry?.pricing?.completion) === 0;
}

function isTextOutput(entry: CatalogueEntry): boolean {
  const modalities = entry?.architecture?.output_modalities;
  if (Array.isArray(modalities) && modalities.length) {
    return modalities.length === 1 && String(modalities[0]).toLowerCase() === 'text';
  }
  const modality = String(entry?.architecture?.modality || '');
  return modality === '' || modality.replace(/\s/g, '').includes('->text') || modality.endsWith('text');
}

/**
 * Can this catalogue entry plausibly answer a learner?
 *
 * `openrouter` defaults to the live provider mode. OpenRouter's catalogue
 * carries pricing/context metadata and needs the strict free-tier filter;
 * other providers often expose only `{ id }`, so requiring `pricing` would
 * drop every model (the P0 this replaces).
 */
export function isEligible(entry: CatalogueEntry, openrouter: boolean = isOpenRouterUrl()): boolean {
  const id = String(entry?.id || '');
  if (!id || EXCLUDED_ID.test(id)) return false;
  if (!isTextOutput(entry) || isExpired(entry)) return false;
  if (!openrouter) return true;
  if (!isFree(entry)) return false;
  const context = toNumber(entry.context_length) ?? toNumber(entry?.top_provider?.context_length) ?? 0;
  if (context < MIN_CONTEXT) return false;
  const size = parameterBillions(id, entry);
  return size === null || size >= MIN_PARAMETER_BILLIONS;
}

function supportsStructuredOutput(entry: CatalogueEntry): boolean {
  const parameters = entry?.supported_parameters;
  if (Array.isArray(parameters) && parameters.some((item) => item === 'response_format' || item === 'structured_outputs')) return true;
  return Boolean(entry?.architecture?.structured_outputs);
}

/**
 * Refresh the catalogue in the background. Never throws and never blocks a
 * learner's request: a stale cache is always preferable to a slow failure.
 */
function refreshCatalogue(): void {
  const now = Date.now();
  const baseUrl = llmBaseUrl();
  if (catalogue.baseUrl && catalogue.baseUrl !== baseUrl) {
    catalogue.entries = null;
    catalogue.baseUrl = '';
    catalogue.fetchedAt = 0;
    catalogue.failedAt = 0;
  }
  const fresh = catalogue.entries && catalogue.baseUrl === baseUrl && now - catalogue.fetchedAt < CATALOGUE_TTL_MS;
  if (fresh || catalogue.inFlight || now - catalogue.failedAt < CATALOGUE_RETRY_MS) return;
  catalogue.inFlight = (async () => {
    try {
      const response = await fetch(`${baseUrl}/models`, {
        headers: { accept: 'application/json', ...(apiKey() ? { authorization: `Bearer ${apiKey()}` } : {}) },
        signal: AbortSignal.timeout(CATALOGUE_TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`catalogue HTTP ${response.status}`);
      const body: any = await response.json();
      const data = Array.isArray(body?.data) ? body.data : body;
      if (!Array.isArray(data) || !data.length) throw new Error('empty catalogue');
      const entries = new Map<string, CatalogueEntry>();
      for (const entry of data) if (entry?.id) entries.set(String(entry.id), entry);
      if (llmBaseUrl() === baseUrl) {
        catalogue.entries = entries;
        catalogue.baseUrl = baseUrl;
        catalogue.fetchedAt = Date.now();
      }
    } catch {
      // Keep the previous catalogue; just remember when to retry.
      if (!catalogue.baseUrl || catalogue.baseUrl === baseUrl) catalogue.failedAt = Date.now();
    } finally {
      catalogue.inFlight = null;
    }
  })();
}

/** Await the first catalogue fetch only; later refreshes happen in background. */
async function ensureCatalogue(): Promise<void> {
  refreshCatalogue();
  if (!catalogue.entries && catalogue.inFlight) await catalogue.inFlight;
}

// --------------------------------------------------------------------- ledger

export function classifyFailure(status: number | null, message = ''): string {
  if (status === 404 || status === 410) return 'gone';
  if (status === 400 || status === 422) return 'bad_request';
  if (status === 402 || status === 403) return 'denied';
  if (status === 429) return /per[-\s]?day|daily/i.test(message) ? 'rate_limited_day' : 'rate_limited';
  if (status === null || status >= 500) return 'transient';
  return 'unusable';
}

export function penalise(model: string, kind: string): void {
  const until = Date.now() + (COOLDOWN_MS[kind] ?? COOLDOWN_MS.transient);
  cooldowns.set(model, Math.max(cooldowns.get(model) || 0, until));
  if (lastGood === model) lastGood = null;
}

export function markOk(model: string): void {
  lastGood = model;
  cooldowns.delete(model);
}

function cooldownRemaining(model: string): number {
  return Math.max(0, (cooldowns.get(model) || 0) - Date.now());
}

function providerCooldownKey(provider: LlmProviderConfig, model: string): string {
  return provider.legacy ? model : `${provider.id}\0${model}`;
}

function modelCooldownRemaining(provider: LlmProviderConfig, model: string): number {
  return Math.max(0, (cooldowns.get(providerCooldownKey(provider, model)) || 0) - Date.now());
}

function penaliseModel(provider: LlmProviderConfig, model: string, kind: string): void {
  if (provider.legacy) { penalise(model, kind); return; }
  const key = providerCooldownKey(provider, model);
  const until = Date.now() + (COOLDOWN_MS[kind] ?? COOLDOWN_MS.transient);
  cooldowns.set(key, Math.max(cooldowns.get(key) || 0, until));
  if (providerLastGood.get(provider.id) === model) providerLastGood.delete(provider.id);
}

function markOkModel(provider: LlmProviderConfig, model: string): void {
  if (provider.legacy) { markOk(model); return; }
  providerLastGood.set(provider.id, model);
  cooldowns.delete(providerCooldownKey(provider, model));
}

/**
 * Claim the right to call a provider. Closed circuits allow every request;
 * an open circuit blocks until its 60s cooldown elapses, then allows exactly
 * one half-open probe so recovery is detected without stampeding.
 */
function acquireProviderCircuit(provider: LlmProviderConfig): boolean {
  const health = healthFor(provider.id);
  const now = Date.now();
  if (health.state === 'open') {
    // Probe as soon as the cockatiel breaker's halfOpenAfter (45s) elapses,
    // even though the legacy snapshot retains its 60s telemetry cooldown.
    const probeAt = health.openedAt !== null ? health.openedAt + BREAKER_HALF_OPEN_AFTER_MS : health.openUntil;
    if (health.openUntil !== null && (now >= health.openUntil || (probeAt !== null && now >= probeAt))) {
      health.state = 'half_open';
      health.openUntil = null;
      health.halfOpenInFlight = true;
      return true;
    }
    return false;
  }
  if (health.state === 'half_open') {
    if (health.halfOpenInFlight) return false;
    health.halfOpenInFlight = true;
    return true;
  }
  return true;
}

function recordProviderSuccess(provider: LlmProviderConfig): void {
  const health = healthFor(provider.id);
  health.state = 'closed';
  health.consecutiveFailures = 0;
  health.openedAt = null;
  health.openUntil = null;
  health.halfOpenInFlight = false;
  health.totalSuccesses += 1;
  health.lastError = null;
}

function recordProviderFailure(provider: LlmProviderConfig, detail: string): void {
  const health = healthFor(provider.id);
  const now = Date.now();
  health.consecutiveFailures += 1;
  health.totalFailures += 1;
  health.lastError = String(detail || 'provider failure').slice(0, 240);
  if (health.state === 'half_open' || health.consecutiveFailures >= PROVIDER_FAILURE_THRESHOLD) {
    health.state = 'open';
    health.openedAt = now;
    health.openUntil = now + PROVIDER_CIRCUIT_COOLDOWN_MS;
    health.halfOpenInFlight = false;
  }
}

/** Release a half-open claim without recording either success or failure. */
function releaseProviderProbe(provider: LlmProviderConfig): void {
  const health = healthFor(provider.id);
  if (health.state === 'half_open') health.halfOpenInFlight = false;
}

/** Snapshot of every provider's circuit breaker and counters (no secrets). */
export function providerCircuitSnapshot(): ProviderHealthSnapshot[] {
  const now = Date.now();
  return configuredProviders().map((provider) => {
    const health = healthFor(provider.id);
    let state = health.state;
    let cooldownRemainingMs = health.openUntil !== null ? Math.max(0, health.openUntil - now) : 0;
    if (state === 'open' && cooldownRemainingMs === 0) {
      // Open window elapsed: the next request may probe (half_open).
      cooldownRemainingMs = 0;
    }
    let baseHost = '';
    try { baseHost = new URL(provider.baseUrl).hostname; } catch { baseHost = 'invalid-url'; }
    return {
      id: provider.id,
      name: provider.name,
      baseHost,
      openrouter: provider.openrouter,
      state,
      consecutiveFailures: health.consecutiveFailures,
      openedAt: health.openedAt,
      openUntil: health.openUntil,
      cooldownRemainingMs,
      totalSuccesses: health.totalSuccesses,
      totalFailures: health.totalFailures,
      lastError: health.lastError,
    };
  });
}

/** Structured router telemetry for health endpoints and observability tests. */
export function llmRouterTelemetry() {
  return {
    generatedAt: new Date().toISOString(),
    poolConfigured: providerPoolConfigured(),
    failureThreshold: PROVIDER_FAILURE_THRESHOLD,
    cooldownMs: PROVIDER_CIRCUIT_COOLDOWN_MS,
    providers: providerCircuitSnapshot(),
  };
}

/** Test helper: clear only circuit-breaker state (health/counters). */
export function resetProviderCircuits(): void {
  providerHealth.clear();
  routerInstance = null;
  routerSignature = '';
}

/** Test helper: clear the catalogue cache, cool-downs, capabilities and last-good model. */
export function resetRouter(): void {
  catalogue.entries = null;
  catalogue.baseUrl = '';
  catalogue.fetchedAt = 0;
  catalogue.failedAt = 0;
  cooldowns.clear();
  capabilities.clear();
  lastGood = null;
  providerLastGood.clear();
  providerHealth.clear();
  routerInstance = null;
  routerSignature = '';
}

/**
 * Ordered models for one configured provider (pool path). OpenRouter
 * providers also receive the curated free hints and the aggregator alias as
 * a final post-paid-free fallback; BYO providers never receive that alias.
 */
function providerModelChain(
  provider: LlmProviderConfig,
  tier: ModelTier = 'strong',
  options: { includePaid?: boolean } = {},
): string[] {
  if (provider.legacy) return modelChain({ includePaid: options.includePaid, tier });

  const chain: string[] = [];
  const add = (id: string) => {
    if (id && !chain.includes(id)) chain.push(id);
  };
  const hints = tier === 'fast'
    ? [provider.fastModel, provider.strongModel]
    : [provider.strongModel, provider.fastModel];
  for (const id of [...hints, ...provider.fallbackModels]) add(id);
  const good = providerLastGood.get(provider.id);
  if (good && !hints.includes(good)) add(good);

  if (provider.openrouter) {
    for (const id of CURATED_MODELS) add(id);
    const withoutAlias = chain.filter((id) => id !== LAST_RESORT_MODEL);
    const ready = withoutAlias.filter((id) => !modelCooldownRemaining(provider, id));
    const cooling = withoutAlias
      .filter((id) => modelCooldownRemaining(provider, id))
      .sort((a, b) => modelCooldownRemaining(provider, a) - modelCooldownRemaining(provider, b));
    const ordered = [...ready, ...cooling, LAST_RESORT_MODEL];
    const paid = provider.paidFallbackModel;
    if (options.includePaid && paid && !ordered.includes(paid)) ordered.push(paid);
    return ordered;
  }

  const ready = chain.filter((id) => !modelCooldownRemaining(provider, id));
  const cooling = chain
    .filter((id) => modelCooldownRemaining(provider, id))
    .sort((a, b) => modelCooldownRemaining(provider, a) - modelCooldownRemaining(provider, b));
  const ordered = [...ready, ...cooling];
  const paid = provider.paidFallbackModel;
  if (options.includePaid && paid && !ordered.includes(paid)) ordered.push(paid);
  return ordered;
}

// ---------------------------------------------------------------------- chain

/**
 * Ordered model ids to try for one request.
 *
 * Provider-agnostic (the common case): configured strong/fast/fallback models
 * first, then any chat models the provider's `/models` endpoint advertises.
 * No pricing filter, no `openrouter/free` alias.
 *
 * OpenRouter: the historical discovered free chain, with the aggregator alias
 * as the genuine last resort and the optional paid tier at the very end.
 */
export function modelChain(options: { includePaid?: boolean; tier?: ModelTier } = {}): string[] {
  const pool = poolProviders();
  if (pool.length) {
    const out: string[] = [];
    for (const provider of pool) {
      for (const id of providerModelChain(provider, options.tier ?? 'strong', { includePaid: options.includePaid })) {
        if (id && !out.includes(id)) out.push(id);
      }
    }
    return out;
  }
  refreshCatalogue();
  const entries = catalogue.entries;
  const openrouter = isOpenRouterUrl();
  const exists = (id: string) => !openrouter || !entries || entries.has(id);
  const chain: string[] = [];
  const add = (id: string) => {
    if (id && !chain.includes(id) && exists(id)) chain.push(id);
  };

  const hints = configuredModels(options.tier);
  for (const id of hints) add(id);
  if (lastGood && !hints.includes(lastGood)) add(lastGood);

  if (openrouter) {
    for (const id of CURATED_MODELS) add(id);
    if (entries) {
      const discovered = [...entries.values()]
        .filter((entry) => isEligible(entry, true) && !chain.includes(String(entry.id)))
        .sort((a, b) =>
          ((supportsStructuredOutput(b) ? 1 : 0) - (supportsStructuredOutput(a) ? 1 : 0)) ||
          ((parameterBillions(String(b.id), b) ?? 12) - (parameterBillions(String(a.id), a) ?? 12)) ||
          ((toNumber(b.context_length) ?? 0) - (toNumber(a.context_length) ?? 0)) ||
          ((toNumber(b.created) ?? 0) - (toNumber(a.created) ?? 0)))
        .slice(0, MAX_DISCOVERED);
      for (const entry of discovered) add(String(entry.id));
    }
    const withoutAlias = chain.filter((id) => id !== LAST_RESORT_MODEL);
    const ordered = [
      ...withoutAlias.filter((id) => !cooldownRemaining(id)),
      ...withoutAlias.filter((id) => cooldownRemaining(id)).sort((a, b) => cooldownRemaining(a) - cooldownRemaining(b)),
      LAST_RESORT_MODEL,
    ];
    const paid = paidFallbackModel();
    if (options.includePaid && paid && !ordered.includes(paid)) ordered.push(paid);
    return ordered;
  }

  if (entries) {
    const discovered = [...entries.values()]
      .filter((entry) => isEligible(entry, false) && !chain.includes(String(entry.id)))
      .map((entry) => String(entry.id))
      .slice(0, MAX_DISCOVERED);
    for (const id of discovered) add(id);
  }
  const paid = paidFallbackModel();
  if (options.includePaid && paid && !chain.includes(paid)) chain.push(paid);
  return [
    ...chain.filter((id) => !cooldownRemaining(id)),
    ...chain.filter((id) => cooldownRemaining(id)).sort((a, b) => cooldownRemaining(a) - cooldownRemaining(b)),
  ];
}

// ----------------------------------------------------------------- one attempt

function extractText(body: any): { text: string; finish: string } {
  const choice = body?.choices?.[0];
  const message = choice?.message;
  let content = message?.content;
  if (Array.isArray(content)) {
    content = content.map((part: any) => (typeof part === 'string' ? part : String(part?.text || ''))).join('');
  }
  let text = String(content ?? '').trim();
  // Reasoning-first models sometimes drain `content` into a reasoning field.
  // Providers disagree on its name (`reasoning`, `reasoning_content`).
  if (!text && typeof message?.reasoning === 'string') text = message.reasoning.trim();
  if (!text && typeof message?.reasoning_content === 'string') text = message.reasoning_content.trim();
  return { text, finish: String(choice?.finish_reason || '') };
}

/** True when the reply is empty or an obvious refusal/placeholder. */
export function isUsableReply(text: string): boolean {
  const clean = text.trim();
  if (clean.length < 40) return false;
  return !/^(i'?m sorry|i cannot|i can't|as an ai)/i.test(clean);
}

class ModelError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
    readonly kind: string,
    readonly retryAfter: string | null = null,
  ) {
    super(message);
  }
}

/** Parse a provider rate-limit quota header value, or null when absent/invalid. */
function parseRemainingRequests(value: string | null): number | null {
  if (value === null) return null;
  const parsed = Number(String(value).trim());
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.floor(parsed);
}

/**
 * Reduce a provider error body to one short human line. Raw upstream JSON
 * must never reach a learner (it leaked provider internals mid-object in the
 * job banner); secrets are redacted defensively.
 */
export function providerDetail(raw: unknown): string {
  let text = typeof raw === 'string' ? raw : (() => { try { return JSON.stringify(raw); } catch { return String(raw ?? ''); } })();
  try {
    const parsed = JSON.parse(text);
    const picked = parsed?.error?.message || parsed?.error?.code || parsed?.message || parsed?.detail;
    if (picked) text = String(picked);
  } catch { /* plain-text provider error — keep as-is */ }
  return text.replace(/\s+/g, ' ').replace(/sk-[A-Za-z0-9_-]{8,}/g, '[redacted]').trim().slice(0, 160);
}

/**
 * One short, human reason for a failed model/runtime call. Raw provider
 * detail (HTTP bodies, model ids, JSON fragments) stays in server logs only
 * — it previously landed mid-object in learner-facing banners and SSE error
 * frames. Shared by server.ts (job diagnostics) and chat.ts (SSE errors) so
 * both sanitize identically (M9).
 */
export function summarizeFailure(reason: string): string {
  const text = String(reason || '');
  if (/usable note sections|only \d+ (usable )?note sections/i.test(text)) return 'the model returned a lesson that was too short';
  if (/sections? (are|is) missing|no note section/i.test(text)) return 'the model returned no usable lesson sections';
  // Check runtime secret wiring BEFORE HTTP 401 so a runtime 401 never blames LLM_API_KEY.
  if (/runtime_not_configured/i.test(text)) return 'the AI runtime secret is missing on the agent service — set RUNTIME_SECRET, then retry';
  if (/runtime_secret_mismatch|runtime secret required|runtime HTTP 401|secret.*mismatch/i.test(text)) {
    return 'the AI runtime secret does not match between the API service (AGENT_RUNTIME_SECRET) and the agent service (RUNTIME_SECRET) — set both to the same value';
  }
  if (/LLM_API_KEY.*is required|OPENROUTER_API_KEY.*is required/i.test(text)) return 'the AI provider key is missing on the agent service — set LLM_API_KEY on eduswarm-agent, then retry';
  if (/No LLM API key is configured|LLM_API_KEY.*not configured|OPENROUTER_API_KEY.*not configured/i.test(text)) {
    return /agent\b/i.test(text)
      ? 'the AI provider key is missing on the agent service — set LLM_API_KEY on eduswarm-agent, then retry'
      : 'the AI provider key is missing on the API service — set LLM_API_KEY, then retry';
  }
  if (/No AI model is configured/i.test(text)) return 'no AI model is configured — set LLM_STRONG_MODEL, then retry';
  if (/HTTP 429|rate.?limit|per-day|per_day/i.test(text)) return 'the AI provider is rate-limited right now';
  if (/HTTP 401|rejected the API key|rejected the configured API key/i.test(text)) return 'the AI provider rejected the configured API key — check LLM_API_KEY';
  if (/HTTP 402|insufficient.*credit|payment required/i.test(text)) return 'the AI provider rejected the request — insufficient credits or billing required';
  if (/HTTP 403|forbidden/i.test(text)) return 'the AI provider refused access (HTTP 403) — check API key permissions and model access';
  if (/HTTP 404|HTTP 410|no longer exists|could not be found/i.test(text)) return 'the configured AI model is no longer available';
  if (/timed out|timeout|time budget/i.test(text)) return 'the AI team took too long to respond';
  if (/unreachable|ECONNREFUSED|fetch failed|Connection refused|runtime is unavailable/i.test(text)) return 'the AI runtime was asleep or unreachable';
  if (/Every (configured |free )?AI model|models? (was|were) busy|busy, unavailable/i.test(text)) return 'every available AI model was busy or returned unusable output';
  if (/citation/i.test(text)) return 'the lesson could not be verified against its sources';
  return 'the AI team hit a provider problem';
}

async function post(
  payload: Record<string, unknown>,
  budgetMs: number,
  provider: LlmProviderConfig,
  signal?: AbortSignal,
  onRemainingRequests?: (remaining: number | null) => void,
): Promise<any> {
  const openrouter = provider.openrouter;
  const timeoutMs = Math.max(1, attemptBudgetMs(budgetMs));
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const requestSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;
  let response: Response;
  try {
    response = await fetch(`${provider.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${provider.apiKey}`,
        'content-type': 'application/json',
        // Attribution headers are an OpenRouter convention; other providers
        // can reject unknown headers, so they are sent only there.
        ...(openrouter ? { 'HTTP-Referer': process.env.WEB_URL || 'https://eduswarm-web.onrender.com', 'X-Title': 'EduSwarm' } : {}),
      },
      body: JSON.stringify(payload),
      signal: requestSignal,
    });
  } catch (error: any) {
    throw new ModelError(String(error?.message || error), null, 'transient');
  }
  const remainingHeader = parseRemainingRequests(response.headers.get('x-ratelimit-remaining-requests'));
  if (remainingHeader !== null) onRemainingRequests?.(remainingHeader);
  const retryAfter = response.headers.get('retry-after');
  if (!response.ok) {
    const detail = providerDetail(await response.text().catch(() => ''));
    throw new ModelError(
      `HTTP ${response.status}${detail ? `: ${detail}` : ''}`,
      response.status,
      classifyFailure(response.status, detail),
      retryAfter,
    );
  }
  const body: any = await response.json().catch(() => ({}));
  // Some aggregators return upstream provider failures as HTTP 200 with an error body.
  if (body?.error) {
    const status = typeof body.error.code === 'number' ? body.error.code : 502;
    const message = providerDetail(body.error?.message || 'provider error');
    throw new ModelError(`HTTP ${status}: ${message}`, status, classifyFailure(status, message), retryAfter);
  }
  return body;
}

/**
 * Ask one model, adapting the request to what it accepts.
 *
 * `reasoning` is an OpenRouter-only knob and is never sent to another
 * provider. JSON mode is attempted once per model: a 400/422 flips the cached
 * capability off and the request is retried bare. An empty reply gets one
 * plain retry (no reasoning field outside OpenRouter).
 */
async function callModel(
  model: string,
  messages: ChatMessage[],
  temperature: number,
  budgetMs: number,
  jsonMode: boolean,
  provider: LlmProviderConfig,
  signal?: AbortSignal,
  onRemainingRequests?: (remaining: number | null) => void,
): Promise<string> {
  const openrouter = provider.openrouter;
  const capKey = capabilityKey(model, provider.baseUrl);
  const capability = capabilities.get(capKey) || {};
  const base: Record<string, unknown> = { model, messages, temperature, max_tokens: CHAT_MAX_TOKENS, stream: false };
  const variants: Record<string, unknown>[] = [];
  const withJson = jsonMode && capability.json !== false;
  if (openrouter && capability.reasoning !== false) {
    variants.push({ ...base, ...(withJson ? { response_format: { type: 'json_object' } } : {}), reasoning: { enabled: false } });
  } else {
    variants.push({ ...base, ...(withJson ? { response_format: { type: 'json_object' } } : {}) });
  }
  let lastDetail = '';
  // Variant retries (json-mode flip, empty-reply retry) share this model's
  // deadline: each post gets only the time still remaining, capped per-call.
  const deadline = Date.now() + budgetMs;
  for (let index = 0; index < variants.length; index += 1) {
    const remaining = deadline - Date.now();
    if (remaining <= 1_000) throw new ModelError('the time budget for this model was exhausted', null, 'transient');
    try {
      const { text, finish } = extractText(await post(variants[index], remaining, provider, signal, onRemainingRequests));
      if (text) return text;
      lastDetail = `empty content (finish_reason=${finish || 'unknown'})`;
      if (openrouter && !variants.some((variant) => (variant as any).reasoning?.effort)) {
        variants.push({ ...base, reasoning: { effort: 'low' } });
        continue;
      }
      // One plain retry: some providers return an empty first completion.
      if (variants.length === 1) {
        variants.push({ ...base });
        continue;
      }
      throw new ModelError(lastDetail, null, 'unusable');
    } catch (error: any) {
      if (!(error instanceof ModelError)) throw error;
      if (error.kind === 'bad_request') {
        if ((variants[index] as any).response_format) {
          capabilities.set(capKey, { ...capability, json: false });
          variants.push({ ...base });
          continue;
        }
        if ((variants[index] as any).reasoning) {
          capabilities.set(capKey, { ...capability, reasoning: false });
          variants.push({ ...base, ...(withJson ? { response_format: { type: 'json_object' } } : {}) });
          continue;
        }
      }
      throw error;
    }
  }
  throw new ModelError(lastDetail || 'no usable reply', null, 'unusable');
}

function selectAttempts(chain: string[], maxModels: number, paid: string): string[] {
  const limit = Math.max(1, maxModels);
  const nonPaid = paid ? chain.filter((id) => id !== paid) : chain;
  const attempts = nonPaid.slice(0, limit);
  if (paid && chain.includes(paid) && !attempts.includes(paid)) attempts.push(paid);
  return attempts;
}

function providerAttempts(provider: LlmProviderConfig, options: { maxModels?: number; tier?: ModelTier }): string[] {
  const chain = providerModelChain(provider, options.tier ?? 'strong', { includePaid: true });
  return selectAttempts(chain, options.maxModels ?? MAX_ATTEMPTS, provider.paidFallbackModel);
}

function extractDeltaText(delta: any): string {
  const content = delta?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content.map((part: any) => (typeof part === 'string' ? part : typeof part?.text === 'string' ? part.text : '')).join('');
  }
  return '';
}

/**
 * Complete a chat, walking each configured provider's model chain until one
 * answers. Each provider route is wrapped in the cockatiel router (per
 * provider + modelClass breaker, rate-limit/quota gating and wall-clock
 * provider budget) while the model loop keeps the existing per-model
 * cooldown, capability cache and provider-circuit telemetry semantics.
 * Throws a learner-readable summary (with per-model detail appended) when
 * every provider fails, so callers can surface the reason or degrade locally.
 */
export async function completeChat(
  messages: ChatMessage[],
  options: { temperature?: number; maxModels?: number; tier?: ModelTier; json?: boolean; budgetMs?: number; signal?: AbortSignal } = {},
): Promise<LlmResult> {
  if (!llmConfigured()) {
    throw new Error('No LLM API key is configured on the API service. Set LLM_API_KEY (or OPENROUTER_API_KEY).');
  }
  const providers = configuredProviders();
  if (!providerPoolConfigured()) await ensureCatalogue();
  const router = currentRouter();
  const modelClass = modelClassFor(options);
  const routeBudget = ROUTE_BUDGETS[modelClass];
  const envBudgets = llmBudgets();
  const requestedBudgetMs = options.budgetMs && Number.isFinite(options.budgetMs) && options.budgetMs > 0
    ? Math.floor(options.budgetMs)
    : envBudgets.totalBudgetMs;
  const chainBudgetMs = Math.max(1, Math.min(routeBudget.chainMs, envBudgets.totalBudgetMs, requestedBudgetMs));
  const deadline = Date.now() + chainBudgetMs;
  const chainController = new AbortController();
  const chainTimer = setTimeout(() => chainController.abort(), chainBudgetMs);
  chainTimer.unref?.();
  const failures: string[] = [];
  let tried = 0;
  let hadModels = false;
  let authError: any = null;

  try {
    providerLoop: for (const provider of providers) {
      const attempts = providerAttempts(provider, options);
      if (!attempts.length) continue;
      hadModels = true;
      const remainingChain = deadline - Date.now();
      if (remainingChain <= 0) {
        failures.push('the time budget for this reply was exhausted');
        break;
      }
      const routeProvider = toRouterProviderConfig(provider);
      const preSkip = router.checkAvailability(routeProvider, modelClass);
      if (preSkip) {
        failures.push(`${provider.id} → ${preSkip.message}`);
        continue;
      }
      if (!acquireProviderCircuit(provider)) {
        failures.push(`${provider.id} → provider circuit open (retrying after cooldown)`);
        continue;
      }
      const providerSliceMs = Math.max(1, Math.min(
        routeBudget.providerMs,
        provider.maxTimeoutMs > 0 ? provider.maxTimeoutMs : routeBudget.providerMs,
        remainingChain,
      ));
      const providerDeadline = Math.min(deadline, Date.now() + providerSliceMs);

      let routeTransient = false;
      let routeTransientDetail = '';
      let routeTransientStatus: number | null = null;
      let routeTransientCause: unknown = null;
      let routeRateLimited = false;
      let routeAuth: any = null;
      let routeSkipped: RouterSkippedError | null = null;
      let routeBudgetExhausted = false;
      let routeMissDetail = '';
      let routeLastError: unknown = null;

      try {
        const completed = await router.runProvider<{ text: string; model: string }>(routeProvider, modelClass, {
          signal: options.signal,
          chainSignal: chainController.signal,
          timeoutMs: providerSliceMs,
          json: Boolean(options.json),
        }, async (ctx) => {
          for (const model of attempts) {
            if (ctx.signal.aborted) {
              if (options.signal?.aborted) throw new RouteAbortedError('request aborted');
              if (chainController.signal.aborted) throw new RouterSkippedError('budget', 'the time budget for this reply was exhausted');
              throw new RouteTransientError(`provider ${provider.id} timed out`, null);
            }
            const sliceRemaining = Math.min(deadline - Date.now(), providerDeadline - Date.now());
            if (sliceRemaining <= 0) {
              failures.push('the time budget for this reply was exhausted');
              routeBudgetExhausted = true;
              break;
            }
            const availability = router.checkAvailability(routeProvider, modelClass);
            if (availability) {
              failures.push(`${provider.id} → ${availability.message}`);
              routeSkipped = availability;
              break;
            }
            tried += 1;
            try {
              const text = await callModel(
                model,
                messages,
                options.temperature ?? 0.35,
                sliceRemaining,
                Boolean(options.json),
                provider,
                ctx.signal,
                (remainingRequests) => ctx.reportResponseMeta({ remainingRequests }),
              );
              const usable = isUsableReply(text) || Boolean(options.json);
              if (usable && validateResponseText(text, { json: Boolean(options.json) })) {
                markOkModel(provider, model);
                return { text, model };
              }
              if (usable) {
                routeMissDetail = `${model}: unusable reply`;
                routeLastError = new RouteMissError(`${model}: unusable reply`);
                failures.push(`${model} → unusable reply`);
                penaliseModel(provider, model, 'unusable');
              } else {
                routeMissDetail = `${model}: empty or refused reply`;
                routeLastError = new ModelError('empty or refused reply', null, 'unusable');
                failures.push(`${model} → empty or refused reply`);
                penaliseModel(provider, model, 'unusable');
              }
            } catch (error: any) {
              // Only a rejected key stops this provider's model walk early;
              // 429 rate limits must skip the rest of the provider entirely
              // and advance to the next provider.
              if (error?.status === 401) {
                penaliseModel(provider, model, error?.kind || 'denied');
                routeAuth = error;
                routeMissDetail = `${model}: ${String(error?.message || error)}`;
                routeLastError = error;
                failures.push(`${model} → ${String(error?.message || error)}`);
                throw error;
              }
              if (error?.status === 429 || error?.kind === 'rate_limited' || error?.kind === 'rate_limited_day') {
                penaliseModel(provider, model, error?.kind || 'rate_limited');
                routeRateLimited = true;
                routeMissDetail = `${model}: ${String(error?.message || error)}`;
                routeLastError = error;
                failures.push(`${model} → ${String(error?.message || error)}`);
                throw error;
              }
              penaliseModel(provider, model, error?.kind || 'transient');
              routeMissDetail = `${model}: ${String(error?.message || error)}`;
              routeLastError = error;
              failures.push(`${model} → ${String(error?.message || error)}`);
              if (isProviderTransientError(error)) {
                routeTransient = true;
                routeTransientDetail = routeMissDetail;
                routeTransientStatus = Number.isFinite(Number(error?.status)) ? Number(error.status) : null;
                routeTransientCause = error;
              }
            }
          }
          if (routeBudgetExhausted) throw new RouterSkippedError('budget', 'the time budget for this reply was exhausted');
          if (routeTransient) throw new RouteTransientError(routeTransientDetail || `${provider.id} failed`, routeTransientStatus, routeTransientCause);
          if (routeSkipped) throw routeSkipped;
          if (routeLastError instanceof Error) throw routeLastError;
          throw new RouteMissError(`${provider.id}: no usable model reply`);
        });
        if (completed) {
          recordProviderSuccess(provider);
          return { text: completed.text, model: completed.model, provider: providerNameFor(provider) };
        }
        throw new RouteMissError(`${provider.id}: no usable model reply`);
      } catch (error: any) {
        if (error instanceof RouteAbortedError || options.signal?.aborted) {
          releaseProviderProbe(provider);
          throw error instanceof RouteAbortedError ? error : new RouteAbortedError('request aborted', error);
        }
        if (error instanceof RouterSkippedError) {
          if (error.reason === 'budget' || routeBudgetExhausted || chainController.signal.aborted) {
            failures.push('the time budget for this reply was exhausted');
            releaseProviderProbe(provider);
            break providerLoop;
          }
          if (error.reason === 'rate_limited') {
            if (!routeRateLimited) failures.push(`${provider.id} → ${error.message}`);
            releaseProviderProbe(provider);
            continue;
          }
          if (error.reason === 'low_quota' || error.reason === 'structured_disabled') {
            if (!routeSkipped) failures.push(`${provider.id} → ${error.message}`);
            releaseProviderProbe(provider);
            continue;
          }
          failures.push(`${provider.id} → ${modelClass} circuit open`);
          releaseProviderProbe(provider);
          continue;
        }
        const authReason = routeAuth ?? (error?.status === 401 ? error : null);
        if (authReason) {
          recordProviderFailure(provider, routeMissDetail || `${provider.id}: ${String(authReason?.message || authReason)}`);
          authError = authReason;
          releaseProviderProbe(provider);
          continue;
        }
        if (routeTransient || error instanceof RouteTransientError) {
          recordProviderFailure(provider, routeTransientDetail || `${provider.id}: ${String(error?.message || error)}`);
          releaseProviderProbe(provider);
          continue;
        }
        if (routeMissDetail || error instanceof RouteMissError || error instanceof ModelError) {
          // 400/404/422 and unusable 200 replies are route misses: advance to
          // the next provider without poisoning any circuit breaker.
          if (!routeMissDetail) failures.push(`${provider.id} → ${String(error?.message || error)}`);
          releaseProviderProbe(provider);
          continue;
        }
        recordProviderFailure(provider, `${provider.id}: ${String(error?.message || error)}`);
        failures.push(`${provider.id} → ${String(error?.message || error)}`);
        releaseProviderProbe(provider);
      } finally {
        // Idempotent: success closes the circuit, failure opens it, and an
        // abandoned route never leaves a half-open probe stuck.
        releaseProviderProbe(provider);
      }
    }
    if (!hadModels) {
      throw new Error('No AI model is configured. Set LLM_STRONG_MODEL (and optionally LLM_FAST_MODEL) for your provider.');
    }
    if (authError) throw new Error(`The AI provider rejected the API key — ${authError.message}`);
    throw new Error(
      `Every configured AI model was busy, unavailable or returned unusable output (tried ${tried}). ` +
      `Please retry in a minute. — ${failures.slice(0, 4).join(' | ')}`,
    );
  } finally {
    clearTimeout(chainTimer);
  }
}

export type StreamChunk = { type: 'delta'; text: string } | { type: 'model'; model: string; provider: string };

/**
 * Stream a chat completion token by token.
 *
 * Falls back across models and providers only before the first delta: once
 * the learner has seen part of an answer, switching models mid-stream would
 * splice two different voices together. Throws before yielding anything when
 * every provider fails, so callers can safely fall back to non-streaming.
 * Each provider route runs inside the cockatiel router (breaker, quota and
 * wall-clock budgets) so a stalled/rate-limited provider degrades cleanly.
 */
export async function* streamChat(
  messages: ChatMessage[],
  options: { temperature?: number; tier?: ModelTier; signal?: AbortSignal } = {},
): AsyncGenerator<StreamChunk> {
  if (!llmConfigured()) {
    throw new Error('No LLM API key is configured on the API service. Set LLM_API_KEY (or OPENROUTER_API_KEY).');
  }
  const providers = configuredProviders();
  if (!providerPoolConfigured()) await ensureCatalogue();
  const router = currentRouter();
  const modelClass = modelClassFor({ tier: options.tier });
  const routeBudget = ROUTE_BUDGETS[modelClass];
  const envBudgets = llmBudgets();
  const chainBudgetMs = Math.max(1, Math.min(routeBudget.chainMs, envBudgets.totalBudgetMs));
  const deadline = Date.now() + chainBudgetMs;
  const chainController = new AbortController();
  const chainTimer = setTimeout(() => chainController.abort(), chainBudgetMs);
  chainTimer.unref?.();
  const failures: string[] = [];
  let tried = 0;
  let hadModels = false;
  let authError: any = null;
  let committed = false;

  try {
    providerLoop: for (const provider of providers) {
      const attempts = providerAttempts(provider, options);
      if (!attempts.length) continue;
      hadModels = true;
      const providerRemaining = deadline - Date.now();
      if (providerRemaining <= 0) {
        failures.push('the time budget for this reply was exhausted');
        break;
      }
      const routeProvider = toRouterProviderConfig(provider);
      const preSkip = router.checkAvailability(routeProvider, modelClass);
      if (preSkip) {
        failures.push(`${provider.id} → ${preSkip.message}`);
        continue;
      }
      if (!acquireProviderCircuit(provider)) {
        failures.push(`${provider.id} → provider circuit open (retrying after cooldown)`);
        continue;
      }
      const providerSliceMs = Math.max(1, Math.min(
        routeBudget.providerMs,
        provider.maxTimeoutMs > 0 ? provider.maxTimeoutMs : routeBudget.providerMs,
        providerRemaining,
      ));
      const providerDeadline = Math.min(deadline, Date.now() + providerSliceMs);

      let routeTransient = false;
      let routeTransientDetail = '';
      let routeTransientStatus: number | null = null;
      let routeTransientCause: unknown = null;
      let routeRateLimited = false;
      let routeAuth: any = null;
      let routeSkipped: RouterSkippedError | null = null;
      let routeBudgetExhausted = false;
      let routeMissDetail = '';
      let routeLastError: unknown = null;

      try {
        const stream = router.streamProvider(routeProvider, modelClass, {
          signal: options.signal,
          chainSignal: chainController.signal,
          timeoutMs: providerSliceMs,
        }, async function* (ctx): AsyncGenerator<StreamChunk> {
          const openrouter = provider.openrouter;
          for (const model of attempts) {
            if (ctx.signal.aborted) {
              if (options.signal?.aborted) throw new RouteAbortedError('request aborted');
              if (chainController.signal.aborted) throw new RouterSkippedError('budget', 'the time budget for this reply was exhausted');
              throw new RouteTransientError(`provider ${provider.id} timed out`, null);
            }
            const sliceRemaining = Math.min(deadline - Date.now(), providerDeadline - Date.now());
            if (sliceRemaining <= 0) {
              failures.push('the time budget for this reply was exhausted');
              routeBudgetExhausted = true;
              break;
            }
            const capability = capabilities.get(capabilityKey(model, provider.baseUrl)) || {};
            const availability = router.checkAvailability(routeProvider, modelClass);
            if (availability) {
              failures.push(`${provider.id} → ${availability.message}`);
              routeSkipped = availability;
              break;
            }
            tried += 1;
            const capKey = capabilityKey(model, provider.baseUrl);
            const sendReasoning = openrouter && capability.reasoning !== false;
            const payloads: Record<string, unknown>[] = [
              {
                model, messages, temperature: options.temperature ?? 0.35, max_tokens: CHAT_MAX_TOKENS, stream: true,
                ...(sendReasoning ? { reasoning: { enabled: false } } : {}),
              },
            ];
            let produced = false;
            for (let variantIndex = 0; variantIndex < payloads.length; variantIndex += 1) {
              const payload = payloads[variantIndex];
              const variantRemaining = Math.min(deadline - Date.now(), providerDeadline - Date.now());
              if (variantRemaining <= 0) {
                failures.push('the time budget for this reply was exhausted');
                routeBudgetExhausted = true;
                break;
              }
              const controller = new AbortController();
              const onCallerAbort = () => controller.abort();
              const onContextAbort = () => controller.abort();
              if (options.signal?.aborted) controller.abort();
              else options.signal?.addEventListener('abort', onCallerAbort, { once: true });
              if (ctx.signal.aborted) controller.abort();
              else ctx.signal.addEventListener('abort', onContextAbort, { once: true });
              const firstDeltaMs = Math.max(1, attemptBudgetMs(variantRemaining, envBudgets.callTimeoutMs));
              const firstDeltaTimer = setTimeout(() => controller.abort(), firstDeltaMs);
              const stopFirstDeltaTimer = () => clearTimeout(firstDeltaTimer);
              let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
              try {
                const response = await fetch(`${provider.baseUrl}/chat/completions`, {
                  method: 'POST',
                  headers: {
                    authorization: `Bearer ${provider.apiKey}`,
                    'content-type': 'application/json',
                    ...(openrouter ? { 'HTTP-Referer': process.env.WEB_URL || 'https://eduswarm-web.onrender.com', 'X-Title': 'EduSwarm' } : {}),
                  },
                  body: JSON.stringify(payload),
                  signal: controller.signal,
                });
                const remainingHeader = parseRemainingRequests(response.headers.get('x-ratelimit-remaining-requests'));
                if (remainingHeader !== null) ctx.reportResponseMeta({ remainingRequests: remainingHeader });
                if (!response.ok || !response.body) {
                  const retryAfter = response.headers.get('retry-after');
                  const detail = response.ok ? 'empty streaming body' : providerDetail(await response.text().catch(() => ''));
                  throw new ModelError(
                    `HTTP ${response.status}${detail ? `: ${detail}` : ''}`,
                    response.status,
                    classifyFailure(response.status, detail),
                    retryAfter,
                  );
                }
                reader = response.body.getReader();
                const decoder = new TextDecoder();
                let buffer = '';
                let sawDone = false;
                const parseBlock = (block: string): { texts: string[]; done: boolean } => {
                  const texts: string[] = [];
                  let done = false;
                  for (const rawLine of block.split('\n')) {
                    const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine;
                    if (!line.startsWith('data:')) continue;
                    const data = line.slice(5).trim();
                    if (!data) continue;
                    if (data === '[DONE]') { done = true; break; }
                    let body: any;
                    try { body = JSON.parse(data); } catch { continue; }
                    if (body?.error) {
                      const status = typeof body.error.code === 'number' ? body.error.code : 502;
                      const em = providerDetail(body.error.message || 'provider error');
                      throw new ModelError(`HTTP ${status}: ${em}`, status, classifyFailure(status, em));
                    }
                    const text = extractDeltaText(body?.choices?.[0]?.delta);
                    if (text) texts.push(text);
                  }
                  return { texts, done };
                };
                while (!sawDone) {
                  const idleBudget = Math.min(deadline - Date.now(), providerDeadline - Date.now());
                  const idleMs = Math.min(attemptBudgetMs(idleBudget, envBudgets.callTimeoutMs), idleBudget);
                  if (idleMs <= 0) throw new ModelError('the time budget for this reply was exhausted', null, 'transient');
                  let idleTimer: ReturnType<typeof setTimeout> | undefined;
                  const idle = new Promise<never>((_resolve, reject) => {
                    idleTimer = setTimeout(() => reject(new ModelError('the model stream went idle', null, 'transient')), Math.max(1, idleMs));
                  });
                  let step: ReadableStreamReadResult<Uint8Array>;
                  try {
                    step = await Promise.race([reader.read(), idle]);
                  } finally {
                    if (idleTimer) clearTimeout(idleTimer);
                  }
                  const { done, value } = step;
                  if (done) {
                    buffer += decoder.decode();
                    break;
                  }
                  buffer += decoder.decode(value, { stream: true });
                  buffer = buffer.replace(/\r\n/g, '\n');
                  let cut = buffer.indexOf('\n\n');
                  while (cut >= 0) {
                    const block = buffer.slice(0, cut);
                    buffer = buffer.slice(cut + 2);
                    const parsed = parseBlock(block);
                    for (const text of parsed.texts) {
                      produced = true;
                      committed = true;
                      stopFirstDeltaTimer();
                      yield { type: 'delta', text };
                    }
                    if (parsed.done) { sawDone = true; break; }
                    cut = buffer.indexOf('\n\n');
                  }
                }
                if (!sawDone && buffer.trim()) {
                  const parsed = parseBlock(buffer.replace(/\r\n/g, '\n'));
                  for (const text of parsed.texts) {
                    produced = true;
                    committed = true;
                    stopFirstDeltaTimer();
                    yield { type: 'delta', text };
                  }
                }
                if (sawDone) {
                  try { void reader.cancel(); } catch { /* already closed */ }
                }
                if (!produced) throw new ModelError('the stream produced no content', null, 'unusable');
                markOkModel(provider, model);
                recordProviderSuccess(provider);
                yield { type: 'model', model, provider: providerNameFor(provider) };
                return;
              } catch (error: any) {
                try { void reader?.cancel(); } catch { /* already closed */ }
                if (options.signal?.aborted) throw error;
                if (produced) {
                  penaliseModel(provider, model, error?.kind || 'transient');
                  throw new Error(`The stream failed after it started — ${String(error?.message || error)}`);
                }
                if (error?.status === 401) {
                  penaliseModel(provider, model, error?.kind || 'denied');
                  routeAuth = error;
                  routeMissDetail = `${model}: ${String(error?.message || error)}`;
                  routeLastError = error;
                  failures.push(`${model} → ${String(error?.message || error)}`);
                  throw error;
                }
                if (error?.status === 429 || error?.kind === 'rate_limited' || error?.kind === 'rate_limited_day') {
                  penaliseModel(provider, model, error?.kind || 'rate_limited');
                  routeRateLimited = true;
                  routeMissDetail = `${model}: ${String(error?.message || error)}`;
                  routeLastError = error;
                  failures.push(`${model} → ${String(error?.message || error)}`);
                  throw error;
                }
                if (error?.kind === 'bad_request' && (payload as any).reasoning && variantIndex === 0) {
                  capabilities.set(capKey, { ...capability, reasoning: false });
                  payloads.push({ model, messages, temperature: options.temperature ?? 0.35, max_tokens: CHAT_MAX_TOKENS, stream: true });
                  continue;
                }
                penaliseModel(provider, model, error?.kind || 'transient');
                routeMissDetail = `${model}: ${String(error?.message || error)}`;
                routeLastError = error;
                failures.push(`${model} → ${String(error?.message || error)}`);
                if (isProviderTransientError(error)) {
                  routeTransient = true;
                  routeTransientDetail = routeMissDetail;
                  routeTransientStatus = Number.isFinite(Number(error?.status)) ? Number(error.status) : null;
                  routeTransientCause = error;
                }
                if (chainController.signal.aborted) throw new RouterSkippedError('budget', 'the time budget for this reply was exhausted');
                if (ctx.signal.aborted) {
                  routeTransient = true;
                  routeTransientDetail = routeMissDetail;
                  routeTransientCause = error;
                  throw new RouteTransientError(`provider ${provider.id} timed out`, null, error);
                }
                break;
              } finally {
                stopFirstDeltaTimer();
                options.signal?.removeEventListener('abort', onCallerAbort);
                ctx.signal.removeEventListener('abort', onContextAbort);
              }
            }
            if (routeBudgetExhausted) break;
          }
          if (routeBudgetExhausted) throw new RouterSkippedError('budget', 'the time budget for this reply was exhausted');
          if (routeTransient) throw new RouteTransientError(routeTransientDetail || `${provider.id} failed`, routeTransientStatus, routeTransientCause);
          if (routeSkipped) throw routeSkipped;
          if (routeLastError instanceof Error) throw routeLastError;
          throw new RouteMissError(`${provider.id}: no usable model reply`);
        });
        for await (const chunk of stream) {
          yield chunk;
        }
        // streamProvider only completes normally after the model chunk was
        // yielded (a model answered), so the provider route succeeded.
        return;
      } catch (error: any) {
        if (options.signal?.aborted) {
          releaseProviderProbe(provider);
          throw error instanceof RouteAbortedError && error.cause instanceof Error ? error.cause : error;
        }
        if (committed) {
          releaseProviderProbe(provider);
          if (error instanceof Error && /stream failed after it started/i.test(error.message)) {
            recordProviderFailure(provider, error.message);
          }
          throw error;
        }
        if (error instanceof RouteAbortedError) {
          releaseProviderProbe(provider);
          throw error.cause instanceof Error ? error.cause : error;
        }
        if (error instanceof RouterSkippedError) {
          if (error.reason === 'budget' || routeBudgetExhausted || chainController.signal.aborted) {
            failures.push('the time budget for this reply was exhausted');
            releaseProviderProbe(provider);
            break providerLoop;
          }
          if (error.reason === 'rate_limited') {
            if (!routeRateLimited) failures.push(`${provider.id} → ${error.message}`);
            releaseProviderProbe(provider);
            continue;
          }
          if (error.reason === 'low_quota' || error.reason === 'structured_disabled') {
            if (!routeSkipped) failures.push(`${provider.id} → ${error.message}`);
            releaseProviderProbe(provider);
            continue;
          }
          failures.push(`${provider.id} → ${modelClass} circuit open`);
          releaseProviderProbe(provider);
          continue;
        }
        const authReason = routeAuth ?? (error?.status === 401 ? error : null);
        if (authReason) {
          recordProviderFailure(provider, routeMissDetail || `${provider.id}: ${String(authReason?.message || authReason)}`);
          authError = authReason;
          releaseProviderProbe(provider);
          break providerLoop;
        }
        if (routeTransient || error instanceof RouteTransientError) {
          recordProviderFailure(provider, routeTransientDetail || `${provider.id}: ${String(error?.message || error)}`);
          releaseProviderProbe(provider);
          continue;
        }
        if (routeMissDetail || error instanceof RouteMissError || error instanceof ModelError) {
          // 400/404/422 and unusable 200 replies are route misses: advance to
          // the next provider without poisoning any circuit breaker.
          if (!routeMissDetail) failures.push(`${provider.id} → ${String(error?.message || error)}`);
          releaseProviderProbe(provider);
          continue;
        }
        recordProviderFailure(provider, `${provider.id}: ${String(error?.message || error)}`);
        failures.push(`${provider.id} → ${String(error?.message || error)}`);
        releaseProviderProbe(provider);
      } finally {
        // Idempotent: success closes the circuit, failure opens it, and an
        // abandoned route never leaves a half-open probe stuck.
        releaseProviderProbe(provider);
      }
    }
    if (!hadModels) {
      throw new Error('No AI model is configured. Set LLM_STRONG_MODEL (and optionally LLM_FAST_MODEL) for your provider.');
    }
    if (authError) throw new Error(`The AI provider rejected the API key — ${authError.message}`);
    throw new Error(
      `Every configured AI model was busy, unavailable or returned unusable output (tried ${tried}). ` +
      `Please retry in a minute. — ${failures.slice(0, 4).join(' | ')}`,
    );
  } finally {
    clearTimeout(chainTimer);
  }
}
