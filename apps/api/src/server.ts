/**
 * EduSwarm API — learning platform services.
 *
 * Sections:
 *  1. App setup, auth + sessions
 *  2. Curriculum, quiz catalog, guest reads
 *  3. Topic jobs (agent runtime + local recovery) with SSE progress
 *  4. Learning content, progress, practice, adaptive engine, mistakes
 *  5. Intelligence: dashboard, search, study plans, SRS flashcards
 *  6. Mock exams, doubts, diagnostics, analytics, achievements
 */
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { createStore, StoredUser } from './store.js';
import { getCatalog, getTopic, catalogCounts, catalogs } from './curriculum.js';
import {
  QUESTION_BANK,
  filterQuestions,
  bankFilters,
  questionById,
  difficultyOf,
  stripAnswers,
  gradeBankQuestion,
  isMsq,
} from './questionBank.js';
import {
  masteryForTopic,
  xpForAttempt,
  levelForXp,
  sm2Schedule,
  dateKey,
  streakInfo,
  gradeMock,
  seededShuffle,
  searchScore,
  achievementsFor,
  adaptiveRank,
  generateStudyPlan,
  fsrsSchedule,
  gradeToFsrs,
  fsrsTargetRetention,
  examDayForecast,
  mockAutopsy,
  repairCardForMistake,
  isVerifiedAttempt,
  answersMatch,
  type ProgressLike,
} from './intelligence.js';
import {
  buildLearnerProfile,
  compactSnapshot,
  fsrsSummaryFor,
  memoriesFromFeynman,
  mintFlashcard,
  refreshLearnerProfile,
  upsertMisconception,
} from './learnerState.js';
import { buildLocalPack, buildAuthoredManifest, baselineEditionId, AUTHORED_PROMPT_VERSION, type PackDepth } from './localPack.js';
import { lessonFor } from './topicLessons.js';
import { resourcesFor } from './resources.js';
import { canonicalReaderUrl, fetchReaderImage, readArticle } from './reader.js';
import { issueToken, verifyToken, verifyBearerToken, issueLoginCode, redeemLoginCode, bearerFromHeader, issueRefreshToken, verifyRefreshToken, refreshExpiry, ACCESS_TOKEN_TTL_MS } from './auth.js';
import { buildDoubtSystemPrompt, localDoubtReply, type DoubtContext } from './doubtBrain.js';
import { completeChat, configuredModels, configuredProviders, hydrateLlmRouter, isOpenRouterUrl, llmConfigured, llmProviderInfo, llmRouterHealth, llmRouterTelemetry, modelChain, providerPoolConfigured, setLlmRouterPersistenceClient, summarizeFailure } from './llm.js';
import { registerChatRoutes } from './chat.js';
import { registerAgoraRoutes } from './agora.js';
import { registerArenaRoutes } from './arenaSeeds.js';
import { registerDuelRoutes } from './duels.js';
import { registerDuelClaimRoutes } from './duelClaims.js';
import { registerProfileRoutes } from './profileRoutes.js';
import {
  recordArticleRead,
  recordBuildCommit,
  recordConceptCheck,
  recordPracticeSession,
  recordSurgeRun,
  resolveTzOffsetMinutes,
  grantEligibleUnlocks,
} from './economy.js';
import { registerDiscoveryRoutes } from './discovery/routes.js';
import { registerSourcesRoutes } from './sources/routes.js';
import { registerSpacesRoutes } from './spaces/routes.js';
import { registerAgentJobRoutes, AgentJobStore } from './agentJobs.js';
import { registerAgentSpaceRoutes } from './spaceRoutes.js';
import { registerAgentSkillRoutes, matchSkills } from './skillRoutes.js';
import { registerHeartbeatRoutes, computeHeartbeatNudges, normalizeHeartbeatSettings, topMistakeCluster } from './heartbeat.js';
import { MemoryTaskRepository, MongoTaskRepository, publicTask, registerTaskRoutes, TaskError, type TaskRepository } from './tasks.js';
import {
  MemorySuggestionRepository, MongoSuggestionRepository, publicSuggestion, registerSuggestionRoutes,
  suggestionToNudge, syncSuggestionCandidates, type SuggestionRepository,
} from './suggestions.js';
import { registerGithubShipRoutes } from './githubShip.js';
import { registerMissionsRoutes } from './missions/routes.js';
import { MemoryCraftRepository, MongoCraftRepository, type CraftRepository } from './craft/repository.js';
import { craftArticleView, normalizeCraftProfile, registerCraftRoutes } from './craft/routes.js';
import { ensureCraftContent } from './craft/bootstrap.js';

// ------------------------------------------------------------------ setup

// Normalize NODE_ENV once at boot (audit N9 follow-up): comparisons below and
// in auth.ts use trim+lowercase semantics, so 'Production'/' production '
// cannot slip past the production guardrails.
if (process.env.NODE_ENV) process.env.NODE_ENV = process.env.NODE_ENV.trim().toLowerCase();

const app = express();
// --- security headers + proxy trust (audit H3 / header items) ---
app.disable('x-powered-by');
// Trust X-Forwarded-For (and thus req.ip for rate limiting) ONLY when the
// operator explicitly says a proxy fronts us with TRUST_PROXY=1 (item 11;
// render.yaml sets it for the Render deployment). The old NODE_ENV=production
// auto-trust let any direct client spoof XFF and rotate rate-limit buckets
// on non-proxied production deploys. Everywhere else those headers are
// client-spoofable and ignored (express req.ip = socket peer).
if (process.env.TRUST_PROXY === '1') {
  app.set('trust proxy', 1);
}
/** Effective client IP for rate-limit keys. H6: this is ALWAYS `req.ip` —
 *  Express's trust-proxy setting (setup above, TRUST_PROXY=1 opt-in) already
 *  resolves the client address from X-Forwarded-For (last untrusted hop).
 *  The old hand-rolled first-XFF-entry parsing let any client spoof the
 *  FIRST entry and rotate buckets even behind a trusted proxy. */
export function resolveClientIp(req: Request): string {
  return req.ip || 'anon';
}
/** One correlation id per request (item 8f): header + res.locals + error
 *  bodies (legacy shapes gain `correlationId` additively). Module route
 *  groups (discovery/sources/spaces/missions) set their own; the values
 *  agree because both read/write req.correlationId. */
app.use((req: Request, res: Response, next: NextFunction) => {
  const correlationId = randomUUID();
  (req as any).correlationId = correlationId;
  res.locals.correlationId = correlationId;
  res.setHeader('X-Correlation-Id', correlationId);
  next();
});
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  // This is a JSON API: nothing legitimate renders in a frame/document here.
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});
const store = createStore();
let llmPersistenceWired = false;
/** Wire Redis breaker persistence after the store connects; never blocks boot. */
function wireLlmRouterPersistence(): void {
  if (llmPersistenceWired) return;
  llmPersistenceWired = true;
  try {
    const client = store.breakerPersistenceClient?.() ?? null;
    setLlmRouterPersistenceClient(client);
    void hydrateLlmRouter().catch(() => undefined);
  } catch { /* breaker persistence is best-effort */ }
}
const bootAt = Date.now();
const metrics = { jobsCreated: 0, attemptsLogged: 0 };

const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',').map((o) => o.trim()).filter(Boolean),
);
const runtime = normalizeServiceUrl(process.env.AGENT_RUNTIME_URL || 'http://localhost:8000');
const currentAuthMode = () => process.env.AUTH_MODE || (process.env.NODE_ENV === 'production' ? 'google' : 'demo');
const allowLocalFallback =
  process.env.ALLOW_LOCAL_FALLBACK === 'true' ||
  (process.env.ALLOW_LOCAL_FALLBACK !== 'false' && process.env.NODE_ENV !== 'production');
// Topic generation is intentionally allowed a longer window than a normal API
// request: a structured lesson can take several provider/tool steps.
const runtimeTimeoutMs = Math.max(3000, Number(process.env.AGENT_RUNTIME_TIMEOUT_MS || 30_000));
const runtimeMaxWaitMs = Math.max(5000, Number(process.env.AGENT_RUNTIME_MAX_WAIT_MS || 3_600_000));
/**
 * LLM-path budgets (aligned web ↔ API ↔ runtime ↔ provider):
 *  - a single model-endpoint runtime call may run a full provider-call window
 *    (AGENT_RUNTIME_MODEL_TIMEOUT_MS, default 180s) — the old 20s/60s fuses
 *    aborted healthy slow answers and silently downgraded to local fallbacks;
 *  - best-effort enhancements (study-plan, mock-analysis) have instant
 *    deterministic fallbacks, so they keep a short 30s fuse by design rather
 *    than blocking the learner on a cold runtime;
 *  - the whole /api/doubt chain (runtime attempt + direct-model fallback) is
 *    capped by MODEL_OVERALL_BUDGET_MS (default 1200s) so it always finishes
 *    inside the web client's 1800s model timeout.
 */
const modelRuntimeTimeoutMs = Math.max(5000, Number(process.env.AGENT_RUNTIME_MODEL_TIMEOUT_MS || 600_000));
const bestEffortRuntimeTimeoutMs = Math.max(5000, Number(process.env.AGENT_RUNTIME_BEST_EFFORT_TIMEOUT_MS || 30_000));
const overallModelBudgetMs = Math.max(10_000, Number(process.env.MODEL_OVERALL_BUDGET_MS || 1_200_000));

/** Time left in an overall model budget that started at `startedAtMs`. Pure + exported for tests. */
export function remainingModelBudgetMs(startedAtMs: number, overallMs: number = overallModelBudgetMs, nowMs: number = Date.now()): number {
  return Math.max(0, Math.floor(overallMs - (nowMs - startedAtMs)));
}
// A stale browser reconnect must not trigger recovery before the active runtime
// job receives its configured generation window.
const staleJobRecoveryMs = runtimeMaxWaitMs + 60_000;
const recoverWithLocalFallback = allowLocalFallback || process.env.NODE_ENV === 'production';

const SESSION_SECRET_PLACEHOLDERS = new Set([
  'replace-with-a-long-random-value', // value shipped in .env.example
  'development-only-session-secret',
]);
/** Case-insensitive substring denylist (audit N9): copied template values
 *  like 'your-secret-here-…' must not pass the length check. */
const SESSION_SECRET_PLACEHOLDER_SUBSTRINGS = ['replace-with', 'changeme', 'example', 'your-', 'placeholder'];
export function isPlaceholderSessionSecret(value: string): boolean {
  const secret = String(value || '');
  if (SESSION_SECRET_PLACEHOLDERS.has(secret)) return true;
  const lower = secret.toLowerCase();
  return SESSION_SECRET_PLACEHOLDER_SUBSTRINGS.some((needle) => lower.includes(needle));
}
/**
 * Production config guardrails (audit M8). Throws at boot when production
 * would run with a forgeable secret or impersonable demo auth:
 *  - SESSION_SECRET missing, a known placeholder, or < 32 chars;
 *  - AUTH_MODE explicitly 'demo' (anyone can impersonate any user by header).
 * Non-production keeps the development fallback (NODE_ENV!=='production'
 * is the explicit dev marker; auth.ts refuses the fallback in production).
 * Factored/exported so unit tests can exercise it without rebooting.
 */
export function assertProductionConfig(env: NodeJS.ProcessEnv = process.env): void {
  const nodeEnv = String(env.NODE_ENV || '').trim().toLowerCase();
  if (nodeEnv !== 'production') return;
  const readerAnyHost = String(env.READER_ALLOW_ANY_HOST || '').trim().toLowerCase();
  if (readerAnyHost === '1' || readerAnyHost === 'true') {
    throw new Error('READER_ALLOW_ANY_HOST is refused in production: it turns the Reading Room into an open fetching proxy. Allowlist hosts with READER_EXTRA_HOSTS instead.');
  }
  if (String(env.AUTH_MODE || '').trim().toLowerCase() === 'demo') {
    throw new Error('AUTH_MODE=demo is refused in production: demo auth lets anyone impersonate any user via the x-demo-user header. Set AUTH_MODE=google.');
  }
  const secretValue = env.SESSION_SECRET || '';
  if (!secretValue) {
    throw new Error('SESSION_SECRET is required in production (refusing to fall back to the development secret).');
  }
  if (isPlaceholderSessionSecret(secretValue) || secretValue.length < 32) {
    throw new Error('SESSION_SECRET must be at least 32 random characters and must not be the .env.example placeholder — generate one (e.g. `openssl rand -hex 32`).');
  }
}
assertProductionConfig();
// Fail fast in production (see assertProductionConfig): with the known dev
// fallback, anyone could forge session cookies, bearer tokens, and
// pending-action signatures.
const sessionSecret = process.env.SESSION_SECRET || 'development-only-session-secret';
const sessionCookie = 'eduswarm_session';
const oauthStateCookie = 'eduswarm_oauth_state';
const sessionTtlMs = 1000 * 60 * 60 * 24 * 30;

app.use(cors({ origin: (origin, cb) => cb(null, !origin || allowedOrigins.has(origin)), credentials: true }));
// The global 1mb parser skips the attachment upload route; it gets its own
// scoped 9mb parser below (images up to 2MB decode to ~2.8MB of base64).
app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.path === '/api/chat/attachments') return next();
  // Raw upload bodies stream straight to the sources service (binary, capped there).
  if (req.method === 'PUT' && req.path.startsWith('/api/sources/uploads/')) return next();
  return express.json({ limit: '1mb' })(req, res, next);
});
app.use('/api/chat/attachments', (req: Request, res: Response, next: NextFunction) => {
  const length = Number(req.headers['content-length'] || 0);
  if (Number.isFinite(length) && length > 9 * 1024 * 1024) {
    return res.status(400).json({ error: 'That file is too large to attach.', code: 'ATTACHMENT_TOO_LARGE' });
  }
  next();
}, express.json({ limit: '9mb' }));
app.use('/api/chat/attachments', (error: any, _req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) return next(error);
  if (error?.type === 'entity.too.large') {
    return res.status(400).json({ error: 'That file is too large to attach.', code: 'ATTACHMENT_TOO_LARGE' });
  }
  if (error) return res.status(400).json({ error: 'That attachment could not be read.', code: 'ATTACHMENT_CORRUPT' });
  next();
});

// ------------------------------------------------------------ rate limiting

const buckets = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMITS: Array<[RegExp, number]> = [
  [/^\/api\/reader\/image$/, 120],
  [/^\/api\/reader$/, 30],
  [/^\/api\/jobs$/, 60],
  [/^\/api\/chat\/sessions\/[^/]+\/messages$/, 60],
  [/^\/api\/chat\/attachments$/, 30],
  [/^\/api\//, 1200],
];
/**
 * Wallet buckets (audit M4): expensive LLM/runtime-backed mutations get a
 * tighter per-user budget on top of the generic per-path limiter above.
 * Key is the verified user id (bearer sub, demo header in demo mode, or the
 * cookie-session user) else IP. `label` normalizes the path so e.g. every
 * chat session shares one per-user message budget (the generic rule above
 * keeps its per-session path key in addition).
 * Unlike the generic limiter these are enforced in tests too (NODE_ENV=test
 * skips only the generic rules) so the budget is provable without a reboot.
 */
const WALLET_LIMITS: Array<{ pattern: RegExp; perMinute: number; label: string; method: string }> = [
  { pattern: /^\/api\/doubt$/, perMinute: 30, label: 'wallet:doubt', method: 'POST' },
  { pattern: /^\/api\/feynman$/, perMinute: 30, label: 'wallet:feynman', method: 'POST' },
  { pattern: /^\/api\/code\/verify$/, perMinute: 30, label: 'wallet:code-verify', method: 'POST' },
  { pattern: /^\/api\/study-plan$/, perMinute: 10, label: 'wallet:study-plan', method: 'POST' },
  { pattern: /^\/api\/chat\/sessions\/[^/]+\/messages$/, perMinute: 60, label: 'wallet:chat-message', method: 'POST' },
  // Item 10: the grade oracle reveals answer keys — dedicated bucket.
  // Raised 30 → 90/min (Phase 2B): fast 3-Min Surge runs and 45s duels tap this
  // oracle per question and must never hit 429 mid-streak; still far too slow
  // to enumerate the 400+ key bank in any useful window.
  { pattern: /^\/api\/quiz\/grade$/, perMinute: 90, label: 'wallet:quiz-grade', method: 'POST' },
  { pattern: /^\/api\/auth\/refresh$/, perMinute: 30, label: 'wallet:auth-refresh', method: 'POST' },
];
/** Consume one token from `key`'s 1-minute window; false when over budget. */
function consumeBucket(key: string, perMinute: number, nowMs: number): boolean {
  if (buckets.size > MAX_BUCKETS) pruneBuckets(nowMs);
  const slot = buckets.get(key);
  if (!slot || slot.resetAt <= nowMs) {
    buckets.set(key, { count: 1, resetAt: nowMs + 60_000 });
    return true;
  }
  slot.count += 1;
  return slot.count <= perMinute;
}
function tooMany(res: Response): void {
  res.status(429).json({ error: 'Too many requests — please slow down and retry.' });
}
const MAX_BUCKETS = 5000;
/** Drop expired windows so the map stays bounded on a long-lived instance. */
function pruneBuckets(nowMs: number): void {
  for (const [key, slot] of buckets) {
    if (slot.resetAt <= nowMs) buckets.delete(key);
  }
  // Extremely high cardinality: evict oldest insertions down to the cap.
  while (buckets.size > MAX_BUCKETS) {
    const oldest = buckets.keys().next().value;
    if (oldest === undefined) break;
    buckets.delete(oldest);
  }
}
app.use(async (req: Request, res: Response, next: NextFunction) => {
  const nowMs = Date.now();
  // Wallet buckets run before the handler (and before the generic rules) and
  // are enforced even in tests; key = verified user id else IP.
  const wallet = WALLET_LIMITS.find((r) => r.method === req.method && r.pattern.test(req.path));
  if (wallet) {
    let walletIdentity = verifyToken(bearerFromHeader(req.headers.authorization)) || '';
    if (!walletIdentity && currentAuthMode() === 'demo') {
      walletIdentity = String(req.headers['x-demo-user'] || 'demo-user');
    }
    if (!walletIdentity) {
      const sessionId = cookies(req)[sessionCookie];
      if (sessionId) {
        try { walletIdentity = (await store.getSession(sessionId))?.userId || ''; } catch { /* fall back to IP below */ }
      }
    }
    const identity = String(walletIdentity || resolveClientIp(req));
    if (!consumeBucket(`${identity}:${wallet.label}`, wallet.perMinute, nowMs)) {
      tooMany(res);
      return;
    }
  }
  if (process.env.NODE_ENV === 'test') return next();
  const rule = RATE_LIMITS.find(([pattern]) => pattern.test(req.path));
  if (!rule) return next();
  const [, perMinute] = rule;
  // In production the x-demo-user header is attacker-controlled and must not
  // bucket (or un-bucket) anyone: key on the verified bearer identity or IP.
  const bearerUser = currentAuthMode() === 'demo'
    ? String(req.headers['x-demo-user'] || '')
    : (verifyToken(bearerFromHeader(req.headers.authorization)) || '');
  const identity = String(bearerUser || resolveClientIp(req));
  if (!consumeBucket(`${identity}:${req.path}`, perMinute, nowMs)) {
    tooMany(res);
    return;
  }
  next();
});

// ----------------------------------------------------------------- helpers

function normalizeServiceUrl(value: string) {
  const candidate = value.trim();
  return /^https?:\/\//i.test(candidate) ? candidate.replace(/\/$/, '') : `https://${candidate}`;
}
function param(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}
function cookieOptions(maxAge: number) {
  const isProd = process.env.NODE_ENV === 'production';
  return [
    `Max-Age=${Math.floor(maxAge / 1000)}`,
    'Path=/',
    'HttpOnly',
    isProd ? 'SameSite=None' : 'SameSite=Lax',
    ...(isProd ? ['Secure'] : []),
  ].join('; ');
}
function setCookie(res: Response, name: string, value: string, maxAge: number) {
  res.setHeader('Set-Cookie', `${name}=${encodeURIComponent(value)}; ${cookieOptions(maxAge)}`);
}
function clearCookie(res: Response, name: string) { setCookie(res, name, '', 0); }
function cookies(req: Request) {
  const decode = (value: string) => {
    try { return decodeURIComponent(value); } catch { return value; }
  };
  return Object.fromEntries(
    (req.headers.cookie || '').split(';').filter(Boolean).map((part) => {
      const index = part.indexOf('=');
      return index < 0
        ? [part.trim(), '']
        : [part.slice(0, index).trim(), decode(part.slice(index + 1))];
    }),
  );
}
function sign(value: string) {
  return `${value}.${createHmac('sha256', sessionSecret).update(value).digest('base64url')}`;
}
function verify(value: string | undefined) {
  if (!value) return null;
  const parts = value.split('.');
  if (parts.length !== 2) return null;
  const [raw, signature] = parts;
  if (!raw || !signature) return null;
  const expected = createHmac('sha256', sessionSecret).update(raw).digest('base64url');
  const actual = Buffer.from(signature);
  const wanted = Buffer.from(expected);
  return actual.length === wanted.length && timingSafeEqual(actual, wanted) ? raw : null;
}
function redirectUri() {
  return process.env.OAUTH_REDIRECT_URI || `${process.env.PUBLIC_API_URL || 'http://localhost:4000'}/auth/google/callback`;
}
function publicWebUrl() {
  return process.env.WEB_URL || [...allowedOrigins][0] || 'http://localhost:5173';
}
function now() { return new Date().toISOString(); }

// --------------------------------------------- generation intent (audit P0)
// `generationMode` (how complete the chapter is) is deliberately separate
// from `readingLevel` (how the material is explained). Legacy `depth` stays
// accepted and maps once at this boundary; an explicit invalid value is a
// 400, never a silent downgrade to a compact standard lesson.
export const GENERATION_MODES = ['complete_chapter', 'quick_revision', 'deep_mastery'] as const;
export type GenerationMode = (typeof GENERATION_MODES)[number];
export const READING_LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
export type ReadingLevel = (typeof READING_LEVELS)[number];
export const DEFAULT_GENERATION_MODE: GenerationMode = 'complete_chapter';
const LEGACY_DEPTH_TO_MODE: Record<PackDepth, GenerationMode> = {
  eli5: 'quick_revision', standard: 'complete_chapter', deep: 'deep_mastery',
};
const MODE_TO_LEGACY_DEPTH: Record<GenerationMode, PackDepth> = {
  quick_revision: 'eli5', complete_chapter: 'standard', deep_mastery: 'deep',
};

export function isGenerationMode(value: unknown): value is GenerationMode {
  return typeof value === 'string' && (GENERATION_MODES as readonly string[]).includes(value);
}
export function isReadingLevel(value: unknown): value is ReadingLevel {
  return typeof value === 'string' && (READING_LEVELS as readonly string[]).includes(value);
}
/**
 * Resolve the requested generation intent. Returns null when the caller sent
 * an explicit but unsupported value (the route answers 400). With neither
 * field the default is Complete Chapter.
 */
export function resolveGenerationIntent(rawMode: unknown, rawDepth: unknown): { mode: GenerationMode; depth: PackDepth } | null {
  const hasMode = rawMode !== undefined && rawMode !== null && rawMode !== '';
  if (hasMode) {
    if (!isGenerationMode(rawMode)) return null;
    return { mode: rawMode, depth: MODE_TO_LEGACY_DEPTH[rawMode] };
  }
  const hasDepth = rawDepth !== undefined && rawDepth !== null && rawDepth !== '';
  if (hasDepth) {
    if (rawDepth !== 'eli5' && rawDepth !== 'standard' && rawDepth !== 'deep') return null;
    const mode = LEGACY_DEPTH_TO_MODE[rawDepth];
    return { mode, depth: rawDepth };
  }
  return { mode: DEFAULT_GENERATION_MODE, depth: MODE_TO_LEGACY_DEPTH[DEFAULT_GENERATION_MODE] };
}

/** The authored scope contract for this topic/mode, when an authored lesson exists. */
function authoredManifestFor(topicId: string, mode: GenerationMode, level: ReadingLevel): any | undefined {
  const topic = getTopic(topicId);
  const lesson = topic ? lessonFor(topicId) : null;
  if (!topic || !lesson) return undefined;
  return buildAuthoredManifest(topicId, topic, lesson, mode, level);
}

/**
 * Single goal-resolution rule (item 3/C5): an explicit VALID query/body goal
 * wins, then the user's activeGoal, then their first goal's type, and only
 * as a last resort for legacy demo users with no goals at all: 'gate-cs'.
 * A user WITH goals never silently lands on gate-cs. Exported for chat.ts
 * (wired via ChatDeps.goalFor to avoid a server<->chat import cycle).
 */
export function goalFor(user: StoredUser, explicit?: string | { goal?: unknown } | null): string {
  const valid = (v: unknown): v is string => typeof v === 'string' && Boolean(catalogs[v as keyof typeof catalogs]);
  const raw = typeof explicit === 'string' ? explicit : (explicit?.goal !== undefined ? String(explicit.goal) : '');
  if (valid(raw)) return raw;
  // M2: stored values are validated against the catalogs — an invalid
  // activeGoal (or goals[0]) falls THROUGH to the next source instead of
  // being trusted verbatim (getCatalog would silently substitute gate-cs).
  if (valid(user.activeGoal)) return user.activeGoal;
  for (const g of user.goals || []) {
    const t = (g as any)?.type;
    if (valid(t)) return t;
  }
  return 'gate-cs';
}
function profileHandle(name: string, id: string): string {
  const slug = String(name || '').toLowerCase().normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 18);
  return `${slug || 'learner'}_${String(id).replace(/[^a-z0-9]/gi, '').slice(-4).toLowerCase() || 'edu'}`;
}

