/**
 * Craft Read API (Part 1).
 *
 * Five routes, all config/data driven and owner-scoped:
 *   GET  /api/craft/read/feed                       guest-open; personalised when signed in
 *   PUT  /api/craft/read/instructions               owner-only, sanitized preferences
 *   POST /api/craft/read/feedback                   owner-only signals (more/less/save/hide)
 *   GET  /api/craft/read/articles/:id/stream        owner-only SSE, 600s generation lock + 15s heartbeat
 *   POST /api/craft/read/articles/:id/expand        owner-only additive section (runtime + local fallback)
 *
 * Mutations accept an `Idempotency-Key` header (or `idempotencyKey` body):
 * completed responses replay for 24h (`Idempotency-Replayed: true`), a
 * concurrent duplicate gets 409 `IDEMPOTENCY_IN_PROGRESS`, and failed
 * executions release the key so the client can retry. Per-user/minute
 * buckets bound expensive work; every error is JSON {error, code,
 * retryable, correlationId} and never leaks stacks or provider secrets.
 */
import { randomUUID } from 'node:crypto';
import type { Express, Request, Response } from 'express';
import { readArticle } from '../reader.js';
import type { Store, StoredUser } from '../store.js';
import type { CraftRepository } from './repository.js';
import { generateFieldNote } from './fieldNotes.js';
import {
  buildSourceFromArticle, buildSourceFromFeed, findBuildPlan, generateBuildPlan, updateBuildSession,
} from './buildPlans.js';
import { catalogForWorld } from './buildCatalog.js';
import {
  BuildProjectError, commitBuildMilestone, createBuildCheckpoint, draftSyncProject, expandBuildMilestone,
  proposeBuildProject, restoreBuildCheckpoint, sanitizeVfsFiles,
} from './buildProjects.js';
import { refreshLearnerProfile, retrieveMemoriesForPacket } from '../learnerState.js';
import {
  appendTaskEvent, buildTaskRecord, transitionTask, type TaskRepository,
} from '../tasks.js';
import { fromCraftFeedItem } from '../discovery/canonical.js';
import { syncSuggestionCandidates, type SuggestionRepository } from '../suggestions.js';
import {
  CRAFT_FEED_SOURCE_KINDS,
  canonicalUrl,
  defaultFeedProfile,
  isValidCraftId,
  isValidIdempotencyKey,
  parseFeedbackSignal,
  sanitizeHostList,
  sanitizeInstructions,
  sanitizeNarrative,
  sanitizeSourceList,
  sanitizeTagList,
  sanitizeText,
  sanitizeUrl,
  type CraftArticleSection,
  type CraftFeedbackSignal,
  type StoredFeedItem,
  type StoredFeedProfile,
  type StoredJobItem,
  type StoredUserArticle,
} from './schemas.js';

export const ARTICLE_LOCK_MS = 600_000;
export const SSE_HEARTBEAT_MS = 15_000;
export const EXPAND_RUNTIME_TIMEOUT_MS = 60_000;
export const CRAFT_RATE_WINDOW_MS = 60_000;

export type CraftRateLimitAction = 'feed' | 'instructions' | 'feedback' | 'stream' | 'expand' | 'generate';
export const CRAFT_RATE_LIMITS: Record<CraftRateLimitAction, number> = {
  feed: 180,
  instructions: 20,
  feedback: 120,
  stream: 30,
  expand: 20,
  generate: 4,
};

export type FetchResponse = Awaited<ReturnType<typeof globalThis.fetch>>;
export type CraftRuntimeFetch = (input: string, init?: RequestInit) => Promise<FetchResponse>;

export type CraftRouteDeps = {
  /** Direct repository (tests / embedding) OR lazy resolver (server boot). */
  repo?: CraftRepository;
  getRepo?: () => Promise<CraftRepository>;
  store: Store;
  requireUser: (req: Request, res: Response) => Promise<StoredUser | null>;
  /** Optional auth: returns null (never 401) when the request is a guest. */
  optionalUser?: (req: Request) => Promise<StoredUser | null>;
  param: (value: string | string[] | undefined) => string;
  now?: () => string;
  runtime?: string;
  runtimeFetch?: CraftRuntimeFetch;
  runtimeSecret?: string;
  rateLimits?: Partial<Record<CraftRateLimitAction, number>>;
  rateWindowMs?: number;
  heartbeatMs?: number;
  /** Full-article extractor (tests inject one; production uses the reader). */
  readFullText?: (url: string) => Promise<{ title?: string; text: string; wordCount?: number; sourceTier?: string } | null>;
  /** Phase 3 economy hook: record a Build Studio commit (non-empty diff + passing checks). */
  onBuildCommit?: (user: StoredUser, input: {
    sessionId: string;
    viewportWidth?: number;
    cleanFirstPush?: boolean;
    checksPassed?: boolean;
    diffNonEmpty?: boolean;
    tzOffsetMinutes?: number;
  }) => Promise<unknown>;
  /** Phase 3 durable tasks: field-note generation audit (best-effort). */
  getTaskRepo?: () => Promise<TaskRepository | null>;
  /** Phase 6 suggestions: project-event candidates (best-effort). */
  getSuggestionRepo?: () => Promise<SuggestionRepository | null>;
  /** Phase 3 economy hook: record a Craft article read (Paper Eater unlock rule). */
  onArticleRead?: (user: StoredUser, input: {
    itemId: string;
    title?: string;
    tzOffsetMinutes?: number;
  }) => Promise<unknown>;
};

/** Reader extraction for a URL the server already owns (a feed row). */
async function defaultReadFullText(url: string): Promise<{ title?: string; text: string; wordCount?: number; sourceTier?: string } | null> {
  const article = await readArticle(url, {}, { allowAnyHost: true });
  const text = String(article.markdown || article.excerpt || '').trim();
  if (!text) return null;
  return { title: article.title, text, wordCount: article.wordCount, sourceTier: article.sourceTier };
}

function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

type JsonResult = { status: number; body: unknown; headers?: Record<string, string> };

class CraftRouteError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code: string,
    public readonly extra: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'CraftRouteError';
  }
}

// ----------------------------------------------------------------- helpers

function currentNow(deps: Pick<CraftRouteDeps, 'now'>): string {
  return deps.now ? deps.now() : new Date().toISOString();
}

function fail(res: Response, status: number, error: string, code?: string, extra: Record<string, unknown> = {}) {
  const req = (res as any).req as Request | undefined;
  const correlationId = ((req as any)?.correlationId as string | undefined)
    || (res.locals?.correlationId as string | undefined);
  if (status >= 500) {
    console.error(JSON.stringify({
      craft: true, code: code || 'CRAFT_ERROR', route: req?.path || 'unknown', status,
      correlationId: correlationId || null,
    }));
  }
  const retryable = (extra.retryable as boolean | undefined) ?? (status >= 500 || status === 429);
  return res.status(status).json({
    error,
    ...(code ? { code } : {}),
    retryable,
    ...(correlationId ? { correlationId } : {}),
    ...extra,
  });
}

function handleRouteError(res: Response, error: unknown, fallback: string, code: string) {
  if (res.headersSent) {
    if (!res.writableEnded) {
      try { res.end(); } catch { /* connection already finished */ }
    }
    return;
  }
  if (error instanceof CraftRouteError) {
    return fail(res, error.status, error.message, error.code, error.extra);
  }
  console.error(JSON.stringify({
    craft: true, code, route: ((res as any).req as Request | undefined)?.path || 'unknown',
    error: String((error as Error)?.message || error).slice(0, 300),
  }));
  return fail(res, 500, fallback, code, { retryable: true });
}

function clientIp(req: Request): string {
  return req.ip || req.socket?.remoteAddress || 'anon';
}

function queryText(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return undefined;
}

function queryListText(value: unknown): string | undefined {
  if (Array.isArray(value)) {
    const parts = value.filter((entry): entry is string => typeof entry === 'string');
    return parts.length ? parts.join(',') : undefined;
  }
  return queryText(value);
}

function sanitizeGoalValue(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const clean = sanitizeText(value, 80);
  return clean || null;
}

/** Resolve a goal for arbitrary domains: explicit > activeGoal > first goal > 'general'. */
export function resolveCraftGoal(user: StoredUser, explicit?: unknown): string {
  const direct = sanitizeGoalValue(explicit);
  if (direct) return direct;
  const active = sanitizeGoalValue(user.activeGoal);
  if (active) return active;
  for (const goal of user.goals || []) {
    const type = sanitizeGoalValue((goal as any)?.type);
    if (type) return type;
  }
  return 'general';
}

function sanitizeIdList(value: unknown, max = 500): string[] {
  const raw = Array.isArray(value) ? value : [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string' || !isValidCraftId(item) || out.includes(item)) continue;
    out.push(item);
    if (out.length >= max) break;
  }
  return out;
}

function sanitizeUrlList(value: unknown, max = 500): string[] {
  const raw = Array.isArray(value) ? value : [];
  const out: string[] = [];
  for (const item of raw) {
    const clean = sanitizeUrl(item, { maxLength: 2048 });
    if (clean && !out.includes(clean)) out.push(clean);
    if (out.length >= max) break;
  }
  return out;
}

function clampWeight(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.round(Math.max(-8, Math.min(8, n)) * 100) / 100;
}

function sanitizeTagWeights(value: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return out;
  for (const [rawKey, rawWeight] of Object.entries(value as Record<string, unknown>).slice(0, 200)) {
    const key = sanitizeTagList(rawKey, 1)[0];
    if (!key) continue;
    out[key] = clampWeight(rawWeight);
    if (Object.keys(out).length >= 120) break;
  }
  return out;
}

function sanitizeSourceWeights(value: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return out;
  for (const [rawKey, rawWeight] of Object.entries(value as Record<string, unknown>).slice(0, 200)) {
    const key = sanitizeSourceList(rawKey, 1)[0];
    if (!key) continue;
    out[key] = clampWeight(rawWeight);
    if (Object.keys(out).length >= 120) break;
  }
  return out;
}

/** Normalize any stored/legacy profile before use or write. */
export function normalizeCraftProfile(raw: Partial<StoredFeedProfile> | null | undefined, ownerId: string, goal: string, nowIso: string): StoredFeedProfile {
  if (!raw) return defaultFeedProfile(ownerId, goal, nowIso);
  return {
    ownerId,
    goal,
    instructions: sanitizeInstructions(raw.instructions ?? '', 4000),
    mutedSources: sanitizeSourceList(raw.mutedSources, 100),
    mutedDomains: sanitizeHostList(raw.mutedDomains, 100),
    preferredTags: sanitizeTagList(raw.preferredTags, 24),
    tagWeights: sanitizeTagWeights(raw.tagWeights),
    sourceWeights: sanitizeSourceWeights(raw.sourceWeights),
    hiddenUrls: sanitizeUrlList(raw.hiddenUrls, 500),
    savedItemIds: sanitizeIdList(raw.savedItemIds, 500),
    createdAt: typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt : nowIso,
    updatedAt: typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : nowIso,
  };
}

