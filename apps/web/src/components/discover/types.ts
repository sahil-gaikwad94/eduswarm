/**
 * Web-mirror of the discovery API contracts (apps/api/src/discovery/schemas.ts).
 * Web does not import packages/contracts at runtime, so shapes are mirrored here.
 */

export type ProviderId = 'curated' | 'rss' | 'github' | 'arxiv' | 'youtube' | 'search';
export type CoverageStatus = 'ok' | 'failed' | 'not_configured' | 'quota';
export type ProviderCoverage = Record<string, CoverageStatus>;

export type ContentType = 'article' | 'video' | 'paper' | 'repo' | 'release' | 'docs' | 'original' | 'build';
export type TrustTier = 'high' | 'medium' | 'low' | 'unknown';
export type Availability = 'verified' | 'unverified' | 'unavailable';
export type CardOrigin = ProviderId | 'swarm_original';
export type CardLane = 'worth-your-time' | 'watch-inspect' | 'research-radar' | 'swarm-original' | 'build-invitation' | 'curiosity';

export type FeedCard = {
  cardId: string;
  candidateId: string;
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
  view: string;
  status: 'ready' | 'partial';
  rankingVersion: string;
  cards: FeedCard[];
  providerCoverage: ProviderCoverage;
  notes?: string[];
  runId?: string;
  createdAt: string;
};

export type FeedResponse =
  | { status: 'building'; runId: string }
  | { status: 'failed'; runId: string; retryable: boolean; errorCode?: string }
  | {
      status: 'ready' | 'stale';
      edition: StoredEdition;
      cards: FeedCard[];
      freshness: { builtAt: string; ttlMs: number; stale: boolean };
      providerCoverage: ProviderCoverage;
      runId?: string;
      nextCursor: string | null;
    };

export type RunStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';

export type StoredRun = {
  id: string;
  ownerId: string;
  scopeKey: string;
  view: string;
  status: RunStatus;
  trigger: string;
  attempt: number;
  fencingToken: number;
  idempotencyKey: string;
  budgets: { maxAdapterCalls: number; maxCandidates: number; wallClockMs: number };
  providerCoverage: ProviderCoverage;
  errorCode?: string;
  retryable?: boolean;
  editionId?: string;
  createdAt: string;
  updatedAt: string;
};

/** Follow kinds accepted by the API (schemas FOLLOW_KINDS). */
export type FollowKind = 'publisher' | 'topic' | 'repo' | 'creator';

export type StoredFollow = {
  id: string;
  ownerId: string;
  kind: FollowKind;
  target: string;
  createdAt: string;
};

/** StoredCandidate fields the Saved view needs (mirrors CandidateInput + id/timestamps). */
export type StoredCandidate = {
  id: string;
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
  difficulty?: string;
  availability: Availability;
  firstSeenAt: string;
  lastCheckedAt: string;
};

/** GET /api/discover/saved item: StoredSaved joined with its candidate (may be missing). */
export type SavedItem = {
  id: string;
  ownerId: string;
  candidateId: string;
  createdAt: string;
  candidate: StoredCandidate | null;
};

export type FormatPrefs = { practical: boolean; theory: boolean; research: boolean; video: boolean };
export type TimeAppetite = 'quick' | 'medium' | 'deep';
export type PrefLevel = 'beginner' | 'intermediate' | 'advanced';

export type Preferences = {
  ownerId?: string;
  personalizationConsent: boolean;
  mutedPublishers: string[];
  mutedTopics: string[];
  formatPrefs?: FormatPrefs;
  timeAppetite?: TimeAppetite | null;
  level?: PrefLevel | null;
  updatedAt?: string;
};

/**
 * POST /api/discover/items/:id/transform response (200). ready carries
 * summary + summaryMode; needs_attention carries reason verbatim.
 */
export type TransformResponse = {
  artifactId: string;
  status: 'ready' | 'needs_attention';
  reason?: string;
  summary?: string;
  summaryMode?: 'llm' | 'extractive';
  deduplicated?: boolean;
};

/** GET /api/discover/originals/:id — a Swarm Original body. */
export type SwarmOriginal = {
  id: string;
  ownerId: string;
  runId?: string;
  title: string;
  label: 'Created by EduSwarm AI';
  blocks: Array<{ type: string; text: string; claimRefs: string[] }>;
  sourceCandidateIds: string[];
  createdAt: string;
};

/** Cached Explain outcome for a card, kept across tab switches within a mount. */
export type ExplainCacheEntry = {
  artifactId: string;
  status: 'ready' | 'needs_attention';
  summary?: string;
  summaryMode?: 'llm' | 'extractive';
  reason?: string;
};

export type ExploreResponse = {
  items: FeedCard[];
  providerCoverage: ProviderCoverage;
  query: string;
};

export type FollowingResponse = {
  items: FeedCard[];
  follows: StoredFollow[];
};

/** Snapshot persisted to IndexedDB for offline rendering (lib/offline.ts). */
export type DiscoverSnapshot = {
  /** Owning user id — a snapshot is only rendered for its owner. */
  ownerId?: string;
  feed: Extract<FeedResponse, { status: 'ready' | 'stale' }> | null;
  saved: SavedItem[] | null;
  savedAt: number;
};