function defaultUser(id: string, overrides: Partial<StoredUser> = {}): StoredUser {
  return {
    id, name: 'Demo Learner', skillLevel: 'beginner', dailyMinutes: 60,
    handle: profileHandle('Demo Learner', id), bio: '',
    avatar: { base: 'owl', color: 'ember', accessory: 'glasses' },
    goals: [], createdAt: now(), updatedAt: now(), tokenVersion: 0, ...overrides,
  };
}

async function ready() { await store.connect(); wireLlmRouterPersistence(); }

/**
 * Resolve the learner for a request.
 *
 * Order: Bearer token → session cookie → demo header.
 * The Bearer path is what makes cross-origin deployments work: the web app is
 * served from a different domain than the API, so its session cookie is a
 * third-party cookie that Safari (ITP), Firefox and Chrome now block. Without
 * the token path a brand-new phone could sign in with Google, lose the cookie,
 * and bounce back to Google forever.
 */
async function userFor(req: Request) {
  const token = bearerFromHeader(req.headers.authorization);
  if (token) {
    // A presented bearer credential is decisive: typ must be 'bearer' and
    // its `tv` must match the user's stored tokenVersion (logout revokes).
    // Never fall through to demo/cookie auth on a bad/revoked bearer — that
    // would resurrect a revoked or wrong-type (login-code) credential.
    // Missing user/tokenVersion rows count as tv 0 (demo/legacy parity).
    const bearer = verifyBearerToken(token);
    if (!bearer) return null;
    const tokenUser = await store.getUser(bearer.sub);
    if (!tokenUser) return null;
    if (Number(tokenUser.tokenVersion || 0) !== bearer.tv) return null;
    return tokenUser;
  }
  if (currentAuthMode() === 'demo') {
    const id = String(req.headers['x-demo-user'] || 'demo-user');
    let user = await store.getUser(id);
    if (!user) user = await store.upsertUser(defaultUser(id));
    return user;
  }
  const sessionId = cookies(req)[sessionCookie];
  const session = sessionId ? await store.getSession(sessionId) : null;
  return session ? store.getUser(session.userId) : null;
}

async function requireUser(req: Request, res: Response) {
  const user = await userFor(req);
  if (!user) { res.status(401).json({ error: 'Authentication required' }); return null; }
  return user;
}

/**
 * Optional auth for guest-open reads (Craft feed). Unlike userFor in demo
 * mode, a request with no credential at all stays a guest instead of
 * auto-creating demo-user. Invalid presented credentials also resolve as
 * guest (null), never falling through to a different identity.
 */
async function optionalUser(req: Request): Promise<StoredUser | null> {
  const hasBearer = Boolean(bearerFromHeader(req.headers.authorization));
  const demoHeader = currentAuthMode() === 'demo' && Boolean(req.headers['x-demo-user']);
  const hasCookie = Boolean(cookies(req)[sessionCookie]);
  if (!hasBearer && !demoHeader && !hasCookie) return null;
  return userFor(req).catch(() => null);
}

/** Lazy durable-task repository: Mongo when available, else memory (Phase 3). */
let taskRepositoryPromise: Promise<TaskRepository> | null = null;
async function getTaskRepository(): Promise<TaskRepository> {
  if (taskRepositoryPromise) return taskRepositoryPromise;
  taskRepositoryPromise = (async () => {
    let db = store.getDatabase?.() as any;
    if (!db) {
      await store.connect();
      db = store.getDatabase?.() as any;
    }
    const repo: TaskRepository = db ? new MongoTaskRepository(db) : new MemoryTaskRepository();
    await repo.init();
    return repo;
  })().catch((error) => {
    taskRepositoryPromise = null;
    throw error;
  });
  return taskRepositoryPromise;
}

/** Operator kill-switch for durable task recording (Phase 7 §12.7). */
const agentTasksDisabled = () => process.env.EDUSWARM_AGENT_TASKS_DISABLED === '1';
async function getTaskRepositoryForRoutes(): Promise<TaskRepository> {
  if (agentTasksDisabled()) {
    throw new TaskError(503, 'AGENT_TASKS_DISABLED', 'Agent task recording is disabled by the operator.');
  }
  return getTaskRepository();
}

/** Lazy suggestion repository: Mongo when available, else memory (Phase 6). */
let suggestionRepositoryPromise: Promise<SuggestionRepository> | null = null;
async function getSuggestionRepository(): Promise<SuggestionRepository> {
  if (suggestionRepositoryPromise) return suggestionRepositoryPromise;
  suggestionRepositoryPromise = (async () => {
    let db = store.getDatabase?.() as any;
    if (!db) {
      await store.connect();
      db = store.getDatabase?.() as any;
    }
    const repo: SuggestionRepository = db ? new MongoSuggestionRepository(db) : new MemorySuggestionRepository();
    await repo.init();
    return repo;
  })().catch((error) => {
    suggestionRepositoryPromise = null;
    throw error;
  });
  return suggestionRepositoryPromise;
}

/** Lazy Craft repository: Mongo when the store is Mongo-backed, else memory. */
let craftRepositoryPromise: Promise<CraftRepository> | null = null;
async function getCraftRepository(): Promise<CraftRepository> {
  if (craftRepositoryPromise) return craftRepositoryPromise;
  craftRepositoryPromise = (async () => {
    let db = store.getDatabase?.() as any;
    if (!db) {
      await store.connect();
      db = store.getDatabase?.() as any;
    }
    const repo: CraftRepository = db ? new MongoCraftRepository(db) : new MemoryCraftRepository();
    await repo.init();
    return repo;
  })().catch((error) => {
    craftRepositoryPromise = null;
    throw error;
  });
  return craftRepositoryPromise;
}

/**
 * CSRF guard for cookie-authenticated mutations (audit M3).
 *
 * Applied globally here (before every route below, including chat/discovery/
 * sources routes registered later) to non-GET/HEAD/OPTIONS requests whose
 * auth resolves via the ambient session cookie. Bearer-token and demo-header
 * requests are exempt (custom headers cannot be forged cross-origin by a
 * browser without a CORS preflight we never grant evil origins), as are
 * requests with no valid cookie session (handlers answer 401 themselves)
 * and safe methods.
 *
 * A cookie-authenticated mutation must present EITHER an Origin in the
 * CORS_ORIGINS allowlist OR a browser-sent Sec-Fetch-Site of
 * same-origin/same-site/none. Missing both (the classic curl/CSRF shape with
 * an ambient cookie) → 403 CSRF_REJECTED. The same-origin dev proxy sends an
 * allowlisted Origin, and browsers always send Sec-Fetch-Site on fetch.
 */
app.use(async (req: Request, res: Response, next: NextFunction) => {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
  if (req.headers.authorization || req.headers['x-demo-user']) return next();
  if (currentAuthMode() === 'demo') return next();
  const sessionId = cookies(req)[sessionCookie];
  if (!sessionId) return next();
  let session: Awaited<ReturnType<typeof store.getSession>> = null;
  try {
    session = await store.getSession(sessionId);
  } catch (error) {
    return next(error);
  }
  if (!session) return next();
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
  const secFetchSite = typeof req.headers['sec-fetch-site'] === 'string' ? req.headers['sec-fetch-site'] : '';
  const originOk = Boolean(origin && allowedOrigins.has(origin));
  const fetchOk = secFetchSite === 'same-origin' || secFetchSite === 'same-site' || secFetchSite === 'none';
  if (originOk || fetchOk) return next();
  return res.status(403).json({ error: 'Cross-origin request rejected.', code: 'CSRF_REJECTED' });
});
function emit(jobId: string, event: unknown) { void store.publish(jobId, event); }


let runtimeSecret401Warned = false;
function readRuntimeSecret(): string {
  return (process.env.AGENT_RUNTIME_SECRET || process.env.RUNTIME_SECRET || '').trim();
}

/** C1: first runtime 401 per process gets ONE loud hint — with a secret
 *  configured on one side only, every job fails `runtime_rejected` and the
 *  only clue was HTTP 401 in a log line. The fix is operational: API
 *  AGENT_RUNTIME_SECRET and agent RUNTIME_SECRET + AGENT_RUNTIME_SECRET must
 *  all be the SAME value (render.yaml pre-deploy checklist). */
export function warnRuntimeSecretMismatchOnce(status: number): void {
  if (status !== 401 || runtimeSecret401Warned) return;
  const hasSecret = Boolean(readRuntimeSecret());
  runtimeSecret401Warned = true;
  console.error({
    kind: 'runtime_secret_mismatch',
    hint: hasSecret
      ? 'Agent runtime returned HTTP 401 while AGENT_RUNTIME_SECRET is set on the API. Set API AGENT_RUNTIME_SECRET and agent RUNTIME_SECRET + AGENT_RUNTIME_SECRET to the SAME random value (see render.yaml pre-deploy checklist), then redeploy both services.'
      : 'Agent runtime returned HTTP 401 and no AGENT_RUNTIME_SECRET/RUNTIME_SECRET is set on the API. Set API AGENT_RUNTIME_SECRET and agent RUNTIME_SECRET to the SAME random value (see render.yaml pre-deploy checklist), then redeploy both services.',
    status,
  });
}

/** Runtime calls ride with an opt-in shared secret (runtime enforces it when set). */
export async function runtimeFetch(input: string, init: RequestInit = {}) {
  const secret = readRuntimeSecret();
  let response: globalThis.Response;
  if (secret) {
    const headers = new Headers(init.headers || {});
    headers.set('x-eduswarm-runtime-secret', secret);
    response = await fetch(input, { ...init, headers });
  } else {
    response = await fetch(input, init);
  }
  // C1: ANY runtime 401 (not just topic-jobs) gets the one-time pairing
  // hint — a mismatched secret otherwise surfaces only as silent fallbacks
  // on the doubt/feynman/study-plan paths.
  warnRuntimeSecretMismatchOnce(response.status);
  return response;
}

async function logActivity(ownerId: string, kind: string, extra: Record<string, unknown> = {}) {
  try {
    const createdAt = now();
    await store.logActivity({ id: randomUUID(), ownerId, kind, date: createdAt.slice(0, 10), createdAt, ...extra });
  } catch (error) {
    // Analytics must never break learning — but never silently (item 8f).
    console.error({ kind: 'activity_log_failed', ownerId, activityKind: kind, error: String((error as Error)?.message || error).slice(0, 300) });
  }
}

/** XP awards go through the persistent balance (item 1), never a bare
 *  activity row: adjustUserXp dedupes replays and survives the activity
 *  retention window. Failures are structured-logged, not swallowed. */
async function awardXp(ownerId: string, delta: number, opts: { dedupeKey?: string; kind?: string; extra?: Record<string, unknown> } = {}): Promise<number> {
  try {
    return await store.adjustUserXp(ownerId, delta, opts);
  } catch (error) {
    console.error({ kind: 'xp_award_failed', ownerId, delta, xpKind: opts.kind || 'xp', dedupeKey: opts.dedupeKey || null, error: String((error as Error)?.message || error).slice(0, 300) });
    return store.getUserXpBalance(ownerId).catch(() => 0);
  }
}

// ------------------------------------------------------- health + sessions

app.get('/health', (_req: Request, res: Response) => {
  const routerHealth = llmRouterHealth();
  return res.json({
    ok: true, service: 'eduswarm-api',
    version: process.env.RENDER_GIT_COMMIT || process.env.GIT_COMMIT || 'local',
    // Non-secret AI wiring booleans: a missing key/secret must be visible from
    // outside (the 2026-12-15 outage was exactly this, undiagnosable remotely).
    ai: {
      llmKeyConfigured: llmConfigured(),
      modelConfigured: configuredModels().length > 0,
      byoMode: !isOpenRouterUrl(),
      runtimeSecretConfigured: Boolean(readRuntimeSecret()),
      providerHost: llmProviderInfo().baseHost,
      providerPoolConfigured: providerPoolConfigured(),
      providerCount: configuredProviders().length,
      healthyCount: routerHealth.healthyCount,
      openCircuits: routerHealth.openCircuits,
      providers: routerHealth.providers,
    },
  });
});

app.get('/ready', async (_req: Request, res: Response) => {
  try {
    await ready();
    const response = await fetch(`${runtime}/ready`, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error('runtime unavailable');
    res.json({ ok: true, service: 'eduswarm-api', dependencies: { database: 'ready', redis: 'ready', runtime: 'ready' } });
  } catch {
    res.status(503).json({ ok: false, service: 'eduswarm-api' });
  }
});

app.get('/api/metrics', (req: Request, res: Response) => {
  // Item 3/N10: operations data is not public. Without METRICS_TOKEN the
  // route does not exist (404); with one, callers present x-metrics-token
  // (constant-time) or arrive from loopback (local probes).
  const expected = String(process.env.METRICS_TOKEN || '');
  if (!expected) return res.status(404).json({ error: 'Not found' });
  const provided = String(req.headers['x-metrics-token'] || '');
  const providedBuf = Buffer.from(provided);
  const expectedBuf = Buffer.from(expected);
  const tokenOk = providedBuf.length === expectedBuf.length && timingSafeEqual(providedBuf, expectedBuf);
  const ip = resolveClientIp(req);
  const loopback = ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1' || ip === 'localhost';
  // Loopback is the socket peer only when no proxy is trusted; with
  // TRUST_PROXY the XFF-derived ip is client-spoofable, so require the token.
  const loopbackOk = loopback && process.env.TRUST_PROXY !== '1';
  if (!tokenOk && !loopbackOk) return res.status(404).json({ error: 'Not found' });
  res.json({ ok: true, uptimeSec: Math.floor((Date.now() - bootAt) / 1000), ...metrics, timestamp: now() });
});

app.get('/api/config/effective', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const provider = llmProviderInfo();
  const curriculumTopics = Object.values(catalogs).reduce((total, topics) => total + topics.length, 0);
  res.json({
    service: 'eduswarm-api',
    nodeEnv: process.env.NODE_ENV || 'development',
    authMode: currentAuthMode(),
    store: process.env.MONGODB_URI ? 'mongo+redis' : 'memory',
    generation: {
      defaultMode: DEFAULT_GENERATION_MODE,
      modes: [...GENERATION_MODES],
      readingLevels: [...READING_LEVELS],
      legacyDepthToMode: { ...LEGACY_DEPTH_TO_MODE },
    },
    timeouts: {
      runtimeRequestMs: runtimeTimeoutMs,
      runtimeMaxWaitMs: runtimeMaxWaitMs,
      modelRuntimeMs: modelRuntimeTimeoutMs,
      bestEffortRuntimeMs: bestEffortRuntimeTimeoutMs,
      overallModelBudgetMs: overallModelBudgetMs,
    },
    llm: {
      configured: llmConfigured(),
      providerHost: provider.baseHost,
      strongModel: provider.strongModel || null,
      fastModel: provider.fastModel || null,
      chainLength: modelChain().length,
      providerPoolConfigured: providerPoolConfigured(),
      telemetry: llmRouterTelemetry(),
    },
    runtime: { url: runtime, secretConfigured: Boolean((process.env.AGENT_RUNTIME_SECRET || '').trim()) },
    curriculum: { topics: curriculumTopics, universes: Object.keys(catalogs) },
    secrets: {
      sessionSecret: process.env.SESSION_SECRET ? 'configured' : 'development-fallback',
      llmApiKey: llmConfigured() ? 'configured' : 'missing',
      googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ? 'configured' : 'missing',
      metricsToken: process.env.METRICS_TOKEN ? 'configured' : 'disabled',
    },
    trustProxy: process.env.TRUST_PROXY === '1',
  });
});

app.get('/api/session', async (req: Request, res: Response) => {
  const user = await userFor(req);
  if (!user) return res.status(401).json({ authenticated: false });
  res.json({ authenticated: true, user, mode: currentAuthMode() });
});

app.get('/auth/google', (_req: Request, res: Response) => {
  if (currentAuthMode() !== 'google') return res.redirect(publicWebUrl());
  if (!process.env.GOOGLE_CLIENT_ID) return res.status(503).send('Google OAuth is not configured');
  const state = randomBytes(24).toString('base64url');
  setCookie(res, oauthStateCookie, sign(state), 10 * 60 * 1000);
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: redirectUri(), response_type: 'code',
    scope: 'openid email profile', state, access_type: 'online', prompt: 'select_account',
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
});

app.get('/auth/google/callback', async (req: Request, res: Response) => {
  try {
    const expected = verify(cookies(req)[oauthStateCookie]);
    clearCookie(res, oauthStateCookie);
    if (!expected || expected !== String(req.query.state || '')) return res.status(400).send('Invalid OAuth state');
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) return res.status(503).send('Google OAuth is not configured');
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      signal: AbortSignal.timeout(10_000),
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(req.query.code || ''), client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET, redirect_uri: redirectUri(), grant_type: 'authorization_code',
      }),
    });
    if (!tokenResponse.ok) throw new Error('OAuth token exchange failed');
    const tokens = (await tokenResponse.json()) as any;
    const profileResponse = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      signal: AbortSignal.timeout(10_000),
      headers: { authorization: `Bearer ${tokens.access_token}` },
    });
    if (!profileResponse.ok) throw new Error('OAuth profile lookup failed');
    const profile = (await profileResponse.json()) as any;
    const existing = await store.getUserByProvider('google', profile.sub);
    const user = await store.upsertUser(defaultUser(existing?.id || `google:${profile.sub}`, {
      ...existing, provider: 'google', providerSubject: profile.sub, email: profile.email,
      name: profile.name || profile.email || 'Learner',
      avatar: existing?.avatar || { base: 'owl', color: 'ember', accessory: 'glasses' },
    }));
    const sessionId = randomBytes(32).toString('base64url');
    await store.createSession({ id: sessionId, userId: user.id, expiresAt: new Date(Date.now() + sessionTtlMs) });
    setCookie(res, sessionCookie, sessionId, sessionTtlMs);
    // The cookie above is best-effort: on a different domain from the web app
    // browsers treat it as third-party and drop it. Hand the SPA a single-use
    // login code instead — it exchanges the code for a Bearer token, which is
    // what ends the "sign in with Google again" loop on new devices.
    const target = new URL(publicWebUrl());
    target.searchParams.set('loginCode', issueLoginCode(user.id));
    res.redirect(target.toString());
  } catch (error) {
    console.error('OAuth callback failed', error);
    res.status(502).send('Unable to sign in with Google');
  }
});

app.post('/auth/logout', async (req: Request, res: Response) => {
  // Revoke bearer tokens (audit M3): incrementing tokenVersion invalidates
  // every bearer minted so far, including the one presented here. Bearer is
  // the primary credential; a cookie-only logout revokes the same way.
  const bearer = verifyBearerToken(bearerFromHeader(req.headers.authorization));
  let revokingUser: StoredUser | null = bearer ? await store.getUser(bearer.sub) : null;
  const presentedRefresh = verifyRefreshToken(String(req.body?.refreshToken || ''));
  const id = cookies(req)[sessionCookie];
  if (!revokingUser && id) {
    const session = await store.getSession(id).catch(() => null);
    if (session) revokingUser = await store.getUser(session.userId);
  }
  // A refresh-token-only logout (the SPA cleared its access token first)
  // still identifies the user through the live server-side session row.
  if (!revokingUser && presentedRefresh) {
    const refreshSession = await store.getSession(presentedRefresh.sid).catch(() => null);
    if (refreshSession && refreshSession.userId === presentedRefresh.sub) {
      revokingUser = await store.getUser(presentedRefresh.sub);
    }
  }
  if (revokingUser) {
    if (presentedRefresh && presentedRefresh.sub === revokingUser.id) {
      await store.deleteSession(presentedRefresh.sid).catch(() => undefined);
    }
    await store.upsertUser({
      ...revokingUser,
      tokenVersion: Number(revokingUser.tokenVersion || 0) + 1,
      updatedAt: now(),
    });
  }
  if (id) await store.deleteSession(id);
  clearCookie(res, sessionCookie);
  res.status(204).end();
});

/**
 * Exchange the single-use code from the OAuth redirect for a long-lived Bearer
 * token. This is the step the web app calls on arrival; without it a browser
 * that blocks third-party cookies has no way to hold a session.
 */
app.post('/api/auth/exchange', async (req: Request, res: Response) => {
  const userId = redeemLoginCode(String(req.body?.code || ''));
  if (!userId) return res.status(401).json({ error: 'This sign-in link was already used or has expired — please sign in again.' });
  const user = await store.getUser(userId);
  if (!user) return res.status(401).json({ error: 'Account not found — please sign in again.' });
  // Refresh session (audit P2): the access token is short-lived; the
  // refresh token rotates and is only usable while this row exists.
  const sessionId = randomBytes(32).toString('base64url');
  const expiresAt = refreshExpiry();
  await store.createSession({ id: sessionId, userId: user.id, expiresAt });
  const accessToken = issueToken(user.id, user.tokenVersion || 0);
  const refreshToken = issueRefreshToken(user.id, sessionId, user.tokenVersion || 0);
  res.json({
    token: accessToken, accessToken, refreshToken,
    expiresAt: new Date(Date.now() + ACCESS_TOKEN_TTL_MS).toISOString(),
    refreshExpiresAt: expiresAt.toISOString(),
    user,
  });
});

/**
 * Rotate a refresh token (audit P2). One rotation per token: the presented
 * session row is deleted and a new one created. A replayed token finds no row
 * and revokes the family by bumping tokenVersion.
 */
app.post('/api/auth/refresh', async (req: Request, res: Response) => {
  const payload = verifyRefreshToken(String(req.body?.refreshToken || ''));
  if (!payload) return res.status(401).json({ error: 'Refresh token is invalid or expired.', code: 'REFRESH_INVALID' });
  const user = await store.getUser(payload.sub);
  if (!user || Number(user.tokenVersion || 0) !== payload.tv) {
    return res.status(401).json({ error: 'This session was revoked. Sign in again.', code: 'REFRESH_REVOKED' });
  }
  // Atomic consume: two parallel replays of one token cannot both rotate.
  const session = await store.consumeSession(payload.sid);
  if (!session || session.userId !== payload.sub) {
    // Reuse of an already-rotated token: revoke every bearer and refresh
    // token minted for this version, then fail closed.
    await store.upsertUser({ ...user, tokenVersion: Number(user.tokenVersion || 0) + 1, updatedAt: now() });
    return res.status(401).json({ error: 'Refresh token reuse detected. Sign in again.', code: 'REFRESH_REUSED' });
  }
  const sessionExpiry = new Date(session.expiresAt as unknown as string).getTime();
  if (Number.isFinite(sessionExpiry) && sessionExpiry <= Date.now()) {
    return res.status(401).json({ error: 'Refresh token is invalid or expired.', code: 'REFRESH_INVALID' });
  }
  const sessionId = randomBytes(32).toString('base64url');
  const expiresAt = refreshExpiry();
  await store.createSession({ id: sessionId, userId: user.id, expiresAt });
  const accessToken = issueToken(user.id, user.tokenVersion || 0);
  res.json({
    token: accessToken, accessToken,
    refreshToken: issueRefreshToken(user.id, sessionId, user.tokenVersion || 0),
    expiresAt: new Date(Date.now() + ACCESS_TOKEN_TTL_MS).toISOString(),
    refreshExpiresAt: expiresAt.toISOString(),
  });
});

/** Diagnostic for the web app: which auth path is live, and is the AI brain up? */
app.get('/api/auth/status', async (req: Request, res: Response) => {
  // Item 3/N10: unauthenticated callers get only the minimal shape the
  // landing/sign-in UI needs — no runtime URL, no model ids, no provider
  // host. Full diagnostics ship only to an authenticated learner.
  const configured = {
    google: Boolean(process.env.GOOGLE_CLIENT_ID),
    llm: llmConfigured(),
  };
  const user = await userFor(req).catch(() => null);
  if (!user) {
    return res.json({ authMode: currentAuthMode(), configured });
  }
  res.json({
    mode: currentAuthMode(),
    authMode: currentAuthMode(),
    configured,
    tokenAuth: true,
    ai: {
      runtimeUrl: runtime,
      runtimeKeyConfigured: configured.llm,
      provider: isOpenRouterUrl() ? 'openrouter' : 'openai-compatible',
      ...llmProviderInfo(),
      models: modelChain().slice(0, 4),
    },
  });
});

// ------------------------------------------------------------- me + goals

app.get('/api/me', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (user) res.json(user);
});