function profileView(profile: StoredFeedProfile) {
  return {
    goal: profile.goal,
    instructions: profile.instructions,
    mutedSources: profile.mutedSources,
    mutedDomains: profile.mutedDomains,
    preferredTags: profile.preferredTags,
    tagWeights: profile.tagWeights,
    sourceWeights: profile.sourceWeights,
    hiddenUrls: profile.hiddenUrls,
    savedItemIds: profile.savedItemIds || [],
    updatedAt: profile.updatedAt,
  };
}

function feedItemView(item: StoredFeedItem, opts: { saved?: boolean; rank?: number } = {}) {
  const view: Record<string, unknown> = {
    id: item.id,
    title: sanitizeText(item.title, 400),
    url: item.url,
    canonicalUrl: item.canonicalUrl,
    sourceId: item.sourceId,
    sourceName: sanitizeText(item.sourceName, 120),
    sourceKind: item.sourceKind,
    summary: sanitizeText(item.summary, 600),
    insights: (item.insights || []).slice(0, 8).map((line) => sanitizeText(line, 400)).filter(Boolean),
    content: sanitizeNarrative(item.content || '', 6000),
    tags: sanitizeTagList(item.tags, 24),
    domain: sanitizeText(item.domain, 120),
    publishedAt: item.publishedAt,
    fetchedAt: item.fetchedAt,
    score: item.score,
    saved: Boolean(opts.saved),
    // Shared cross-pipeline identity (Phase 5 slice; additive field).
    canonicalId: fromCraftFeedItem(item).canonicalId,
  };
  if (item.author) view.author = sanitizeText(item.author, 120);
  if (item.language) view.language = sanitizeText(item.language, 24);
  if (item.matchedSubject) view.matchedSubject = sanitizeText(item.matchedSubject, 80);
  if (typeof item.readingMinutes === 'number' && Number.isFinite(item.readingMinutes)) {
    view.readingMinutes = Math.max(1, Math.round(item.readingMinutes));
  }
  if (typeof opts.rank === 'number' && Number.isFinite(opts.rank)) view.rank = Math.round(opts.rank * 1000) / 1000;
  return view;
}

function jobItemView(item: StoredJobItem, opts: { saved?: boolean } = {}) {
  const view: Record<string, unknown> = {
    id: item.id,
    title: sanitizeText(item.title, 400),
    url: sanitizeUrl(item.url, { maxLength: 2048 }) || '',
    canonicalUrl: canonicalUrl(item.url),
    companyId: sanitizeText(item.companyId, 120),
    company: sanitizeText(item.company, 120),
    source: item.source,
    sourceName: sanitizeText(item.company || item.source, 120),
    location: sanitizeText(item.location, 160),
    remote: Boolean(item.remote),
    seniority: sanitizeText(item.seniority, 80),
    description: sanitizeNarrative(item.description || '', 6000),
    tags: sanitizeTagList(item.tags, 24),
    publishedAt: item.publishedAt,
    fetchedAt: item.fetchedAt,
    saved: Boolean(opts.saved),
  };
  if (item.workplaceType) view.workplaceType = item.workplaceType;
  const employmentType = sanitizeText(item.employmentType || '', 80);
  if (employmentType && employmentType.toLowerCase() !== 'unspecified') view.employmentType = employmentType;
  if (item.salary) view.salary = sanitizeText(item.salary, 120);
  return view;
}

export function craftArticleView(article: StoredUserArticle) {
  return {
    id: article.id,
    goal: article.goal,
    periodKey: article.periodKey,
    title: sanitizeText(article.title, 400),
    ...(article.subtitle ? { subtitle: sanitizeText(article.subtitle, 200) } : {}),
    summary: sanitizeText(article.summary, 600),
    depth: article.depth,
    readingMinutes: article.readingMinutes,
    topics: sanitizeTagList(article.topics, 24),
    sections: (article.sections || []).slice(0, 12).map((section) => ({
      heading: sanitizeText(section.heading, 140),
      body: sanitizeNarrative(section.body, 8000),
    })).filter((section) => section.heading && section.body),
    evidence: (article.evidence || []).slice(0, 8).map((entry) => ({
      title: sanitizeText(entry.title, 240),
      url: sanitizeUrl(entry.url, { maxLength: 2048 }) || '',
      ...(entry.sourceId ? { sourceId: entry.sourceId } : {}),
      ...(entry.publishedAt ? { publishedAt: entry.publishedAt } : {}),
    })),
    status: article.status,
    ...(article.error ? { error: sanitizeText(article.error, 240) } : {}),
    createdAt: article.createdAt,
    updatedAt: article.updatedAt,
  };
}

function encodeCursor(cursor: { publishedAt: string; id: string }): string {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

export function decodeCraftCursor(raw: string | undefined): { publishedAt: string; id: string } | null {
  if (!raw || raw.length > 512 || !/^[A-Za-z0-9_-]+$/.test(raw)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed !== 'object') return null;
    const publishedAt = typeof parsed.publishedAt === 'string' ? parsed.publishedAt : '';
    const id = typeof parsed.id === 'string' ? parsed.id : '';
    if (!publishedAt || !Number.isFinite(Date.parse(publishedAt))) return null;
    if (!isValidCraftId(id)) return null;
    return { publishedAt: new Date(publishedAt).toISOString(), id };
  } catch {
    return null;
  }
}

function instructionTokens(instructions: string): string[] {
  const stop = new Set(['the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'about', 'more', 'less', 'want', 'show', 'give', 'please', 'should', 'when', 'what', 'have']);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const token of sanitizeText(instructions, 4000).toLowerCase().match(/[a-z0-9][a-z0-9+#.-]{2,}/g) || []) {
    if (stop.has(token) || seen.has(token)) continue;
    seen.add(token);
    out.push(token);
    if (out.length >= 40) break;
  }
  return out;
}

/** Deterministic personalisation score (base item score + profile signals). */
export function scoreFeedItem(item: StoredFeedItem, profile: StoredFeedProfile, nowMs: number): number {
  let score = Number(item.score) || 0;
  const publishedMs = Date.parse(item.publishedAt);
  if (Number.isFinite(publishedMs)) {
    const ageDays = Math.max(0, (nowMs - publishedMs) / 86_400_000);
    score += Math.max(0, 3 - ageDays * 0.15);
  }
  const preferred = new Set(profile.preferredTags || []);
  const tokens = instructionTokens(profile.instructions || '');
  const tagWeights = profile.tagWeights || {};
  const matchedInstruction = new Set<string>();
  for (const tag of item.tags || []) {
    score += Math.max(-5, Math.min(8, Number(tagWeights[tag]) || 0)) * 0.6;
    if (preferred.has(tag)) score += 0.8;
    for (const token of tokens) {
      if (token === tag || tag.includes(token)) {
        score += 0.5;
        matchedInstruction.add(token);
      }
    }
  }
  const titleAndSummary = `${item.title} ${item.summary}`.toLowerCase();
  for (const token of tokens) {
    if (matchedInstruction.has(token)) continue;
    if (titleAndSummary.includes(token)) {
      score += 0.35;
      matchedInstruction.add(token);
    }
  }
  score += Math.min(matchedInstruction.size, 6) * 0.15;
  score += Math.max(-5, Math.min(8, Number((profile.sourceWeights || {})[item.sourceId]) || 0)) * 0.8;
  return score;
}

function domainMuted(item: StoredFeedItem, mutedDomains: string[]): boolean {
  if (!mutedDomains.length) return false;
  const hosts = new Set<string>();
  if (item.domain) hosts.add(item.domain.toLowerCase().replace(/^www\./, ''));
  try {
    const parsed = new URL(item.url);
    hosts.add(parsed.hostname.toLowerCase().replace(/^www\./, ''));
  } catch { /* stored URL was validated at ingestion; ignore malformed legacy rows */ }
  for (const muted of mutedDomains) {
    const host = sanitizeText(muted, 120).toLowerCase().replace(/^www\./, '');
    if (!host) continue;
    for (const candidate of hosts) {
      if (candidate === host || candidate.endsWith(`.${host}`)) return true;
    }
  }
  return false;
}

function isMutedProfileItem(item: StoredFeedItem, profile: StoredFeedProfile): boolean {
  if ((profile.mutedSources || []).includes(item.sourceId)) return true;
  if (domainMuted(item, profile.mutedDomains || [])) return true;
  const hidden = new Set(profile.hiddenUrls || []);
  if (hidden.has(item.url) || hidden.has(item.canonicalUrl)) return true;
  return false;
}

function isMutedJobItem(item: StoredJobItem, profile: StoredFeedProfile): boolean {
  const hidden = new Set(profile.hiddenUrls || []);
  if (hidden.has(item.url) || hidden.has(canonicalUrl(item.url))) return true;
  const hosts = new Set<string>();
  try { hosts.add(new URL(item.url).hostname.toLowerCase().replace(/^www\./, '')); } catch { /* stored url validated at ingestion */ }
  for (const muted of profile.mutedDomains || []) {
    const host = sanitizeText(muted, 120).toLowerCase().replace(/^www\./, '');
    if (!host) continue;
    for (const candidate of hosts) {
      if (candidate === host || candidate.endsWith(`.${host}`)) return true;
    }
  }
  return false;
}

function bumpWeight(map: Record<string, number>, key: string, delta: number): void {
  if (!key) return;
  map[key] = clampWeight((Number(map[key]) || 0) + delta);
}

function addUnique(list: string[], values: string[], max: number): string[] {
  const out = [...list];
  for (const value of values) {
    if (value && !out.includes(value)) out.push(value);
    if (out.length >= max) break;
  }
  return out.slice(0, max);
}

async function findFeedItemByUrl(repo: CraftRepository, url: string): Promise<StoredFeedItem | null> {
  const wanted = canonicalUrl(url);
  const page = await repo.listFeedItems({ limit: 100, includeExpired: true }).catch(() => ({ items: [] as StoredFeedItem[], nextCursor: null }));
  for (const item of page.items) {
    if (item.url === url || item.canonicalUrl === wanted || canonicalUrl(item.url) === wanted) return item;
  }
  return null;
}

async function findJobItemByUrl(repo: CraftRepository, url: string): Promise<StoredJobItem | null> {
  const wanted = canonicalUrl(url);
  const page = await repo.listJobItems({ limit: 100, includeExpired: true }).catch(() => ({ items: [] as StoredJobItem[], nextCursor: null }));
  for (const item of page.items) {
    if (item.url === url || canonicalUrl(item.url) === wanted) return item;
  }
  return null;
}

function runtimeSecretValue(explicit?: string): string {
  return String(explicit ?? process.env.AGENT_RUNTIME_SECRET ?? process.env.RUNTIME_SECRET ?? '').trim();
}

function normalizeRuntimeUrl(value: string | undefined): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  return /^https?:\/\//i.test(raw) ? raw.replace(/\/+$/, '') : `https://${raw.replace(/\/+$/, '')}`;
}

function sanitizeExpansionHeading(value: unknown): string {
  return sanitizeText(value, 140);
}

function expansionBody(value: unknown): string {
  return sanitizeNarrative(value, 6000);
}

