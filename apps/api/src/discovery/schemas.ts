/**
 * EduSwarm 2.0 Part I — shared types, budgets, and validation helpers.
 * Ranking is a versioned deterministic function (RANK_VERSION); models may
 * expand queries or write reasons but never own ranking or state.
 */

export const RANK_VERSION = 'rank-v1';

export const MAX_ADAPTER_CALLS = 12;
export const MAX_CANDIDATES_PER_RUN = 120;
export const WALL_CLOCK_MS = 60_000;
export const MAX_ORIGINAL_BYTES = 20_000;
export const REFRESH_COOLDOWN_MS = 60_000;
export const EDITION_TTL_MS = 6 * 60 * 60 * 1000;
export const RECENTLY_SEEN_MS = 7 * 24 * 60 * 60 * 1000;
export const MAX_CARDS = 8;
export const MAX_FOLLOWS_PER_USER = 200;
export const MAX_ATTEMPTS = 3;
export const WORKFLOW_VERSION = 'workflow-v1';
export const PROMPT_VERSION = 'prompt-v1';
export const MAX_PROCESSED_CANDIDATES = 600;

export type FeedView = 'for-you' | 'following' | 'explore';
export const FEED_VIEWS: FeedView[] = ['for-you', 'following', 'explore'];

export type ProviderId = 'curated' | 'rss' | 'github' | 'arxiv' | 'youtube' | 'search';
export type CoverageStatus = 'ok' | 'failed' | 'not_configured' | 'quota';
export type ProviderCoverage = Record<string, CoverageStatus>;

export type ContentType = 'article' | 'video' | 'paper' | 'repo' | 'release' | 'docs' | 'original' | 'build';

/**
 * 'verified' means metadata-listed only (the provider returned this item);
 * it NEVER means the destination URL was fetched/checked. Curated seed
 * items stay 'unverified' until a checker exists. Enum kept for compat.
 */
export type Availability = 'verified' | 'unverified' | 'unavailable';
export type TrustTier = 'high' | 'medium' | 'low' | 'unknown';
export type Difficulty = 'beginner' | 'intermediate' | 'advanced';
export type CardOrigin = ProviderId | 'swarm_original';
export type CardLane = 'worth-your-time' | 'watch-inspect' | 'research-radar' | 'swarm-original' | 'build-invitation' | 'curiosity';

export type ExternalIds = {
  doi?: string;
  arxivId?: string;
  repoFullName?: string;
  videoId?: string;
};

/** Normalized candidate as produced by adapters (before persistence). */
export type CandidateInput = {
  provider: ProviderId;
  providerItemId: string;
  canonicalUrl: string;
  title: string;
  publisher: string;
  author?: string;
  description: string;
  contentType: ContentType;
  publishedAt?: string;
  updatedAt?: string;
  trustTier: TrustTier;
  topics: string[];
  modules: string[];
  goal?: string;
  /** Goal scoping: empty/undefined = neutral (all goals); non-empty restricts standard picks. */
  goals?: string[];
  difficulty?: Difficulty;
  availability: Availability;
  thumbnailUrl?: string;
  etag?: string;
  externalIds?: ExternalIds;
};

export type StoredCandidate = CandidateInput & {
  id: string;
  canonicalKey: string;
  firstSeenAt: string;
  lastCheckedAt: string;
};

export type StoredSource = {
  id: string;
  provider: ProviderId;
  name: string;
  publisher: string;
  url?: string;
  query?: string;
  categories?: string[];
  goal?: string;
  topics: string[];
  modules: string[];
  trustTier: TrustTier;
  enabled: boolean;
  etag?: string;
  lastModified?: string;
  lastCheckedAt?: string;
  lastErrorClass?: string;
  minIntervalSeconds?: number;
  createdAt: string;
  updatedAt: string;
};