app.patch('/api/me', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const body = req.body || {};
  const patch: Partial<StoredUser> = { updatedAt: now() };
  if (typeof body.name === 'string' && body.name.trim()) patch.name = body.name.trim().slice(0, 80);
  if (typeof body.handle === 'string') {
    const handle = body.handle.trim().toLowerCase().replace(/^@/, '');
    if (!/^[a-z0-9_]{3,24}$/.test(handle)) {
      return res.status(400).json({ error: 'Handle must be 3-24 letters, numbers, or underscores.' });
    }
    patch.handle = handle;
  }
  if (typeof body.bio === 'string') patch.bio = body.bio.trim().slice(0, 160);
  if (typeof body.private === 'boolean') patch.private = body.private;
  if (typeof body.contestNotify === 'boolean') patch.contestNotify = body.contestNotify;
  // Phase 1 companion preference: the learner-named companion + visual shell.
  if (body.preferences && typeof body.preferences === 'object') {
    const preferences = { ...(user.preferences || {}) } as NonNullable<StoredUser['preferences']>;
    const companion = (body.preferences as any).companion;
    if (companion === null) {
      delete preferences.companion;
    } else if (companion && typeof companion === 'object') {
      const name = String(companion.name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
      const shellId = String(companion.shellId || '');
      if (!name) return res.status(400).json({ error: 'Name your companion first.' });
      if (!['medallion', 'orbit', 'beacon', 'prism'].includes(shellId)) {
        return res.status(400).json({ error: 'Pick a companion shell.' });
      }
      preferences.companion = { name, shellId };
    }
    if ((body.preferences as any).heartbeat !== undefined) {
      const hb = (body.preferences as any).heartbeat;
      if (hb === null) delete preferences.heartbeat;
      else if (hb && typeof hb === 'object') {
        const shownMs = typeof hb.lastShownAt === 'number' ? hb.lastShownAt
          : (typeof hb.lastShownAt === 'string' ? Date.parse(hb.lastShownAt) : Number.NaN);
        preferences.heartbeat = {
          muted: hb.muted === true,
          frequency: hb.frequency === 'weekly' ? 'weekly' : 'daily',
          ...(Number.isFinite(shownMs) && shownMs > 0 ? { lastShownAt: shownMs } : {}),
        };
      }
    }
    if ((body.preferences as any).preferredRuntime !== undefined) {
      const runtime = String((body.preferences as any).preferredRuntime);
      if (runtime !== 'typescript' && runtime !== 'python') {
        return res.status(400).json({ error: 'preferredRuntime must be typescript or python.' });
      }
      preferences.preferredRuntime = runtime;
    }
    patch.preferences = preferences;
  }
  if (['beginner', 'intermediate', 'advanced'].includes(body.skillLevel)) patch.skillLevel = body.skillLevel;
  if (Number.isFinite(Number(body.dailyMinutes))) patch.dailyMinutes = Math.max(15, Math.min(240, Number(body.dailyMinutes)));
  if (body.targetDate === null || /^\d{4}-\d{2}-\d{2}$/.test(String(body.targetDate || ''))) patch.targetDate = body.targetDate || null;
  if (body.avatar && typeof body.avatar === 'object') patch.avatar = body.avatar;
  if (body.profileCover === null) patch.profileCover = null;
  else if (typeof body.profileCover === 'string' && /^(art:[a-z]+|photo:data:image\/[a-z+]+;base64,)/.test(body.profileCover)) {
    // Covers are client-compressed (1280×480 JPEG) but cap the payload so a
    // hand-rolled request cannot store an arbitrary document in the user row.
    if (body.profileCover.length > 900_000) return res.status(413).json({ error: 'Cover image is too large.' });
    patch.profileCover = body.profileCover;
  }
  // Active learning universe: switching it must survive reloads and devices.
  const activeGoal = String(body.activeGoal || '');
  if (activeGoal) {
    if (!catalogs[activeGoal as keyof typeof catalogs]) {
      return res.status(400).json({ error: 'Unknown learning universe' });
    }
    patch.activeGoal = activeGoal;
    // Keep the goal list in sync so Profile and the switcher agree.
    const goals = [...user.goals];
    if (!goals.some((g) => g.type === activeGoal)) {
      goals.push({ id: randomUUID(), type: activeGoal, title: GOAL_TITLES[activeGoal], progress: 0, paused: false });
    }
    patch.goals = goals.map((g) => ({ ...g, paused: g.type === activeGoal ? false : g.paused }));
  }
  res.json(await store.upsertUser({ ...user, ...patch }));
});

app.post('/api/onboarding', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const body = req.body || {};
  if (body.dailyMinutes !== undefined && !Number.isFinite(Number(body.dailyMinutes))) {
    return res.status(400).json({ error: 'dailyMinutes must be a finite number.' });
  }
  const updated = await store.upsertUser({
    ...user,
    name: body.name || user.name,
    handle: user.handle || profileHandle(body.name || user.name, user.id),
    bio: user.bio || '',
    skillLevel: body.skillLevel || user.skillLevel,
    dailyMinutes: Number(body.dailyMinutes || user.dailyMinutes),
    targetDate: body.targetDate || null,
    avatar: body.avatar || user.avatar,
    goals: [{ id: randomUUID(), type: catalogs[String(body.goal || '') as keyof typeof catalogs] ? String(body.goal) : 'gate-cs', title: body.goalTitle || 'Clear GATE CS', progress: 0, paused: false }],
    activeGoal: catalogs[String(body.goal || 'gate-cs') as keyof typeof catalogs] ? String(body.goal) : 'gate-cs',
    updatedAt: now(),
  });
  void logActivity(user.id, 'onboarding', {});
  res.status(201).json(updated);
});

app.get('/api/goals', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (user) res.json(user.goals);
});

const GOAL_TITLES: Record<string, string> = {
  'gate-cs': 'Clear GATE CS', 'web-dev': 'Become job-ready full-stack', 'ai-ml': 'Ship real AI systems', other: 'Custom goal',
};

app.post('/api/goals', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const type = String(req.body?.type || '');
  if (!['gate-cs', 'web-dev', 'ai-ml', 'other'].includes(type)) {
    return res.status(400).json({ error: 'Unknown goal type' });
  }
  const goal = { id: randomUUID(), type, title: String(req.body?.title || GOAL_TITLES[type]), progress: 0, paused: false };
  await store.upsertUser({ ...user, goals: [...user.goals, goal], updatedAt: now() });
  res.status(201).json(goal);
});

app.patch('/api/goals/:id', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const id = param(req.params.id);
  const goals = user.goals.map((g) => {
    if (String(g.id) !== id) return g;
    const next = { ...g };
    if (typeof req.body?.title === 'string' && req.body.title.trim()) next.title = req.body.title.trim().slice(0, 120);
    if (Number.isFinite(Number(req.body?.progress))) next.progress = Math.max(0, Math.min(100, Number(req.body.progress)));
    if (typeof req.body?.paused === 'boolean') next.paused = req.body.paused;
    return next;
  });
  if (!user.goals.some((g) => String(g.id) === id)) return res.status(404).json({ error: 'Goal not found' });
  const updated = await store.upsertUser({ ...user, goals, updatedAt: now() });
  res.json(updated.goals.find((g) => String(g.id) === id));
});

app.delete('/api/goals/:id', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  await store.upsertUser({ ...user, goals: user.goals.filter((g) => String(g.id) !== param(req.params.id)), updatedAt: now() });
  res.status(204).end();
});

// --------------------------------------- curriculum, quiz, agents, videos

app.get('/api/curriculum/:goal', (req: Request, res: Response) => {
  const goal = String(req.params.goal);
  const topics = getCatalog(goal);
  if (!topics.length) return res.status(404).json({ error: 'Unknown curriculum' });
  const labels: Record<string, string> = {
    'gate-cs': 'GATE CSE Complete Preparation',
    'web-dev': 'Full-stack Engineering Universe',
    'ai-ml': 'AI / ML Engineering Universe',
  };
  res.json({ template: labels[goal] || goal, goal, counts: catalogCounts, topics });
});

app.get('/api/quiz/catalog', (req: Request, res: Response) => {
  const course = String(req.query.course || 'gate-cs');
  const source = String(req.query.source || (course === 'gate-cs' ? 'gate-pyq' : 'practice'));
  const subject = String(req.query.subject || 'all');
  const topic = String(req.query.topic || 'all');
  const year = String(req.query.year || 'all');
  const difficulty = String(req.query.difficulty || 'all');
  const questions = filterQuestions({ course, source, subject, topic, year, difficulty });
  const scoped = QUESTION_BANK.filter((item) => item.course === course && (source === 'all' || item.source === source));
  res.json({
    course, source, questions: stripAnswers(questions),
    filters: {
      subjects: [...new Set(scoped.map((item) => item.subject))].sort(),
      topics: [...new Set(scoped.filter((item) => subject === 'all' || item.subject === subject).map((item) => item.topic))].sort(),
      years: [...new Set(scoped.map((item) => item.year))].sort((a, b) => b - a),
      difficulties: ['easy', 'medium', 'hard'],
    },
    available: questions.length > 0,
  });
});

/**
 * Stateless bank grading for guests (audit M2): catalog/adaptive no longer
 * ship answers, so a guest skirmish grades here instead of locally. Signed-in
 * learners use POST /api/practice/attempts (persisted); this endpoint never
 * stores anything and only reveals the key after the caller commits to an
 * answer for a known bank question.
 */
app.post('/api/quiz/grade', async (req: Request, res: Response) => {
  const phase3Body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
  if (!phase3Body.questionId && (
    phase3Body.sessionComplete === true
    || phase3Body.activity === 'surge'
    || phase3Body.activity === 'concept_check'
    || (typeof phase3Body.conceptId === 'string' && phase3Body.conceptId.length > 0)
  )) {
    const user = await optionalUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    const activity = String(phase3Body.activity || (phase3Body.conceptId ? 'concept_check' : 'surge'));
    const tz = resolveTzOffsetMinutes(phase3Body.tzOffsetMinutes);
    if (activity === 'concept_check') {
      const result = await recordConceptCheck(store, user.id, {
        sessionId: typeof phase3Body.sessionId === 'string' ? phase3Body.sessionId : undefined,
        ref: typeof phase3Body.ref === 'string' ? phase3Body.ref : undefined,
        conceptId: String(phase3Body.conceptId || ''),
        answered: Number(phase3Body.answered ?? phase3Body.total),
        correct: Number(phase3Body.correct),
        firstTryClean: phase3Body.firstTryClean === true || phase3Body.cleanSweep === true,
        elapsedMs: Number(phase3Body.elapsedMs ?? phase3Body.ms ?? 0),
        tzOffsetMinutes: tz,
      });
      return res.json({ ok: true, ...result });
    }
    const result = await recordSurgeRun(store, user.id, {
      sessionId: typeof phase3Body.sessionId === 'string' ? phase3Body.sessionId : undefined,
      ref: typeof phase3Body.ref === 'string' ? phase3Body.ref : undefined,
      answered: Number(phase3Body.answered ?? phase3Body.total),
      correct: Number(phase3Body.correct),
      elapsedMs: Number(phase3Body.elapsedMs ?? phase3Body.ms ?? 0),
      speedBonus: phase3Body.speedBonus !== undefined ? Boolean(phase3Body.speedBonus) : undefined,
      tzOffsetMinutes: tz,
    });
    return res.json({ ok: true, ...result });
  }
  const questionId = String(req.body?.questionId || '');
  const canonical = questionById(questionId);
  if (!canonical) return res.status(404).json({ error: 'Unknown question' });
  // Item 10/N2: this endpoint reveals the answer key, so a committed selection
  // is mandatory. MCQ: exactly one of selectedIndex (int 0..3) XOR non-empty
  // selectedAnswer. MSQ: non-empty unique selectedIndices (ints 0..3), graded
  // by exact set equality. Optional confidence ('guess' | 'sure') turns a
  // confident miss into a blindSpot. Ambiguous/out-of-range input is a 400
  // and NEVER leaks correctIndex/correctIndices/correctAnswer.
  // Rate-limited (90/min/ip+user wallet bucket) so Surge never 429s mid-run
  // while keys still cannot be harvested by enumeration.
  const graded = gradeBankQuestion(canonical, {
    selectedIndex: req.body?.selectedIndex,
    selectedIndices: req.body?.selectedIndices,
    selectedAnswer: req.body?.selectedAnswer,
    confidence: req.body?.confidence,
  }, answersMatch);
  if (!graded.ok) return res.status(400).json({ error: graded.error, code: graded.code });
  const msq = isMsq(canonical);
  res.json({
    questionId,
    kind: msq ? 'msq' : 'mcq',
    correct: graded.correct,
    correctIndex: graded.correctIndex,
    ...(msq ? { correctIndices: graded.correctIndices } : {}),
    correctAnswer: graded.correctAnswer,
    explanation: graded.explanation,
    ...(graded.distractorNote ? { distractorNote: graded.distractorNote } : {}),
    blindSpot: graded.blindSpot,
    ...(graded.confidence ? { confidence: graded.confidence } : {}),
  });
});