/** Deterministic additive section used when the runtime is unavailable or returns junk. */
export function buildLocalExpansion(article: StoredUserArticle, focus: string): CraftArticleSection {
  const delta = (article.delta || {}) as Record<string, any>;
  const weak = Array.isArray(delta.weakTopics) ? delta.weakTopics.map((value: unknown) => sanitizeText(value, 120)).filter(Boolean) : [];
  const current = (delta.current || {}) as Record<string, any>;
  const target = sanitizeText(focus, 120) || weak[0] || sanitizeText(article.topics?.[0], 120) || sanitizeText(article.goal, 120) || 'your next step';
  const existing = new Set((article.sections || []).map((section) => section.heading.trim().toLowerCase()).filter(Boolean));
  const candidates = [`Practice lab: ${target}`, `Next step: ${target}`, `Going deeper: ${target}`];
  let heading = candidates.find((candidate) => !existing.has(candidate.toLowerCase())) || `Practice lab: ${target} (continued)`;
  let suffix = 2;
  while (existing.has(heading.toLowerCase())) {
    heading = `Practice lab: ${target} (${suffix})`;
    suffix += 1;
  }
  const reviews = Number(current.reviews) || 0;
  const completed = Number(current.topicsCompleted) || 0;
  const evidence = (article.evidence || [])[0];
  const evidenceLine = evidence && evidence.title
    ? `Use "${sanitizeText(evidence.title, 160)}" as a worked example: after reading it, write down the single claim you could reuse in an answer or project.`
    : 'Pick one worked example from your notes and redo it from a blank page without looking.';
  const body = [
    `Spend one focused block on ${target}. Start by writing everything you can recall from memory, then compare it with your notes and mark every gap explicitly.`,
    `This month you logged ${reviews} reviews and completed ${completed} topics. Keep this block repeatable: about twenty minutes of retrieval, ten minutes correcting your reasoning, then one fresh mixed question.`,
    evidenceLine,
    'If the same step still feels uncertain tomorrow, turn that exact step into a flashcard and revisit it in two days.',
  ].join('\n\n');
  return { heading, body };
}

async function runtimeExpansion(args: {
  runtimeUrl: string;
  runtimeFetch?: CraftRuntimeFetch;
  runtimeSecret?: string;
  payload: Record<string, unknown>;
  existingHeadings: Set<string>;
}): Promise<CraftArticleSection | null> {
  const fetchImpl = args.runtimeFetch || (globalThis.fetch as unknown as CraftRuntimeFetch | undefined);
  if (!fetchImpl || !args.runtimeUrl) return null;
  const headers: Record<string, string> = { 'content-type': 'application/json', accept: 'application/json' };
  const secret = runtimeSecretValue(args.runtimeSecret);
  if (secret) headers['x-eduswarm-runtime-secret'] = secret;
  let response: FetchResponse;
  try {
    response = await fetchImpl(`${args.runtimeUrl}/v1/craft/articles/expand`, {
      method: 'POST',
      headers,
      body: JSON.stringify(args.payload),
      signal: AbortSignal.timeout(EXPAND_RUNTIME_TIMEOUT_MS),
    });
  } catch {
    return null;
  }
  if (!response.ok) return null;
  let data: any;
  try { data = await response.json(); } catch { return null; }
  if (!data || typeof data !== 'object') return null;
  const heading = sanitizeExpansionHeading(data.heading ?? data.title);
  const body = expansionBody(data.body ?? data.content);
  if (!heading || body.length < 40) return null;
  if (args.existingHeadings.has(heading.toLowerCase())) return null;
  return { heading, body };
}

function countReadingMinutes(sections: CraftArticleSection[]): number {
  const words = sections.reduce((total, section) => total + section.body.split(/\s+/).filter(Boolean).length, 0);
  return Math.max(1, Math.min(60, Math.ceil(words / 200)));
}

function idempotencyKeyFrom(req: Request): { key?: string; invalid: boolean } {
  const header = req.headers['idempotency-key'];
  const headerStr = Array.isArray(header) ? header[0] : header;
  const bodyKey = req.body && typeof req.body === 'object' && !Array.isArray(req.body)
    ? (req.body as Record<string, unknown>).idempotencyKey
    : undefined;
  const raw = (typeof headerStr === 'string' && headerStr.length > 0) ? headerStr : bodyKey;
  if (raw === undefined || raw === null || raw === '') return { invalid: false };
  if (typeof raw !== 'string' || !isValidIdempotencyKey(raw)) return { invalid: true };
  return { key: raw, invalid: false };
}

function sendJson(res: Response, out: JsonResult) {
  if (out.headers) {
    for (const [key, value] of Object.entries(out.headers)) res.setHeader(key, value);
  }
  return res.status(out.status).json(out.body);
}

// --------------------------------------------------------------- register

