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

export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };
export type LlmResult = { text: string; model: string; provider: string };
export type ModelTier = 'strong' | 'fast';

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

function capabilityKey(model: string): string {
  return `${llmBaseUrl()}\0${model}`;
}

export function isNonRetryableLlmError(message: string): boolean {
  return /No LLM API key is configured|No AI model is configured|rejected the API key|HTTP 401/i.test(String(message || ''));
}

function splitList(value: string | undefined): string[] {
  return String(value || '').split(',').map((part) => part.trim()).filter(Boolean);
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

export function llmBaseUrl(): string {
  const raw = (firstEnv('LLM_BASE_URL', 'OPENROUTER_BASE_URL') || DEFAULT_OPENROUTER_BASE).trim();
  // Tolerate a base URL pasted with the endpoint already appended, or with a
  // trailing slash — both would otherwise produce /chat/completions twice.
  return raw.replace(/\/chat\/completions\/?$/, '').replace(/\/$/, '');
}

/** Non-secret provider diagnostics for health/status surfaces. */
export function llmProviderInfo(): { baseHost: string; strongModel: string; fastModel: string } {
  let baseHost = '';
  try { baseHost = new URL(llmBaseUrl()).hostname; } catch { baseHost = 'invalid-url'; }
  return { baseHost, strongModel: strongModel(), fastModel: fastModel() };
}

/** True only when the configured endpoint is actually OpenRouter. */
export function isOpenRouterUrl(value: string = llmBaseUrl()): boolean {
  try {
    return /(^|\.)openrouter\.ai$/i.test(new URL(value).hostname);
  } catch {
    return /openrouter\.ai/i.test(value);
  }
}

export function llmConfigured(): boolean {
  return Boolean(firstEnv('LLM_API_KEY', 'OPENROUTER_API_KEY', 'OPENAI_API_KEY'));
}

function apiKey(): string {
  return firstEnv('LLM_API_KEY', 'OPENROUTER_API_KEY', 'OPENAI_API_KEY');
}

export function strongModel(): string {
  return firstEnv('LLM_STRONG_MODEL', 'OPENROUTER_MODEL');
}

export function fastModel(): string {
  return firstEnv('LLM_FAST_MODEL');
}

export function fallbackModels(): string[] {
  return splitList(firstEnv('LLM_FALLBACK_MODELS', 'OPENROUTER_FALLBACK_MODELS'));
}

function paidFallbackModel(): string {
  return firstEnv('LLM_PAID_FALLBACK_MODEL', 'OPENROUTER_PAID_FALLBACK_MODEL');
}

/** Configured ids in preference order, deduplicated. */
export function configuredModels(tier: ModelTier = 'strong'): string[] {
  const strong = strongModel();
  const fast = fastModel();
  const ordered = tier === 'fast' ? [fast, strong] : [strong, fast];
  return [...new Set([...ordered, ...fallbackModels()].filter(Boolean))];
}

function providerName(): string {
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

/** Test helper: clear the catalogue cache, cool-downs, capabilities and last-good model. */
export function resetRouter(): void {
  catalogue.entries = null;
  catalogue.baseUrl = '';
  catalogue.fetchedAt = 0;
  catalogue.failedAt = 0;
  cooldowns.clear();
  capabilities.clear();
  lastGood = null;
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
  constructor(message: string, readonly status: number | null, readonly kind: string) {
    super(message);
  }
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

async function post(payload: Record<string, unknown>, budgetMs: number): Promise<any> {
  const openrouter = isOpenRouterUrl();
  let response: Response;
  try {
    response = await fetch(`${llmBaseUrl()}/chat/completions`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${apiKey()}`,
        'content-type': 'application/json',
        // Attribution headers are an OpenRouter convention; other providers
        // can reject unknown headers, so they are sent only there.
        ...(openrouter ? { 'HTTP-Referer': process.env.WEB_URL || 'https://eduswarm-web.onrender.com', 'X-Title': 'EduSwarm' } : {}),
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(attemptBudgetMs(budgetMs)),
    });
  } catch (error: any) {
    throw new ModelError(String(error?.message || error), null, 'transient');
  }
  if (!response.ok) {
    const detail = providerDetail(await response.text().catch(() => ''));
    throw new ModelError(`HTTP ${response.status}${detail ? `: ${detail}` : ''}`, response.status, classifyFailure(response.status, detail));
  }
  const body: any = await response.json().catch(() => ({}));
  // Some aggregators return upstream provider failures as HTTP 200 with an error body.
  if (body?.error) {
    const status = typeof body.error.code === 'number' ? body.error.code : 502;
    const message = providerDetail(body.error?.message || 'provider error');
    throw new ModelError(`HTTP ${status}: ${message}`, status, classifyFailure(status, message));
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
async function callModel(model: string, messages: ChatMessage[], temperature: number, budgetMs: number, jsonMode = false): Promise<string> {
  const openrouter = isOpenRouterUrl();
  const capKey = capabilityKey(model);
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
      const { text, finish } = extractText(await post(variants[index], remaining));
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

function selectAttempts(chain: string[], maxModels: number): string[] {
  const paid = paidFallbackModel();
  const limit = Math.max(1, maxModels);
  const nonPaid = paid ? chain.filter((id) => id !== paid) : chain;
  const attempts = nonPaid.slice(0, limit);
  if (paid && chain.includes(paid) && !attempts.includes(paid)) attempts.push(paid);
  return attempts;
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
 * Complete a chat, walking the discovered model chain until one answers.
 * Throws a learner-readable summary (with per-model detail appended) when the
 * whole chain fails, so callers can surface the reason or degrade locally.
 */
export async function completeChat(
  messages: ChatMessage[],
  options: { temperature?: number; maxModels?: number; tier?: ModelTier; json?: boolean; budgetMs?: number } = {},
): Promise<LlmResult> {
  if (!llmConfigured()) {
    throw new Error('No LLM API key is configured on the API service. Set LLM_API_KEY (or OPENROUTER_API_KEY).');
  }
  await ensureCatalogue();
  const chain = modelChain({ includePaid: true, tier: options.tier });
  if (!chain.length) {
    throw new Error('No AI model is configured. Set LLM_STRONG_MODEL (and optionally LLM_FAST_MODEL) for your provider.');
  }
  const attempts = selectAttempts(chain, options.maxModels ?? MAX_ATTEMPTS);
  const { totalBudgetMs } = llmBudgets();
  const budgetMs = options.budgetMs && Number.isFinite(options.budgetMs) && options.budgetMs > 0
    ? Math.min(Math.floor(options.budgetMs), totalBudgetMs)
    : totalBudgetMs;
  const deadline = Date.now() + budgetMs;
  const failures: string[] = [];

  for (const model of attempts) {
    const remaining = deadline - Date.now();
    if (remaining <= 2000) {
      failures.push('the time budget for this reply was exhausted');
      break;
    }
    try {
      const text = await callModel(model, messages, options.temperature ?? 0.35, remaining, options.json);
      if (isUsableReply(text) || options.json) {
        markOk(model);
        return { text, model, provider: providerName() };
      }
      penalise(model, 'unusable');
      failures.push(`${model} → empty or refused reply`);
    } catch (error: any) {
      // Only a rejected key is global; 402/403/404/429 are model-specific.
      if (error?.status === 401) throw new Error(`The AI provider rejected the API key — ${error.message}`);
      penalise(model, error?.kind || 'transient');
      failures.push(`${model} → ${String(error?.message || error)}`);
    }
  }
  throw new Error(
    `Every configured AI model was busy, unavailable or returned unusable output (tried ${attempts.length}). ` +
    `Please retry in a minute. — ${failures.slice(0, 4).join(' | ')}`,
  );
}

export type StreamChunk = { type: 'delta'; text: string } | { type: 'model'; model: string; provider: string };

/**
 * Stream a chat completion token by token.
 *
 * Falls back across models only before the first delta: once the learner has
 * seen part of an answer, switching models mid-stream would splice two
 * different voices together. Throws before yielding anything when every model
 * fails, so callers can safely fall back to a non-streaming completion.
 */
export async function* streamChat(
  messages: ChatMessage[],
  options: { temperature?: number; tier?: ModelTier; signal?: AbortSignal } = {},
): AsyncGenerator<StreamChunk> {
  if (!llmConfigured()) {
    throw new Error('No LLM API key is configured on the API service. Set LLM_API_KEY (or OPENROUTER_API_KEY).');
  }
  await ensureCatalogue();
  const chain = modelChain({ includePaid: true, tier: options.tier });
  const attempts = selectAttempts(chain, MAX_ATTEMPTS);
  if (!attempts.length) {
    throw new Error('No AI model is configured. Set LLM_STRONG_MODEL (and optionally LLM_FAST_MODEL) for your provider.');
  }
  const openrouter = isOpenRouterUrl();
  const { callTimeoutMs, totalBudgetMs } = llmBudgets();
  const deadline = Date.now() + totalBudgetMs;
  const failures: string[] = [];

  for (const model of attempts) {
    const remaining = deadline - Date.now();
    if (remaining <= 2000) {
      failures.push('the time budget for this reply was exhausted');
      break;
    }
    const capKey = capabilityKey(model);
    const capability = capabilities.get(capKey) || {};
    const sendReasoning = openrouter && capability.reasoning !== false;
    const payloads: Record<string, unknown>[] = [
      {
        model, messages, temperature: options.temperature ?? 0.35, max_tokens: CHAT_MAX_TOKENS, stream: true,
        ...(sendReasoning ? { reasoning: { enabled: false } } : {}),
      },
    ];
    let produced = false;
    let shouldBreak = false;
    for (let variantIndex = 0; variantIndex < payloads.length; variantIndex += 1) {
      const payload = payloads[variantIndex];
      const variantRemaining = deadline - Date.now();
      if (variantRemaining <= 2000) {
        failures.push('the time budget for this reply was exhausted');
        shouldBreak = true;
        break;
      }
      // One controller per model attempt: the caller's signal (client disconnect
      // / turn deadline) plus a per-call first-delta deadline. The first-delta
      // timer is cleared once this model produces text; after that, each read
      // races an idle timeout (reset per chunk, bounded by the remaining total
      // budget), so a stalled stream fails over instead of hanging forever.
      const controller = new AbortController();
      const onCallerAbort = () => controller.abort();
      if (options.signal?.aborted) controller.abort();
      else options.signal?.addEventListener('abort', onCallerAbort, { once: true });
      const firstDeltaTimer = setTimeout(() => controller.abort(), attemptBudgetMs(variantRemaining, callTimeoutMs));
      const stopFirstDeltaTimer = () => clearTimeout(firstDeltaTimer);
      let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
      try {
        const response = await fetch(`${llmBaseUrl()}/chat/completions`, {
          method: 'POST',
          headers: {
            authorization: `Bearer ${apiKey()}`,
            'content-type': 'application/json',
            ...(openrouter ? { 'HTTP-Referer': process.env.WEB_URL || 'https://eduswarm-web.onrender.com', 'X-Title': 'EduSwarm' } : {}),
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        if (!response.ok || !response.body) {
          const detail = response.ok ? 'empty streaming body' : providerDetail(await response.text().catch(() => ''));
          throw new ModelError(`HTTP ${response.status}${detail ? `: ${detail}` : ''}`, response.status, classifyFailure(response.status, detail));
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
          const idleMs = attemptBudgetMs(deadline - Date.now(), callTimeoutMs);
          if (idleMs <= 0) throw new ModelError('the time budget for this reply was exhausted', null, 'transient');
          let idleTimer: ReturnType<typeof setTimeout> | undefined;
          const idle = new Promise<never>((_resolve, reject) => {
            idleTimer = setTimeout(() => reject(new ModelError('the model stream went idle', null, 'transient')), idleMs);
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
            stopFirstDeltaTimer();
            yield { type: 'delta', text };
          }
        }
        if (sawDone) {
          try { void reader.cancel(); } catch { /* already closed */ }
        }
        if (!produced) throw new ModelError('the stream produced no content', null, 'unusable');
        markOk(model);
        yield { type: 'model', model, provider: providerName() };
        return;
      } catch (error: any) {
        if (options.signal?.aborted) throw error;
        if (error?.status === 401) throw new Error(`The AI provider rejected the API key — ${error.message}`);
        try { void reader?.cancel(); } catch { /* already closed */ }
        if (!produced && error?.kind === 'bad_request' && (payload as any).reasoning && variantIndex === 0) {
          capabilities.set(capKey, { ...capability, reasoning: false });
          payloads.push({ model, messages, temperature: options.temperature ?? 0.35, max_tokens: CHAT_MAX_TOKENS, stream: true });
          continue;
        }
        penalise(model, error?.kind || 'transient');
        failures.push(`${model} → ${String(error?.message || error)}`);
        if (produced) throw new Error(`The stream failed after it started — ${String(error?.message || error)}`);
      } finally {
        stopFirstDeltaTimer();
        options.signal?.removeEventListener('abort', onCallerAbort);
      }
    }
    if (shouldBreak) break;
  }
  throw new Error(
    `Every configured AI model was busy, unavailable or returned unusable output (tried ${attempts.length}). ` +
    `Please retry in a minute. — ${failures.slice(0, 4).join(' | ')}`,
  );
}