app.get('/api/recommendations/videos', (req: Request, res: Response) => {
  const topicId = String(req.query.topicId || '');
  const topic = getTopic(topicId);
  if (!topic) return res.status(404).json({ error: 'Unknown topic' });
  const title = topic.title;
  const q = (text: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(text)}`;
  // Honest attribution (item 14): these are YouTube SEARCH links, not vouched
  // videos from named publishers — say so instead of fabricating attribution.
  const recs: Array<{ title: string; publisher: string; kind: string; url: string }> = [
    { title: `${title} — full course`, publisher: 'YouTube search', kind: 'Course', url: q(`${title} full course`) },
    { title: `${title} — worked examples and traps`, publisher: 'YouTube search', kind: 'Worked examples', url: q(`${title} explained examples`) },
    { title: `${title} — previous-year questions, solved`, publisher: 'YouTube search', kind: 'Exam practice', url: q(`${title} GATE PYQ solved`) },
  ];
  res.json({
    topicId, topic: title, recommendations: recs,
    note: 'Search links only — results vary and no specific video is endorsed or verified.',
  });
});

// ------------------------------------------------------------ in-app reader
// The Reading Room opens publisher articles inside the app. Extraction is
// read-only and public, but the URL is still untrusted input and is guarded
// against SSRF inside readArticle().
const readerDeps = {
  cacheGet: async (key: string) => {
    const entry = await store.getReaderCache(key).catch(() => null);
    if (!entry || new Date(entry.expiresAt).getTime() <= Date.now()) return null;
    return { article: entry.article as any };
  },
  cacheSet: async (key: string, url: string, article: any, expiresAt: string) => {
    // Item 8d: partial/non-extracted tiers stay memory-only — persisting a
    // thin extraction to Mongo for a week would poison later reads.
    if (!article?.extracted || article?.sourceTier === 'partial') return;
    await store.saveReaderCache({ key, url, article, fetchedAt: article.fetchedAt, expiresAt });
  },
  runtimeUrl: runtime,
};

app.get('/api/reader', async (req: Request, res: Response) => {
  const url = String(req.query.url || '').trim();
  if (!url) return res.status(400).json({ error: 'A reading URL is required.' });
  try {
    const article = await readArticle(url, readerDeps);
    res.set('Cache-Control', 'private, max-age=1800');
    res.json(article);
  } catch (error: any) {
    res.status(422).json({ error: error?.message || 'The in-app reader could not open that page.' });
  }
});

/** SSRF-safe image proxy for Reading Room articles (registered images only). */
app.get('/api/reader/image', async (req: Request, res: Response) => {
  const url = String(req.query.url || '').trim();
  if (!url) return res.status(400).json({ error: 'An image URL is required.' });
  try {
    const { buffer, contentType } = await fetchReaderImage(url);
    res.set('Content-Type', contentType);
    // Proxied bytes are publisher-controlled (audit M7-part): never let the
    // browser sniff them into HTML/script context. SVG keeps rendering in
    // <img> (Content-Disposition only affects top-level navigations) but is
    // forced to download if navigated to directly, plus the sandbox CSP.
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Content-Security-Policy', "default-src 'none'; sandbox");
    if (contentType === 'image/svg+xml') res.set('Content-Disposition', 'attachment');
    res.set('Cache-Control', 'private, max-age=86400');
    res.set('Content-Length', String(buffer.byteLength));
    res.send(buffer);
  } catch (error: any) {
    res.status(422).json({ error: error?.message || 'That image could not be loaded.' });
  }
});


/**
 * Canonical key for reading state: the reader PUTs state under the final
 * (post-redirect) URL but GETs it under the originally requested one, so
 * scheme/www/trailing-slash variants must collapse to one key.
 */
function readingStateKey(rawUrl: string): string {
  return canonicalReaderUrl(rawUrl);
}

/** Reading state: scroll position, highlights/notes, and saved flag per learner+URL. */
app.get('/api/reader/state', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const url = String(req.query.url || '').trim();
  if (!url || url.length > 2000) return res.status(400).json({ error: 'A reading URL is required.' });
  const key = readingStateKey(url);
  const state = await store.getReadingState(user.id, key);
  res.json(state || { ownerId: user.id, url: key, scrollPct: 0, highlights: [], saved: false, updatedAt: null });
});

app.put('/api/reader/state', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const url = String(req.body?.url || '').trim();
  if (!url || url.length > 2000) return res.status(400).json({ error: 'A reading URL is required.' });
  const key = readingStateKey(url);
  const current = await store.getReadingState(user.id, key);
  const scrollPct = req.body?.scrollPct === undefined
    ? (current?.scrollPct ?? 0)
    : Math.max(0, Math.min(1, Number(req.body.scrollPct) || 0));
  let highlights = current?.highlights || [];
  if (req.body?.highlights !== undefined) {
    if (!Array.isArray(req.body.highlights) || req.body.highlights.length > 100) {
      return res.status(400).json({ error: 'Highlights must be a list of at most 100 entries.' });
    }
    highlights = req.body.highlights.map((h: any, i: number) => ({
      id: String(h?.id || `${Date.now()}-${i}`).slice(0, 80),
      text: String(h?.text || '').slice(0, 500),
      ...(String(h?.note || '').trim() ? { note: String(h.note).slice(0, 1000) } : {}),
      createdAt: String(h?.createdAt || now()),
    })).filter((h: any) => h.text);
  }
  const saved = typeof req.body?.saved === 'boolean' ? req.body.saved : Boolean(current?.saved);
  const state = await store.saveReadingState({ ownerId: user.id, url: key, scrollPct, highlights, saved, updatedAt: now() });
  res.json(state);
});

/** Select-to-Learn → mint an FSRS card from a highlighted passage. */
app.post('/api/reader/cards', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const passage = String(req.body?.passage || '').replace(/\s+/g, ' ').trim().slice(0, 500);
  if (passage.length < 12) return res.status(400).json({ error: 'Highlight a longer passage first.' });
  let topicId = String(req.body?.topicId || '');
  if (topicId && !getTopic(topicId)) return res.status(400).json({ error: 'Unknown topic' });
  if (!topicId) {
    const url = String(req.body?.url || '');
    const goal = goalFor(user);
    const resource = resourcesFor(goal).resources.find((r) => url && readingStateKey(r.url) === readingStateKey(url));
    const module = resource?.modules[0];
    topicId = getCatalog(goal).find((t) => t.module === module)?.id || getCatalog(goal)[0]?.id || '';
  }
  if (!topicId) return res.status(400).json({ error: 'Could not place that passage on the syllabus.' });
  const { review, created } = await mintFlashcard(store, user.id, {
    cardKey: `${topicId}:reading:${passage.slice(0, 120)}`,
    topicId,
    question: String(req.body?.question || `Recall from your reading: ${passage.slice(0, 220)}`).slice(0, 400),
    answer: String(req.body?.answer || passage.slice(0, 400)).slice(0, 500),
  });
  res.status(created ? 201 : 200).json({ review, created });
});

// ------------------------------------------------- topic jobs + SSE stream

app.get('/api/jobs/:id', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const job = await store.getJob(param(req.params.id));
  if (!job || job.ownerId !== user.id) return res.status(404).json({ error: 'Job not found' });
  const age = Date.now() - new Date(job.updatedAt || job.createdAt).getTime();
  if (['queued', 'running', 'dispatching'].includes(job.status) && age > staleJobRecoveryMs) {
    // Item 4: claim-before-dispatch — concurrent stale GETs race the
    // conditional claim and only the winner re-dispatches (no double-run).
    void reclaimStaleJob(job.id, job.topicId);
  }
  res.json(stripJobAnswers(job));
});

app.get('/api/jobs/:id/events', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const job = await store.getJob(param(req.params.id));
  if (!job || job.ownerId !== user.id) return res.status(404).end();
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  // Keep job progress streaming through proxies while a model is composing a
  // response. The browser already consumes this as an EventSource stream.
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();
  res.write(`data: ${JSON.stringify(stripJobAnswers(job))}\n\n`);
  const heartbeat = setInterval(() => res.write(': keep-alive\n\n'), 15_000);
  const unsubscribe = await store.subscribe(param(req.params.id), (event) => res.write(`data: ${JSON.stringify(stripJobAnswers(event))}\n\n`));
  req.on('close', () => {
    clearInterval(heartbeat);
    void unsubscribe();
  });
});

app.post('/api/jobs', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const topicId = req.body?.topicId || 'algo-complexity';
  if (!getTopic(topicId)) return res.status(400).json({ error: 'Unknown topic' });
  const intent = resolveGenerationIntent(req.body?.generationMode ?? req.body?.generation_mode, req.body?.depth);
  if (!intent) {
    return res.status(400).json({
      error: 'Unsupported generation mode or depth.',
      code: 'BAD_GENERATION_MODE',
      supported: { generationModes: [...GENERATION_MODES], legacyDepths: ['eli5', 'standard', 'deep'] },
    });
  }
  const rawLevel = req.body?.readingLevel ?? req.body?.reading_level;
  if (rawLevel !== undefined && rawLevel !== null && rawLevel !== '' && !isReadingLevel(rawLevel)) {
    return res.status(400).json({ error: 'Unsupported reading level.', code: 'BAD_READING_LEVEL', supported: [...READING_LEVELS] });
  }
  // The product explains everything beginner-first; a learner's self-rated
  // skill level never silently hardens the chapter. Explicit legacy values
  // are still honoured for older clients.
  const readingLevel: ReadingLevel = isReadingLevel(rawLevel) ? rawLevel : 'beginner';
  const depth = intent.depth;
  // The authored chapter is the coverage contract: persist the manifest with
  // the job so dispatch, resume and the UI all see the same scope. The source
  // edition is whatever is active now (authored baseline or a generated
  // edition), so a regeneration is versioned as a child of what the learner read.
  const activeEdition = await store.getActiveEdition(user.id, topicId).catch(() => null);
  const sourceEditionId = activeEdition?.id || baselineEditionId(topicId);
  const manifest = authoredManifestFor(topicId, intent.mode, readingLevel);
  if (manifest) {
    manifest.sourceEditionId = sourceEditionId;
    manifest.source_edition_id = sourceEditionId;
  }
  // Regeneration is first-class: the job remembers it is replacing an existing
  // kit, so a later offline failure keeps the saved kit instead of silently
  // overwriting it with another local placeholder.
  const regenerate = Boolean(req.body?.regenerate);
  // Item 4: Idempotency-Key (header or body) dedupes per owner — a replay
  // returns the original job instead of spawning a second generation.
  const rawIdemKey = req.headers['idempotency-key'] || req.body?.idempotencyKey;
  const idempotencyKey = rawIdemKey === undefined || rawIdemKey === null || rawIdemKey === '' ? undefined : String(rawIdemKey);
  if (idempotencyKey !== undefined && (idempotencyKey.length > 128 || /\s/.test(idempotencyKey))) {
    return res.status(400).json({ error: 'Invalid Idempotency-Key.', code: 'BAD_IDEMPOTENCY_KEY' });
  }
  if (idempotencyKey) {
    const prior = await store.findJobByIdempotency(user.id, idempotencyKey).catch(() => null);
    if (prior) return res.status(202).json(stripJobAnswers(prior));
  }
  const existing = await store.getContent(user.id, topicId);
  const id = randomUUID();
  const job = {
    id, ownerId: user.id, topicId, depth,
    generationMode: intent.mode, generation_mode: intent.mode,
    readingLevel, reading_level: readingLevel,
    manifest: manifest || null,
    sourceEditionId, source_edition_id: sourceEditionId,
    regenerate, idempotencyKey, hadContent: Boolean(existing),
    status: 'queued', stage: 'Companion',
    message: regenerate ? 'The team is re-researching this topic…' : 'Queued for the learning team',
    package: null, createdAt: now(), updatedAt: now(),
  };
  try {
    await store.saveJob(job);
  } catch (error: any) {
    // M3: lost the concurrent-create race on the (ownerId, idempotencyKey)
    // unique index — re-read the winner and return it (200) instead of 500.
    if (error?.code === 11000 && idempotencyKey) {
      const winner = await store.findJobByIdempotency(user.id, idempotencyKey).catch(() => null);
      if (winner) return res.status(200).json(stripJobAnswers(winner));
    }
    throw error;
  }
  metrics.jobsCreated += 1;
  res.status(202).json(stripJobAnswers(job));
  void startJobDispatch(id, topicId, depth);
});

app.get('/api/content/:jobId', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const job = await store.getJob(param(req.params.jobId));
  if (!job || job.ownerId !== user.id || !job.package) return res.status(404).json({ error: 'Verified package is not ready' });
  res.json(stripPackQuizAnswers(job.package));
});

const QUIZ_ANSWER_KEYS = new Set(['answer', 'explanation', 'correctIndex', 'correctAnswer', 'solution']);

/** Strip answer-like fields from one quiz/exam item (shallow clone). */
function stripAnswerFields(item: any): any {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(item)) {
    if (!QUIZ_ANSWER_KEYS.has(k)) out[k] = v;
  }
  return out;
}

/**
 * Pre-attempt delivery must not carry quiz keys (item 8a + H1): strip
 * answer/explanation/correctIndex/solution from quiz items at ANY depth of
 * the pack (runtime packs nest quiz items with integer `answer`), from
 * structured `examSection` items, and the full-solution text embedded in
 * authored `notes.sections` exam-practice bodies (L9 — the authored pack
 * keeps its stored shape; only delivery is stripped). Reveal happens only
 * through grade/attempt verdicts. Always returns a deep clone — the stored
 * pack is never mutated.
 */
export function stripPackQuizAnswers(pack: any): any {
  if (!pack || typeof pack !== 'object') return pack;
  const clone = structuredClone(pack);
  const walk = (value: any, keyHint?: string): any => {
    if (Array.isArray(value)) {
      if (keyHint === 'quiz' || keyHint === 'examSection') return value.map((item) => stripAnswerFields(item));
      return value.map((item) => walk(item, keyHint));
    }
    if (!value || typeof value !== 'object') return value;
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === 'quiz' && Array.isArray(v)) {
        out[k] = v.map((item) => stripAnswerFields(item));
      } else if (k === 'examSection' && Array.isArray(v)) {
        out[k] = v.map((item) => stripAnswerFields(item));
      } else if (k === 'sections' && Array.isArray(v)) {
        out[k] = v.map((section: any) => {
          if (!section || typeof section !== 'object') return section;
          const cleaned = stripAnswerFields(section);
          if (typeof cleaned.body === 'string' && /exam practice/i.test(String(cleaned.heading || ''))) {
            cleaned.body = cleaned.body.replace(/\*\*Full solution\.\*\*[\s\S]*?(?=\n\n### |\n### |$)/g, '').trim();
          }
          return cleaned;
        });
      } else {
        out[k] = walk(v, k);
      }
    }
    return out;
  };
  return walk(clone);
}

/** H1: every job serialization (GET /api/jobs/:id, SSE frames, POST replay)
 *  goes through here so the embedded package can never leak quiz keys. */
export function stripJobAnswers(job: any): any {
  if (!job || typeof job !== 'object') return job;
  const clone = structuredClone(job);
  if (clone.package) clone.package = stripPackQuizAnswers(clone.package);
  else if (Array.isArray(clone.quiz)) return stripPackQuizAnswers(clone);
  return clone;
}

// ------------------------------------ learning content, progress, practice

app.get('/api/learning/content', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (user) {
    const rows = (await store.listContent(user.id)).map((row: any) => {
      const pack = row?.package ?? row;
      const stripped = stripPackQuizAnswers(pack);
      return pack === row ? stripped : { ...row, package: stripped };
    });
    res.json({ content: rows, progress: await store.listProgress(user.id) });
  }
});

app.get('/api/learning/content/:topicId', async (req: Request, res: Response) => {
  const user = await userFor(req);
  const topic = getTopic(param(req.params.topicId));
  // Reverse-trial guest access: anyone can read the curated baseline kit for a
  // topic — instant, ₹0, and 100% verified. It is never persisted and carries
  // no user data. Authenticated learners get their saved AI-enriched kit.
  if (!user) {
    if (!topic) return res.status(404).json({ error: 'Unknown topic' });
    const pack = buildLocalPack(topic.id, topic, 'standard');
    return res.json(stripPackQuizAnswers({ ...pack, guest: true }));
  }
  const topicId = param(req.params.topicId);
  const activeEdition = await store.getActiveEdition(user.id, topicId).catch(() => null);
  if (activeEdition) return res.json(stripPackQuizAnswers(activeEdition.package));
  const content = await store.getContent(user.id, topicId);
  if (content) return res.json(stripPackQuizAnswers(content.package));
  // Local-first for signed-in learners too: the authored chapter is the
  // primary reading experience, not a failure state. AI generation is an
  // optional upgrade that replaces this pack once it is saved.
  if (topic) return res.json(stripPackQuizAnswers({ ...buildLocalPack(topic.id, topic, 'standard'), local: true }));
  return res.status(404).json({ error: 'No saved learning package' });
});

/**
 * Planned-scope preview (audit P0/P1): the manifest the chosen mode/level
 * would produce BEFORE spending a model call. Public: it is curriculum data.
 */
app.get('/api/learning/plan', (req: Request, res: Response) => {
  const topicId = String(req.query.topicId || req.query.topic_id || '');
  if (!getTopic(topicId)) return res.status(400).json({ error: 'Unknown topic' });
  const rawMode = req.query.generationMode ?? req.query.generation_mode;
  const rawLevel = req.query.readingLevel ?? req.query.reading_level;
  if (rawMode !== undefined && rawMode !== '' && !isGenerationMode(rawMode)) {
    return res.status(400).json({ error: 'Unsupported generation mode.', code: 'BAD_GENERATION_MODE', supported: [...GENERATION_MODES] });
  }
  if (rawLevel !== undefined && rawLevel !== '' && !isReadingLevel(rawLevel)) {
    return res.status(400).json({ error: 'Unsupported reading level.', code: 'BAD_READING_LEVEL', supported: [...READING_LEVELS] });
  }
  const generationMode: GenerationMode = isGenerationMode(rawMode) ? rawMode : DEFAULT_GENERATION_MODE;
  const readingLevel: ReadingLevel = isReadingLevel(rawLevel) ? rawLevel : 'beginner';
  const manifest = authoredManifestFor(topicId, generationMode, readingLevel);
  res.json({
    topicId, generationMode, readingLevel,
    available: Boolean(manifest), manifest: manifest || null,
    label: manifest?.label || null, summary: Boolean(manifest?.summary),
    sectionCount: manifest?.sections?.length || 0,
    wordFloor: manifest?.wordFloor ?? null,
    wordBudget: manifest?.wordBudget ?? null,
  });
});

// ------------------------------------------- chapter editions (audit P1/P4)

/** Light history rows: metadata only, never the full chapter bodies. */
function editionSummary(edition: any, activeId?: string | null) {
  const pack = edition.package || {};
  const sections = Array.isArray(pack.notes?.sections) ? pack.notes.sections : [];
  const countedWords = sections.reduce((sum: number, section: any) => sum + String(section?.body || '').trim().split(/\s+/).filter(Boolean).length, 0);
  return {
    id: edition.id, editionId: edition.id, version: edition.version, kind: edition.kind,
    parentEditionId: edition.parentEditionId ?? null,
    generationMode: edition.generationMode, readingLevel: edition.readingLevel,
    model: edition.model, promptVersion: edition.promptVersion,
    quality: edition.quality || {},
    createdAt: edition.createdAt,
    active: edition.id === activeId,
    wordCount: Number(pack.wordCount ?? pack.word_count ?? 0) || countedWords || undefined,
    sectionCount: sections.length || undefined,
    verificationStatus: pack.verification?.status,
  };
}

app.get('/api/learning/editions/:topicId', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const topicId = param(req.params.topicId);
  const editions = await store.listEditions(user.id, topicId);
  const active = await store.getActiveEdition(user.id, topicId).catch(() => null);
  res.json({ topicId, activeEditionId: active?.id || null, editions: editions.map((edition) => editionSummary(edition, active?.id)) });
});

app.get('/api/learning/editions/:topicId/compare', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const topicId = param(req.params.topicId);
  const [from, to] = await Promise.all([
    store.getEdition(user.id, param(req.query.from as string | string[] | undefined)),
    store.getEdition(user.id, param(req.query.to as string | string[] | undefined)),
  ]);
  if (!from || !to || from.topicId !== topicId || to.topicId !== topicId) {
    return res.status(404).json({ error: 'Edition not found' });
  }
  const sectionsOf = (edition: any) => (edition.package?.notes?.sections || []).map((section: any) => ({
    id: String(section.sectionId || section.heading || ''),
    heading: String(section.heading || ''),
    words: String(section.body || '').trim().split(/\s+/).filter(Boolean).length,
  }));
  const before = sectionsOf(from);
  const after = sectionsOf(to);
  const beforeById = new Map(before.map((section: any) => [section.id, section]));
  const afterById = new Map(after.map((section: any) => [section.id, section]));
  res.json({
    topicId,
    from: editionSummary(from), to: editionSummary(to),
    sections: {
      added: after.filter((section: any) => !beforeById.has(section.id)),
      removed: before.filter((section: any) => !afterById.has(section.id)),
      changed: after.filter((section: any) => beforeById.has(section.id) && (beforeById.get(section.id) as any).words !== section.words),
      unchanged: after.filter((section: any) => beforeById.has(section.id) && (beforeById.get(section.id) as any).words === section.words).length,
    },
    words: {
      from: Number(from.package?.wordCount ?? from.package?.word_count ?? 0) || before.reduce((sum: number, section: any) => sum + section.words, 0),
      to: Number(to.package?.wordCount ?? to.package?.word_count ?? 0) || after.reduce((sum: number, section: any) => sum + section.words, 0),
    },
  });
});

app.get('/api/learning/editions/:topicId/:editionId', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const edition = await store.getEdition(user.id, param(req.params.editionId));
  if (!edition || edition.topicId !== param(req.params.topicId)) return res.status(404).json({ error: 'Edition not found' });
  res.json(stripPackQuizAnswers({ ...edition, package: edition.package }));
});

app.post('/api/learning/editions/:topicId/:editionId/activate', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const topicId = param(req.params.topicId);
  const activated = await store.activateEdition(user.id, topicId, param(req.params.editionId));
  if (!activated) return res.status(404).json({ error: 'Edition not found' });
  // Keep the legacy active projection in step with the pointer.
  await store.saveContent({
    id: activated.id, ownerId: user.id, topicId,
    editionId: activated.id, package: activated.package, savedAt: now(), updatedAt: now(),
  });
  res.json({ activeEditionId: activated.id, edition: editionSummary(activated, activated.id) });
});

app.post('/api/learning/progress', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const topicId = String(req.body?.topicId || '');
  if (!getTopic(topicId)) return res.status(400).json({ error: 'Unknown topic' });
  // Marking a topic complete must never erase the practice history behind it:
  // fields the caller omits keep their stored value.
  const current = await store.getProgress(user.id, topicId);
  // Counters are numbers or they are rejected (audit M2): Number('x') is NaN
  // and must never be persisted as progress.
  for (const field of ['solvedQuestions', 'reviewedFlashcards'] as const) {
    if (req.body?.[field] !== undefined && !Number.isFinite(Number(req.body[field]))) {
      return res.status(400).json({ error: `${field} must be a finite number.` });
    }
  }
  const wasCompleted = Boolean(current?.completed);
  const progress = await store.saveProgress({
    id: `${user.id}:${topicId}`, ownerId: user.id, topicId,
    completed: req.body?.completed !== undefined ? Boolean(req.body.completed) : Boolean(current?.completed),
    solvedQuestions: Math.trunc(Number(req.body?.solvedQuestions ?? current?.solvedQuestions ?? 0)) || 0,
    reviewedFlashcards: Math.trunc(Number(req.body?.reviewedFlashcards ?? current?.reviewedFlashcards ?? 0)) || 0,
    attempts: current?.attempts || [],
    updatedAt: now(),
  });
  if (progress.completed && !wasCompleted) {
    void awardXp(user.id, 40, { dedupeKey: `xp:lesson:${user.id}:${topicId}`, kind: 'lesson', extra: { topicId } });
  }
  res.json(progress);
});

app.post('/api/practice/attempts', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const phase3Body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
  if ((phase3Body.sessionComplete === true || phase3Body.activitySession === true) && !phase3Body.questionId) {
    const activity = String(phase3Body.activity || 'practice');
    const tz = resolveTzOffsetMinutes(phase3Body.tzOffsetMinutes);
    const base = {
      sessionId: typeof phase3Body.sessionId === 'string' ? phase3Body.sessionId : undefined,
      ref: typeof phase3Body.ref === 'string' ? phase3Body.ref : undefined,
      tzOffsetMinutes: tz,
    };
    if (activity === 'concept_check') {
      const result = await recordConceptCheck(store, user.id, {
        ...base,
        conceptId: String(phase3Body.conceptId || ''),
        answered: Number(phase3Body.answered ?? phase3Body.total),
        correct: Number(phase3Body.correct),
        firstTryClean: phase3Body.firstTryClean === true || phase3Body.cleanSweep === true,
        elapsedMs: Number(phase3Body.elapsedMs ?? phase3Body.ms ?? 0),
      });
      return res.json({ ok: true, ...result });
    }
    if (activity === 'surge') {
      const result = await recordSurgeRun(store, user.id, {
        ...base,
        answered: Number(phase3Body.answered ?? phase3Body.total),
        correct: Number(phase3Body.correct),
        elapsedMs: Number(phase3Body.elapsedMs ?? phase3Body.ms ?? 0),
        speedBonus: phase3Body.speedBonus !== undefined ? Boolean(phase3Body.speedBonus) : undefined,
      });
      return res.json({ ok: true, ...result });
    }
    const result = await recordPracticeSession(store, user.id, {
      ...base,
      answered: Number(phase3Body.answered ?? phase3Body.total),
      correct: Number(phase3Body.correct),
      elapsedMs: Number(phase3Body.elapsedMs ?? phase3Body.ms ?? 0),
      medianMs: phase3Body.medianMs !== undefined ? Number(phase3Body.medianMs) : undefined,
      answers: Array.isArray(phase3Body.answers) ? phase3Body.answers : undefined,
    });
    return res.json({ ok: true, ...result });
  }
  const topicId = String(req.body?.topicId || '');
  if (!getTopic(topicId)) return res.status(400).json({ error: 'Unknown topic' });
  if (req.body?.reviewedFlashcards !== undefined && !Number.isFinite(Number(req.body.reviewedFlashcards))) {
    return res.status(400).json({ error: 'reviewedFlashcards must be a finite number.' });
  }
  // Item 1/C1+C3: a questionId is mandatory — the old random-UUID fallback
  // let callers farm XP/mastery with invented ids. Unknown ids are rejected
  // for bank-scoped goals; ONLY an explicit source:'kit' attempt (lesson-kit
  // quizzes whose questions are not in the bank) may record unverified, and
  // it earns no XP, mastery, or streak credit (verified:false consumers).
  const questionId = typeof req.body?.questionId === 'string' ? req.body.questionId.trim() : '';
  if (!questionId) {
    return res.status(400).json({ error: 'questionId is required.', code: 'QUESTION_ID_REQUIRED' });
  }
  const isKit = req.body?.source === 'kit';
  const canonical = questionById(questionId);
  if (!canonical && !isKit) {
    return res.status(400).json({ error: 'Unknown question', code: 'UNKNOWN_QUESTION' });
  }
  const current = await store.getProgress(user.id, topicId);
  // Canonical correctness: for bank questions the server is the source of
  // truth — client-supplied correct/correctAnswer/solution are ignored.
  const verified = Boolean(canonical) && !isKit;
  const confidenceRaw = req.body?.confidence;
  if (confidenceRaw !== undefined && confidenceRaw !== null && confidenceRaw !== 'guess' && confidenceRaw !== 'sure') {
    return res.status(400).json({ error: "confidence must be 'guess' or 'sure'.", code: 'CONFIDENCE_INVALID' });
  }
  const confidence: 'guess' | 'sure' | null = confidenceRaw === 'guess' || confidenceRaw === 'sure' ? confidenceRaw : null;
  const genericSolution = {
    approach: 'Identify the governing concept and its invariant.',
    stepByStep: [
      'Restate the question and list the given facts.',
      'Name the concept or invariant that constrains the answer.',
      'Eliminate choices that contradict the definition or edge cases.',
      'Verify the remaining choice with a small example.',
    ],
    whyItWorks: String(req.body?.explanation || 'The selected answer follows from the definition and its stated constraints.'),
    commonMistake: 'Choosing a familiar-looking option without checking the assumptions.',
  };
  let selectedAnswer = String(req.body?.selectedAnswer || '');
  let correctAnswerText = canonical ? canonical.options[canonical.answer] : String(req.body?.correctAnswer || '');
  let isCorrect: boolean;
  let gradedMeta: Record<string, unknown> = {};
  let distractorNote: string | undefined;
  if (verified && canonical) {
    const graded = gradeBankQuestion(canonical, {
      selectedIndex: req.body?.selectedIndex,
      selectedIndices: req.body?.selectedIndices,
      selectedAnswer: req.body?.selectedAnswer,
      confidence: confidenceRaw,
    }, answersMatch);
    if (!graded.ok) return res.status(400).json({ error: graded.error, code: graded.code });
    selectedAnswer = graded.selectedText;
    correctAnswerText = graded.correctAnswer;
    isCorrect = graded.correct;
    distractorNote = graded.distractorNote;
    gradedMeta = {
      ...(isMsq(canonical) ? { kind: 'msq' as const, selectedIndices: graded.selectedIndices, correctIndices: graded.correctIndices } : {}),
      ...(graded.confidence ? { confidence: graded.confidence } : {}),
      blindSpot: graded.blindSpot,
      ...(graded.distractorNote ? { distractorNote: graded.distractorNote } : {}),
    };
  } else {
    const blindSpot = confidence === 'sure' && !(req.body?.correct !== undefined ? Boolean(req.body.correct) : (selectedAnswer !== '' && answersMatch(selectedAnswer, correctAnswerText)));
    isCorrect = req.body?.correct !== undefined ? Boolean(req.body.correct) : (selectedAnswer !== '' && answersMatch(selectedAnswer, correctAnswerText));
    gradedMeta = { ...(confidence ? { confidence } : {}), blindSpot };
  }
  const priorAttempts = current?.attempts || [];
  const priorSame = priorAttempts.find((item: any) => item.questionId === questionId);
  const solution = canonical
    ? {
      ...genericSolution,
      whyItWorks: canonical.explanation,
      commonMistake: distractorNote || genericSolution.commonMistake,
    }
    : (req.body?.solution || genericSolution);
  const attempt = {
    id: randomUUID(),
    questionId,
    subject: String(canonical?.subject || req.body?.subject || 'General'),
    topic: String(canonical?.topic || req.body?.topic || getTopic(topicId)?.title || topicId),
    question: String(canonical?.question || req.body?.question || ''),
    selectedAnswer,
    correctAnswer: correctAnswerText,
    correctIndex: canonical ? canonical.answer : null,
    correct: isCorrect,
    verified,
    source: isKit ? 'kit' : 'bank',
    attemptOrdinal: priorSame ? (Number(priorSame.attemptOrdinal) || 1) + 1 : 1,
    solution,
    ...gradedMeta,
    answeredAt: now(),
  };
  // One latest attempt per question (anti XP-farming), capped at the last
  // 500 per progress doc; a correct retry of a miss flags the comeback.
  if (attempt.correct && priorSame && !priorSame.correct) (attempt as any).repairedFromWrong = true;
  const attempts = [...priorAttempts.filter((item: any) => item.questionId !== attempt.questionId), attempt].slice(-500);
  const progress = await store.saveProgress({
    id: `${user.id}:${topicId}`, ownerId: user.id, topicId,
    completed: Boolean(req.body?.completed || current?.completed),
    solvedQuestions: attempts.length,
    reviewedFlashcards: Math.trunc(Number(req.body?.reviewedFlashcards ?? current?.reviewedFlashcards ?? 0)) || 0,
    attempts, updatedAt: now(),
  });
  metrics.attemptsLogged += 1;
  if (verified) {
    // Award the first-attempt XP once per question; a wrong->correct repair
    // awards only the delta over the effort XP already paid (no farming).
    const newXp = xpForAttempt(attempt.correct, difficultyOf(questionId));
    let award = 0;
    let dedupeKey = '';
    if (!priorSame) {
      award = newXp;
      dedupeKey = `xp:attempt:${user.id}:${questionId}`;
    } else if (!priorSame.correct && attempt.correct) {
      award = Math.max(0, newXp - xpForAttempt(false, difficultyOf(questionId)));
      dedupeKey = `xp:attempt-repair:${user.id}:${questionId}`;
    }
    if (award > 0) {
      void awardXp(user.id, award, { dedupeKey, kind: 'attempt', extra: { topicId, questionId, correct: attempt.correct } });
    }
  } else {
    // Kit/unverified: recorded for history, earns nothing (item 1).
    void logActivity(user.id, 'attempt', { topicId, questionId, correct: attempt.correct, verified: false, xp: 0 });
  }
  let proposedCard: ReturnType<typeof repairCardForMistake> | null = null;
  if (!attempt.correct) {
    await store.saveMistake({
      id: randomUUID(), ownerId: user.id, questionId: attempt.questionId, topicId,
      subject: attempt.subject, topic: attempt.topic, question: attempt.question,
      learnerAnswer: attempt.selectedAnswer, correctAnswer: attempt.correctAnswer,
      explanation: attempt.solution.whyItWorks, misconception: attempt.solution.commonMistake,
      ...(distractorNote ? { distractorNote } : {}),
      blindSpot: (attempt as any).blindSpot === true,
      ...((attempt as any).confidence ? { confidence: (attempt as any).confidence } : {}),
      createdAt: attempt.answeredAt,
    });
    proposedCard = repairCardForMistake({
      topicId, topic: attempt.topic, question: attempt.question,
      correctAnswer: attempt.correctAnswer, misconception: attempt.solution.commonMistake,
    });
    try {
      const goal = goalFor(user);
      const existing = await store.getLearnerProfile(user.id, goal);
      const base = existing || buildLearnerProfile({ user, goal, progress: [], mistakes: [], reviews: [], existing: null });
      await store.saveLearnerProfile({
        ...base,
        activeMisconceptions: upsertMisconception(base.activeMisconceptions, {
          topicId, concept: attempt.topic, misconception: attempt.solution.commonMistake, source: 'practice',
        }, attempt.answeredAt),
        updatedAt: now(),
      });
    } catch (error) {
      console.error({ kind: 'misconception_ledger_failed', ownerId: user.id, topicId, error: String((error as Error)?.message || error).slice(0, 300) });
    }
  } else if (attempt.correct) {
    const existingMistakes = await store.listMistakes(user.id).catch(() => [] as any[]);
    for (const mistake of existingMistakes.filter((m: any) => m.questionId === attempt.questionId)) {
      await store.deleteMistake(user.id, mistake.id).catch(() => {});
    }
  }
  let practiceEconomy: unknown = null;
  if (phase3Body.sessionComplete === true) {
    try {
      practiceEconomy = await recordPracticeSession(store, user.id, {
        sessionId: typeof phase3Body.sessionId === 'string' ? phase3Body.sessionId : undefined,
        ref: typeof phase3Body.ref === 'string' ? phase3Body.ref : undefined,
        answered: Number(phase3Body.answered ?? phase3Body.total ?? 0),
        correct: Number(phase3Body.correct ?? 0),
        elapsedMs: Number(phase3Body.elapsedMs ?? phase3Body.ms ?? 0),
        medianMs: phase3Body.medianMs !== undefined ? Number(phase3Body.medianMs) : undefined,
        answers: Array.isArray(phase3Body.answers) ? phase3Body.answers : undefined,
        tzOffsetMinutes: resolveTzOffsetMinutes(phase3Body.tzOffsetMinutes),
      });
    } catch (error) {
      console.error({ kind: 'practice_economy_failed', userId: user.id, error: String((error as Error)?.message || error).slice(0, 240) });
    }
  }
  res.status(201).json({
    attempt, progress, proposedCard, correct: attempt.correct, correctAnswer: attempt.correctAnswer,
    correctIndex: attempt.correctIndex, ...(canonical && isMsq(canonical) ? { correctIndices: (attempt as any).correctIndices } : {}),
    explanation: attempt.solution.whyItWorks, verified,
    distractorNote: (attempt as any).distractorNote, blindSpot: (attempt as any).blindSpot === true,
    confidence: (attempt as any).confidence ?? null,
    ...(practiceEconomy ? { economy: practiceEconomy } : {}),
  });
});

app.get('/api/practice/attempts', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (user) {
    const progress = await store.listProgress(user.id);
    res.json({ attempts: progress.flatMap((item: any) => item.attempts || []) });
  }
});

app.get('/api/practice/adaptive', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const course = goalFor(user, req.query.course ? String(req.query.course) : undefined);
  const subject = String(req.query.subject || 'all');
  const topic = String(req.query.topic || 'all');
  const attempts = (await store.listProgress(user.id)).flatMap((item: any) => item.attempts || []);
  // MSQ items are graded by the Arena Concept Check / grade oracle; the adaptive
  // endpoint and legacy single-answer sprints deal only single-choice items.
  let candidates = filterQuestions({ course, source: 'all', subject, topic }).filter((q) => q.kind !== 'msq');
  if (!candidates.length) return res.json({ question: null, reason: 'No questions match these filters.' });
  // Questions the learner just saw in this sitting are skipped so the next
  // best question is always a new one; the full pool returns when all are spent.
  const exclude = new Set(String(req.query.exclude || '').split(',').filter(Boolean));
  const fresh = candidates.filter((q: any) => !exclude.has(q.id));
  if (fresh.length) candidates = fresh;
  const stats = new Map<string, { wrong: number; seen: number; recent: number }>();
  for (const attempt of attempts) {
    const stat = stats.get(attempt.questionId) || { wrong: 0, seen: 0, recent: 0 };
    stat.seen += 1;
    if (!attempt.correct) stat.wrong += 1;
    stat.recent = Math.max(stat.recent, new Date(attempt.answeredAt || 0).getTime());
    stats.set(attempt.questionId, stat);
  }
  const ranked = adaptiveRank(candidates, stats, user.skillLevel);
  const top = ranked[0];
  const topStat = stats.get(top.id);
  res.json({
    question: stripAnswers([top])[0],
    strategy: topStat && topStat.wrong > 0 ? 'repair-repeated-mistake' : 'build-recall',
    attempts: attempts.length,
  });
});

app.get('/api/mistakes', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (user) res.json({ mistakes: await store.listMistakes(user.id) });
});

app.delete('/api/mistakes/:id', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (user) {
    await store.deleteMistake(user.id, param(req.params.id));
    res.status(204).end();
  }
});

app.post('/api/mistakes/:id/repair', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const mistake = (await store.listMistakes(user.id)).find((item: any) => item.id === param(req.params.id));
  if (!mistake) return res.status(404).json({ error: 'Mistake not found' });
  res.json({
    title: `Repair lesson: ${mistake.topic}`,
    steps: [
      `Recall the concept behind ${mistake.topic} without looking at the answer.`,
      `Compare your answer with the governing definition: ${mistake.misconception || 'identify the assumption that failed.'}`,
      'Solve one smaller example, then retry the original pattern.',
    ],
    questionId: mistake.questionId, topic: mistake.topic,
  });
});

const agentJobs = registerAgentJobRoutes(app, { store, requireUser, param, now });
registerAgentSpaceRoutes(app, { store, requireUser, param, now });
const agentSkills = registerAgentSkillRoutes(app, { store, requireUser, param, now });
registerHeartbeatRoutes(app, {
  store, requireUser, now,
  getSuggestionRepo: () => getSuggestionRepository().catch(() => null),
  getStalledBuilds: async (userId) => {
    try {
      const repo = await getCraftRepository();
      const active = await repo.listBuildProjects(userId, { status: 'active', limit: 20 });
      const cutoff = Date.now() - 72 * 3_600_000;
      return active.filter((b) => Date.parse(b.updatedAt) < cutoff).map((b) => ({ id: b.id, title: b.title, updatedAt: b.updatedAt }));
    } catch { return []; }
  },
});
registerGithubShipRoutes(app, {
  requireUser, param,
  getProject: async (userId, projectId) => {
    const repo = await getCraftRepository();
    const project = await repo.getBuildProject(userId, projectId);
    if (!project) return null;
    const commits = await repo.listBuildCommits(project.id, 200);
    return { project, commits };
  },
});
registerChatRoutes(app, {
  store, requireUser, param, runtime, now, runtimeFetch, actionSecret: sessionSecret, goalFor,
  getTaskRepo: () => (agentTasksDisabled() ? Promise.resolve(null) : getTaskRepository().catch(() => null)),
  skillHints: async (userId, message) => {
    const visible = await agentSkills.listVisible(userId).catch(() => []);
    return matchSkills(visible, message).map((s) => ({
      name: s.name, triggerPattern: s.triggerPattern, stepsMarkdown: s.stepsMarkdown.slice(0, 1200),
      verificationRule: s.verificationRule, requiredTools: s.requiredTools,
    }));
  },
  onTurnComplete: async ({ userId, sessionId, summary, stopped }) => {
    const job = agentJobs.create({ ownerId: userId, kind: 'chat_turn', sessionId });
    agentJobs.complete(job.id, stopped ? 'Reply stopped — ask your companion to continue.' : summary, { sessionId });
  },
});
registerTaskRoutes(app, { requireUser, param, now, getRepo: getTaskRepositoryForRoutes });
registerSuggestionRoutes(app, { requireUser, param, now, getRepo: getSuggestionRepository });
registerAgoraRoutes(app, { store, requireUser, optionalUser, param, now, goalFor });
registerArenaRoutes(app, { store, optionalUser });
registerDuelRoutes(app, { store, webOrigin: publicWebUrl, clientIp: resolveClientIp });
registerDuelClaimRoutes(app, { store, sessionSecret, optionalUser, requireUser, clientIp: resolveClientIp });
registerProfileRoutes(app, {
  store, requireUser, optionalUser, clientIp: resolveClientIp, publicWebUrl,
  getShippedBuilds: async (userId) => {
    try {
      const repo = await getCraftRepository();
      const completed = await repo.listBuildProjects(userId, { status: 'completed', limit: 12 });
      const shipped = completed.filter((b) => b.publishedToProfile);
      return Promise.all(shipped.map(async (b) => {
        const commits = await repo.listBuildCommits(b.id, 200).catch(() => []);
        const concepts = [...new Set((b.milestones || []).flatMap((m) => m.concepts || []))].slice(0, 12);
        return {
          id: b.id, title: b.title, pitch: b.pitch, runtime: b.runtime,
          totalCommits: b.totalCommits, checksPassedCount: b.checksPassedCount,
          concepts, mermaidDiagram: (b.mermaidDiagram || '').slice(0, 8000),
          githubRepoUrl: b.githubRepoUrl || null,
          filePaths: Object.keys(b.workingFiles || {}).slice(0, 200),
          completedAt: b.completedAt || b.updatedAt,
          commitCount: commits.length,
        };
      }));
    } catch { return []; }
  },
});
const discoveryService = registerDiscoveryRoutes(app, { store, requireUser, param, now, runtime });
const sourcesService = registerSourcesRoutes(app, { store, requireUser, param, now, runtime, discoveryService });
const sourcesRepoAccess = { repository: () => sourcesService.init() };
const spacesService = registerSpacesRoutes(app, { store, requireUser, param, now, runtime, serviceDeps: { discoveryService, sourcesService: sourcesRepoAccess } });
const missionsService = registerMissionsRoutes(app, { store, requireUser, param, now, runtime, serviceDeps: { discoveryService, sourcesService: sourcesRepoAccess, spacesService } });
registerCraftRoutes(app, {
  store,
  getRepo: getCraftRepository,
  getTaskRepo: () => (agentTasksDisabled() ? Promise.resolve(null) : getTaskRepository().catch(() => null)),
  getSuggestionRepo: () => getSuggestionRepository().catch(() => null),
  requireUser,
  optionalUser,
  param,
  now,
  runtime,
  runtimeFetch,
  onBuildCommit: async (user, input) => recordBuildCommit(store, user.id, {
    sessionId: input.sessionId,
    ref: `build:${input.sessionId}`,
    viewportWidth: input.viewportWidth,
    cleanFirstPush: input.cleanFirstPush,
    checksPassed: input.checksPassed,
    diffNonEmpty: input.diffNonEmpty,
    tzOffsetMinutes: resolveTzOffsetMinutes(input.tzOffsetMinutes),
  }),
  onArticleRead: async (user, input) => {
    const logged = await recordArticleRead(store, user.id, {
      itemId: input.itemId,
      title: input.title,
      tzOffsetMinutes: resolveTzOffsetMinutes(input.tzOffsetMinutes),
    });
    const synced = await grantEligibleUnlocks(store, user.id, 'earned');
    return { ...logged, unlocks: synced?.events || [], newUnlockedIds: synced?.newIds || [] };
  },
});

// ------------------------------------------- privacy lifecycle (audit M5)

/**
 * Bounded own-data export. Profile fields are allowlisted (never
 * passwordHash/tokens/providerSubject); mock payloads drop questions and
 * answers; chat attachments export metadata only (no imageDataUrl blobs);
 * every list is capped and the whole payload is held under 10 MB with
 * `truncated` naming whatever was cut. Discovery + sources exports are
 * merged in via their services.
 */
app.get('/api/me/export', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const truncated: string[] = [];
  const capped = <T,>(key: string, items: T[], max: number): T[] => {
    if (items.length > max) { truncated.push(key); return items.slice(0, max); }
    return items;
  };
  const safeList = async (run: () => Promise<any[]>) => run().catch(() => [] as any[]);
  const [progressRows, mistakesAll, reviewsAll, mocksAll, activitiesAll, contentsAll, notesAll, readingStatesAll, learnerProfilesAll] = await Promise.all([
    safeList(() => store.listProgress(user.id)),
    safeList(() => store.listMistakes(user.id)),
    safeList(() => store.listReviews(user.id)),
    safeList(() => store.listMocks(user.id)),
    safeList(() => store.listActivities(user.id, 500)),
    safeList(() => store.listContent(user.id)),
    safeList(() => store.listNotes(user.id)),
    safeList(() => store.listReadingStates(user.id)),
    safeList(() => store.listLearnerProfiles(user.id)),
  ]);
  const chatList = await store.listChatSessions(user.id, 50).catch(() => [] as any[]);
  if (chatList.length >= 50) truncated.push('chatSessions');
  const chatSessions: any[] = [];
  for (const row of chatList) {
    const full = await store.getChatSession(user.id, row.id).catch(() => null);
    const source = full || row;
    chatSessions.push({
      id: source.id, title: source.title, mode: source.mode, topicId: source.topicId ?? null,
      createdAt: source.createdAt, updatedAt: source.updatedAt,
      messages: (source.messages || []).map((m: any) => ({
        role: m.role, content: m.content, createdAt: m.createdAt,
        attachments: (m.attachments || []).map((a: any) => ({
          id: a.id || a.attachmentId, name: a.name, kind: a.kind, mime: a.mime, size: a.size,
          extractedChars: a.extractedChars, width: a.width ?? null, height: a.height ?? null,
        })),
      })),
    });
  }
  const discovery = await discoveryService.exportData(user.id).catch(() => ({ error: 'Discovery export unavailable.' }));
  const sources = await sourcesService.exportData(user.id).catch(() => ({ error: 'Sources export unavailable.' }));
  const spaces = await spacesService.exportData(user.id).catch(() => ({ error: 'Spaces export unavailable.' }));
  const missions = await missionsService.exportData(user.id).catch(() => ({ error: 'Missions export unavailable.' }));
  let craft: Record<string, unknown>;
  try {
    const craftRepo = await getCraftRepository();
    const stamp = now();
    const [craftArticles, craftProfilesAll, craftSessions, craftBlueprintsAll, buildProjectsAll] = await Promise.all([
      craftRepo.listUserArticles(user.id, { limit: 100 }),
      craftRepo.listFeedProfiles(),
      craftRepo.listBuildSessions(user.id, 100),
      craftRepo.listBuildBlueprints({ limit: 100 }),
      craftRepo.listBuildProjects(user.id, { limit: 100 }),
    ]);
    const craftProfiles = craftProfilesAll.filter((profile) => profile.ownerId === user.id);
    const craftBlueprints = craftBlueprintsAll.filter((blueprint) => blueprint.ownerId === user.id);
    if (craftArticles.length >= 100) truncated.push('craft.articles');
    if (craftSessions.length >= 100) truncated.push('craft.buildSessions');
    if (craftBlueprints.length >= 100) truncated.push('craft.buildBlueprints');
    if (buildProjectsAll.length >= 100) truncated.push('craft.buildProjects');
    // Build code history: commit snapshots + checkpoint snapshots are the
    // learner's own work product — export them (bounded, size-guarded below).
    const buildCommits: unknown[] = [];
    const buildCheckpoints: unknown[] = [];
    for (const project of buildProjectsAll) {
      const commits = await craftRepo.listBuildCommits(project.id, 200).catch(() => []);
      buildCommits.push(...commits);
      const cps = await craftRepo.listBuildCheckpoints(project.id, 100).catch(() => []);
      buildCheckpoints.push(...cps);
    }
    if (buildCommits.length > 500) truncated.push('craft.buildCommits');
    if (buildCheckpoints.length > 200) truncated.push('craft.buildCheckpoints');
    craft = {
      articles: craftArticles.slice(0, 100).map(craftArticleView),
      feedProfiles: craftProfiles.slice(0, 100).map((profile) => normalizeCraftProfile(profile, profile.ownerId, profile.goal, stamp)),
      buildSessions: craftSessions.slice(0, 100),
      buildBlueprints: craftBlueprints.slice(0, 100),
      buildProjects: buildProjectsAll,
      buildCommits: buildCommits.slice(0, 500),
      buildCheckpoints: buildCheckpoints.slice(0, 200),
    };
  } catch {
    craft = { error: 'Craft export unavailable.' };
  }
  let agentTasks: unknown;
  try {
    const taskRepo = await getTaskRepository();
    const rows = await taskRepo.list(user.id, { limit: 100 });
    if (rows.length >= 100) truncated.push('agentTasks');
    agentTasks = rows.map((t) => publicTask(t, true));
  } catch {
    agentTasks = { error: 'Agent task export unavailable.' };
  }
  let agentSuggestions: unknown;
  try {
    const suggestionRepo = await getSuggestionRepository();
    const rows = await suggestionRepo.list(user.id, 100);
    if (rows.length >= 100) truncated.push('agentSuggestions');
    agentSuggestions = rows.map(publicSuggestion);
  } catch {
    agentSuggestions = { error: 'Agent suggestion export unavailable.' };
  }
  const payload: Record<string, unknown> = {
    exportedAt: now(),
    truncated,
    profile: {
      id: user.id, name: user.name, handle: user.handle ?? null, bio: user.bio ?? '',
      private: Boolean(user.private), skillLevel: user.skillLevel, dailyMinutes: user.dailyMinutes,
      targetDate: user.targetDate ?? null, avatar: user.avatar, goals: user.goals,
      activeGoal: user.activeGoal ?? null, createdAt: user.createdAt, updatedAt: user.updatedAt,
    },
    progress: progressRows,
    mistakes: { count: mistakesAll.length, items: capped('mistakes', mistakesAll, 500) },
    reviews: capped('reviews', reviewsAll, 500),
    mocks: capped('mocks', mocksAll.map((m: any) => ({
      id: m.id, course: m.course, status: m.status, config: m.config ?? null,
      score: m.score ?? null, maxMarks: m.maxMarks ?? null, accuracy: m.accuracy ?? null,
      createdAt: m.createdAt ?? null, submittedAt: m.submittedAt ?? null,
    })), 100),
    activities: capped('activities', activitiesAll, 500),
    contents: capped('contents', contentsAll.map((c: any) => ({
      topicId: c.topicId, updatedAt: c.updatedAt ?? null,
      verification: c.package?.verification?.status ?? null,
    })), 500),
    notes: capped('notes', notesAll, 500),
    learnerProfiles: learnerProfilesAll,
    readingStates: readingStatesAll,
    chatSessions,
    discovery,
    sources,
    spaces,
    missions,
    craft,
    agentTasks,
    agentSuggestions,
  };
  // Hard 10 MB bound: shed the bulkiest optional lists first, flagging each cut.
  const MAX_EXPORT_BYTES = 10 * 1024 * 1024;
  for (const key of ['chatSessions', 'reviews', 'activities', 'notes', 'readingStates', 'progress'] as const) {
    if (Buffer.byteLength(JSON.stringify(payload), 'utf8') <= MAX_EXPORT_BYTES) break;
    payload[key] = key === 'progress' ? [] : [];
    if (!truncated.includes(key)) truncated.push(key);
  }
  if (Buffer.byteLength(JSON.stringify(payload), 'utf8') > MAX_EXPORT_BYTES && payload.craft) {
    payload.craft = { error: 'Craft export omitted for size.' };
    if (!truncated.includes('craft')) truncated.push('craft');
  }
  res.json(payload);
});

/**
 * Full account deletion (audit M5): discovery+sources+legacy wipe first
 * (DELETE /api/discover/account-data semantics, users row kept + tokens
 * revoked), then the users row itself. Afterwards every credential is dead:
 * bearers resolve to no user (401) and cookie sessions are gone.
 */
app.delete('/api/account', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  // Confirm via body {confirm:true}; the query form covers clients whose
  // DELETE body is dropped by their HTTP stack.
  if (req.body?.confirm !== true && req.query.confirm !== 'true') {
    return res.status(400).json({ error: 'Send {confirm:true} to delete your account.' });
  }
  try {
    await discoveryService.deleteAccountData(user.id);
    const craftRepo = await getCraftRepository();
    await craftRepo.deleteByOwner(user.id);
    await (await getTaskRepository()).deleteByOwner(user.id).catch(() => 0);
    await (await getSuggestionRepository()).deleteByOwner(user.id).catch(() => 0);
  } catch {
    return res.status(500).json({ error: 'Account data could not be deleted — please retry.' });
  }
  await store.deleteUser(user.id);
  clearCookie(res, sessionCookie);
  res.status(204).end();
});

// ------------------------------------------------------------= INTELLIGENCE

type LearnerSnapshot = {
  progress: ProgressLike[];
  attempts: any[];
  mistakes: any[];
  reviews: any[];
  mocks: any[];
  activities: any[];
  content: any[];
  helpfulUpvotes: number;
  verifiedAttempts: any[];
};

async function snapshot(userId: string): Promise<LearnerSnapshot> {
  // Item 9/P4-lite: dashboard/analytics/achievements only ever read counts,
  // XP and mastery from the snapshot — never package bodies. Summaries
  // (id/topicId/timestamps) keep those paths off the heavy content docs;
  // routes that need bodies (dueCards flashcards, export) load full rows.
  const [progress, mistakes, reviews, mocks, activities, content] = await Promise.all([
    store.listProgress(userId), store.listMistakes(userId), store.listReviews(userId),
    store.listMocks(userId), store.listActivities(userId, 500), store.listContentSummaries(userId),
  ]);
  // Legacy discussions are deleted (item 14): their upvote XP was folded
  // into the persistent balance backfill (store legacy fold), so this
  // aggregate is gone and helpfulUpvotes reports 0 on new derivations.
  const attempts = progress.flatMap((p: any) => p.attempts || []);
  return {
    progress: progress as ProgressLike[], attempts,
    verifiedAttempts: attempts.filter((x: any) => isVerifiedAttempt(x)),
    mistakes, reviews, mocks, activities, content, helpfulUpvotes: 0,
  };
}

function xpFromSnapshot(snap: LearnerSnapshot): number {
  // Legacy fallback when the balance read itself fails: verified attempts
  // only (item 1) — unverified rows never recompute into XP.
  let xp = 0;
  for (const attempt of snap.verifiedAttempts) xp += xpForAttempt(Boolean(attempt.correct), difficultyOf(String(attempt.questionId || '')));
  for (const p of snap.progress) if (p.completed) xp += 40;
  xp += snap.reviews.length * 4;
  xp += snap.mocks.filter((m) => m.status === 'submitted').length * 30;
  xp += snap.helpfulUpvotes * 2;
  // Agora activities carry their own XP (flaw-correct, blitz-complete,
  // duel-verified, bounty-paid, kit-fork, annotation, feynman) — whitelisted
  // kinds only, so attempt/lesson/review/mock XP never double-counts.
  const AGORA_XP_KINDS = new Set(['flaw-correct', 'blitz-complete', 'bounty-paid', 'kit-fork', 'annotation', 'feynman']); // duel XP removed: self-reported breaks earn none (item 2)
  for (const activity of snap.activities) {
    if (AGORA_XP_KINDS.has(String(activity.kind)) && Number.isFinite(Number(activity.xp))) xp += Number(activity.xp);
  }
  return xp;
}

function accuracyOf(attempts: any[]): number {
  if (!attempts.length) return 0;
  return Math.round((attempts.filter((a) => a.correct).length / attempts.length) * 100);
}

async function dueCards(userId: string, topicId: string | null, limit = 20) {
  const [reviews, content] = await Promise.all([store.listReviews(userId), store.listContent(userId)]);
  const nowMs = Date.now();
  const scoped = topicId ? reviews.filter((r) => r.topicId === topicId) : reviews;
  const due = scoped
    .filter((r) => new Date(r.nextDueAt).getTime() <= nowMs)
    .sort((a, b) => new Date(a.nextDueAt).getTime() - new Date(b.nextDueAt).getTime())
    .map((r) => ({
      cardKey: r.cardKey, topicId: r.topicId, question: r.question, answer: r.answer, fresh: false,
      efactor: r.efactor, intervalDays: r.intervalDays, repetitions: r.repetitions,
      difficulty: (r as any).difficulty, stability: (r as any).stability, state: (r as any).state,
      nextDueAt: r.nextDueAt,
    }));
  const scheduled = new Set(reviews.map((r) => r.cardKey));
  const fresh: any[] = [];
  for (const item of content) {
    if (topicId && item.topicId !== topicId) continue;
    for (const card of item.package?.flashcards || []) {
      const cardKey = `${item.topicId}:${card.question}`;
      if (!scheduled.has(cardKey)) {
        fresh.push({ cardKey, topicId: item.topicId, question: card.question, answer: card.answer, fresh: true });
      }
    }
  }
  return { due: [...due, ...fresh].slice(0, limit), dueCount: due.length, freshCount: fresh.length };
}

// ------------------------------------------------------------- dashboard

app.get('/api/dashboard', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const goal = goalFor(user, req.query.goal ? String(req.query.goal) : undefined);
  const topics = getCatalog(goal);
  const snap = await snapshot(user.id);

  const masteryByTopic = new Map(topics.map((t) => [t.id, masteryForTopic(snap.progress.find((p) => p.topicId === t.id))]));
  const modules = [...new Set(topics.map((t) => t.module))].map((module) => {
    const group = topics.filter((t) => t.module === module);
    const scores = group.map((t) => masteryByTopic.get(t.id)?.score || 0);
    return {
      module,
      score: group.length ? Math.round(scores.reduce((a, b) => a + b, 0) / group.length) : 0,
      completed: group.filter((t) => masteryByTopic.get(t.id)?.completed).length,
      topics: group.length,
    };
  });

  const xp = await store.getUserXpBalance(user.id).catch(() => xpFromSnapshot(snap));
  // Streak credit (item 1): verified attempts + XP-bearing activities only —
  // kit/unverified attempts and bare progress saves earn no streak.
  const activeDates = [
    ...snap.verifiedAttempts.map((a) => dateKey(a.answeredAt || '')),
    ...snap.activities.filter((a) => Number(a.xp) > 0).map((a) => a.date),
    ...snap.progress.filter((p) => p.completed).map((p) => dateKey(p.updatedAt || '')),
  ].filter(Boolean);
  const streak = streakInfo(activeDates);
  const { dueCount, freshCount } = await dueCards(user.id, null, 1);
  const totalDue = dueCount + freshCount;

  const nextNew = topics.find((t) => !snap.progress.some((p) => p.topicId === t.id && p.completed));
  const weakModule = [...modules].sort((a, b) => a.score - b.score).find((m) => m.score < 80);
  const nextActions: any[] = [];
  if (totalDue > 0) nextActions.push({ kind: 'review', icon: '▤', title: `Crack ${totalDue} due chest${totalDue === 1 ? '' : 's'}`, detail: 'Spaced repetition keeps recall sharp.', page: 'flashcards' });
  if (snap.mistakes.length > 0) nextActions.push({ kind: 'repair', icon: '!', title: `Rematch ${snap.mistakes.length} miss${snap.mistakes.length === 1 ? '' : 'es'}`, detail: `Start with ${snap.mistakes[0].topic || 'your latest miss'}.`, page: 'mistakes' });
  if (nextNew) nextActions.push({ kind: 'learn', icon: '◈', title: `Set out for ${nextNew.title}`, detail: nextNew.module, page: 'lesson', topicId: nextNew.id });
  if (weakModule && snap.verifiedAttempts.length > 0) nextActions.push({ kind: 'drill', icon: '✓', title: `Skirmish in ${weakModule.module}`, detail: `Mastery ${weakModule.score}% — adaptive questions first.`, page: 'practice' });
  if (snap.progress.filter((p) => p.completed).length >= 3) nextActions.push({ kind: 'mock', icon: '◷', title: 'Challenge a boss', detail: 'Timed, with GATE negative marking.', page: 'practice' });
  if (!nextActions.length) nextActions.push({ kind: 'explore', icon: '▦', title: 'Scout the map', detail: 'Pick any place to open your first chapter.', page: 'dashboard' });

  const bySubject = new Map<string, { correct: number; total: number }>();
  for (const a of snap.verifiedAttempts) {
    const key = a.subject || 'General';
    const entry = bySubject.get(key) || { correct: 0, total: 0 };
    entry.total += 1;
    if (a.correct) entry.correct += 1;
    bySubject.set(key, entry);
  }
  const weakSubject = [...bySubject.entries()].filter(([, v]) => v.total >= 3).sort((a, b) => a[1].correct / a[1].total - b[1].correct / b[1].total)[0];
  const insights: string[] = [];
  const completedCount = snap.progress.filter((p) => p.completed).length;
  insights.push(completedCount === 0
    ? 'Light your first place to switch on the mastery map.'
    : `You have lit ${completedCount} of ${topics.length} places in this world.`);
  if (snap.verifiedAttempts.length >= 5) {
    insights.push(`Strike accuracy is ${accuracyOf(snap.verifiedAttempts)}% across ${snap.verifiedAttempts.length} attempts.`);
    if (weakSubject) insights.push(`Weakest area with real volume: ${weakSubject[0]} (${Math.round((weakSubject[1].correct / weakSubject[1].total) * 100)}%).`);
  } else if (snap.verifiedAttempts.length > 0) {
    insights.push('Answer a few more questions to unlock weak-area detection.');
  } else {
    insights.push('Run one skirmish — adaptive picks improve with every answer.');
  }
  insights.push(streak.current >= 2
    ? `You are on a ${streak.current}-day streak. Protect it with a 15-minute loot run.`
    : 'Short daily sessions beat weekend marathons — consistency builds recall.');

  const week: any[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const date = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
    const dayAttempts = snap.verifiedAttempts.filter((a) => dateKey(a.answeredAt || '') === date);
    week.push({
      date,
      attempts: dayAttempts.length,
      correct: dayAttempts.filter((a) => a.correct).length,
      xp: dayAttempts.reduce((n, a) => n + xpForAttempt(Boolean(a.correct), difficultyOf(String(a.questionId || ''))), 0),
    });
  }

  const dashProfile = buildLearnerProfile({ user, goal, progress: snap.progress, mistakes: snap.mistakes, reviews: snap.reviews });

  const hbSettings = normalizeHeartbeatSettings((user.preferences as any)?.heartbeat);
  const computedNudges = computeHeartbeatNudges({
    dueFlashcards: totalDue,
    mistakeCount: snap.mistakes.length,
    mistakeCluster: topMistakeCluster(snap.mistakes as Array<Record<string, any>>),
    stalledBuilds: hbSettings.muted ? [] : await (async () => {
      try {
        const repo = await getCraftRepository();
        const activeBuilds = await repo.listBuildProjects(user.id, { status: 'active', limit: 20 });
        const cutoff = Date.now() - 72 * 3_600_000;
        return activeBuilds.filter((b) => Date.parse(b.updatedAt) < cutoff).map((b) => ({ id: b.id, title: b.title, updatedAt: b.updatedAt }));
      } catch { return []; }
    })(),
    settings: hbSettings,
    nowMs: Date.now(),
  });
  // Phase 6: dashboard nudges are persisted candidates (dismiss/snooze respected).
  let dashboardNudges: ReturnType<typeof computeHeartbeatNudges> = computedNudges;
  try {
    const suggestionRepo = await getSuggestionRepository().catch(() => null);
    if (suggestionRepo) {
      const visible = await syncSuggestionCandidates(suggestionRepo, user.id, computedNudges, now());
      dashboardNudges = visible.map(suggestionToNudge);
    }
  } catch { /* ephemeral computed nudges stand */ }

  res.json({
    goal,
    xp,
    level: levelForXp(xp),
    streak,
    completedTopics: completedCount,
    totalTopics: topics.length,
    accuracy: accuracyOf(snap.verifiedAttempts),
    totalAttempts: snap.verifiedAttempts.length,
    dueReviews: totalDue,
    mistakes: snap.mistakes.length,
    mastery: modules,
    topicMastery: topics.map((t) => {
      const m = masteryByTopic.get(t.id);
      return { topicId: t.id, score: m ? m.score : 0, band: m ? m.band : 'nascent', attempts: m ? m.attempts : 0, accuracy: m ? m.accuracy : 0, completed: m ? m.completed : false };
    }),
    nextActions: nextActions.slice(0, 5),
    nudges: dashboardNudges,
    insights,
    week,
    // Sprint 2 centralized learner state: FSRS-5 memory + exam forecast +
    // the misconception ledger and traced weak prerequisites.
    memory: fsrsSummaryFor(snap.reviews, user.targetDate),
    misconceptions: dashProfile.activeMisconceptions.filter((m) => m.status !== 'repaired').slice(0, 5),
    weakPrerequisites: dashProfile.weakPrerequisites.slice(0, 5),
  });
});

/** The canonical learner-state view every surface reads (Sprint 2). */
app.get('/api/learner/state', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const goal = goalFor(user, req.query.goal ? String(req.query.goal) : undefined);
  const profile = await refreshLearnerProfile(store, user, goal);
  const reviews = await store.listReviews(user.id);
  const mocks = await store.listMocks(user.id);
  res.json({
    goal,
    profile,
    snapshot: compactSnapshot({ user, goal, profile, reviews, mocks }),
    memory: fsrsSummaryFor(reviews, user.targetDate),
    forecast: examDayForecast(reviews as any, { targetExamDate: user.targetDate }),
  });
});

// ---------------------------------------------------------------- search

app.get('/api/search', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json({ topics: [], questions: [], lessons: [] });
  const goal = String(req.query.goal || '');
  const goals = goal ? [goal] : ['gate-cs', 'web-dev', 'ai-ml'];
  const topics = goals
    .flatMap((g) => getCatalog(g).map((t) => ({ ...t, goal: g })))
    .map((t) => ({ ...t, _score: searchScore(q, `${t.title} ${t.module} ${t.description}`) }))
    .filter((t) => t._score > 0)
    .sort((a, b) => b._score - a._score)
    .slice(0, 8)
    .map(({ _score: _s, ...rest }) => rest);
  const courseFilter = goal === 'web-dev' ? 'web-dev' : goal === 'ai-ml' ? 'ai-ml' : goal === 'gate-cs' ? 'gate-cs' : '';
  const questions = QUESTION_BANK
    .filter((item) => !courseFilter || item.course === courseFilter)
    .map((item) => ({ ...item, _score: searchScore(q, `${item.question} ${item.subject} ${item.topic}`) + searchScore(q, item.subject) }))
    .filter((item) => item._score > 0)
    .sort((a, b) => b._score - a._score)
    .slice(0, 8)
    // Audit M2: every key-bearing field (including MSQ answers + notes) is stripped.
    .map(({ answer: _a, answers: _as, explanation: _e, distractorNotes: _d, _score: _s, ...rest }) => rest);
  const content = await store.listContent(user.id);
  const lessons = content
    .map((item) => ({ topicId: item.topicId, title: item.package?.title || item.topicId, savedAt: item.savedAt, _score: searchScore(q, `${item.package?.title || ''} ${item.topicId}`) }))
    .filter((item) => item._score > 0)
    .sort((a, b) => b._score - a._score)
    .slice(0, 5)
    .map(({ _score: _s, ...rest }) => rest);
  res.json({ topics, questions, lessons });
});

// ------------------------------------------------------------ study plan

/** Runtime study-plan payloads are untrusted: pick known fields + caps
 *  (item 8c) instead of spreading the whole object into the response. */
function pickRuntimeStudyPlan(plan: any): { blocks: Array<Record<string, any>>; totalMinutes: number; intensity?: string } | null {
  if (!plan || !Array.isArray(plan.blocks) || !plan.blocks.length) return null;
  const blocks: Array<Record<string, any>> = [];
  for (const item of plan.blocks.slice(0, 8)) {
    const title = String(item?.title || '').trim().slice(0, 160);
    if (!title) continue;
    blocks.push({
      kind: String(item?.kind || 'learn').slice(0, 30),
      title,
      detail: String(item?.detail || '').trim().slice(0, 300),
      minutes: Math.max(5, Math.min(240, Math.round(Number(item?.minutes) || 15))),
      ...(item?.topicId && getTopic(String(item.topicId)) ? { topicId: String(item.topicId) } : {}),
      ...(item?.page ? { page: String(item.page).slice(0, 40) } : {}),
    });
  }
  if (!blocks.length) return null;
  return {
    blocks,
    totalMinutes: blocks.reduce((n, b) => n + Number(b.minutes || 0), 0),
    ...(typeof plan.intensity === 'string' && plan.intensity.trim() ? { intensity: plan.intensity.trim().slice(0, 30) } : {}),
  };
}

async function studyPlanFor(user: StoredUser, goal: string) {
  const topics = getCatalog(goal);
  const [progress, mistakes] = await Promise.all([store.listProgress(user.id), store.listMistakes(user.id)]);
  const mastery = new Map(topics.map((t) => [t.id, masteryForTopic(progress.find((p: any) => p.topicId === t.id))]));
  const completedIds = new Set(progress.filter((p: any) => p.completed).map((p: any) => p.topicId));
  const { dueCount, freshCount } = await dueCards(user.id, null, 1);
  // A Dean-confirmed plan override (chat propose_plan_update or exam-autopsy
  // rebalance) owns today until it expires at midnight; focus topics bias
  // the deterministic planner even after that.
  const profile = await store.getLearnerProfile(user.id, goal).catch(() => null);
  const override = profile?.planOverride;
  if (override && override.date === dateKey() && Array.isArray(override.blocks) && override.blocks.length) {
    return {
      goal, date: override.date, provider: `dean-confirm:${override.source || 'chat'}`,
      totalMinutes: override.totalMinutes || override.blocks.reduce((n: number, b: any) => n + (Number(b.minutes) || 0), 0),
      intensity: 'focused', blocks: override.blocks,
    };
  }
  // Try the agent runtime for an LLM-crafted plan; fall back deterministically.
  try {
    const response = await runtimeFetch(`${runtime}/v1/study-plan`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        goal, daily_minutes: user.dailyMinutes, target_date: user.targetDate || null,
        weak_topics: mistakes.slice(0, 5).map((m: any) => m.topic),
        due_reviews: dueCount + freshCount,
        next_topic: topics.find((t) => !completedIds.has(t.id))?.title || null,
      }),
      signal: AbortSignal.timeout(bestEffortRuntimeTimeoutMs),
    });
    if (response.ok) {
      const plan = await response.json();
      const picked = pickRuntimeStudyPlan(plan);
      if (picked) return { goal, date: dateKey(), provider: 'agent', ...picked };
    } else {
      console.error({ kind: 'study_plan_runtime_rejected', ownerId: user.id, goal, status: response.status });
    }
  } catch (error) {
    console.error({ kind: 'study_plan_runtime_failed', ownerId: user.id, goal, error: String((error as Error)?.message || error).slice(0, 300) });
  }
  return {
    goal, date: dateKey(), provider: 'planner',
    ...generateStudyPlan({
      topics, mastery, completedIds,
      mistakeTopics: [...new Set(mistakes.map((m: any) => String(m.topic || 'Mixed')))],
      dailyMinutes: user.dailyMinutes, dueReviews: dueCount + freshCount, targetDate: user.targetDate,
      focusTopicIds: override?.focusTopicIds || [],
    }),
  };
}

app.get('/api/study-plan', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const goal = goalFor(user, req.query.goal ? String(req.query.goal) : undefined);
  res.json(await studyPlanFor(user, goal));
});

app.post('/api/study-plan', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const goal = goalFor(user, req.body?.goal ? String(req.body.goal) : (req.query.goal ? String(req.query.goal) : undefined));
  res.json(await studyPlanFor(user, goal));
});

// ------------------------------------------------------ SRS flashcard flow

app.get('/api/flashcards/due', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const topicId = req.query.topicId ? String(req.query.topicId) : null;
  if (topicId && !getTopic(topicId)) return res.status(400).json({ error: 'Unknown topic' });
  const limit = Math.max(1, Math.min(50, Number(req.query.limit || 20)));
  const result = await dueCards(user.id, topicId, limit);
  res.json({ ...result, count: result.due.length });
});

app.post('/api/flashcards/review', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const { cardKey, topicId, question, answer, quality } = req.body || {};
  if (!cardKey || !topicId || !getTopic(String(topicId))) return res.status(400).json({ error: 'cardKey and a valid topicId are required' });
  // Round quality ONCE at the server edge (item 8b) before both schedulers
  // see it — gradeToFsrs/SM-2 previously read different effective grades.
  const q = Math.round(Math.max(0, Math.min(5, Number(quality ?? 4))));
  const existing = (await store.listReviews(user.id)).find((r) => r.cardKey === String(cardKey));
  // FSRS-6 (Phase 2B): legacy SM-2/FSRS-5 rows migrate on their first review
  // (the scheduler seeds stability from the old interval). Target retention
  // tightens to 0.93 inside the final 30 days before the exam.
  const schedule = fsrsSchedule(gradeToFsrs(q), (existing as any) || {}, {
    targetRetention: fsrsTargetRetention(user.targetDate),
  });
  const legacy = sm2Schedule(q, (existing as any) || {});
  const review = await store.saveReview({
    id: existing?.id || randomUUID(), ownerId: user.id,
    cardKey: String(cardKey), topicId: String(topicId),
    question: String(question || existing?.question || ''), answer: String(answer || existing?.answer || ''),
    efactor: legacy.efactor, intervalDays: schedule.intervalDays, repetitions: schedule.repetitions,
    difficulty: schedule.difficulty, stability: schedule.stability, state: schedule.state,
    lastReviewAt: schedule.lastReviewAt, elapsedDays: schedule.elapsedDays,
    nextDueAt: schedule.nextDueAt, lastQuality: q,
    lapses: schedule.lapses, fsrsVersion: 6, updatedAt: now(),
  });
  const current = await store.getProgress(user.id, String(topicId));
  await store.saveProgress({
    id: `${user.id}:${topicId}`, ownerId: user.id, topicId: String(topicId),
    completed: Boolean(current?.completed), solvedQuestions: Number(current?.solvedQuestions || 0),
    reviewedFlashcards: Number(current?.reviewedFlashcards || 0) + 1,
    attempts: (current as any)?.attempts || [], updatedAt: now(),
  });
  if (!existing) {
    void awardXp(user.id, 4, { dedupeKey: `xp:review:${user.id}:${cardKey}`, kind: 'review', extra: { topicId: String(topicId), quality: q } });
  }
  const remaining = await dueCards(user.id, null, 1);
  res.json({ review, dueRemaining: remaining.dueCount + remaining.freshCount });
});

/** Accept a proposed repair/reading cloze card (1-click mint, idempotent). */
app.post('/api/flashcards/mint', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const topicId = String(req.body?.topicId || '');
  const question = String(req.body?.question || '').trim().slice(0, 400);
  const answer = String(req.body?.answer || '').trim().slice(0, 500);
  if (!getTopic(topicId) || !question || !answer) {
    return res.status(400).json({ error: 'A valid topicId, question, and answer are required.' });
  }
  const cardKey = String(req.body?.cardKey || `${topicId}:${question}`).slice(0, 600);
  const { review, created } = await mintFlashcard(store, user.id, { cardKey, topicId, question, answer });
  res.status(created ? 201 : 200).json({ review, created });
});

// ------------------------------------------------------------- mock exams

function stripMock(mock: any) {
  return {
    id: mock.id, ownerId: mock.ownerId, course: mock.course, status: mock.status,
    config: mock.config, questions: stripAnswers(mock.questions || []),
    createdAt: mock.createdAt, startedAt: mock.startedAt, submittedAt: mock.submittedAt || null,
    result: mock.result || null,
  };
}

/** Merge a paper's stored grade into its questions so every review row is complete. */
function reviewOf(mock: any) {
  return (mock.questions || []).map((q: any) => {
    const row = (mock.result?.perQuestion || []).find((r: any) => r.id === q.id) || {};
    return { ...q, selected: row.selected ?? null, isCorrect: Boolean(row.isCorrect), delta: row.delta ?? 0 };
  });
}

app.post('/api/mock-exams', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const rawCourse = req.body?.course ? String(req.body.course) : undefined;
  if (rawCourse && !catalogs[rawCourse as keyof typeof catalogs]) return res.status(400).json({ error: 'Unknown course' });
  const course = goalFor(user, rawCourse);
  const subject = String(req.body?.subject || 'all');
  const topic = String(req.body?.topic || 'all');
  // MSQ items now join the paper engine: submit() accepts number[] answers and
  // gradeMock() applies zero negative marking on a wrong MSQ set.
  let pool = filterQuestions({ course, source: 'all', subject, topic });
  if (pool.length < 3) pool = filterQuestions({ course, source: 'all' });
  const count = Math.max(3, Math.min(30, Number(req.body?.count || 10)));
  const id = randomUUID();
  const questions = seededShuffle(pool, id).slice(0, Math.min(count, pool.length));
  const minutes = Math.max(5, Math.min(180, Number(req.body?.minutes || questions.length * 2)));
  const mock = {
    id, ownerId: user.id, course, subject, topic, status: 'active',
    config: {
      count: questions.length, minutes,
      totalMarks: questions.reduce((n, q) => n + (q.marks || 1), 0),
      negative: 'One-third of marks per wrong answer (GATE scheme)',
    },
    questions, answers: {}, createdAt: now(), startedAt: now(),
  };
  await store.saveMock(mock);
  res.status(201).json(stripMock(mock));
});

app.get('/api/mock-exams', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const mocks = await store.listMocks(user.id);
  res.json({
    mocks: mocks.map((m: any) => ({
      id: m.id, course: m.course, status: m.status, totalQuestions: (m.questions || []).length,
      score: m.result?.score ?? null, maxMarks: m.config?.totalMarks ?? null,
      accuracy: m.result?.accuracy ?? null, createdAt: m.createdAt, submittedAt: m.submittedAt || null,
    })),
  });
});

app.get('/api/mock-exams/:id', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const mock = await store.getMock(param(req.params.id));
  if (!mock || mock.ownerId !== user.id) return res.status(404).json({ error: 'Mock exam not found' });
  if (mock.status !== 'submitted') return res.json(stripMock(mock));
  res.json({ ...stripMock(mock), answers: mock.answers, review: reviewOf(mock) });
});

app.post('/api/mock-exams/:id/submit', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const mock = await store.getMock(param(req.params.id));
  if (!mock || mock.ownerId !== user.id) return res.status(404).json({ error: 'Mock exam not found' });
  if (mock.status === 'submitted') return res.json({ result: mock.result, review: reviewOf(mock), autopsy: mock.result?.autopsy || null });
  // Sanitize: only known question ids, valid option selections per kind
  // (MCQ: one integer; MSQ: unique sorted integer set), else skipped.
  const rawAnswers = (req.body?.answers && typeof req.body.answers === 'object') ? req.body.answers : {};
  const answers: Record<string, number | number[] | null> = {};
  for (const q of mock.questions || []) {
    const value = rawAnswers[q.id];
    const max = q.options?.length || 0;
    if (q.kind === 'msq') {
      const picked = Array.isArray(value)
        ? [...new Set(value.filter((v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < max))] as number[]
        : [];
      answers[q.id] = picked.length ? picked.sort((a, b) => a - b) : null;
    } else {
      answers[q.id] = Number.isInteger(value) && value >= 0 && value < max ? value : null;
    }
  }
  const timeUsedSec = Math.max(0, Number(req.body?.timeUsedSec || 0));
  // Per-question pace (Sprint 2 autopsy): only known question ids, capped at
  // the paper length — the browser's clock is an estimate, the server bounds it.
  const rawTimes = (req.body?.timeSpentSec && typeof req.body.timeSpentSec === 'object') ? req.body.timeSpentSec : {};
  const validIds = new Set((mock.questions || []).map((q: any) => q.id));
  const totalSec = Math.max(60, (mock.config?.minutes || 20) * 60);
  const timeSpentSec: Record<string, number> = {};
  for (const [qid, value] of Object.entries(rawTimes)) {
    if (!validIds.has(qid)) continue;
    const seconds = Number(value);
    if (Number.isFinite(seconds) && seconds >= 0) timeSpentSec[qid] = Math.min(totalSec, Math.round(seconds));
  }
  const grade = gradeMock(
    (mock.questions || []).map((q: any) => ({ id: q.id, answer: q.answer, answers: q.answers, kind: q.kind, marks: q.marks || 1 })),
    answers,
  );
  const pct = grade.maxMarks ? Math.round((Math.max(0, grade.score) / grade.maxMarks) * 100) : 0;
  const autopsy = mockAutopsy(
    (mock.questions || []).map((q: any, i: number) => {
      const row = grade.perQuestion[i] || ({} as any);
      return { id: q.id, subject: q.subject, topic: q.topic, marks: q.marks || 1, kind: q.kind, isCorrect: Boolean(row.isCorrect), skipped: Boolean(row.skipped) };
    }),
    timeSpentSec,
    { minutes: mock.config?.minutes },
    grade.score,
  );
  const result = { ...grade, pct, timeUsedSec, timeSpentSec, autopsy };
  await store.saveMock({ ...mock, status: 'submitted', answers, result, submittedAt: now(), updatedAt: now() });
  void awardXp(user.id, 30, { dedupeKey: `xp:mock:${user.id}:${mock.id}`, kind: 'mock', extra: { mockId: mock.id, score: grade.score } });
  // Wrong mock answers join the mistake notebook automatically.
  const existing = await store.listMistakes(user.id);
  const seen = new Set(existing.map((m: any) => m.questionId));
  for (const row of grade.perQuestion) {
    if (row.isCorrect || row.skipped || seen.has(row.id)) continue;
    const canonical = questionById(row.id);
    if (!canonical) continue;
    seen.add(row.id);
    await store.saveMistake({
      id: randomUUID(), ownerId: user.id, questionId: canonical.id,
      topicId: topicIdForQuestion(canonical.course, canonical.topic),
      subject: canonical.subject, topic: canonical.topic, question: canonical.question,
      learnerAnswer: Array.isArray(row.selected)
        ? row.selected.map((i: number) => canonical.options[i]).filter(Boolean).join(' · ') || '(invalid)'
        : row.selected === null ? '(skipped)' : canonical.options[row.selected] || '(invalid)',
      correctAnswer: (canonical.answers && canonical.answers.length
        ? [...new Set(canonical.answers)].sort((a, b) => a - b)
        : [canonical.answer]).map((i) => canonical.options[i]).join(' · '),
      explanation: canonical.explanation, misconception: 'Recheck the governing definition under time pressure.',
      createdAt: now(), source: 'mock-exam',
    });
  }
  res.json({
    result,
    autopsy,
    review: (mock.questions || []).map((q: any) => {
      const row = grade.perQuestion.find((r) => r.id === q.id) || ({} as any);
      return { ...q, selected: row.selected ?? null, isCorrect: Boolean(row.isCorrect), delta: row.delta ?? 0 };
    }),
  });
});

function autopsyForMock(mock: any) {
  if (mock.result?.autopsy) return mock.result.autopsy;
  if (mock.status !== 'submitted') return null;
  const gradeRows = new Map((mock.result?.perQuestion || []).map((r: any) => [r.id, r]));
  return mockAutopsy(
    (mock.questions || []).map((q: any) => {
      const row: any = gradeRows.get(q.id) || {};
      return { id: q.id, subject: q.subject, topic: q.topic, marks: q.marks || 1, kind: q.kind, isCorrect: Boolean(row.isCorrect), skipped: Boolean(row.skipped) };
    }),
    mock.result?.timeSpentSec || {},
    { minutes: mock.config?.minutes },
    mock.result?.score ?? null,
  );
}

/** Exam autopsy for a submitted paper (computed for legacy papers on read). */
app.get('/api/mock-exams/:id/autopsy', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const mock = await store.getMock(param(req.params.id));
  if (!mock || mock.ownerId !== user.id) return res.status(404).json({ error: 'Mock exam not found' });
  const autopsy = autopsyForMock(mock);
  if (!autopsy) return res.status(409).json({ error: 'Submit the paper first — the autopsy needs a graded attempt.' });
  // Misses are pre-joined with their repair context so "Send misses to
  // Undertow" is one tap (POST /api/flashcards/mint) instead of a second fetch.
  const rows = new Map((mock.result?.perQuestion || []).map((row: any) => [row.id, row]));
  const misses = (mock.questions || []).flatMap((q: any) => {
    const row: any = rows.get(q.id);
    if (!row || row.isCorrect || row.skipped) return [];
    const key: number[] = Array.isArray(row.correctAnswers) && row.correctAnswers.length
      ? row.correctAnswers
      : q.kind === 'msq' && Array.isArray(q.answers) && q.answers.length
        ? [...new Set<number>(q.answers)].sort((a: number, b: number) => a - b)
        : [q.answer];
    return [{
      id: q.id,
      question: q.question,
      subject: q.subject,
      topic: q.topic,
      topicId: topicIdForQuestion(mock.course, q.topic),
      selected: row.selected ?? null,
      correctIndices: key,
      correctAnswer: key.map((i: number) => q.options?.[i]).filter(Boolean).join(' · '),
      explanation: q.explanation || '',
      marksLost: row.delta ?? 0,
    }];
  });
  res.json({ mockId: mock.id, result: mock.result, autopsy, misses });
});

/**
 * One-click "Rebalance my week": narrative from the runtime examiner
 * (best-effort) + the deterministic autopsy blocks, persisted as today's
 * Dean-confirmed plan override.
 */
app.post('/api/mock-exams/:id/rebalance', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const mock = await store.getMock(param(req.params.id));
  if (!mock || mock.ownerId !== user.id) return res.status(404).json({ error: 'Mock exam not found' });
  const autopsy = autopsyForMock(mock);
  if (!autopsy) return res.status(409).json({ error: 'Submit the paper first.' });
  const perSubject = new Map<string, { correct: number; total: number; timeSec: number }>();
  for (const row of autopsy.perQuestion) {
    const entry = perSubject.get(row.subject) || { correct: 0, total: 0, timeSec: 0 };
    entry.total += 1;
    if (row.isCorrect) entry.correct += 1;
    entry.timeSec += row.timeSpentSec || 0;
    perSubject.set(row.subject, entry);
  }
  let narrative: any = null;
  try {
    const response = await runtimeFetch(`${runtime}/v1/mock-analysis`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        course: mock.course, score: mock.result?.score ?? 0, max_marks: mock.result?.maxMarks ?? 1,
        accuracy: mock.result?.accuracy ?? 0,
        per_subject: [...perSubject.entries()].map(([subject, v]) => ({ subject, correct: v.correct, total: v.total, timeSec: v.timeSec })),
        mistakes: autopsy.repairTopics, autopsy,
      }),
      signal: AbortSignal.timeout(bestEffortRuntimeTimeoutMs),
    });
    if (response.ok) narrative = await response.json();
    else console.error({ kind: 'mock_analysis_runtime_rejected', ownerId: user.id, status: response.status });
  } catch (error) {
    console.error({ kind: 'mock_analysis_runtime_failed', ownerId: user.id, error: String((error as Error)?.message || error).slice(0, 300) });
  }
  if (!narrative?.summary) {
    narrative = {
      summary: autopsy.recommendations[0] || 'Balanced paper — raise the difficulty.',
      strengths: [`${autopsy.quadrants['fast-correct']} fast-correct answers show solid automaticity.`],
      weaknesses: autopsy.repairTopics.map((t: string) => `Slow-wrong pattern in ${t}.`),
      next_steps: autopsy.recommendations.slice(0, 3),
      provider: 'local-autopsy',
    };
  }
  const blocks = autopsy.rebalanceBlocks.map((b: any) => ({ ...b }));
  const totalMinutes = blocks.reduce((n: number, b: any) => n + (Number(b.minutes) || 0), 0);
  const goal = goalFor(user, String(mock.course || ''));
  const profile = await refreshLearnerProfile(store, user, goal).catch((error) => {
    console.error({ kind: 'learner_profile_refresh_failed', ownerId: user.id, goal, where: 'mock-rebalance', error: String((error as Error)?.message || error).slice(0, 300) });
    return null;
  });
  if (profile) {
    await store.saveLearnerProfile({
      ...profile,
      planOverride: {
        date: dateKey(), blocks, totalMinutes, source: 'exam-autopsy', confirmedAt: now(),
        focusTopicIds: [...new Set<string>((mock.questions || []).filter((q: any) => autopsy.repairTopics.includes(String(q.topic || ''))).map((q: any) => topicIdForQuestion(goal, q.topic || '')))],
      },
      updatedAt: now(),
    });
  }
  res.json({ mockId: mock.id, autopsy, narrative, plan: { date: dateKey(), blocks, totalMinutes, provider: 'dean-confirm:exam-autopsy' } });
});


// ---------------------------------------------------------- Feynman teach-back

const FEYNMAN_STOPWORDS = new Set(['with', 'from', 'that', 'this', 'when', 'where', 'which', 'about', 'first', 'parts', 'part', 'chapter', 'lesson', 'practice', 'example', 'examples']);

function feynmanKeyTerms(topicId: string): string[] {
  const topic = getTopic(topicId);
  if (!topic) return [];
  let headings: string[] = [];
  try {
    const pack = buildLocalPack(topicId, topic, 'standard') as any;
    headings = (pack?.notes?.sections || []).map((sec: any) => String(sec.heading || ''));
  } catch { /* fall back to the title alone */ }
  const words = `${topic.title} ${headings.join(' ')}`.toLowerCase().split(/[^a-z0-9]+/);
  return [...new Set(words.filter((w) => w.length >= 5 && !FEYNMAN_STOPWORDS.has(w)))].slice(0, 24);
}

function localFeynmanGrade(text: string, keyTerms: string[]) {
  const lower = text.toLowerCase();
  const hit = (terms: string[]) => terms.filter((t) => lower.includes(t));
  const hits = hit(keyTerms.length ? keyTerms : ['invariant']);
  const coverage = keyTerms.length ? hits.length / keyTerms.length : 0.5;
  const invariantHit = hit(['invariant', 'always holds', 'never changes', 'at every step', 'preserved', 'guarantee']).length;
  const edgeHit = hit(['empty', 'edge', 'zero', 'null', 'none', 'overflow', 'worst case', 'boundary', 'first input', 'single']).length;
  const accuracy = Math.round(40 * Math.min(1, 0.25 + coverage * 0.95));
  const invariantClarity = Math.round(30 * (invariantHit >= 2 ? 1 : invariantHit === 1 ? 0.7 : lower.length > 400 ? 0.4 : 0.15));
  const edgeCases = Math.round(30 * Math.min(1, edgeHit * 0.34));
  const missed = keyTerms.filter((t) => !hits.includes(t)).slice(0, 3);
  return {
    score: { accuracy, invariantClarity, edgeCases, total: accuracy + invariantClarity + edgeCases },
    feedback: coverage >= 0.5
      ? ' solid core — you covered most of the chapter\'s key ideas in your own words.'
      : 'Partial coverage: name the governing invariant explicitly and weave in the chapter\'s key terms.',
    followUps: [
      missed[0] ? `You didn\'t mention “${missed[0]}” — where does it bite first?` : 'What is the smallest input that could break your explanation?',
      edgeHit ? 'Walk that edge case step by step — what stays true?' : 'What happens with an empty or single-element input?',
    ],
    misconceptions: missed.map((t) => `Teach-back skipped “${t}”`),
  };
}