export type FeedCard = {
  cardId: string;
  candidateId: string;
  /** Shared cross-pipeline identity (see canonical.ts); additive field. */
  canonicalId?: string;
  provider: CardOrigin;
  origin: CardOrigin;
  contentType: ContentType;
  lane: CardLane;
  title: string;
  publisher: string;
  author?: string;
  description: string;
  canonicalUrl: string;
  publishedAt?: string;
  updatedAt?: string;
  firstSeenAt?: string;
  trustTier: TrustTier;
  availability: Availability;
  topics: string[];
  modules: string[];
  goal?: string;
  goals?: string[];
  thumbnailUrl?: string;
  permittedActions: string[];
  whyHere: string;
  whySignals?: string[];
  score: number;
  isLead?: boolean;
  isExploration?: boolean;
  originalId?: string;
};

export type StoredEdition = {
  id: string;
  ownerId: string;
  scopeKey: string;
  view: FeedView;
  status: 'ready' | 'partial';
  rankingVersion: string;
  cards: FeedCard[];
  providerCoverage: ProviderCoverage;
  notes?: string[];
  runId?: string;
  createdAt: string;
};

export type FeedbackKind = 'hidden' | 'reported' | 'seen';
export type StoredFeedback = {
  id: string;
  ownerId: string;
  candidateId: string;
  kind: FeedbackKind;
  reason?: string;
  createdAt: string;
};

export type FollowKind = 'publisher' | 'topic' | 'repo' | 'creator';
export const FOLLOW_KINDS: FollowKind[] = ['publisher', 'topic', 'repo', 'creator'];
export type StoredFollow = {
  id: string;
  ownerId: string;
  kind: FollowKind;
  target: string;
  targetLower?: string;
  createdAt: string;
};

export type StoredSaved = {
  id: string;
  ownerId: string;
  candidateId: string;
  snapshot?: unknown;
  createdAt: string;
};

export type FormatPrefs = { practical: boolean; theory: boolean; research: boolean; video: boolean };
export const DEFAULT_FORMAT_PREFS: FormatPrefs = { practical: true, theory: true, research: true, video: true };
export type TimeAppetite = 'quick' | 'medium' | 'deep';
export type PrefLevel = 'beginner' | 'intermediate' | 'advanced';

export type StoredPreferences = {
  ownerId: string;
  personalizationConsent: boolean;
  mutedPublishers: string[];
  mutedTopics: string[];
  formatPrefs?: FormatPrefs;
  timeAppetite?: TimeAppetite | null;
  level?: PrefLevel | null;
  updatedAt: string;
};

export type RunStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
export type StoredRun = {
  id: string;
  ownerId: string;
  scopeKey: string;
  view: FeedView;
  status: RunStatus;
  trigger: string;
  attempt: number;
  leaseOwner?: string;
  leaseExpiresAt?: string;
  fencingToken: number;
  idempotencyKey: string;
  budgets: { maxAdapterCalls: number; maxCandidates: number; wallClockMs: number };
  providerCoverage: ProviderCoverage;
  providerCoverageDetail?: Record<string, { status: CoverageStatus; error?: string }>;
  errorCode?: string;
  retryable?: boolean;
  editionId?: string;
  createdAt: string;
  updatedAt: string;
};

export type StoredSwarmOriginal = {
  id: string;
  ownerId: string;
  runId?: string;
  title: string;
  label: 'Created by EduSwarm AI';
  blocks: Array<{ type: string; text: string; claimRefs: string[] }>;
  sourceCandidateIds: string[];
  workflowVersion?: string;
  promptVersion?: string;
  createdAt: string;
};

export type StoredArtifact = {
  id: string;
  ownerId: string;
  /** Discovery candidate id (Part I). Sources artifacts (Part II) omit it and set sourceId instead. */
  candidateId?: string;
  /** Transform type: 'explain' (Part I) or a Part II sources transform type. */
  type: string;
  status: 'ready' | 'needs_attention';
  reason?: string;
  summary: string;
  summaryMode?: 'llm' | 'extractive';
  sourceRefs: string[];
  idempotencyKey?: string;
  createdAt: string;
  // --- Part II additive fields (absent on Part I rows, harmless there) ---
  kind?: string;
  mode?: 'source_faithful' | 'tutor' | 'synthesis';
  workflowVersion?: string;
  promptVersion?: string;
  validation?: { issues: string[]; llmCalls?: number; extractive?: boolean };
  content?: unknown;
  sourceId?: string;
  sourceVersionId?: string;
  sourceIds?: string[];
  paramsHash?: string;
  hasAnswers?: boolean;
};