export function registerCraftRoutes(app: Express, deps: CraftRouteDeps): void {
  const { requireUser, param } = deps;
  const nowIso = () => currentNow(deps);
  const limits = { ...CRAFT_RATE_LIMITS, ...(deps.rateLimits || {}) };
  const rateWindowMs = Math.max(1_000, deps.rateWindowMs ?? CRAFT_RATE_WINDOW_MS);
  const heartbeatMs = Math.max(5, deps.heartbeatMs ?? SSE_HEARTBEAT_MS);
  const buckets = new Map<string, { count: number; resetAt: number }>();
  const MAX_BUCKETS = 5000;

  const resolveRepo = async (): Promise<CraftRepository> => {
    if (deps.repo) return deps.repo;
    if (deps.getRepo) return deps.getRepo();
    throw new Error('Craft repository is not configured');
  };

  const rateLimited = (action: CraftRateLimitAction, identity: string): boolean => {
    const nowMs = Date.parse(nowIso()) || Date.now();
    if (buckets.size > MAX_BUCKETS) {
      for (const [key, slot] of buckets) if (slot.resetAt <= nowMs) buckets.delete(key);
      while (buckets.size > MAX_BUCKETS) {
        const oldest = buckets.keys().next().value as string | undefined;
        if (!oldest) break;
        buckets.delete(oldest);
      }
    }
    const key = `${action}:${identity}`;
    const slot = buckets.get(key);
    const perWindow = Math.max(1, Math.round(Number(limits[action]) || 1));
    if (!slot || slot.resetAt <= nowMs) {
      buckets.set(key, { count: 1, resetAt: nowMs + rateWindowMs });
      return false;
    }
    slot.count += 1;
    return slot.count > perWindow;
  };

  const rateFail = (res: Response) => {
    res.setHeader('Retry-After', String(Math.ceil(rateWindowMs / 1000)));
    return fail(res, 429, 'Too many Craft requests — please slow down.', 'RATE_LIMITED', { retryable: true });
  };

  const executeIdempotent = async (
    req: Request,
    res: Response,
    repo: CraftRepository,
    user: StoredUser,
    scope: string,
    work: () => Promise<JsonResult>,
  ): Promise<void> => {
    const { key, invalid } = idempotencyKeyFrom(req);
    if (invalid) throw new CraftRouteError(400, 'Invalid idempotency key.', 'BAD_IDEMPOTENCY_KEY');
    if (!key) {
      sendJson(res, await work());
      return;
    }
    const begin = await repo.beginIdempotency(user.id, scope, key, nowIso());
    if (begin.state === 'completed') {
      sendJson(res, {
        status: begin.record.responseStatus || 200,
        body: begin.record.responseBody,
        headers: { 'Idempotency-Replayed': 'true' },
      });
      return;
    }
    if (begin.state === 'in_progress') {
      res.setHeader('Retry-After', '1');
      fail(res, 409, 'A request with this Idempotency-Key is still being processed.', 'IDEMPOTENCY_IN_PROGRESS', { retryable: true });
      return;
    }
    try {
      const out = await work();
      await repo.completeIdempotency(user.id, scope, key, out.status, out.body, nowIso());
      sendJson(res, out);
    } catch (error) {
      await repo.failIdempotency(user.id, scope, key).catch(() => undefined);
      throw error;
    }
  };

  app.use((req: Request, res: Response, next: () => void) => {
    if (!req.path.startsWith('/api/craft')) return next();
    const correlationId = (req as any).correlationId || res.locals?.correlationId || randomUUID();
    (req as any).correlationId = correlationId;
    if (res.locals) res.locals.correlationId = correlationId;
    res.setHeader('X-Correlation-Id', correlationId);
    next();
  });

  // ------------------------------------------------ GET feed (guest/personal)

  app.get('/api/craft/read/feed', async (req: Request, res: Response) => {
    try {
      let user: StoredUser | null = null;
      if (deps.optionalUser) {
        try { user = await deps.optionalUser(req); } catch { user = null; }
      }
      if (rateLimited('feed', user?.id || `ip:${clientIp(req)}`)) return rateFail(res);

      let limit = 20;
      if (req.query.limit !== undefined) {
        const rawLimit = queryText(req.query.limit);
        if (!rawLimit || !/^\d+$/.test(rawLimit)) return fail(res, 400, 'limit must be an integer between 1 and 60.', 'BAD_LIMIT');
        const parsed = Number(rawLimit);
        if (!Number.isFinite(parsed) || parsed < 1) return fail(res, 400, 'limit must be an integer between 1 and 60.', 'BAD_LIMIT');
        limit = Math.min(Math.max(Math.round(parsed), 1), 60);
      }

      const rawCursor = queryText(req.query.cursor);
      if (req.query.cursor !== undefined && rawCursor === undefined) {
        return fail(res, 400, 'Invalid pagination cursor.', 'INVALID_CURSOR');
      }
      const cursor = rawCursor ? decodeCraftCursor(rawCursor) : null;
      if (rawCursor && !cursor) return fail(res, 400, 'Invalid pagination cursor.', 'INVALID_CURSOR');

      const tagsRaw = queryListText(req.query.tags);
      const tags = tagsRaw !== undefined ? sanitizeTagList(tagsRaw, 12) : undefined;

      let sourceId: string | undefined;
      if (req.query.sourceId !== undefined) {
        const rawSource = queryText(req.query.sourceId);
        const cleanSource = rawSource ? sanitizeSourceList(rawSource, 1)[0] : undefined;
        if (!cleanSource) return fail(res, 400, 'Invalid sourceId.', 'BAD_SOURCE_ID');
        sourceId = cleanSource;
      }

      let sourceKind: string | undefined;
      if (req.query.sourceKind !== undefined) {
        const rawKind = queryText(req.query.sourceKind);
        if (!rawKind || !(CRAFT_FEED_SOURCE_KINDS as string[]).includes(rawKind)) {
          return fail(res, 400, 'Unknown sourceKind.', 'BAD_SOURCE_KIND');
        }
        sourceKind = rawKind;
      }

      let since: string | undefined;
      if (req.query.since !== undefined) {
        const rawSince = queryText(req.query.since);
        const sinceMs = rawSince ? Date.parse(rawSince) : NaN;
        if (!Number.isFinite(sinceMs)) return fail(res, 400, 'since must be an ISO timestamp.', 'BAD_SINCE');
        since = new Date(sinceMs).toISOString();
      }

      const explicitGoal = queryListText(req.query.goal) ?? queryListText(req.query.topic);
      const repo = await resolveRepo();
      const generatedAt = nowIso();
      const nowMs = Date.parse(generatedAt) || Date.now();

      let goal: string | null = null;
      let profile: StoredFeedProfile | null = null;
      if (user) {
        goal = resolveCraftGoal(user, explicitGoal);
        const stored = await repo.getFeedProfile(user.id, goal).catch(() => null);
        profile = normalizeCraftProfile(stored, user.id, goal, generatedAt);
      } else {
        goal = sanitizeGoalValue(explicitGoal);
      }

      const baseQuery = {
        limit,
        cursor,
        tags: tags && tags.length ? tags : undefined,
        sourceId,
        sourceKind,
        since,
        now: generatedAt,
        hiddenUrls: profile?.hiddenUrls?.length ? profile.hiddenUrls : undefined,
      };

      let page = await repo.listFeedItems(baseQuery);
      let visible = page.items;
      let nextCursor = page.nextCursor;
      if (profile) {
        visible = page.items.filter((item) => !isMutedProfileItem(item, profile as StoredFeedProfile));
        // If an entire page was muted/hidden, walk forward a bounded few pages
        // instead of returning an unexplained empty page.
        for (let attempt = 0; visible.length === 0 && nextCursor && attempt < 3; attempt += 1) {
          page = await repo.listFeedItems({ ...baseQuery, cursor: nextCursor });
          nextCursor = page.nextCursor;
          visible = page.items.filter((item) => !isMutedProfileItem(item, profile as StoredFeedProfile));
        }
      }

      let ranked: Array<{ item: StoredFeedItem; rank?: number }>;
      if (profile) {
        const activeProfile = profile;
        ranked = visible
          .map((item) => ({ item, rank: scoreFeedItem(item, activeProfile, nowMs) }))
          .sort((a, b) => (b.rank! - a.rank!) || b.item.publishedAt.localeCompare(a.item.publishedAt) || a.item.id.localeCompare(b.item.id));
      } else {
        ranked = visible.map((item) => ({ item }));
      }

      res.json({
        items: ranked.map(({ item, rank }) => feedItemView(item, {
          saved: Boolean(profile?.savedItemIds?.includes(item.id)),
          rank,
        })),
        nextCursor: nextCursor ? encodeCursor(nextCursor) : null,
        personalized: Boolean(user),
        goal,
        generatedAt,
      });
    } catch (error) {
      handleRouteError(res, error, 'The Craft feed could not be loaded — please retry.', 'CRAFT_FEED_ERROR');
    }
  });

  // ------------------------------------------------ GET full article text

  // Guest-open like the feed itself: the URL comes from a server-owned pool
  // row, never from the request, so the Reading Room host allowlist does not
  // apply (the SSRF guard still does). Extracted text is cached on the row.
  app.get('/api/craft/read/items/:id/full', async (req: Request, res: Response) => {
    try {
      let user: StoredUser | null = null;
      if (deps.optionalUser) {
        try { user = await deps.optionalUser(req); } catch { user = null; }
      }
      if (rateLimited('feed', user?.id || `ip:${clientIp(req)}`)) return rateFail(res);

      const itemId = param(req.params.id);
      if (!isValidCraftId(itemId)) return fail(res, 400, 'Invalid item id.', 'BAD_ITEM_ID');
      const repo = await resolveRepo();
      const item = await repo.getFeedItem(itemId);
      if (!item) return fail(res, 404, 'Item not found.', 'NOT_FOUND');

      const recordRead = async (title: string): Promise<Record<string, unknown>> => {
        if (!user || !deps.onArticleRead) return {};
        try {
          const outcome = await deps.onArticleRead(user, {
            itemId: item.id,
            title,
            tzOffsetMinutes: typeof req.query.tzOffsetMinutes === 'string' && req.query.tzOffsetMinutes
              ? Number(req.query.tzOffsetMinutes)
              : undefined,
          });
          return outcome && typeof outcome === 'object' ? { read: outcome } : {};
        } catch (error) {
          console.error({ kind: 'craft_read_economy_failed', userId: user.id, error: String((error as Error)?.message || error).slice(0, 240) });
          return {};
        }
      };

      if (item.fullText && item.fullText.length > 200) {
        const readMeta = await recordRead(item.title);
        return res.json({
          ok: true, id: item.id, title: item.title, text: item.fullText,
          wordCount: countWords(item.fullText), sourceTier: 'cached',
          url: item.canonicalUrl || item.url, fetchedAt: item.fullTextAt,
          ...readMeta,
        });
      }

      const target = item.canonicalUrl || item.url;
      const extract = deps.readFullText || defaultReadFullText;
      const extracted = await extract(target).catch(() => null);
      if (!extracted?.text) {
        return fail(res, 502, 'The full article could not be read right now — showing the source summary.', 'FULL_TEXT_UNAVAILABLE', { retryable: true });
      }
      const text = extracted.text.slice(0, 60_000);
      const fetchedAt = currentNow(deps);
      await repo.upsertFeedItem({ ...item, fullText: text, fullTextAt: fetchedAt }).catch(() => null);
      const readMeta = await recordRead(extracted.title || item.title);
      return res.json({
        ok: true, id: item.id, title: extracted.title || item.title, text,
        wordCount: extracted.wordCount ?? countWords(text),
        sourceTier: extracted.sourceTier || 'defuddle', url: target, fetchedAt,
        ...readMeta,
      });
    } catch (error) {
      handleRouteError(res, error, 'The full article could not be read — please retry.', 'CRAFT_FULL_TEXT_ERROR');
    }
  });

  // ------------------------------------------------ GET jobs (guest/personal)

  app.get('/api/craft/read/jobs', async (req: Request, res: Response) => {
    try {
      let user: StoredUser | null = null;
      if (deps.optionalUser) {
        try { user = await deps.optionalUser(req); } catch { user = null; }
      }
      if (rateLimited('feed', user?.id || `ip:${clientIp(req)}`)) return rateFail(res);

      let limit = 30;
      if (req.query.limit !== undefined) {
        const rawLimit = queryText(req.query.limit);
        if (!rawLimit || !/^\d+$/.test(rawLimit)) return fail(res, 400, 'limit must be an integer between 1 and 60.', 'BAD_LIMIT');
        const parsed = Number(rawLimit);
        if (!Number.isFinite(parsed) || parsed < 1) return fail(res, 400, 'limit must be an integer between 1 and 60.', 'BAD_LIMIT');
        limit = Math.min(Math.max(Math.round(parsed), 1), 60);
      }

      const rawCursor = queryText(req.query.cursor);
      if (req.query.cursor !== undefined && rawCursor === undefined) {
        return fail(res, 400, 'Invalid pagination cursor.', 'INVALID_CURSOR');
      }
      const cursor = rawCursor ? decodeCraftCursor(rawCursor) : null;
      if (rawCursor && !cursor) return fail(res, 400, 'Invalid pagination cursor.', 'INVALID_CURSOR');

      let since: string | undefined;
      if (req.query.since !== undefined) {
        const rawSince = queryText(req.query.since);
        const sinceMs = rawSince ? Date.parse(rawSince) : NaN;
        if (!Number.isFinite(sinceMs)) return fail(res, 400, 'since must be an ISO timestamp.', 'BAD_SINCE');
        since = new Date(sinceMs).toISOString();
      }

      let remote: boolean | undefined;
      if (req.query.remote !== undefined) {
        const rawRemote = queryText(req.query.remote);
        if (rawRemote !== 'true' && rawRemote !== 'false') return fail(res, 400, 'remote must be true or false.', 'BAD_REMOTE');
        remote = rawRemote === 'true';
      }

      let tag: string | undefined;
      if (req.query.tag !== undefined) {
        const rawTag = queryText(req.query.tag);
        const clean = rawTag ? sanitizeTagList(rawTag, 1)[0] : undefined;
        if (!clean) return fail(res, 400, 'Invalid tag.', 'BAD_TAG');
        tag = clean;
      }

      const company = queryText(req.query.company) ? sanitizeText(queryText(req.query.company), 120) : undefined;
      const companyId = queryText(req.query.companyId) ? sanitizeText(queryText(req.query.companyId), 120) : undefined;
      const source = queryText(req.query.source) ? sanitizeText(queryText(req.query.source), 40) : undefined;
      const explicitGoal = queryListText(req.query.goal) ?? queryListText(req.query.topic);
      const repo = await resolveRepo();
      const generatedAt = nowIso();
      let goal: string | null = null;
      let profile: StoredFeedProfile | null = null;
      if (user) {
        goal = resolveCraftGoal(user, explicitGoal);
        const stored = await repo.getFeedProfile(user.id, goal).catch(() => null);
        profile = normalizeCraftProfile(stored, user.id, goal, generatedAt);
      } else {
        goal = sanitizeGoalValue(explicitGoal);
      }

      const baseQuery = {
        limit,
        cursor,
        company,
        companyId,
        source,
        remote,
        tag,
        since,
        now: generatedAt,
      };
      let page = await repo.listJobItems(baseQuery);
      let visible = page.items;
      let nextCursor = page.nextCursor;
      if (profile) {
        const activeProfile = profile;
        visible = page.items.filter((item) => !isMutedJobItem(item, activeProfile));
        for (let attempt = 0; visible.length === 0 && nextCursor && attempt < 3; attempt += 1) {
          page = await repo.listJobItems({ ...baseQuery, cursor: nextCursor });
          nextCursor = page.nextCursor;
          visible = page.items.filter((item) => !isMutedJobItem(item, activeProfile));
        }
      }

      res.json({
        items: visible.map((item) => jobItemView(item, {
          saved: Boolean(profile?.savedItemIds?.includes(item.id)),
        })),
        nextCursor: nextCursor ? encodeCursor(nextCursor) : null,
        personalized: Boolean(user),
        goal,
        generatedAt,
      });
    } catch (error) {
      handleRouteError(res, error, 'Craft jobs could not be loaded — please retry.', 'CRAFT_JOBS_ERROR');
    }
  });

  // ------------------------------------------------ GET field notes (owner)

  app.get('/api/craft/read/field-notes', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited('feed', user.id)) return rateFail(res);
      let limit = 20;
      if (req.query.limit !== undefined) {
        const rawLimit = queryText(req.query.limit);
        if (!rawLimit || !/^\d+$/.test(rawLimit)) return fail(res, 400, 'limit must be an integer between 1 and 60.', 'BAD_LIMIT');
        const parsed = Number(rawLimit);
        if (!Number.isFinite(parsed) || parsed < 1) return fail(res, 400, 'limit must be an integer between 1 and 60.', 'BAD_LIMIT');
        limit = Math.min(Math.max(Math.round(parsed), 1), 60);
      }
      const explicitGoal = queryListText(req.query.goal);
      const repo = await resolveRepo();
      const generatedAt = nowIso();
      const goal = resolveCraftGoal(user, explicitGoal);
      const articles = await repo.listUserArticles(user.id, { limit, goal });
      const storedProfile = await repo.getFeedProfile(user.id, goal).catch(() => null);
      const savedIds = new Set<string>(storedProfile?.savedItemIds || []);
      res.json({
        items: articles.map((article) => ({
          kind: 'field_note', ...craftArticleView(article), saved: savedIds.has(article.id),
        })),
        personalized: true,
        goal,
        generatedAt,
      });
    } catch (error) {
      handleRouteError(res, error, 'Your Field Notes could not be loaded — please retry.', 'CRAFT_FIELD_NOTES_ERROR');
    }
  });

  // ------------------------------------------------ POST generate field note (owner)

  app.post('/api/craft/read/field-notes', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited('generate', user.id)) return rateFail(res);
      if (req.body !== undefined && (typeof req.body !== 'object' || req.body === null || Array.isArray(req.body))) {
        return fail(res, 400, 'Send a JSON object.', 'BAD_REQUEST');
      }
      const body = (req.body || {}) as Record<string, unknown>;
      if (body.goal !== undefined && typeof body.goal !== 'string') {
        return fail(res, 400, 'goal must be a string.', 'BAD_GOAL');
      }
      if (body.depth !== undefined && typeof body.depth !== 'string') {
        return fail(res, 400, 'depth must be a string.', 'BAD_DEPTH');
      }
      const repo = await resolveRepo();
      await executeIdempotent(req, res, repo, user, 'craft:field-notes', async () => {
        const goal = resolveCraftGoal(user, body.goal);
        const depth = body.depth ? sanitizeText(body.depth, 20).toLowerCase() : undefined;
        if (depth && !['quick', 'standard', 'deep'].includes(depth)) {
          throw new CraftRouteError(400, 'depth must be quick, standard or deep.', 'BAD_DEPTH');
        }
        // Durable task audit (Phase 3): one field_note task per generation
        // request. Best-effort — recording never alters the outcome.
        let taskRepo: TaskRepository | null = null;
        let taskId: string | null = null;
        try {
          taskRepo = (await deps.getTaskRepo?.()) ?? null;
          if (taskRepo) {
            const record = buildTaskRecord({
              ownerId: user.id, kind: 'field_note', surface: 'read', status: 'running',
              now: nowIso(),
            });
            taskId = record.id;
            await taskRepo.create(record);
            await appendTaskEvent(taskRepo, user.id, taskId, 'generation_started', { goal, depth: depth || 'auto' }, nowIso());
          }
        } catch { taskRepo = null; taskId = null; }
        let result: Awaited<ReturnType<typeof generateFieldNote>>;
        try {
          result = await generateFieldNote(repo, deps.store, user, {
            goal,
            depth,
            now: nowIso(),
            runtimeUrl: deps.runtime,
            runtimeFetch: deps.runtimeFetch,
            runtimeSecret: deps.runtimeSecret,
          });
        } catch (error) {
          if (taskRepo && taskId) {
            try {
              await transitionTask(taskRepo, user.id, taskId, 'failed', {
                now: nowIso(), error: String((error as Error)?.message || error).slice(0, 300),
              });
            } catch { /* audit only */ }
          }
          throw error;
        }
        if (taskRepo && taskId) {
          try {
            await appendTaskEvent(taskRepo, user.id, taskId, 'article_generated', {
              articleId: result.article.id,
              generatedBy: result.generatedBy || 'local',
              skipped: result.skipped,
              reason: result.reason || undefined,
            }, nowIso());
            await transitionTask(taskRepo, user.id, taskId, result.skipped ? 'paused' : 'completed', {
              now: nowIso(),
              payload: { skipped: result.skipped, reason: result.reason || undefined },
            });
          } catch { /* audit only */ }
        }
        return {
          status: 200,
          body: {
            ok: true,
            article: { kind: 'field_note', ...craftArticleView(result.article) },
            created: !result.skipped && result.reason !== 'exists',
            skipped: result.skipped,
            reason: result.reason || null,
            generatedBy: result.generatedBy || null,
            ...(taskId ? { taskId } : {}),
          },
        };
      });
    } catch (error) {
      handleRouteError(res, error, 'Your Field Note could not be generated — please retry.', 'CRAFT_FIELD_NOTE_GENERATE_ERROR');
    }
  });

  // ------------------------------------------------ GET saved (owner)

  app.get('/api/craft/read/saved', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited('feed', user.id)) return rateFail(res);
      const explicitGoal = queryListText(req.query.goal);
      const repo = await resolveRepo();
      const generatedAt = nowIso();
      const goal = resolveCraftGoal(user, explicitGoal);
      const stored = await repo.getFeedProfile(user.id, goal).catch(() => null);
      const profile = normalizeCraftProfile(stored, user.id, goal, generatedAt);
      const ids = [...(profile.savedItemIds || [])].reverse().slice(0, 200);
      const items: unknown[] = [];
      for (const id of ids) {
        const feed = await repo.getFeedItem(id).catch(() => null);
        if (feed) {
          if (!isMutedProfileItem(feed, profile)) items.push({ kind: 'feed', ...feedItemView(feed, { saved: true }) });
          continue;
        }
        const job = await repo.getJobItem(id).catch(() => null);
        if (job) {
          if (!isMutedJobItem(job, profile)) items.push({ kind: 'job', ...jobItemView(job, { saved: true }) });
          continue;
        }
        const article = await repo.getUserArticle(user.id, id).catch(() => null);
        if (article) items.push({ kind: 'field_note', ...craftArticleView(article), saved: true });
      }
      res.json({
        items,
        personalized: true,
        goal,
        savedItemIds: profile.savedItemIds || [],
        generatedAt,
      });
    } catch (error) {
      handleRouteError(res, error, 'Your saved items could not be loaded — please retry.', 'CRAFT_SAVED_ERROR');
    }
  });

  // ------------------------------------------------ PUT instructions

  app.put('/api/craft/read/instructions', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited('instructions', user.id)) return rateFail(res);
      const repo = await resolveRepo();
      await executeIdempotent(req, res, repo, user, 'craft:instructions', async () => {
        if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
          throw new CraftRouteError(400, 'Send a JSON object with an instructions string.', 'BAD_REQUEST');
        }
        const body = req.body as Record<string, unknown>;
        if (typeof body.instructions !== 'string') {
          throw new CraftRouteError(400, 'instructions must be a string.', 'BAD_INSTRUCTIONS');
        }
        if (body.instructions.length > 20_000) {
          throw new CraftRouteError(400, 'instructions are too long (max 4000 characters).', 'INSTRUCTIONS_TOO_LONG');
        }
        if (body.goal !== undefined && typeof body.goal !== 'string') {
          throw new CraftRouteError(400, 'goal must be a string.', 'BAD_GOAL');
        }
        const instructions = sanitizeInstructions(body.instructions, 4000);
        const goal = resolveCraftGoal(user, body.goal);
        const timestamp = nowIso();
        const existing = await repo.getFeedProfile(user.id, goal).catch(() => null);
        const base = normalizeCraftProfile(existing, user.id, goal, timestamp);
        const saved = await repo.saveFeedProfile({ ...base, instructions, updatedAt: timestamp });
        return {
          status: 200,
          body: { ok: true, goal, instructions: saved.instructions, profile: profileView(saved) },
        };
      });
    } catch (error) {
      handleRouteError(res, error, 'Your reading instructions could not be saved — please retry.', 'CRAFT_INSTRUCTIONS_ERROR');
    }
  });

  // ------------------------------------------------ POST feedback

  app.post('/api/craft/read/feedback', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited('feedback', user.id)) return rateFail(res);
      const repo = await resolveRepo();
      await executeIdempotent(req, res, repo, user, 'craft:feedback', async () => {
        if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
          throw new CraftRouteError(400, 'Send a JSON object.', 'BAD_REQUEST');
        }
        const body = req.body as Record<string, unknown>;
        const signal = parseFeedbackSignal(body.signal ?? body.feedback ?? body.action) as CraftFeedbackSignal | null;
        if (!signal) {
          throw new CraftRouteError(400, 'signal must be one of more, less, save, unsave, hide.', 'BAD_SIGNAL');
        }
        const rawItemId = body.itemId ?? body.item_id ?? body.id;
        let itemId: string | null = null;
        if (rawItemId !== undefined && rawItemId !== null && rawItemId !== '') {
          if (typeof rawItemId !== 'string' || !isValidCraftId(rawItemId)) {
            throw new CraftRouteError(400, 'Invalid itemId.', 'BAD_ITEM_ID');
          }
          itemId = rawItemId;
        }
        let safeUrl: string | null = null;
        if (body.url !== undefined) {
          if (typeof body.url !== 'string') throw new CraftRouteError(400, 'url must be a string.', 'BAD_URL');
          safeUrl = sanitizeUrl(body.url, { httpsOnly: true, maxLength: 2048 });
          if (!safeUrl) throw new CraftRouteError(400, 'A valid https URL is required.', 'BAD_URL');
        }
        if (!itemId && !safeUrl) {
          throw new CraftRouteError(400, 'itemId or url is required.', 'BAD_REQUEST');
        }
        if (body.goal !== undefined && typeof body.goal !== 'string') {
          throw new CraftRouteError(400, 'goal must be a string.', 'BAD_GOAL');
        }
        const goal = resolveCraftGoal(user, body.goal);
        const timestamp = nowIso();

        let feedItem: StoredFeedItem | null = null;
        let jobItem: StoredJobItem | null = null;
        let userArticle: StoredUserArticle | null = null;
        if (itemId) {
          feedItem = await repo.getFeedItem(itemId);
          if (!feedItem) jobItem = await repo.getJobItem(itemId);
          if (!feedItem && !jobItem) userArticle = await repo.getUserArticle(user.id, itemId);
        } else if (safeUrl) {
          feedItem = await findFeedItemByUrl(repo, safeUrl);
          if (!feedItem) jobItem = await findJobItemByUrl(repo, safeUrl);
        }
        const target = feedItem || jobItem || userArticle;
        if (itemId && !target && signal !== 'unsave') throw new CraftRouteError(404, 'Feed item not found.', 'NOT_FOUND');
        if (!target && signal !== 'hide' && signal !== 'unsave') throw new CraftRouteError(404, 'Feed item not found.', 'NOT_FOUND');

        const targetId = target?.id || itemId || null;
        const targetUrl = feedItem ? (feedItem.canonicalUrl || feedItem.url) : jobItem ? jobItem.url : '';
        const targetTags = feedItem
          ? feedItem.tags || []
          : jobItem
            ? jobItem.tags || []
            : userArticle
              ? userArticle.topics || []
              : [];
        const targetSourceKey = feedItem
          ? feedItem.sourceId
          : jobItem
            ? sanitizeSourceList(`job:${jobItem.companyId || jobItem.source}`, 1)[0] || ''
            : userArticle
              ? 'field_note'
              : '';

        const existing = await repo.getFeedProfile(user.id, goal).catch(() => null);
        const profile = normalizeCraftProfile(existing, user.id, goal, timestamp);
        const tagWeights = { ...profile.tagWeights };
        const sourceWeights = { ...profile.sourceWeights };
        let preferredTags = [...profile.preferredTags];
        let hiddenUrls = [...profile.hiddenUrls];
        let savedItemIds = [...(profile.savedItemIds || [])];
        const hideUrl = target ? canonicalUrl(targetUrl) : canonicalUrl(safeUrl || '');

        if (signal === 'more' && target) {
          for (const tag of targetTags) bumpWeight(tagWeights, tag, 1);
          bumpWeight(sourceWeights, targetSourceKey, 1);
          preferredTags = addUnique(preferredTags, targetTags.slice(0, 3), 24);
        } else if (signal === 'less' && target) {
          for (const tag of targetTags) bumpWeight(tagWeights, tag, -1);
          bumpWeight(sourceWeights, targetSourceKey, -1);
        } else if (signal === 'hide') {
          if (hideUrl) hiddenUrls = addUnique(hiddenUrls, [hideUrl], 500);
          if (target) {
            bumpWeight(sourceWeights, targetSourceKey, -0.5);
            savedItemIds = savedItemIds.filter((id) => id !== target.id);
          }
        } else if (signal === 'save' && target) {
          savedItemIds = addUnique(savedItemIds, [target.id], 500);
          for (const tag of targetTags) bumpWeight(tagWeights, tag, 0.5);
          bumpWeight(sourceWeights, targetSourceKey, 0.5);
          preferredTags = addUnique(preferredTags, targetTags.slice(0, 2), 24);
        } else if (signal === 'unsave') {
          if (target) savedItemIds = savedItemIds.filter((id) => id !== target.id);
          if (targetId) savedItemIds = savedItemIds.filter((id) => id !== targetId);
        }

        const saved = await repo.saveFeedProfile({
          ...profile,
          tagWeights,
          sourceWeights,
          preferredTags,
          hiddenUrls,
          savedItemIds,
          updatedAt: timestamp,
        });
        return {
          status: 200,
          body: {
            ok: true,
            signal,
            itemId: targetId,
            item: feedItem
              ? feedItemView(feedItem, { saved: Boolean(saved.savedItemIds?.includes(feedItem.id)) })
              : jobItem
                ? jobItemView(jobItem, { saved: Boolean(saved.savedItemIds?.includes(jobItem.id)) })
                : userArticle
                  ? { kind: 'field_note', ...craftArticleView(userArticle), saved: Boolean(saved.savedItemIds?.includes(userArticle.id)) }
                  : null,
            profile: profileView(saved),
          },
        };
      });
    } catch (error) {
      handleRouteError(res, error, 'Your feedback could not be saved — please retry.', 'CRAFT_FEEDBACK_ERROR');
    }
  });

  // ------------------------------------------------ POST expand

  app.post('/api/craft/read/articles/:id/expand', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited('expand', user.id)) return rateFail(res);
      const articleId = param(req.params.id);
      if (!isValidCraftId(articleId)) return fail(res, 400, 'Invalid article id.', 'BAD_ARTICLE_ID');
      if (req.body !== undefined && (typeof req.body !== 'object' || req.body === null || Array.isArray(req.body))) {
        return fail(res, 400, 'Send a JSON object.', 'BAD_REQUEST');
      }
      const body = (req.body || {}) as Record<string, unknown>;
      if (body.focus !== undefined && typeof body.focus !== 'string') {
        return fail(res, 400, 'focus must be a string.', 'BAD_FOCUS');
      }
      const focus = sanitizeText(body.focus ?? '', 300);
      const repo = await resolveRepo();
      await executeIdempotent(req, res, repo, user, `craft:expand:${articleId}`, async () => {
        const article = await repo.getUserArticle(user.id, articleId);
        if (!article) throw new CraftRouteError(404, 'Article not found.', 'NOT_FOUND');
        if (article.status !== 'ready') {
          throw new CraftRouteError(409, 'The field note is not ready to expand yet.', 'ARTICLE_NOT_READY', { retryable: true });
        }
        const claimNow = nowIso();
        const holder = `craft-expand:${process.pid}:${randomUUID()}`;
        const lockExpiresAt = new Date((Date.parse(claimNow) || Date.now()) + ARTICLE_LOCK_MS).toISOString();
        const claimed = await repo.claimUserArticle(user.id, articleId, holder, lockExpiresAt, claimNow);
        if (!claimed) {
          throw new CraftRouteError(409, 'This field note is being updated right now — please retry.', 'ARTICLE_BUSY', { retryable: true });
        }
        try {
          const fresh = (await repo.getUserArticle(user.id, articleId)) || claimed;
          if (fresh.status !== 'ready') {
            throw new CraftRouteError(409, 'The field note is not ready to expand yet.', 'ARTICLE_NOT_READY', { retryable: true });
          }
          const existingHeadings = new Set((fresh.sections || []).map((section) => section.heading.trim().toLowerCase()).filter(Boolean));
          const runtimeUrl = normalizeRuntimeUrl(deps.runtime);
          let section: CraftArticleSection | null = null;
          let expandedBy: 'runtime' | 'local' = 'local';
          if (runtimeUrl) {
            section = await runtimeExpansion({
              runtimeUrl,
              runtimeFetch: deps.runtimeFetch,
              runtimeSecret: deps.runtimeSecret,
              existingHeadings,
              payload: {
                articleId: fresh.id,
                title: sanitizeText(fresh.title, 400),
                goal: fresh.goal,
                periodKey: fresh.periodKey,
                depth: fresh.depth,
                summary: sanitizeText(fresh.summary, 1000),
                topics: sanitizeTagList(fresh.topics, 24),
                sections: (fresh.sections || []).slice(0, 8).map((entry) => ({
                  heading: sanitizeText(entry.heading, 140),
                  body: sanitizeNarrative(entry.body, 4000),
                })),
                focus,
              },
            });
            if (section) expandedBy = 'runtime';
          }
          if (!section) section = buildLocalExpansion(fresh, focus);
          const headingsAfter = new Set((fresh.sections || []).map((entry) => entry.heading.trim().toLowerCase()));
          if (headingsAfter.has(section.heading.trim().toLowerCase())) {
            section = buildLocalExpansion(
              { ...fresh, sections: [...(fresh.sections || []), section] },
              focus,
            );
          }
          const sections = [...(fresh.sections || []), section].slice(0, 14);
          const updatedAt = nowIso();
          const updated = await repo.updateUserArticle(user.id, articleId, {
            sections,
            readingMinutes: countReadingMinutes(sections),
            updatedAt,
          }, holder);
          if (!updated) {
            throw new CraftRouteError(409, 'This field note changed while expanding — please retry.', 'ARTICLE_BUSY', { retryable: true });
          }
          return {
            status: 200,
            body: {
              ok: true,
              articleId,
              section: { heading: section.heading, body: section.body },
              expandedBy,
              article: craftArticleView(updated),
            },
          };
        } finally {
          await repo.releaseUserArticleLock(user.id, articleId, holder).catch(() => false);
        }
      });
    } catch (error) {
      handleRouteError(res, error, 'The article could not be expanded — please retry.', 'CRAFT_EXPAND_ERROR');
    }
  });

  // ------------------------------------------------ GET article stream (SSE)

  app.get('/api/craft/read/articles/:id/stream', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    let holder: string | null = null;
    let heartbeat: ReturnType<typeof setInterval> | null = null;
    try {
      if (rateLimited('stream', user.id)) return rateFail(res);
      const articleId = param(req.params.id);
      if (!isValidCraftId(articleId)) return fail(res, 400, 'Invalid article id.', 'BAD_ARTICLE_ID');
      const repo = await resolveRepo();
      let article = await repo.getUserArticle(user.id, articleId);
      if (!article) return fail(res, 404, 'Article not found.', 'NOT_FOUND');

      if (article.status !== 'ready') {
        const claimNow = nowIso();
        const candidate = `craft-stream:${process.pid}:${randomUUID()}`;
        const lockExpiresAt = new Date((Date.parse(claimNow) || Date.now()) + ARTICLE_LOCK_MS).toISOString();
        const claimed = await repo.claimUserArticle(user.id, articleId, candidate, lockExpiresAt, claimNow);
        if (!claimed) {
          res.setHeader('Retry-After', '30');
          return fail(res, 409, 'This field note is already being generated.', 'ARTICLE_LOCKED', { retryable: true });
        }
        holder = candidate;
        article = (await repo.getUserArticle(user.id, articleId)) || claimed;
        if (article.status === 'ready') {
          await repo.releaseUserArticleLock(user.id, articleId, holder).catch(() => false);
          holder = null;
        }
      }

      res.status(200);
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();

      let closed = false;
      const safeWrite = (chunk: string) => {
        if (closed || res.writableEnded || res.destroyed) return;
        try { res.write(chunk); } catch { closed = true; }
      };
      const sendEvent = (event: string, data: unknown) => {
        safeWrite(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      };
      res.on('close', () => { closed = true; });
      req.on('aborted', () => { closed = true; });

      heartbeat = setInterval(() => { safeWrite(': heartbeat\n\n'); }, heartbeatMs);
      (heartbeat as any).unref?.();

      let finalArticle = article;
      let generatedBy: string | null = null;
      sendEvent('meta', {
        articleId,
        status: article.status,
        goal: article.goal,
        periodKey: article.periodKey,
        depth: article.depth,
      });

      try {
        if (holder) {
          sendEvent('status', { status: 'generating' });
          const result = await generateFieldNote(repo, deps.store, user, {
            articleId,
            force: true,
            lockHolder: holder,
            now: nowIso(),
            runtimeUrl: deps.runtime,
            runtimeFetch: deps.runtimeFetch,
            runtimeSecret: deps.runtimeSecret,
          });
          generatedBy = result.generatedBy || null;
          const fresh = await repo.getUserArticle(user.id, articleId).catch(() => null);
          if (fresh) finalArticle = fresh;
          await repo.releaseUserArticleLock(user.id, articleId, holder).catch(() => false);
          holder = null;
        }
        if (finalArticle.status === 'ready') {
          const view = craftArticleView(finalArticle);
          view.sections.forEach((section, index) => {
            sendEvent('section', { index, heading: section.heading, body: section.body });
          });
          sendEvent('done', {
            ok: true,
            articleId,
            status: 'ready',
            generatedBy,
            article: view,
          });
        } else {
          sendEvent('error', {
            error: sanitizeText(finalArticle.error || 'The field note could not be generated.', 240),
            code: 'FIELD_NOTE_FAILED',
            retryable: true,
          });
          sendEvent('done', { ok: false, articleId, status: finalArticle.status });
        }
      } catch (error) {
        console.error(JSON.stringify({
          craft: true, route: 'article_stream', ownerId: user.id, articleId,
          error: String((error as Error)?.message || error).slice(0, 300),
        }));
        sendEvent('error', {
          error: 'The field note could not be generated — please retry.',
          code: 'FIELD_NOTE_FAILED',
          retryable: true,
        });
        sendEvent('done', { ok: false, articleId, status: 'failed' });
      }
    } catch (error) {
      if (res.headersSent) {
        handleRouteError(res, error, 'The article stream failed.', 'CRAFT_STREAM_ERROR');
      } else {
        handleRouteError(res, error, 'The article stream could not be started — please retry.', 'CRAFT_STREAM_ERROR');
      }
    } finally {
      if (heartbeat) clearInterval(heartbeat);
      if (holder) {
        const repo = deps.repo || (deps.getRepo ? await deps.getRepo().catch(() => null) : null);
        if (repo) await repo.releaseUserArticleLock(user.id, param(req.params.id), holder).catch(() => false);
      }
      if (res.headersSent && !res.writableEnded) {
        try { res.end(); } catch { /* already closed */ }
      }
    }
  });

  // ------------------------------------------------ POST build plan (owner)

  // Turns any Read item into a short hands-on project. The fast path replays a
  // stored blueprint + session without spending a rate-limit token or a model
  // call; only a first-time plan hits the runtime (local outline if offline).
  app.post('/api/craft/build/plan', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (req.body !== undefined && (typeof req.body !== 'object' || req.body === null || Array.isArray(req.body))) {
        return fail(res, 400, 'Send a JSON object.', 'BAD_REQUEST');
      }
      const body = (req.body || {}) as Record<string, unknown>;
      if (body.itemId !== undefined && typeof body.itemId !== 'string') return fail(res, 400, 'itemId must be a string.', 'BAD_ITEM_ID');
      const itemId = param(typeof body.itemId === 'string' ? body.itemId : undefined);
      if (!isValidCraftId(itemId)) return fail(res, 400, 'Invalid item id.', 'BAD_ITEM_ID');
      if (body.goal !== undefined && typeof body.goal !== 'string') return fail(res, 400, 'goal must be a string.', 'BAD_GOAL');

      const repo = await resolveRepo();
      const nowIso = currentNow(deps);
      const cached = await findBuildPlan(repo, user.id, itemId, nowIso);
      if (cached) return res.json({ ok: true, plan: cached });
      if (rateLimited('generate', user.id)) return rateFail(res);

      const feedItem = await repo.getFeedItem(itemId);
      const userArticle = feedItem ? null : await repo.getUserArticle(user.id, itemId);
      if (!feedItem && !userArticle) return fail(res, 404, 'Item not found.', 'NOT_FOUND');
      const source = feedItem ? buildSourceFromFeed(feedItem) : buildSourceFromArticle(userArticle as NonNullable<typeof userArticle>);
      const goal = resolveCraftGoal(user, typeof body.goal === 'string' ? body.goal : undefined);
      const plan = await generateBuildPlan(repo, user.id, source, {
        goal,
        nowIso,
        runtimeUrl: deps.runtime,
        runtimeFetch: deps.runtimeFetch,
        runtimeSecret: deps.runtimeSecret,
      });
      res.json({ ok: true, plan });
    } catch (error) {
      handleRouteError(res, error, 'Your build plan could not be prepared — please retry.', 'CRAFT_BUILD_PLAN_ERROR');
    }
  });

  // ---------------------------------------------- PATCH build session step

  app.patch('/api/craft/build/sessions/:id', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        return fail(res, 400, 'Send a JSON object.', 'BAD_REQUEST');
      }
      const step = Number((req.body as Record<string, unknown>).currentStep);
      if (!Number.isFinite(step)) return fail(res, 400, 'currentStep must be a number.', 'BAD_STEP');
      const sessionId = param(req.params.id);
      if (!isValidCraftId(sessionId)) return fail(res, 400, 'Invalid session id.', 'BAD_SESSION_ID');
      const repo = await resolveRepo();
      const saved = await updateBuildSession(repo, user.id, sessionId, step, currentNow(deps));
      if (!saved) return fail(res, 404, 'Build session not found.', 'NOT_FOUND');
      const body = req.body as Record<string, unknown>;
      let economy: unknown = null;
      if (body.commit === true && deps.onBuildCommit) {
        try {
          economy = await deps.onBuildCommit(user, {
            sessionId,
            viewportWidth: body.viewportWidth !== undefined ? Number(body.viewportWidth) : undefined,
            cleanFirstPush: body.cleanFirstPush === true,
            // Strict ===true: a guided-plan finish earns economy credit only
            // with measured run/diff evidence from the client, never by
            // omitting the flags (the old finishBuild hardcoded both true).
            checksPassed: body.checksPassed === true,
            diffNonEmpty: body.diffNonEmpty === true,
            tzOffsetMinutes: body.tzOffsetMinutes !== undefined ? Number(body.tzOffsetMinutes) : undefined,
          });
        } catch (error) {
          console.error({ kind: 'build_commit_economy_failed', userId: user.id, sessionId, error: String((error as Error)?.message || error).slice(0, 240) });
        }
      }
      res.json({ ok: true, session: saved, ...(economy ? { economy } : {}) });
    } catch (error) {
      handleRouteError(res, error, 'Your build progress could not be saved.', 'CRAFT_BUILD_SESSION_ERROR');
    }
  });

  // ------------------------------------------------ Phase 2: Build Studio projects
  //
  // Project-native builds: propose (runtime planner preferred, deterministic
  // local templates offline), lazy ADR/code-adaptive milestone expansion,
  // debounced VFS draft sync, and SHA-chained milestone commits.

  async function buildAwareness(user: StoredUser, goal: string, query: string) {
    const profile = await refreshLearnerProfile(deps.store, user, goal).catch(() => null);
    const memories = await deps.store.listAgentMemories(user.id, { limit: 100 }).catch(() => []);
    const relevantMemories = retrieveMemoriesForPacket(memories, { query, limit: 6 });
    const misconceptions = [
      ...((profile?.activeMisconceptions || []).filter((m) => m.status !== 'repaired').slice(0, 4)
        .map((m) => ({ summary: `${m.concept}: ${m.misconception}`.slice(0, 320), invariantBroken: m.misconception.slice(0, 300) }))),
      ...memories.filter((m) => m.kind === 'misconception').slice(0, 3)
        .map((m) => ({ summary: m.summary, ...(m.invariantBroken ? { invariantBroken: m.invariantBroken } : {}) })),
    ];
    return {
      awareness: {
        surface: 'build',
        learner: {
          goal: ['gate-cs', 'web-dev', 'ai-ml'].includes(goal) ? goal : 'gate-cs',
          skillLevel: ['beginner', 'intermediate', 'advanced'].includes(String(user.skillLevel)) ? user.skillLevel : 'beginner',
          preferredRuntime: user.preferences?.preferredRuntime === 'python' ? 'python' : 'typescript',
          dueFlashcards: 0,
          weakPrerequisites: ((profile?.weakPrerequisites || []) as any[]).slice(0, 5).map((w: any) => ({
            topicId: String(w.topicId || ''), title: String(w.title || w.topicId || ''), mastery: Number(w.mastery) || 0,
          })),
          relevantMemories,
        },
      },
      misconceptions,
    };
  }

  function cleanAdrList(raw: unknown): Array<{ decision: string; choice: string }> {
    if (!Array.isArray(raw)) return [];
    return raw.slice(0, 12)
      .map((a: any) => ({ decision: sanitizeText(a?.decision, 200), choice: sanitizeText(a?.choice, 120) }))
      .filter((a) => a.decision && a.choice);
  }

  function cleanSourceRef(raw: unknown) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const r = raw as Record<string, unknown>;
    const kind = sanitizeText(r.kind, 40) || 'source';
    if (!['craft-article', 'source', 'feed', 'field-note'].includes(kind)) return null;
    return {
      kind,
      itemId: sanitizeText(r.itemId, 200),
      title: sanitizeText(r.title, 300),
      ...(typeof r.url === 'string' && /^https?:\/\//i.test(r.url) ? { url: r.url.slice(0, 2000) } : {}),
      ...(typeof r.summary === 'string' ? { summary: sanitizeText(r.summary, 1200) } : {}),
    };
  }

  const runtimePlannerOpts = () => ({
    runtimeUrl: deps.runtime,
    runtimeFetch: deps.runtimeFetch,
    runtimeSecret: deps.runtimeSecret,
  });

  app.get('/api/craft/build/catalog', async (req: Request, res: Response) => {
    try {
      const goal = typeof req.query.goal === 'string' ? req.query.goal : undefined;
      res.json({ ok: true, catalog: catalogForWorld(goal) });
    } catch (error) {
      handleRouteError(res, error, 'The build catalog could not be loaded.', 'CRAFT_BUILD_CATALOG_ERROR');
    }
  });

  app.post('/api/builds/projects/propose', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const repo = await resolveRepo();
      if (rateLimited('generate', user.id)) return rateFail(res);
      const goal = resolveCraftGoal(user, typeof body.goal === 'string' ? body.goal : undefined);
      const prompt = typeof body.prompt === 'string' ? body.prompt.slice(0, 4000) : '';
      const catalogId = typeof body.catalogId === 'string' ? body.catalogId : null;
      const sourceRef = cleanSourceRef(body.sourceRef);
      const { awareness } = await buildAwareness(user, goal, prompt || sourceRef?.title || '');
      const project = await proposeBuildProject(repo, deps.store, user.id, goal, {
        prompt: prompt || undefined,
        catalogId,
        sourceRef,
        awareness,
        runtimeOpts: runtimePlannerOpts(),
      }, nowIso());
      res.status(201).json({ ok: true, project });
    } catch (error) {
      if (error instanceof BuildProjectError) return fail(res, error.status, error.message, error.code);
      handleRouteError(res, error, 'Your build could not be proposed — please retry.', 'CRAFT_BUILD_PROPOSE_ERROR');
    }
  });

  app.get('/api/builds/projects', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const repo = await resolveRepo();
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const limit = Math.max(1, Math.min(100, Number(req.query.limit || 30)));
      const projects = await repo.listBuildProjects(user.id, { status, limit });
      res.json({
        ok: true,
        projects: projects.map((p) => ({
          ...p, workingFiles: undefined, milestoneDetails: undefined, architectureMd: undefined,
        })),
      });
    } catch (error) {
      handleRouteError(res, error, 'Your builds could not be loaded.', 'CRAFT_BUILD_LIST_ERROR');
    }
  });

  app.get('/api/builds/projects/:id', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const repo = await resolveRepo();
      const project = await repo.getBuildProject(user.id, param(req.params.id));
      if (!project) return fail(res, 404, 'Build not found.', 'NOT_FOUND');
      const commits = await repo.listBuildCommits(project.id, 200);
      res.json({ ok: true, project, commits: commits.map((c) => ({ ...c, filesSnapshot: undefined })) });
    } catch (error) {
      handleRouteError(res, error, 'That build could not be loaded.', 'CRAFT_BUILD_GET_ERROR');
    }
  });

  app.patch('/api/builds/projects/:id', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const repo = await resolveRepo();
      const project = await repo.getBuildProject(user.id, param(req.params.id));
      if (!project) return fail(res, 404, 'Build not found.', 'NOT_FOUND');
      const body = (req.body || {}) as Record<string, unknown>;
      if (body.workingFiles === undefined && body.adrs === undefined && body.publishedToProfile === undefined && body.chatSessionId === undefined) {
        return fail(res, 400, 'Send workingFiles and/or adrs to sync.', 'BAD_REQUEST');
      }
      let saved = await draftSyncProject(
        repo, project,
        body.workingFiles ?? project.workingFiles,
        cleanAdrList(body.adrs),
        nowIso(),
      );
      if (typeof body.publishedToProfile === 'boolean' && body.publishedToProfile !== saved.publishedToProfile) {
        saved = await repo.saveBuildProject({ ...saved, publishedToProfile: body.publishedToProfile, updatedAt: nowIso() });
      }
      if (typeof body.chatSessionId === 'string' && body.chatSessionId && body.chatSessionId !== saved.chatSessionId) {
        saved = await repo.saveBuildProject({ ...saved, chatSessionId: body.chatSessionId.slice(0, 120), updatedAt: nowIso() });
      }
      res.json({ ok: true, project: { ...saved, workingFiles: undefined, milestoneDetails: undefined } });
    } catch (error) {
      if (error instanceof BuildProjectError) return fail(res, error.status, error.message, error.code);
      handleRouteError(res, error, 'Your draft could not be synced.', 'CRAFT_BUILD_DRAFT_ERROR');
    }
  });

  async function expandRoute(req: Request, res: Response, regenerate: boolean) {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const repo = await resolveRepo();
      const project = await repo.getBuildProject(user.id, param(req.params.id));
      if (!project) return fail(res, 404, 'Build not found.', 'NOT_FOUND');
      if (rateLimited('generate', user.id)) return rateFail(res);
      const index = Math.trunc(Number(param(req.params.index)));
      if (!Number.isFinite(index) || index < 0) return fail(res, 400, 'Milestone index is invalid.', 'BAD_MILESTONE');
      const body = (req.body || {}) as Record<string, unknown>;
      const { misconceptions } = await buildAwareness(user, project.world, project.title);
      const { project: saved, detail } = await expandBuildMilestone(repo, project, index, {
        adrs: cleanAdrList(body.adrs),
        misconceptions,
        regenerate,
        runtimeOpts: runtimePlannerOpts(),
      }, nowIso());
      res.json({ ok: true, project: saved, detail });
    } catch (error) {
      if (error instanceof BuildProjectError) return fail(res, error.status, error.message, error.code);
      handleRouteError(res, error, 'That milestone could not be expanded.', 'CRAFT_BUILD_EXPAND_ERROR');
    }
  }

  app.post('/api/builds/projects/:id/milestones/:index/expand', async (req: Request, res: Response) => {
    await expandRoute(req, res, false);
  });

  app.post('/api/builds/projects/:id/milestones/:index/regenerate', async (req: Request, res: Response) => {
    await expandRoute(req, res, true);
  });

  app.post('/api/builds/projects/:id/commits', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const repo = await resolveRepo();
      const project = await repo.getBuildProject(user.id, param(req.params.id));
      if (!project) return fail(res, 404, 'Build not found.', 'NOT_FOUND');
      const body = (req.body || {}) as Record<string, unknown>;
      const workingFiles = sanitizeVfsFiles(body.workingFiles);
      const summaryPassed = Number((body.testSummary as any)?.passed) || 0;
      const summaryTotal = Number((body.testSummary as any)?.total) || 0;
      const { commit, project: saved } = await commitBuildMilestone(repo, deps.store, project, {
        message: typeof body.message === 'string' ? body.message : '',
        milestoneIndex: Math.trunc(Number(body.milestoneIndex)),
        workingFiles,
        testSummary: {
          passed: summaryPassed,
          total: summaryTotal,
          durationMs: Number((body.testSummary as any)?.durationMs) || undefined,
        },
        invariants: Array.isArray(body.invariants) ? body.invariants.map((v: any) => String(v)) : undefined,
        adrs: cleanAdrList(body.adrs),
        prReviewNote: typeof body.prReviewNote === 'string' ? body.prReviewNote : undefined,
      }, nowIso());
      // Lazily expand the next milestone so the workspace never waits.
      let nextDetail: import('./schemas.js').StoredBuildMilestoneDetail | null = null;
      let current = saved;
      if (saved.status === 'active') {
        try {
          const { misconceptions } = await buildAwareness(user, saved.world, saved.title);
          const expanded = await expandBuildMilestone(repo, saved, saved.currentMilestone, {
            misconceptions,
            runtimeOpts: runtimePlannerOpts(),
          }, nowIso());
          current = expanded.project;
          nextDetail = expanded.detail;
        } catch { /* next milestone expands on demand */ }
      }
      let economy: unknown = null;
      if (deps.onBuildCommit) {
        try {
          economy = await deps.onBuildCommit(user, {
            sessionId: saved.id,
            viewportWidth: Number(body.viewportWidth) || undefined,
            cleanFirstPush: saved.totalCommits <= 1,
            // Derived from the gate commitBuildMilestone just enforced
            // (passed === total > 0) — client-run evidence, labeled as such
            // on the commit record; never a bare literal claim.
            checksPassed: summaryTotal > 0 && summaryPassed === summaryTotal,
            diffNonEmpty: commit.diffStats.added + commit.diffStats.removed > 0,
            tzOffsetMinutes: Number(body.tzOffsetMinutes) || undefined,
          });
        } catch { /* economy is additive */ }
      }
      // Phase 6 project-event trigger: completing the final milestone is a
      // real, server-derived event — shape it into a suggestion candidate.
      if (saved.status === 'completed') {
        try {
          const suggestionRepo = (await deps.getSuggestionRepo?.()) ?? null;
          if (suggestionRepo) {
            await syncSuggestionCandidates(suggestionRepo, user.id, [{
              id: `build-completed:${saved.id}`,
              kind: 'build_completed',
              title: `“${saved.title}” is complete`,
              body: 'Every milestone passed its checks. Review the result, export the project, or ship it from Build Home.',
            }], nowIso());
          }
        } catch { /* suggestions are additive */ }
      }
      res.status(201).json({ ok: true, commit, project: current, nextDetail, ...(economy ? { economy } : {}) });
    } catch (error) {
      if (error instanceof BuildProjectError) return fail(res, error.status, error.message, error.code);
      handleRouteError(res, error, 'That milestone could not be committed.', 'CRAFT_BUILD_COMMIT_ERROR');
    }
  });

  app.get('/api/builds/projects/:id/commits', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const repo = await resolveRepo();
      const project = await repo.getBuildProject(user.id, param(req.params.id));
      if (!project) return fail(res, 404, 'Build not found.', 'NOT_FOUND');
      const commits = await repo.listBuildCommits(project.id, 200);
      res.json({ ok: true, commits: commits.map((c) => ({ ...c, filesSnapshot: undefined })) });
    } catch (error) {
      handleRouteError(res, error, 'Those commits could not be loaded.', 'CRAFT_BUILD_COMMITS_ERROR');
    }
  });

  app.get('/api/builds/projects/:id/commits/:sha', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const repo = await resolveRepo();
      const project = await repo.getBuildProject(user.id, param(req.params.id));
      if (!project) return fail(res, 404, 'Build not found.', 'NOT_FOUND');
      const commit = await repo.getBuildCommit(project.id, param(req.params.sha));
      if (!commit) return fail(res, 404, 'Commit not found.', 'NOT_FOUND');
      res.json({ ok: true, commit });
    } catch (error) {
      handleRouteError(res, error, 'That commit could not be loaded.', 'CRAFT_BUILD_COMMIT_GET_ERROR');
    }
  });

  // ---------------------------------------------------------- checkpoints
  // Named VFS snapshots, independent of the (checks-gated) commit ritual.

  const checkpointMeta = (c: { filesSnapshot: unknown; [k: string]: unknown }) => {
    const { filesSnapshot: _snap, ...meta } = c as Record<string, unknown>;
    return meta;
  };

  app.post('/api/builds/projects/:id/checkpoints', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const repo = await resolveRepo();
      const project = await repo.getBuildProject(user.id, param(req.params.id));
      if (!project) return fail(res, 404, 'Build not found.', 'NOT_FOUND');
      const body = (req.body || {}) as Record<string, unknown>;
      const { checkpoint, pruned } = await createBuildCheckpoint(repo, project, {
        label: typeof body.label === 'string' ? body.label : undefined,
        workingFiles: body.workingFiles,
      }, nowIso());
      res.status(201).json({ ok: true, checkpoint: checkpointMeta(checkpoint), pruned });
    } catch (error) {
      if (error instanceof BuildProjectError) return fail(res, error.status, error.message, error.code);
      handleRouteError(res, error, 'That checkpoint could not be created.', 'CRAFT_BUILD_CHECKPOINT_ERROR');
    }
  });

  app.get('/api/builds/projects/:id/checkpoints', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const repo = await resolveRepo();
      const project = await repo.getBuildProject(user.id, param(req.params.id));
      if (!project) return fail(res, 404, 'Build not found.', 'NOT_FOUND');
      const checkpoints = await repo.listBuildCheckpoints(project.id, 100);
      res.json({ ok: true, checkpoints: checkpoints.map(checkpointMeta) });
    } catch (error) {
      handleRouteError(res, error, 'Those checkpoints could not be loaded.', 'CRAFT_BUILD_CHECKPOINT_LIST_ERROR');
    }
  });

  app.get('/api/builds/projects/:id/checkpoints/:cpId', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const repo = await resolveRepo();
      const project = await repo.getBuildProject(user.id, param(req.params.id));
      if (!project) return fail(res, 404, 'Build not found.', 'NOT_FOUND');
      const checkpoint = await repo.getBuildCheckpoint(project.id, param(req.params.cpId));
      if (!checkpoint) return fail(res, 404, 'Checkpoint not found.', 'NOT_FOUND');
      res.json({ ok: true, checkpoint });
    } catch (error) {
      handleRouteError(res, error, 'That checkpoint could not be loaded.', 'CRAFT_BUILD_CHECKPOINT_GET_ERROR');
    }
  });

  app.post('/api/builds/projects/:id/checkpoints/:cpId/restore', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const repo = await resolveRepo();
      const project = await repo.getBuildProject(user.id, param(req.params.id));
      if (!project) return fail(res, 404, 'Build not found.', 'NOT_FOUND');
      const { project: saved, checkpoint } = await restoreBuildCheckpoint(repo, project, param(req.params.cpId), nowIso());
      res.json({ ok: true, project: saved, checkpoint: checkpointMeta(checkpoint) });
    } catch (error) {
      if (error instanceof BuildProjectError) return fail(res, error.status, error.message, error.code);
      handleRouteError(res, error, 'That checkpoint could not be restored.', 'CRAFT_BUILD_CHECKPOINT_RESTORE_ERROR');
    }
  });

  app.delete('/api/builds/projects/:id/checkpoints/:cpId', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const repo = await resolveRepo();
      const project = await repo.getBuildProject(user.id, param(req.params.id));
      if (!project) return fail(res, 404, 'Build not found.', 'NOT_FOUND');
      const removed = await repo.deleteBuildCheckpoint(project.id, param(req.params.cpId));
      if (!removed) return fail(res, 404, 'Checkpoint not found.', 'NOT_FOUND');
      res.json({ ok: true });
    } catch (error) {
      handleRouteError(res, error, 'That checkpoint could not be deleted.', 'CRAFT_BUILD_CHECKPOINT_DELETE_ERROR');
    }
  });
}