app.post('/api/feynman', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const topicId = String(req.body?.topicId || '');
  const topic = getTopic(topicId);
  if (!topic) return res.status(400).json({ error: 'Unknown topic' });
  const text = String(req.body?.text || '').trim().slice(0, 2000);
  if (text.length < 40) return res.status(400).json({ error: 'Teach it back in 3–5 sentences first (a little more text helps the grader).' });
  const keyTerms = feynmanKeyTerms(topicId);
  let packExcerpt = '';
  try {
    const pack = buildLocalPack(topicId, topic, 'standard') as any;
    packExcerpt = (pack?.notes?.sections || []).slice(0, 3).map((sec: any) => `${sec.heading}: ${String(sec.body || '').slice(0, 400)}`).join('\n');
  } catch { /* runtime/local grading still works without the excerpt */ }

  let graded: any = null;
  let provider = 'local-rubric';
  try {
    const response = await runtimeFetch(`${runtime}/v1/feynman`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ topic_id: topicId, topic_title: topic.title, text, key_terms: keyTerms, lesson_excerpt: packExcerpt.slice(0, 3000) }),
      signal: AbortSignal.timeout(modelRuntimeTimeoutMs),
    });
    if (response.ok) {
      const data: any = await response.json().catch(() => null);
      if (data?.score && typeof data.score.total === 'number') { graded = data; provider = 'agent'; }
    } else {
      console.error({ kind: 'feynman_runtime_rejected', ownerId: user.id, status: response.status });
    }
  } catch (error) {
    console.error({ kind: 'feynman_runtime_failed', ownerId: user.id, error: String((error as Error)?.message || error).slice(0, 300) });
  }
  if (!graded) graded = localFeynmanGrade(text, keyTerms);

  const score = {
    accuracy: Math.max(0, Math.min(40, Math.round(Number(graded.score.accuracy) || 0))),
    invariantClarity: Math.max(0, Math.min(30, Math.round(Number(graded.score.invariantClarity) || 0))),
    edgeCases: Math.max(0, Math.min(30, Math.round(Number(graded.score.edgeCases) || 0))),
    total: 0,
  };
  score.total = score.accuracy + score.invariantClarity + score.edgeCases;
  const followUps = (Array.isArray(graded.followUps) ? graded.followUps : []).map((f: any) => String(f).slice(0, 300)).slice(0, 2);
  const misconceptions = (Array.isArray(graded.misconceptions) ? graded.misconceptions : []).map((m: any) => String(m).slice(0, 200)).slice(0, 3);

  if (misconceptions.length) {
    try {
      const goal = goalFor(user);
      const existing = await store.getLearnerProfile(user.id, goal);
      const base = existing || buildLearnerProfile({ user, goal, progress: [], mistakes: [], reviews: [], existing: null });
      let ledger = base.activeMisconceptions;
      for (const misconception of misconceptions) {
        ledger = upsertMisconception(ledger, { topicId, concept: topic.title, misconception, source: 'feynman' }, now());
      }
      await store.saveLearnerProfile({ ...base, activeMisconceptions: ledger, updatedAt: now() });
    } catch { /* the grade below is still returned */ }
  }
  // Phase 1: the teach-back itself teaches the companion — analogies that
  // clicked and gaps that surfaced become inspectable `agent_memories`.
  try {
    const drafts = memoriesFromFeynman({
      ownerId: user.id, topicId, topicTitle: topic.title, text,
      misconceptions, scoreTotal: score.total, nowIso: now(),
    });
    for (const draft of drafts) await store.saveAgentMemory(draft);
  } catch { /* grading already succeeded; memory distillation is additive */ }
  const xpAwarded = score.total >= 60 ? 60 : Math.round(score.total / 2);
  void awardXp(user.id, xpAwarded, { kind: 'feynman', extra: { topicId, score: score.total } });
  if (score.total >= 60) await recordLessonCompletion({ ownerId: user.id, topicId });
  res.json({
    topicId, score, xpAwarded, mastered: score.total >= 60,
    feedback: String(graded.feedback || '').slice(0, 600),
    followUps, misconceptions, provider,
  });
});