// ---------------------------------------------------------------- validation

export const ID_PATTERN = /^[A-Za-z0-9:_-]{1,128}$/;

export function isValidId(value: unknown): value is string {
  return typeof value === 'string' && ID_PATTERN.test(value);
}

export function parseView(value: unknown): FeedView | null {
  const v = String(value ?? 'for-you');
  return (FEED_VIEWS as string[]).includes(v) ? (v as FeedView) : null;
}

/** Strip HTML tags and collapse whitespace; text-only storage (XSS-safe). */
/** Strip framing delimiters from untrusted text before it is prompt-framed (audit M6): source text must never be able to close the <<<UNTRUSTED_SOURCE_DATA>>> block early and inject instructions outside it. */
export function escapeUntrustedDelimiters(value: string): string {
  // Item 7i: strip ANY <<<TOKEN>>> framing (every prompt framing in the
  // codebase: SOURCE_DATA, GOAL_TEXT, LEARNER_TEXT, USER_TEXT, ...), not
  // just the discovery pair — untrusted text must never close a frame.
  return String(value || '').replace(/<<<[A-Z_]+>>>/g, '[removed]');
}

export function sanitizeText(value: unknown, maxLength: number): string {
  return String(value ?? '')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeStringArray(value: unknown, maxItems: number, maxLength: number): string[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value)) return null;
  if (value.length > maxItems) return null;
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') return null;
    const clean = sanitizeText(item, maxLength);
    if (clean && !out.includes(clean)) out.push(clean);
  }
  return out;
}

export function encodeCursor(payload: { createdAt: string; id: string }): string {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

export function decodeCursor(raw: string | undefined | null): { createdAt: string; id: string } | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(Buffer.from(String(raw), 'base64url').toString('utf8'));
    if (typeof parsed?.createdAt === 'string' && typeof parsed?.id === 'string') {
      return { createdAt: parsed.createdAt.slice(0, 64), id: parsed.id.slice(0, 128) };
    }
  } catch { /* invalid cursor */ }
  return null;
}

export type AdapterBudget = { callsUsed: number; maxCalls: number };
export type SourceStateHint = { sourceId?: string; etag?: string; lastModified?: string; lastCheckedAt?: string; minIntervalSeconds?: number; errorClass?: string };

/** Adapter seam: each provider adapter returns candidates or an honest status. */
export type AdapterContext = {
  goal?: string;
  view?: FeedView;
  query?: string;
  /** Shared ETag/Last-Modified cache keyed by URL, seeded from persisted source rows (services own it). */
  etagCache: Map<string, { etag?: string; lastModified?: string }>;
  fetchText: (url: string, opts?: { headers?: Record<string, string>; signal?: AbortSignal; deadlineMs?: number }) => Promise<GuardedTextResult>;
  /** Epoch-ms deadline (legacy name kept for adapter compat). */
  deadlineMs: number;
  /** Epoch-ms deadline shared by every adapter fetch in this run. */
  deadlineAt: number;
  /** Shared mutable HTTP-call budget; the service fetchText wrapper increments callsUsed per HTTP call. */
  budget: AdapterBudget;
  maxCallsLeft: () => number;
  /** RSS source ids the service wants skipped this collect (min-interval + fresh candidates exist). */
  skipSourceIds?: Set<string> | string[];
  sourceStates?: Map<string, SourceStateHint>;
};

export type GuardedTextResult = {
  status: number;
  text: string;
  etag?: string;
  lastModified?: string;
  finalUrl: string;
  headers: Record<string, string>;
};

export type AdapterResult = {
  provider: ProviderId;
  status: CoverageStatus;
  candidates: CandidateInput[];
  error?: string;
  retryAfterMs?: number;
  resetAt?: string;
};

export type DiscoveryAdapter = {
  provider: ProviderId;
  fetch: (ctx: AdapterContext) => Promise<AdapterResult>;
};

/** Minimal clock seam for tests. */
export type Clock = { nowMs: () => number; nowIso: () => string };
export const systemClock: Clock = {
  nowMs: () => Date.now(),
  nowIso: () => new Date().toISOString(),
};
