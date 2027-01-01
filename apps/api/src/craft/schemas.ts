/**
 * Craft schemas, validation and sanitization.
 *
 * Craft is a config/DB-driven reading + opportunity + build layer. Nothing in
 * this module enumerates a closed allowlist of domains, companies or topics:
 * the source/company registries are data (see config.ts), these types only
 * describe the shapes stored in the Craft collections.
 */
import { createHash } from 'node:crypto';

export const CRAFT_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{1,127}$/;
export const CRAFT_MAX_TEXT = 200_000;
export const CRAFT_MAX_TITLE = 400;
export const CRAFT_MAX_TAGS = 24;
export const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;
export const FEED_TTL_DAYS = 30;
export const JOB_TTL_DAYS = 45;

export function isValidCraftId(value: unknown): value is string {
  return typeof value === 'string' && CRAFT_ID_PATTERN.test(value);
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

// --------------------------------------------------------------- HTML / text

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘',
  ldquo: '“', rdquo: '”', copy: '©', reg: '®', trade: '™',
  middot: '·', bull: '•', laquo: '«', raquo: '»', times: '×',
};

/** Decode the common named + numeric HTML entities once. Safe for double-unescape. */
export function decodeHtmlEntitiesOnce(value: string): string {
  return String(value ?? '').replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (match, entity: string) => {
    if (entity[0] === '#') {
      const hex = entity[1]?.toLowerCase() === 'x';
      const code = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return '';
      try { return String.fromCodePoint(code); } catch { return ''; }
    }
    const named = NAMED_ENTITIES[entity.toLowerCase()];
    return named !== undefined ? named : match;
  });
}

/** ATS boards (Greenhouse in particular) double-encode their HTML. */
export function decodeHtmlEntities(value: string, passes = 1): string {
  let out = String(value ?? '');
  for (let i = 0; i < Math.max(1, Math.min(4, passes)); i += 1) {
    const next = decodeHtmlEntitiesOnce(out);
    if (next === out) break;
    out = next;
  }
  return out;
}

/** Remove tags that carry executable or style content entirely. */
function stripDangerousBlocks(html: string): string {
  return String(html ?? '')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|template|svg|canvas|iframe|object|embed)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<(script|style|noscript|template|svg|canvas|iframe|object|embed)\b[^>]*\/?>/gi, ' ');
}

/** Strip every tag, decode entities and collapse whitespace. Never returns HTML. */
export function stripHtml(html: string, entityPasses = 2): string {
  const noBlocks = stripDangerousBlocks(String(html ?? ''));
  const noTags = noBlocks.replace(/<\/?[a-z][^>]*>/gi, ' ');
  const decoded = decodeHtmlEntities(noTags, entityPasses);
  return decoded
    // A second tag pass catches markup that was entity-encoded inside text.
    .replace(/<\/?[a-z][^>]*>/gi, ' ')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Plain-text sanitizer for stored user input / extracted metadata. */
export function sanitizeText(value: unknown, maxLength = 2000): string {
  return stripHtml(String(value ?? ''), 1).slice(0, Math.max(0, maxLength)).trim();
}

/** Multi-line narrative sanitizer: strips HTML/entities per line, keeps
 *  paragraph breaks, removes control characters and caps the total length. */
export function sanitizeNarrative(value: unknown, maxLength = 8000): string {
  const lines = String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => stripHtml(line, 2).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ').replace(/[ \t]+/g, ' ').trim())
    .filter((line) => line.length > 0);
  return lines.join('\n').slice(0, Math.max(0, maxLength)).trim();
}

/** User feed instructions: plain text, bounded, never markup. */
export function sanitizeInstructions(value: unknown, maxLength = 4000): string {
  return sanitizeNarrative(value, maxLength);
}

export function sanitizeUrl(raw: unknown, opts: { httpsOnly?: boolean; maxLength?: number } = {}): string | null {
  const text = String(raw ?? '').trim();
  if (!text || text.length > (opts.maxLength ?? 2048)) return null;
  let url: URL;
  try { url = new URL(text); } catch { return null; }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (opts.httpsOnly && url.protocol !== 'https:') return null;
  if (url.username || url.password) return null;
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return null;
  // Literal private/loopback/metadata addresses are rejected at validation
  // time too; DNS-resolved SSRF is enforced by the guarded fetch at call time.
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) && isPrivateIpv4(host)) return null;
  if (host.startsWith('[') && (host === '[::1]' || host.includes('::ffff:'))) return null;
  url.hash = '';
  return url.toString();
}