// ---------------------------------------------------------- code verify (adversarial inputs)

app.post('/api/code/verify', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const language = String(req.body?.language || 'python').toLowerCase();
  const code = String(req.body?.code || '');
  const problem = String(req.body?.problem || 'General code review').slice(0, 2000);
  if (!['python', 'javascript', 'typescript'].includes(language)) {
    return res.status(400).json({ error: 'Code verification supports Python and JavaScript.' });
  }
  if (code.length < 10 || code.length > 20_000) {
    return res.status(400).json({ error: 'Paste a snippet between 10 and 20,000 characters.' });
  }
  try {
    const response = await runtimeFetch(`${runtime}/v1/evaluate-code`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ language, code, problem }),
      signal: AbortSignal.timeout(modelRuntimeTimeoutMs),
    });
    if (response.ok) {
      const review: any = await response.json().catch(() => null);
      if (review && typeof review.verdict === 'string') {
        // Pick known fields + caps (item 8c) — never spread runtime JSON raw.
        const rawInputs = review.adversarial_inputs || review.adversarialInputs || [];
        const strList = (v: any, cap: number, len: number) => (Array.isArray(v) ? v : []).map((x: any) => String(x).slice(0, len)).slice(0, cap);
        const correctedCode = typeof review.corrected_code === 'string' ? review.corrected_code.slice(0, 8000) : (typeof review.correctedCode === 'string' ? review.correctedCode.slice(0, 8000) : null);
        return res.json({
          verdict: review.verdict.slice(0, 200),
          score: Math.max(0, Math.min(100, Math.round(Number(review.score) || 0))),
          findings: strList(review.findings, 8, 500),
          strengths: strList(review.strengths, 8, 500),
          complexity: String(review.complexity || '').slice(0, 200),
          corrected_code: correctedCode,
          correctedCode,
          adversarialInputs: strList(rawInputs, 5, 500),
          provider: 'agent',
        });
      }
    } else {
      console.error({ kind: 'code_verify_runtime_rejected', ownerId: user.id, status: response.status });
    }
  } catch (error) {
    console.error({ kind: 'code_verify_runtime_failed', ownerId: user.id, error: String((error as Error)?.message || error).slice(0, 300) });
  }
  res.json({
    verdict: 'unavailable', score: 0, findings: [], strengths: [], complexity: '',
    corrected_code: null, adversarialInputs: [], provider: 'local', degraded: true,
  });
});