function isPrivateIpv4(host: string): boolean {
  const [a, b] = host.split('.').map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224
    || (a === 169 && b === 254)
    || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 168)
    || (a === 100 && b >= 64 && b <= 127)
    || (a === 198 && (b === 18 || b === 19));
}

const TRACKING_PARAMS = new Set([
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id',
  'ref', 'ref_src', 'fbclid', 'gclid', 'mc_cid', 'mc_eid', 'igshid', 'spm', '__twitter_impression',
]);

/** Canonical form used for dedupe/pagination identity, never for fetching. */
export function canonicalUrl(raw: string): string {
  try {
    const url = new URL(raw);
    url.hash = '';
    url.hostname = url.hostname.toLowerCase().replace(/^www\./, '');
    for (const key of [...url.searchParams.keys()]) {
      if (TRACKING_PARAMS.has(key.toLowerCase()) || key.toLowerCase().startsWith('utm_')) url.searchParams.delete(key);
    }
    url.searchParams.sort();
    let path = url.pathname.replace(/\/+$/, '') || '/';
    if (path === '/') path = '';
    return `${url.protocol}//${url.host}${path}${url.search}`;
  } catch {
    return raw.trim();
  }
}

export function sanitizeTagList(value: unknown, max = CRAFT_MAX_TAGS): string[] {
  const raw = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
  const out: string[] = [];
  for (const item of raw) {
    const tag = sanitizeText(item, 40).toLowerCase().replace(/[^a-z0-9+#._ -]/g, '').replace(/\s+/g, '-').replace(/^-+|-+$/g, '');
    if (tag && !out.includes(tag)) out.push(tag);
    if (out.length >= max) break;
  }
  return out;
}

export function sanitizeHostList(value: unknown, max = 100): string[] {
  const raw = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
  const out: string[] = [];
  for (const item of raw) {
    const host = sanitizeText(item, 120).toLowerCase().replace(/^https?:\/\//, '').split('/')[0].replace(/^www\./, '').replace(/\.$/, '');
    if (host && /^[a-z0-9.-]+$/.test(host) && !out.includes(host)) out.push(host);
    if (out.length >= max) break;
  }
  return out;
}

export function sanitizeSourceList(value: unknown, max = 100): string[] {
  const raw = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
  const out: string[] = [];
  for (const item of raw) {
    const id = sanitizeText(item, 80).toLowerCase().replace(/[^a-z0-9._:-]/g, '');
    if (id && !out.includes(id)) out.push(id);
    if (out.length >= max) break;
  }
  return out;
}

// --------------------------------------------------------------- schemas

export type CraftFeedSourceKind = 'rss' | 'atom' | 'hn' | 'lobsters' | 'github' | 'devto' | 'arxiv' | 'hf' | 'custom';
export const CRAFT_FEED_SOURCE_KINDS: CraftFeedSourceKind[] = ['rss', 'atom', 'hn', 'lobsters', 'github', 'devto', 'arxiv', 'hf', 'custom'];

export type StoredCraftSource = {
  id: string;
  name: string;
  kind: CraftFeedSourceKind;
  url: string;
  enabled: boolean;
  tags: string[];
  weight?: number;
  createdAt: string;
  updatedAt: string;
};

export type CraftAtsProvider = 'greenhouse' | 'ashby' | 'lever' | 'workable' | 'smartrecruiters' | 'hn' | 'remotive' | 'arbeitnow' | 'custom';
export const CRAFT_ATS_PROVIDERS: CraftAtsProvider[] = ['greenhouse', 'ashby', 'lever', 'workable', 'smartrecruiters', 'hn', 'remotive', 'arbeitnow', 'custom'];

export type StoredCraftCompany = {
  id: string;
  name: string;
  provider: CraftAtsProvider;
  token: string;
  /** Optional alternate region host (e.g. api.eu.lever.co). */
  fallbackUrl?: string;
  tags: string[];
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
};

export type StoredFeedItem = {
  id: string;
  dedupeKey: string;
  canonicalUrl: string;
  url: string;
  title: string;
  sourceId: string;
  sourceName: string;
  sourceKind: CraftFeedSourceKind;
  author?: string;
  summary: string;
  /** Extractively distilled takeaways (no LLM required). */
  insights: string[];
  content: string;
  tags: string[];
  domain: string;
  publishedAt: string;
  fetchedAt: string;
  score: number;
  language?: string;
  /** Canonical syllabus subject slug when a taxonomy rule cleared threshold. */
  matchedSubject?: string | null;
  /** Estimated reading time from extracted text (220 wpm, min 1). */
  readingMinutes?: number;
  /** Lazily extracted full article text (reader), cached until the row expires. */
  fullText?: string;
  fullTextAt?: string;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
};

export type JobWorkplaceType = 'remote' | 'hybrid' | 'onsite' | 'unknown';

export type StoredJobItem = {
  id: string;
  dedupeKey: string;
  companyId: string;
  company: string;
  source: CraftAtsProvider;
  title: string;
  url: string;
  location: string;
  remote: boolean;
  workplaceType?: JobWorkplaceType;
  employmentType?: string;
  seniority: string;
  description: string;
  tags: string[];
  salary?: string;
  publishedAt: string;
  fetchedAt: string;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
};

export type CraftArticleSection = {
  heading: string;
  body: string;
  claimIds?: number[];
  expandedFrom?: string;
};

export type CraftArticleEvidence = {
  title: string;
  url: string;
  sourceId?: string;
  publishedAt?: string;
};

export type StoredUserArticle = {
  id: string;
  ownerId: string;
  goal: string;
  /** Monthly period key (`YYYY-MM`) — one fresh field note per learner/goal/month. */
  periodKey: string;
  title: string;
  subtitle?: string;
  summary: string;
  depth: 'quick' | 'standard' | 'deep';
  readingMinutes: number;
  topics: string[];
  sections: CraftArticleSection[];
  evidence: CraftArticleEvidence[];
  /** Compact learner delta the note was generated from (auditable). */
  delta: Record<string, unknown>;
  status: 'pending' | 'ready' | 'failed';
  error?: string | null;
  lockOwner?: string | null;
  lockExpiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type StoredBuildBlueprint = {
  id: string;
  slug: string;
  title: string;
  goal: string;
  summary: string;
  steps: Array<Record<string, unknown>>;
  config: Record<string, unknown>;
  version: number;
  status: 'draft' | 'published' | 'archived';
  ownerId?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type StoredBuildSession = {
  id: string;
  ownerId: string;
  blueprintId: string;
  title: string;
  status: 'active' | 'completed' | 'abandoned';
  currentStep: number;
  state: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

/* ------------------------------------------------------- Phase 2 projects */

export type BuildRuntimeKind = 'typescript' | 'python';
export type BuildInspectorMode = 'api_db' | 'metrics' | 'protocol' | 'preview' | 'none';

export type StoredBuildMilestoneOutline = {
  index: number;
  title: string;
  stageLabel: string;
  summary: string;
  concepts: string[];
  invariants: string[];
  moduleId?: string;
  expanded: boolean;
};

export type StoredBuildMilestoneDetail = {
  briefWhy: string;
  briefPitfall: string;
  acceptance: string[];
  files: Array<{ path: string; content: string; editableLines?: Array<[number, number]> }>;
  entryFile: string;
  testCode: string;
  adrOptions?: Array<{ decision: string; options: string[] }>;
  routes?: Array<{ method: string; path: string; body?: string }>;
};

export type StoredBuildProject = {
  id: string;
  ownerId: string;
  slug: string;
  title: string;
  pitch: string;
  world: string;
  runtime: BuildRuntimeKind;
  inspectorMode: BuildInspectorMode;
  status: 'active' | 'completed' | 'archived';
  blueprintId?: string | null;
  catalogId?: string | null;
  sourceRef?: { kind: string; itemId?: string; title?: string; url?: string; summary?: string } | null;
  archetype: string;
  architectureMd: string;
  mermaidDiagram: string;
  adrs: Array<{ decision: string; choice: string }>;
  currentMilestone: number;
  milestones: StoredBuildMilestoneOutline[];
  milestoneDetails: Record<string, StoredBuildMilestoneDetail>;
  workingFiles: Record<string, string>;
  chatSessionId: string | null;
  totalCommits: number;
  checksPassedCount: number;
  publishedToProfile: boolean;
  githubRepoUrl?: string | null;
  variantSeed: number;
  createdAt: string;
  updatedAt: string;
  completedAt?: string | null;
};

export type StoredBuildCheckpoint = {
  id: string;
  projectId: string;
  ownerId: string;
  label: string;
  /** Server-computed hash of filesSnapshot (see hashVfsFiles). */
  contentHash: string;
  filesSnapshot: Record<string, string>;
  fileCount: number;
  createdAt: string;
};

export type StoredBuildCommit = {
  id: string;
  projectId: string;
  ownerId: string;
  sha: string;
  parentSha: string | null;
  milestoneIndex: number;
  message: string;
  diffStats: { added: number; removed: number; files: number };
  diffPatch: string;
  filesSnapshot: Record<string, string>;
  testSummary: {
    passed: number; total: number; durationMs?: number;
    /** How the result was produced. This route only ever mints client_run. */
    evidenceLevel?: 'client_run' | 'runtime_attested' | 'independently_reproduced';
    /** Server-computed hash of the committed snapshot the summary claims. */
    contentHash?: string;
    evidenceSource?: string;
  };
  conceptsMastered: string[];
  prReviewNote?: string;
  createdAt: string;
};

export type StoredFeedProfile = {
  ownerId: string;
  goal: string;
  instructions: string;
  mutedSources: string[];
  mutedDomains: string[];
  preferredTags: string[];
  tagWeights: Record<string, number>;
  sourceWeights: Record<string, number>;
  hiddenUrls: string[];
  /** Feed items the learner explicitly saved (signal for future rounds). */
  savedItemIds?: string[];
  createdAt: string;
  updatedAt: string;
};

export type StoredIdempotencyRecord = {
  id: string;
  ownerId: string;
  scope: string;
  key: string;
  status: 'in_progress' | 'completed';
  responseStatus?: number;
  responseBody?: unknown;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
};

export type StoredCraftRun = {
  kind: 'feeds' | 'jobs' | 'field-notes';
  status: 'running' | 'completed' | 'failed';
  lockOwner?: string | null;
  lockExpiresAt?: string | null;
  startedAt: string;
  finishedAt?: string | null;
  stats: Record<string, unknown>;
  error?: string | null;
};

export type CraftFeedbackSignal = 'more' | 'less' | 'save' | 'unsave' | 'hide';

export const CRAFT_FEEDBACK_SIGNALS: CraftFeedbackSignal[] = ['more', 'less', 'save', 'unsave', 'hide'];

export function parseFeedbackSignal(value: unknown): CraftFeedbackSignal | null {
  const text = String(value ?? '').trim().toLowerCase();
  return (CRAFT_FEEDBACK_SIGNALS as string[]).includes(text) ? (text as CraftFeedbackSignal) : null;
}

export function isValidIdempotencyKey(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 128 && /^[A-Za-z0-9._:-]+$/.test(value);
}

export function defaultFeedProfile(ownerId: string, goal: string, nowIso: string): StoredFeedProfile {
  return {
    ownerId, goal, instructions: '', mutedSources: [], mutedDomains: [], preferredTags: [],
    tagWeights: {}, sourceWeights: {}, hiddenUrls: [], savedItemIds: [], createdAt: nowIso, updatedAt: nowIso,
  };
}

export function feedExpiry(nowIso: string, days = FEED_TTL_DAYS): string {
  return new Date(Date.parse(nowIso) + days * 86_400_000).toISOString();
}

export function jobExpiry(nowIso: string, days = JOB_TTL_DAYS): string {
  return new Date(Date.parse(nowIso) + days * 86_400_000).toISOString();
}