// ------------------------------------------------------------------ doubts

app.post('/api/doubt', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const question = String(req.body?.question || '').trim();
  const topicId = req.body?.topicId ? String(req.body.topicId) : null;
  if (question.length < 3 || question.length > 2000) return res.status(400).json({ error: 'Ask a specific question (3–2000 characters).' });
  if (topicId && !getTopic(topicId)) return res.status(400).json({ error: 'Unknown topic' });
  const topic = topicId ? getTopic(topicId) : null;
  let lessonContext = String(req.body?.context || '');
  if (!lessonContext && topicId) {
    const saved = await store.getContent(user.id, topicId);
    lessonContext = (saved?.package?.notes?.sections || []).slice(0, 2).map((s: any) => `${s.heading}: ${String(s.body || '').slice(0, 400)}`).join('\n\n');
  }
  const startedAt = Date.now();
  try {
    const response = await runtimeFetch(`${runtime}/v1/doubt-solve`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ topic_id: topicId, messages: [{ role: 'user', content: question }], lesson_context: lessonContext.slice(0, 4000) }),
      signal: AbortSignal.timeout(modelRuntimeTimeoutMs),
    });
    if (response.ok) {
      const data = await response.json();
      // Item 8c: runtime reply is untrusted — must be a string within cap,
      // else degrade to the direct-model/local paths below.
      const reply = typeof data?.reply === 'string' ? data.reply.slice(0, 4000) : '';
      if (reply.trim()) {
        return res.json({ answer: reply, provider: 'agent', topicId, related: [] });
      }
      console.error({ kind: 'doubt_runtime_reply_invalid', ownerId: user.id, error: 'reply missing/not a string/empty' });
    } else {
      const bodyText = await response.text().catch(() => '');
      console.error({ kind: 'doubt_runtime_rejected', ownerId: user.id, status: response.status, detail: bodyText.slice(0, 240) });
    }
  } catch (error) {
    console.error({ kind: 'doubt_runtime_fetch_failed', ownerId: user.id, error: String((error as Error)?.message || error).slice(0, 300) });
  }

  // Direct model when the runtime is unavailable — doubts deserve a real answer.
  // It gets only the time left in the overall budget (runtime attempt already
  // spent part of it), so the chain can never stack two full timeouts.
  const directBudgetMs = remainingModelBudgetMs(startedAt);
  if (directBudgetMs > 5_000) try {
    const doubtContext: DoubtContext = {
      learnerName: user.name, skillLevel: user.skillLevel,
      goal: goalFor(user),
      goalTitle: GOAL_TITLES[goalFor(user)] || 'your syllabus',
      topic,
    };
    const system = `${buildDoubtSystemPrompt(doubtContext)}${lessonContext ? `\n\nLesson context:\n${lessonContext.slice(0, 3000)}` : ''}`;
    const result = await completeChat([{ role: 'system', content: system }, { role: 'user', content: question }], { budgetMs: directBudgetMs });
    return res.json({ answer: result.text, provider: 'direct-model', model: result.model, topicId, related: [] });
  } catch (error) {
    console.error({ kind: 'doubt_direct_model_failed', ownerId: user.id, error: String((error as Error)?.message || error).slice(0, 300) });
  }

  const related = QUESTION_BANK
    .map((item) => ({ ...item, _score: searchScore(question, `${item.question} ${item.subject} ${item.topic}`) + (topic ? searchScore(topic.title, `${item.subject} ${item.topic}`) : 0) }))
    .filter((item) => item._score > 0)
    .sort((a, b) => b._score - a._score)
    .slice(0, 3)
    // Audit M2: pre-attempt review rows never carry answer keys or notes.
    .map(({ answer: _a, answers: _as, explanation: _e, distractorNotes: _d, _score: _s, ...rest }) => rest);
  const doubtFallback = localDoubtReply({
    learnerName: user.name, skillLevel: user.skillLevel,
    goal: goalFor(user),
    goalTitle: GOAL_TITLES[goalFor(user)] || 'your syllabus',
    topic,
  }, question);
  const answer = related.length
    ? `${doubtFallback}\n\nRelated solved patterns in your bank: ${related.map((r) => `“${r.question.slice(0, 60)}…”`).join(' ')}`
    : doubtFallback;
  res.json({ answer, provider: 'local-guide', topicId, related });
});

// --------------------------------------------------------------- diagnostic

const DIAGNOSTIC_IDS = [
  'gate-cse-2024-apt-train', 'gate-cse-2024-cn-tcp', 'gate-cse-2023-os-scheduling',
  'gate-cse-2022-db-normalization', 'gate-cse-2023-algo-knapsack',
];

app.get('/api/diagnostic', async (req: Request, res: Response) => {
  const questions = DIAGNOSTIC_IDS.map((id) => questionById(id)).filter(Boolean) as any[];
  const pool = questions.length === 5 ? questions : filterQuestions({ course: 'gate-cs', source: 'all' }).filter((q) => !isMsq(q)).slice(0, 5);
  res.json({ questions: stripAnswers(pool), total: pool.length });
});

app.post('/api/diagnostic', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const answers = Array.isArray(req.body?.answers) ? req.body.answers : [];
  const breakdown = answers.slice(0, 10).map((a: any) => {
    const canonical = questionById(String(a.questionId || ''));
    if (!canonical) return null;
    const selected = Number(a.selected);
    return {
      questionId: canonical.id, correct: selected === canonical.answer,
      correctAnswer: canonical.options[canonical.answer], explanation: canonical.explanation,
    };
  }).filter(Boolean);
  const score = breakdown.filter((b: any) => b.correct).length;
  const recommendedLevel = score <= 1 ? 'beginner' : score <= 3 ? 'intermediate' : 'advanced';
  await store.upsertUser({ ...user, skillLevel: recommendedLevel, updatedAt: now() });
  void logActivity(user.id, 'diagnostic', { score, total: breakdown.length });
  res.json({ score, total: breakdown.length, recommendedLevel, breakdown });
});

// ---------------------------------------------------------------- analytics

app.get('/api/analytics/weekly', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const snap = await snapshot(user.id);
  const days: any[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const date = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
    const dayAttempts = snap.verifiedAttempts.filter((a) => dateKey(a.answeredAt || '') === date);
    const reviews = snap.reviews.filter((r) => dateKey(r.updatedAt || '') === date).length;
    days.push({
      date,
      label: new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
      attempts: dayAttempts.length,
      correct: dayAttempts.filter((a) => a.correct).length,
      xp: dayAttempts.reduce((n, a) => n + xpForAttempt(Boolean(a.correct), difficultyOf(String(a.questionId || ''))), 0) + reviews * 4,
      reviews,
    });
  }
  const totals = {
    attempts: snap.verifiedAttempts.length,
    accuracy: accuracyOf(snap.verifiedAttempts),
    xp: await store.getUserXpBalance(user.id).catch(() => xpFromSnapshot(snap)),
    activeDays: streakInfo(snap.verifiedAttempts.map((a) => dateKey(a.answeredAt || ''))).activeDays,
    reviews: snap.reviews.length,
    mocks: snap.mocks.filter((m) => m.status === 'submitted').length,
  };
  res.json({ days, totals });
});

// -------------------------------------------------------------- achievements

app.get('/api/achievements', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const snap = await snapshot(user.id);
  const ordered = [...snap.verifiedAttempts].sort((a, b) => String(a.answeredAt).localeCompare(String(b.answeredAt)));
  const seenWrong = new Set<string>();
  let comebacks = 0;
  for (const attempt of ordered) {
    const key = String(attempt.questionId || attempt.id);
    if (!attempt.correct) seenWrong.add(key);
    else if (attempt.repairedFromWrong || seenWrong.has(key)) { comebacks += 1; seenWrong.delete(key); }
  }
  const submitted = snap.mocks.filter((m) => m.status === 'submitted');
  const xp = await store.getUserXpBalance(user.id).catch(() => xpFromSnapshot(snap));
  const achievements = achievementsFor({
    completedTopics: snap.progress.filter((p) => p.completed).length,
    totalAttempts: snap.verifiedAttempts.length,
    accuracy: accuracyOf(snap.verifiedAttempts),
    reviews: snap.reviews.length,
    mocksSubmitted: submitted.length,
    bestMockPct: submitted.reduce((best, m) => Math.max(best, Number(m.result?.pct || 0)), 0),
    helpfulUpvotes: snap.helpfulUpvotes,
    level: levelForXp(xp).level,
    pyqAttempts: snap.verifiedAttempts.filter((a) => questionById(String(a.questionId || ''))?.source === 'gate-pyq').length,
    comebacks,
    streak: streakInfo(snap.verifiedAttempts.map((a) => dateKey(a.answeredAt || ''))).current,
  });
  res.json({ achievements, unlocked: achievements.filter((a) => a.unlocked).length, total: achievements.length, xp, level: levelForXp(xp) });
});

// ----------------------------------------------- universes, lesson nav, daily

app.get('/api/universes', (_req: Request, res: Response) => {
  const universes = Object.entries(catalogs).map(([goal, topics]) => ({
    goal,
    title: { 'gate-cs': 'GATE CSE', 'web-dev': 'Full-stack Engineering', 'ai-ml': 'AI / ML Engineering' }[goal] || goal,
    topics: topics.length,
    modules: new Set(topics.map((t) => t.module)).size,
  }));
  res.json({ universes });
});

// Reading Room: curated free blogs/resources, scoped to a learning universe.
// Optional `module` narrows to one syllabus module; `q` is a free-text search.
app.get('/api/resources', (req: Request, res: Response) => {
  const goal = String(req.query.goal || 'gate-cs');
  const module = req.query.module ? String(req.query.module) : undefined;
  const q = req.query.q ? String(req.query.q) : undefined;
  const { goal: safeGoal, resources, modules } = resourcesFor(goal, module, q);
  res.json({ goal: safeGoal, resources, modules });
});

app.get('/api/lesson/:goal/:topicId/nav', (req: Request, res: Response) => {
  const topics = getCatalog(param(req.params.goal));
  const index = topics.findIndex((t) => t.id === param(req.params.topicId));
  if (index < 0) return res.status(404).json({ error: 'Unknown topic' });
  res.json({
    index,
    prev: index > 0 ? { topicId: topics[index - 1].id, title: topics[index - 1].title } : null,
    next: index < topics.length - 1 ? { topicId: topics[index + 1].id, title: topics[index + 1].title } : null,
  });
});

function topicIdForQuestion(goal: string, topicTitle: string): string {
  const catalog = getCatalog(goal);
  const needle = topicTitle.toLowerCase();
  const match = catalog.find((t) => {
    const title = t.title.toLowerCase();
    return title === needle || title.includes(needle) || needle.includes(title.split(' ')[0]);
  });
  return (match || catalog[0])?.id || `${goal}-fallback`;
}

app.get('/api/challenge/daily', (req: Request, res: Response) => {
  const goal = String(req.query.goal || 'gate-cs');
  const seed = `${goal}:${dateKey()}`;
  // Daily challenge grades one selectedAnswer, so MSQ rows are excluded.
  const pool = filterQuestions({ course: goal }).filter((q) => !isMsq(q));
  const question = seededShuffle(pool, `${seed}:question`)[0];
  if (!question) return res.status(404).json({ error: 'No daily challenge available for this goal.' });
  res.json({
    date: dateKey(),
    topicId: topicIdForQuestion(goal, question.topic),
    question: stripAnswers([question])[0],
  });
});

// -------------------------------------------------------------------- notes

app.get('/api/notes/:topicId', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const note = await store.getNote(user.id, param(req.params.topicId));
  // Missing notes are the normal first-visit state — answer quietly instead of
  // making every lesson open log a 404.
  res.json({ text: note?.text || '', updatedAt: note?.updatedAt || null });
});

app.put('/api/notes/:topicId', async (req: Request, res: Response) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const topicId = param(req.params.topicId);
  const text = String(req.body?.text || '').slice(0, 20_000);
  const note = await store.saveNote({ id: `${user.id}:${topicId}`, ownerId: user.id, topicId, text, updatedAt: now() });
  res.json({ text: note.text, updatedAt: note.updatedAt });
});

// ================================================== runtime job orchestration

async function updateJob(id: string, patch: Record<string, unknown>, expected?: { status?: string; dispatchAttempts?: number }) {
  const job = await store.updateJob(id, { ...patch, updatedAt: now() }, expected);
  // H1: SSE subscribers see the same stripped shape as GET /api/jobs/:id —
  // the RETURNED job keeps the full package for internal persistence.
  if (job) emit(id, stripJobAnswers(job));
  return job;
}

/**
 * Keep provider output focused on the evidence-sensitive explanation.  The
 * local tutorial supplies the durable supporting layer (code, diagrams,
 * checklists, source links) for every syllabus topic, so an online lesson does
 * not need a second long model call to be useful.
 */
function attachLocalCompanion(packageData: any, topicId: string): any {
  const topic = getTopic(topicId);
  if (!topic || !packageData) return packageData;
  const depth = (['eli5', 'standard', 'deep'] as const).includes(packageData.depth)
    ? packageData.depth as PackDepth
    : 'standard';
  const local = buildLocalPack(topicId, topic, depth);
  const existingVideos = Array.isArray(packageData.videos) ? packageData.videos : [];
  const localVideos = Array.isArray(local.videos) ? local.videos : [];
  const videos = [...existingVideos, ...localVideos]
    .filter((video, index, all) => video?.url && all.findIndex((candidate) => candidate?.url === video.url) === index)
    .slice(0, 4);
  return {
    ...packageData,
    codeExamples: Array.isArray(packageData.codeExamples) && packageData.codeExamples.length ? packageData.codeExamples : local.codeExamples,
    diagrams: Array.isArray(packageData.diagrams) && packageData.diagrams.length ? packageData.diagrams : local.diagrams,
    cheatSheet: Array.isArray(packageData.cheatSheet) && packageData.cheatSheet.length ? packageData.cheatSheet : local.cheatSheet,
    videos,
    localCompanion: {
      title: `Quick reference for ${topic.title}`,
      summary: 'The generated chapter above is paired with local worked examples, visual maps, recall checks, and source links. Open a section only when you need that extra support.',
      sections: local.notes.sections.slice(1, 3),
      sources: local.verification.sourceRefs || [],
    },
    verification: {
      ...packageData.verification,
      localCompanion: true,
      localReferences: local.verification.sourceRefs || [],
    },
  };
}

/**
 * Recovery gate for topic jobs. Fresh topics may fall back to the local kit so
 * learning never stops — but a *regeneration* that already has a saved kit
 * fails loudly instead of overwriting it with an identical placeholder.
 *
 * The failure carries structured diagnostics (stage, reason, retryable) so the
 * UI can say what actually happened instead of "the AI team is offline".
 */
async function fallbackOrFail(id: string, topicId: string, reason: string, detail: { stage?: string; errorCode?: string } = {}) {
  const job = await store.getJob(id);
  const summary = summarizeFailure(reason);
  console.error(`[job ${id}] generation failed (${detail.errorCode || 'ai_unavailable'}): ${String(reason).slice(0, 500)} — learner sees: ${summary}`);
  const stage = detail.stage || 'Provider';
  if (job?.regenerate && job?.hadContent) {
    return updateJob(id, {
      status: 'failed',
      stage,
      errorCode: detail.errorCode || 'ai_unavailable',
      message: `Your saved kit was kept untouched — ${summary}. Try again in a few minutes.`,
      diagnostics: { stage, reason: summary, retryable: true, savedKitKept: true },
    });
  }
  if (recoverWithLocalFallback) {
    const before = await store.getJob(id);
    await runLocalFallback(id, topicId);
    const after = await store.getJob(id);
    if (after && after.status === 'completed' && before) {
      await updateJob(id, { diagnostics: { stage: detail.stage || 'Runtime', reason: summary, retryable: true, servedAuthoredChapter: true } });
    }
    return;
  }
  return updateJob(id, {
    status: 'failed',
    stage,
    errorCode: detail.errorCode || 'ai_unavailable',
    message: `${summary[0].toUpperCase()}${summary.slice(1)}. Please retry in a few minutes.`,
    diagnostics: { stage, reason: summary, retryable: true, savedKitKept: false },
  });
}

/** Runtime HTTP failure classification (item 4): 4xx (except 429) is a
 *  permanent rejection — fail fast instead of retrying for 180s. 5xx,
 *  429, and network errors are transient and retry within the deadline. */
export function classifyRuntimeFailure(status: number): 'fatal' | 'retryable' {
  return status >= 400 && status < 500 && status !== 429 ? 'fatal' : 'retryable';
}

/** Claim (queued->dispatching) then dispatch. Only the claim winner runs. */
async function startJobDispatch(id: string, topicId: string, depth: string = 'standard') {
  const claimed = await store.claimJob(id).catch(() => null);
  if (!claimed) return;
  await dispatchJob(id, topicId, depth);
}

/** Reclaim an expired queued/dispatching/running job (claim winner only). */
async function reclaimStaleJob(id: string, topicId: string) {
  const job = await store.getJob(id).catch(() => null);
  if (!job) return;
  if ((Number(job.dispatchAttempts) || 0) >= 3) {
    // M3: re-read before failing — a job that was just claimed/completed by
    // a peer must not be failed by a stale snapshot. Only fail when the
    // FRESH row is still in a stale active status with the same attempt
    // count (conditional update by status+attempt), and null means a peer
    // changed it first.
    const fresh = await store.getJob(id).catch(() => null);
    if (!fresh) return;
    const stillStaleStatus = ['queued', 'running', 'dispatching'].includes(String(fresh.status));
    const stillStaleTime = String(fresh.updatedAt || fresh.createdAt || '') <= new Date(Date.now() - staleJobRecoveryMs).toISOString();
    if (!stillStaleStatus || !stillStaleTime) return;
    await updateJob(id, {
      status: 'failed', errorCode: 'attempts_exceeded',
      message: 'This generation gave up after repeated interruptions — please start it again.',
      diagnostics: { stage: 'Runtime', reason: 'attempt cap reached', retryable: false, savedKitKept: Boolean(fresh.hadContent) },
    }, { status: String(fresh.status), dispatchAttempts: Number(fresh.dispatchAttempts || 0) }).catch(() => null);
    return;
  }
  // Claimable only when still older than the recovery cutoff — a concurrent
  // GET whose winner just claimed (updatedAt=now) can never steal it back.
  const staleBeforeIso = new Date(Date.now() - staleJobRecoveryMs).toISOString();
  const claimed = await store.claimJob(id, staleBeforeIso).catch(() => null);
  if (!claimed) return;
  // Prefer re-entering the runtime at its persisted checkpoint (it resumes
  // only missing sections). No runtime state (404) falls back to the old paths.
  if (await resumeRuntimeJob(id)) return;
  if (recoverWithLocalFallback) await runLocalFallback(id, topicId);
  else await dispatchJob(id, topicId, job.depth || 'standard');
}

/** Ask the runtime to continue a job from its durable checkpoint. */
async function resumeRuntimeJob(id: string): Promise<boolean> {
  try {
    const response = await runtimeFetch(`${runtime}/v1/topic-jobs/${id}/resume`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}',
      signal: AbortSignal.timeout(Math.min(runtimeTimeoutMs, 15_000)),
    });
    if (!response.ok) return false;
    await updateJob(id, { status: 'running', stage: 'Companion', message: 'Resuming from the last checkpoint' });
    void syncRuntimeJob(id);
    return true;
  } catch {
    return false;
  }
}

/**
 * Background sweeper (item 4): recover expired legacy jobs (attempt cap 3),
 * bounded to 10 claims per tick. Exported so tests can drive it directly;
 * the boot interval runs it every 30s alongside the module sweepers.
 */
export async function sweepStaleLegacyJobs(nowMs: number = Date.now(), limit = 10): Promise<string[]> {
  const cutoffIso = new Date(nowMs - staleJobRecoveryMs).toISOString();
  const stale = await store.listStaleJobs(cutoffIso, limit).catch(() => [] as any[]);
  const recovered: string[] = [];
  for (const job of stale) {
    recovered.push(job.id);
    await reclaimStaleJob(job.id, job.topicId).catch((error) => {
      console.error({ kind: 'legacy_job_sweep_failed', jobId: job.id, error: String((error as Error)?.message || error).slice(0, 300) });
    });
  }
  return recovered;
}

async function dispatchJob(id: string, topicId: string, depth: string = 'standard') {
  const job = await store.getJob(id);
  const learner = await store.getUser(job?.ownerId || '');
  const generationMode = isGenerationMode(job?.generationMode)
    ? job.generationMode
    : (resolveGenerationIntent(undefined, job?.depth ?? depth)?.mode || DEFAULT_GENERATION_MODE);
  const readingLevel = isReadingLevel(job?.readingLevel)
    ? job.readingLevel
    : (isReadingLevel(learner?.skillLevel) ? learner.skillLevel : 'beginner');
  const manifest = job?.manifest || authoredManifestFor(topicId, generationMode, readingLevel);
  const payload = JSON.stringify({
    job_id: id, topic_id: topicId, depth,
    generation_mode: generationMode,
    reading_level: readingLevel,
    manifest: manifest || undefined,
    source_edition_id: job?.sourceEditionId || baselineEditionId(topicId),
    learner_level: learner?.skillLevel || 'beginner',
    daily_minutes: learner?.dailyMinutes || 60,
    force_research: Boolean(job?.regenerate),
  });
  // Cold starts on free tiers routinely take 40-60s just to accept the job.
  // The 30s request timeout used for everything else killed job creation
  // before the runtime even woke up — regeneration then failed "always",
  // while first-time topics quietly fell back to the authored chapter.
  // A refused connection fails instantly (it does not wait), so retry with
  // backoff across the whole wake window instead of one long request.
  const createTimeoutMs = process.env.NODE_ENV === 'test'
    ? 1_500
    : Math.max(runtimeTimeoutMs, 600_000);
  const deadline = Date.now() + createTimeoutMs;
  let attempt = 0;
  let lastError: any = null;
  while (Date.now() < deadline) {
    attempt += 1;
    try {
      const remaining = Math.max(5_000, deadline - Date.now());
      const response = await runtimeFetch(`${runtime}/v1/topic-jobs`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: payload,
        signal: AbortSignal.timeout(Math.min(remaining, 15_000)),
      });
      if (!response.ok) {
        if (response.status === 503) {
          const bodyText = await response.text().catch(() => '');
          if (/runtime_not_configured|LLM_API_KEY|OPENROUTER_API_KEY/i.test(bodyText)) {
            const summary = summarizeFailure(bodyText);
            console.error(`[job ${id}] runtime misconfigured (HTTP 503) — failing fast: ${bodyText.slice(0, 200)}`);
            await updateJob(id, {
              status: 'failed', stage: 'Runtime',
              errorCode: /runtime_not_configured/i.test(bodyText) ? 'runtime_not_configured' : 'provider_not_configured',
              message: `${summary[0].toUpperCase()}${summary.slice(1)}.`,
              diagnostics: { stage: 'Runtime', reason: bodyText.slice(0, 240) || 'runtime HTTP 503', retryable: false, savedKitKept: false },
            });
            return;
          }
        }
        if (classifyRuntimeFailure(response.status) === 'fatal') {
          warnRuntimeSecretMismatchOnce(response.status);
          const message = response.status === 401
            ? 'The AI runtime secret does not match between eduswarm-api (AGENT_RUNTIME_SECRET) and eduswarm-agent (RUNTIME_SECRET).'
            : 'The AI runtime rejected this generation request — please retry in a few minutes.';
          // Permanent rejection: fail fast with a code, no retry loop (item 4).
          console.error(`[job ${id}] runtime rejected dispatch with HTTP ${response.status} — failing fast`);
          await updateJob(id, {
            status: 'failed', stage: 'Runtime', errorCode: 'runtime_rejected',
            message,
            diagnostics: { stage: 'Runtime', reason: `runtime HTTP ${response.status}`, retryable: false, savedKitKept: false },
          });
          return;
        }
        throw new Error(`runtime ${response.status}`);
      }
      await updateJob(id, { status: 'running', stage: 'Companion', message: 'The learning team is on it' });
      void syncRuntimeJob(id);
      return;
    } catch (error: any) {
      lastError = error;
      // Retrying is safe: the runtime returns the existing job for a job_id
      // it already accepted, even if an earlier response timed out client-side.
      const delayMs = Math.min(5_000, 1_000 + attempt * 500);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  await fallbackOrFail(id, (await store.getJob(id))?.topicId || 'algo-complexity', `The agent runtime is unavailable (${String(lastError?.message || lastError).slice(0, 160)}); please retry later.`, { stage: 'Runtime', errorCode: 'runtime_unreachable' });
}

async function syncRuntimeJob(id: string) {
  const deadline = Date.now() + runtimeMaxWaitMs;
  let attempt = 0;
  // Backoff polling: frequent at first (jobs usually finish quickly), then
  // sparse (600 polls at 1s was a busy loop against a sleeping runtime).
  while (Date.now() < deadline) {
    attempt += 1;
    const delayMs = Math.min(5000, 1000 + attempt * 300);
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    try {
      const response = await runtimeFetch(`${runtime}/v1/topic-jobs/${id}`, { signal: AbortSignal.timeout(5000) });
      if (!response.ok) { warnRuntimeSecretMismatchOnce(response.status); throw new Error('runtime polling failed'); }
      const remote = (await response.json()) as any;
      const latest = remote.events?.at(-1);
      if (latest) await updateJob(id, { stage: latest.agent, message: latest.message });
      if (remote.status === 'failed' || remote.status === 'missing') {
        return void (await fallbackOrFail(id, (await store.getJob(id))?.topicId || 'algo-complexity', remote.error || latest?.message || 'The agent runtime could not complete this topic.', { stage: latest?.agent || 'Runtime', errorCode: 'runtime_failed' }));
      }
      if (remote.status === 'completed') {
        const current = await store.getJob(id);
        if (current?.status === 'completed') return;
        if (!remote.package?.topicId || remote.package.verification?.status !== 'approved') throw new Error('invalid verified package');
        const packageData = attachLocalCompanion(remote.package, current?.topicId || remote.package.topicId);
        // Preserve the authored baseline and append an immutable AI edition;
        // a failed publication never replaces what the learner already has.
        let published = packageData;
        if (current) {
          try {
            published = await publishChapterEdition({ ownerId: current.ownerId, topicId: current.topicId || remote.package.topicId, packageData, kind: 'ai', job: current, jobId: id });
          } catch (error) {
            console.error({ kind: 'edition_publish_failed', jobId: id, error: String((error as Error)?.message || error).slice(0, 300) });
            await updateJob(id, {
              status: 'failed', stage: 'Publisher', errorCode: 'edition_publish_failed',
              message: 'The chapter was generated but could not be saved as a new edition. Your current chapter is untouched — please retry.',
              diagnostics: { stage: 'Publisher', reason: 'edition publish failed', retryable: true, savedKitKept: true },
            });
            return;
          }
        }
        const completed = await updateJob(id, { status: 'completed', package: published });
        if (completed) {
          await recordLessonCompletion({ ownerId: completed.ownerId, topicId: completed.topicId, regenerate: completed.regenerate, hadContent: completed.hadContent });
        }
        return;
      }
    } catch { /* keep polling until the deadline */ }
  }
  await fallbackOrFail(id, (await store.getJob(id))?.topicId || 'algo-complexity', 'The agent team timed out; please retry.', { stage: 'Runtime', errorCode: 'runtime_timeout' });
}

/**
 * Publish one chapter edition (audit P1/P4). The authored chapter is saved as
 * an immutable baseline before the first generated version; every later
 * version appends and moves the active pointer. `contents` stays as the
 * active-edition projection older clients and list views already read.
 */
async function publishChapterEdition(args: {
  ownerId: string; topicId: string; packageData: any;
  kind: 'ai' | 'local'; job?: any; jobId?: string;
}): Promise<any> {
  const { ownerId, topicId, kind } = args;
  const topic = getTopic(topicId);
  let editions = await store.listEditions(ownerId, topicId).catch(() => [] as any[]);
  if (!editions.length) {
    // Preserve whatever the learner already has: the legacy content row if it
    // exists, otherwise the authored chapter. A topic without an authored
    // lesson has no baseline to preserve, but that must not discard a valid
    // generated chapter.
    let baseline: any = null;
    try { baseline = (await store.getContent(ownerId, topicId))?.package || null; } catch { baseline = null; }
    if (!baseline && topic) {
      try { baseline = buildLocalPack(topicId, topic, 'standard'); }
      catch (error) {
        console.error({ kind: 'baseline_edition_unavailable', ownerId, topicId, error: String((error as Error)?.message || error).slice(0, 300) });
      }
    }
    if (baseline) {
      const authoredBaseline = Boolean(baseline?.authored || baseline?.verification?.status === 'local');
      const saved = await store.saveEdition({
        id: authoredBaseline ? baselineEditionId(topicId) : `legacy:${topicId}:v1`,
        ownerId, topicId, version: 1, kind: authoredBaseline ? 'authored_baseline' : 'ai',
        parentEditionId: null,
        generationMode: authoredBaseline ? 'authored_baseline' : (baseline?.generationMode || 'complete_chapter'),
        readingLevel: baseline?.readingLevel || 'beginner',
        model: baseline?.edition?.model || (authoredBaseline ? 'EduSwarm authored curriculum' : 'agent-runtime'),
        promptVersion: baseline?.edition?.promptVersion || baseline?.manifest?.promptVersion || AUTHORED_PROMPT_VERSION,
        quality: baseline?.edition?.quality || baseline?.quality || {},
        package: baseline, createdAt: now(), createdBy: 'pre-editions-content',
      });
      await store.activateEdition(ownerId, topicId, saved.id);
      editions = [saved];
    }
  }
  const active = await store.getActiveEdition(ownerId, topicId).catch(() => null);
  const basePackage = { ...args.packageData };
  const generationMode = basePackage.manifest?.mode || basePackage.generationMode || args.job?.generationMode || 'complete_chapter';
  const readingLevel = basePackage.manifest?.readingLevel || basePackage.readingLevel || args.job?.readingLevel || 'beginner';
  const promptVersion = basePackage.promptVersion || basePackage.manifest?.promptVersion || 'unknown';
  const model = basePackage.generation?.model || (kind === 'local' ? 'EduSwarm authored curriculum' : 'agent-runtime');
  const quality = basePackage.quality || basePackage.verification?.quality || {};
  // Allocating a version is a race: a peer may append between list and save.
  // saveEdition is append-only, so a lost race returns the peer's row; re-list
  // and retry rather than activating someone else's edition under this package.
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const version = editions.reduce((max, edition) => Math.max(max, Number(edition.version) || 0), 0) + 1;
    const createdAt = now();
    const editionId = `${kind}:${topicId}:v${version}:${randomBytes(4).toString('hex')}`;
    const metadata = {
      editionId, edition_id: editionId,
      version,
      parentEditionId: active?.id ?? null, parent_edition_id: active?.id ?? null,
      generationMode, generation_mode: generationMode,
      readingLevel, reading_level: readingLevel,
      createdAt, created_at: createdAt,
      model, promptVersion, prompt_version: promptVersion,
      kind,
      quality,
    };
    const packageData = {
      ...basePackage,
      edition: metadata,
      editionId, edition_id: editionId, version,
      generationMode, generation_mode: generationMode,
      readingLevel, reading_level: readingLevel,
    };
    const savedEdition = await store.saveEdition({
      id: editionId, ownerId, topicId, version, kind,
      parentEditionId: metadata.parentEditionId,
      generationMode, readingLevel, model, promptVersion, quality,
      package: packageData, createdAt, createdBy: args.job?.id || 'agent-runtime',
    });
    if (savedEdition.id !== editionId) {
      editions = await store.listEditions(ownerId, topicId).catch(() => editions);
      continue;
    }
    const activated = await store.activateEdition(ownerId, topicId, savedEdition.id);
    if (!activated) {
      editions = await store.listEditions(ownerId, topicId).catch(() => editions);
      continue;
    }
    await store.saveContent({
      id: args.jobId || activated.id, ownerId, topicId,
      editionId: activated.id, package: packageData, savedAt: now(), updatedAt: now(),
    });
    return packageData;
  }
  throw new Error(`Could not allocate a new chapter edition for ${topicId}`);
}

/**
 * Record a completed lesson. Regenerating a topic that already has a saved kit
 * refreshes the content, but must not re-mark progress or re-award XP.
 *
 * This MERGES with the stored row: a Mongo `replaceOne` used to wipe
 * `attempts`, `solvedQuestions` and `reviewedFlashcards` every time a lesson
 * finished, silently erasing the learner's practice history.
 */
async function recordLessonCompletion(job: { ownerId: string; topicId: string; regenerate?: boolean; hadContent?: boolean }) {
  if (job.regenerate && job.hadContent) return;
  const current = await store.getProgress(job.ownerId, job.topicId);
  await store.saveProgress({
    ...(current || {}),
    id: `${job.ownerId}:${job.topicId}`, ownerId: job.ownerId, topicId: job.topicId,
    completed: true,
    solvedQuestions: Number(current?.solvedQuestions || 0),
    reviewedFlashcards: Number(current?.reviewedFlashcards || 0),
    attempts: (current as any)?.attempts || [],
    updatedAt: now(),
  });
  void awardXp(job.ownerId, 40, { dedupeKey: `xp:lesson:${job.ownerId}:${job.topicId}`, kind: 'lesson', extra: { topicId: job.topicId } });
}

async function runLocalFallback(id: string, topicId: string) {
  const job = await store.getJob(id);
  const rawDepth = job?.depth;
  const depth = (['eli5', 'standard', 'deep'] as const).includes(rawDepth) ? rawDepth as PackDepth : 'standard';
  const topic = getTopic(topicId) || {
    title: topicId.replace(/^(gate-cs|web-dev|ai-ml)-/, '').replaceAll('-', ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()),
    description: 'A complete tutorial with definitions, examples, edge cases, and practice.',
    module: 'Self-study',
  };
  // No fake stage theater: one honest update, then the real authored chapter.
  // A build failure must fail the job loudly — never leave it "running" forever
  // through an unhandled rejection in a void-ed promise.
  try {
    await updateJob(id, { status: 'running', stage: 'Publisher', message: 'Serving the authored chapter while the AI team is offline' });
    const packageData = buildLocalPack(topicId, topic, depth);
    const published = job
      ? await publishChapterEdition({ ownerId: job.ownerId, topicId, packageData, kind: 'local', job, jobId: id })
      : packageData;
    const completed = await updateJob(id, { status: 'completed', package: published });
    if (completed) {
      await recordLessonCompletion({ ownerId: completed.ownerId, topicId, regenerate: completed.regenerate, hadContent: completed.hadContent });
    }
  } catch (error: any) {
    console.error(`[job ${id}] local fallback failed:`, error);
    await updateJob(id, {
      status: 'failed', stage: 'Publisher', errorCode: 'local_fallback_failed',
      message: 'The authored chapter could not be served — please retry in a few minutes.',
      diagnostics: { stage: 'Publisher', reason: 'local fallback failed', retryable: true, savedKitKept: Boolean(job?.hadContent) },
    }).catch(() => null);
  }
}

// ------------------------------------------------------- 404 + error hygiene
// Unknown API routes answered as HTML (Express default) and unexpected errors
// leaked stack traces; both are JSON now.

app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Not found', correlationId: res.locals.correlationId });
});

// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((error: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[api] unhandled error:', error);
  if (res.headersSent) return;
  res.status(500).json({ error: 'Something went wrong on our side — please retry.', correlationId: res.locals.correlationId });
});

export { app, store, discoveryService, sourcesService, spacesService, missionsService, getCraftRepository, sessionSecret };

const serverPort = Number(process.env.PORT || 4000);
if (process.env.NODE_ENV !== 'test') {
  // Background sweepers (item 4): legacy jobs + every module's stale-job
  // recovery, bounded per tick, unref'd so shutdown is never blocked.
  const sweepTimer = setInterval(() => {
    void sweepStaleLegacyJobs().catch(() => undefined);
    void Promise.resolve()
      .then(async () => {
        for (const svc of [discoveryService, sourcesService, spacesService, missionsService] as any[]) {
          if (typeof svc?.sweepStaleOnce === 'function') await svc.sweepStaleOnce(10).catch(() => undefined);
        }
      })
      .catch(() => undefined);
  }, 30_000);
  sweepTimer.unref?.();
  void store.connect()
    .then(() => {
      wireLlmRouterPersistence();
      return app.listen(serverPort, () => {
      const info = llmProviderInfo();
      console.log(`EduSwarm API listening on ${serverPort} | llm=${info.baseHost} strong=${info.strongModel || '(discover)'} fast=${info.fastModel || '(none)'}`);
      // Self-healing Craft content: a fresh deployment has no editorial pool
      // and no worker, so Read would be empty for every learner. Runs in the
      // background only (boot never waits on the network); the run lease in
      // `craft_runs` makes it a no-op on every other instance.
      const autoIngest = process.env.CRAFT_AUTO_INGEST === '1'
        || (process.env.CRAFT_AUTO_INGEST !== '0' && process.env.NODE_ENV === 'production');
      if (!autoIngest) return;
      void getCraftRepository()
        .then((repo) => ensureCraftContent(repo))
        .then(({ feeds, jobs }) => {
          if (feeds || jobs) console.log(JSON.stringify({ kind: 'craft_bootstrap_ingested', feeds, jobs }));
        })
        .catch((error) => console.error(JSON.stringify({
          kind: 'craft_bootstrap_failed',
          error: String((error as Error)?.message || error).slice(0, 300),
        })));
      });
    })
    .catch((error) => { console.error('API startup failed', error); process.exit(1); });
}
