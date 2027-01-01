/**
 * Craft repository: Mongo + Memory pair mirroring discovery/sources/spaces
 * patterns. Collections: feed_pool, job_pool, user_articles,
 * build_blueprints, user_build_sessions, user_feed_profiles,
 * idempotency_keys, craft_sources, craft_companies, craft_runs.
 *
 * Every repo implements the same dedupe, TTL, atomic-claim and owner-scoping
 * semantics so tests (Memory) exercise the exact behavior Mongo runs in prod.
 */
import type { Db } from 'mongodb';
import { isoField, safeCreateIndex, toBsonTtlDoc } from '../store.js';
import {
  IDEMPOTENCY_TTL_MS,
  defaultFeedProfile,
  feedExpiry,
  jobExpiry,
  type StoredBuildBlueprint,
  type StoredBuildCheckpoint,
  type StoredBuildCommit,
  type StoredBuildProject,
  type StoredBuildSession,
  type StoredCraftCompany,
  type StoredCraftRun,
  type StoredCraftSource,
  type StoredFeedItem,
  type StoredFeedProfile,
  type StoredIdempotencyRecord,
  type StoredJobItem,
  type StoredUserArticle,
} from './schemas.js';

export type FeedCursor = { publishedAt: string; id: string };
export type FeedListOpts = {
  limit?: number;
  cursor?: FeedCursor | null;
  tags?: string[];
  sourceId?: string;
  sourceKind?: string;
  since?: string;
  now?: string;
  hiddenUrls?: string[];
  includeExpired?: boolean;
};
export type JobListOpts = {
  limit?: number;
  cursor?: FeedCursor | null;
  company?: string;
  companyId?: string;
  source?: string;
  remote?: boolean;
  tag?: string;
  since?: string;
  now?: string;
  includeExpired?: boolean;
};
export type ArticleListOpts = { limit?: number; goal?: string };
export type IdempotencyBegin =
  | { state: 'acquired'; record: StoredIdempotencyRecord }
  | { state: 'completed'; record: StoredIdempotencyRecord }
  | { state: 'in_progress'; record: StoredIdempotencyRecord };

export type UpsertResult<T> = { item: T; created: boolean };

export interface CraftRepository {
  init(): Promise<void>;

  // feed pool
  upsertFeedItem(item: StoredFeedItem): Promise<UpsertResult<StoredFeedItem>>;
  getFeedItem(id: string): Promise<StoredFeedItem | null>;
  listFeedItems(opts?: FeedListOpts): Promise<{ items: StoredFeedItem[]; nextCursor: FeedCursor | null }>;
  deleteFeedBefore(cutoffIso: string): Promise<number>;

  // job pool
  upsertJobItem(item: StoredJobItem): Promise<UpsertResult<StoredJobItem>>;
  getJobItem(id: string): Promise<StoredJobItem | null>;
  listJobItems(opts?: JobListOpts): Promise<{ items: StoredJobItem[]; nextCursor: FeedCursor | null }>;
  deleteJobsBefore(cutoffIso: string): Promise<number>;

  // field notes (user_articles)
  upsertUserArticleByPeriod(article: StoredUserArticle): Promise<UpsertResult<StoredUserArticle>>;
  saveUserArticle(article: StoredUserArticle): Promise<StoredUserArticle>;
  getUserArticle(ownerId: string, id: string): Promise<StoredUserArticle | null>;
  listUserArticles(ownerId: string, opts?: ArticleListOpts): Promise<StoredUserArticle[]>;
  claimUserArticle(ownerId: string, id: string, holder: string, lockExpiresAtIso: string, nowIso: string): Promise<StoredUserArticle | null>;
  releaseUserArticleLock(ownerId: string, id: string, holder: string): Promise<boolean>;
  updateUserArticle(ownerId: string, id: string, patch: Partial<StoredUserArticle>, expectedLockOwner?: string): Promise<StoredUserArticle | null>;
  listStaleUserArticles(nowIso: string, limit?: number): Promise<StoredUserArticle[]>;

  // build blueprints + sessions
  saveBuildBlueprint(blueprint: StoredBuildBlueprint): Promise<StoredBuildBlueprint>;
  getBuildBlueprintBySlug(slug: string): Promise<StoredBuildBlueprint | null>;
  listBuildBlueprints(opts?: { goal?: string; limit?: number }): Promise<StoredBuildBlueprint[]>;
  saveBuildSession(session: StoredBuildSession): Promise<StoredBuildSession>;
  getBuildSession(ownerId: string, id: string): Promise<StoredBuildSession | null>;
  listBuildSessions(ownerId: string, limit?: number): Promise<StoredBuildSession[]>;

  // Phase 2 build projects + commits
  saveBuildProject(project: StoredBuildProject): Promise<StoredBuildProject>;
  getBuildProject(ownerId: string, id: string): Promise<StoredBuildProject | null>;
  getBuildProjectBySlug(slug: string): Promise<StoredBuildProject | null>;
  listBuildProjects(ownerId: string, opts?: { status?: string; limit?: number }): Promise<StoredBuildProject[]>;
  saveBuildCommit(commit: StoredBuildCommit): Promise<StoredBuildCommit>;
  getBuildCommit(projectId: string, sha: string): Promise<StoredBuildCommit | null>;
  listBuildCommits(projectId: string, limit?: number): Promise<StoredBuildCommit[]>;
  saveBuildCheckpoint(checkpoint: StoredBuildCheckpoint): Promise<StoredBuildCheckpoint>;
  getBuildCheckpoint(projectId: string, id: string): Promise<StoredBuildCheckpoint | null>;
  listBuildCheckpoints(projectId: string, limit?: number): Promise<StoredBuildCheckpoint[]>;
  deleteBuildCheckpoint(projectId: string, id: string): Promise<boolean>;

  // feed profiles
  getFeedProfile(ownerId: string, goal: string): Promise<StoredFeedProfile | null>;
  saveFeedProfile(profile: StoredFeedProfile): Promise<StoredFeedProfile>;
  listFeedProfiles(): Promise<StoredFeedProfile[]>;

  // idempotency (owner + scope + key, 24h TTL)
  beginIdempotency(ownerId: string, scope: string, key: string, nowIso?: string): Promise<IdempotencyBegin>;
  completeIdempotency(ownerId: string, scope: string, key: string, responseStatus: number, responseBody: unknown, nowIso?: string): Promise<StoredIdempotencyRecord | null>;
  failIdempotency(ownerId: string, scope: string, key: string): Promise<void>;

  // config/DB-driven registries
  upsertCraftSource(source: StoredCraftSource): Promise<StoredCraftSource>;
  listCraftSources(): Promise<StoredCraftSource[]>;
  upsertCraftCompany(company: StoredCraftCompany): Promise<StoredCraftCompany>;
  listCraftCompanies(): Promise<StoredCraftCompany[]>;

  // worker run lease/telemetry
  claimCraftRun(kind: StoredCraftRun['kind'], holder: string, leaseExpiresAtIso: string, nowIso: string): Promise<StoredCraftRun | null>;
  finishCraftRun(kind: StoredCraftRun['kind'], holder: string, patch: Partial<StoredCraftRun>): Promise<StoredCraftRun | null>;
  getCraftRun(kind: StoredCraftRun['kind']): Promise<StoredCraftRun | null>;

  // privacy lifecycle
  deleteByOwner(ownerId: string): Promise<Record<string, number>>;
  counts(): Promise<Record<string, number>>;
}

export function articlePeriodKey(goal: string, date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${goal}:${year}-${month}`;
}

function clone<T>(value: T): T {
  return value === null || value === undefined ? value : structuredClone(value);
}

function sortFeedDesc<T extends { publishedAt: string; id: string }>(a: T, b: T): number {
  return b.publishedAt.localeCompare(a.publishedAt) || b.id.localeCompare(a.id);
}

function pageItems<T extends { publishedAt: string; id: string }>(rows: T[], opts: { limit?: number; cursor?: FeedCursor | null }): { items: T[]; nextCursor: FeedCursor | null } {
  const limit = Math.min(Math.max(opts.limit || 30, 1), 100);
  let items = [...rows].sort(sortFeedDesc);
  if (opts.cursor) {
    const { publishedAt, id } = opts.cursor;
    items = items.filter((x) => x.publishedAt < publishedAt || (x.publishedAt === publishedAt && x.id < id));
  }
  const page = items.slice(0, limit + 1);
  const last = page[limit - 1];
  return {
    items: page.slice(0, limit),
    nextCursor: page.length > limit && last ? { publishedAt: last.publishedAt, id: last.id } : null,
  };
}

function normalizeFeedItem(item: StoredFeedItem): StoredFeedItem {
  return { ...item, expiresAt: isoField(item.expiresAt) || item.expiresAt };
}
function normalizeJobItem(item: StoredJobItem): StoredJobItem {
  return { ...item, expiresAt: isoField(item.expiresAt) || item.expiresAt };
}

// ------------------------------------------------------------------- memory

export class MemoryCraftRepository implements CraftRepository {
  private feeds = new Map<string, StoredFeedItem>();
  private feedDedupe = new Map<string, string>();
  private jobs = new Map<string, StoredJobItem>();
  private jobDedupe = new Map<string, string>();
  private articles = new Map<string, StoredUserArticle>();
  private articlePeriods = new Map<string, string>();
  private blueprints = new Map<string, StoredBuildBlueprint>();
  private blueprintSlugs = new Map<string, string>();
  private buildProjects = new Map<string, StoredBuildProject>();
  private buildProjectSlugs = new Map<string, string>();
  private buildCommits = new Map<string, StoredBuildCommit>();
  private buildCheckpoints = new Map<string, StoredBuildCheckpoint>();
  private sessions = new Map<string, StoredBuildSession>();
  private profiles = new Map<string, StoredFeedProfile>();
  private idempotency = new Map<string, StoredIdempotencyRecord>();
  private sources = new Map<string, StoredCraftSource>();
  private companies = new Map<string, StoredCraftCompany>();
  private runs = new Map<string, StoredCraftRun>();

  async init() { /* no-op */ }

  async upsertFeedItem(item: StoredFeedItem): Promise<UpsertResult<StoredFeedItem>> {
    const existingId = this.feedDedupe.get(item.dedupeKey);
    const existing = existingId ? this.feeds.get(existingId) : undefined;
    if (existing) {
      const merged: StoredFeedItem = {
        ...existing,
        ...clone(item),
        id: existing.id,
        dedupeKey: existing.dedupeKey,
        createdAt: existing.createdAt,
        // Keep richer content already extracted if this pass returned less.
        content: item.content.length >= existing.content.length ? item.content : existing.content,
        summary: item.summary || existing.summary,
        insights: item.insights.length ? item.insights : existing.insights,
      };
      this.feeds.set(merged.id, merged);
      return { item: clone(merged), created: false };
    }
    this.feeds.set(item.id, clone(item));
    this.feedDedupe.set(item.dedupeKey, item.id);
    return { item: clone(item), created: true };
  }

  async getFeedItem(id: string) {
    const row = this.feeds.get(id);
    return row ? clone(row) : null;
  }

  async listFeedItems(opts: FeedListOpts = {}) {
    const now = opts.now || new Date().toISOString();
    const hidden = new Set(opts.hiddenUrls || []);
    const wantedTags = opts.tags?.length ? new Set(opts.tags) : null;
    const rows = [...this.feeds.values()].filter((item) => {
      if (!opts.includeExpired && item.expiresAt <= now) return false;
      if (hidden.has(item.canonicalUrl) || hidden.has(item.url)) return false;
      if (opts.sourceId && item.sourceId !== opts.sourceId) return false;
      if (opts.sourceKind && item.sourceKind !== opts.sourceKind) return false;
      if (opts.since && item.publishedAt < opts.since) return false;
      if (wantedTags && !item.tags.some((tag) => wantedTags.has(tag))) return false;
      return true;
    }).map(clone);
    return pageItems(rows, opts);
  }

  async deleteFeedBefore(cutoffIso: string) {
    let removed = 0;
    for (const [id, item] of [...this.feeds.entries()]) {
      if (item.expiresAt < cutoffIso || item.publishedAt < cutoffIso) {
        this.feeds.delete(id);
        this.feedDedupe.delete(item.dedupeKey);
        removed += 1;
      }
    }
    return removed;
  }

  async upsertJobItem(item: StoredJobItem): Promise<UpsertResult<StoredJobItem>> {
    const existingId = this.jobDedupe.get(item.dedupeKey);
    const existing = existingId ? this.jobs.get(existingId) : undefined;
    if (existing) {
      const merged: StoredJobItem = {
        ...existing,
        ...clone(item),
        id: existing.id,
        dedupeKey: existing.dedupeKey,
        createdAt: existing.createdAt,
        description: item.description.length >= existing.description.length ? item.description : existing.description,
      };
      this.jobs.set(merged.id, merged);
      return { item: clone(merged), created: false };
    }
    this.jobs.set(item.id, clone(item));
    this.jobDedupe.set(item.dedupeKey, item.id);
    return { item: clone(item), created: true };
  }

  async getJobItem(id: string) {
    const row = this.jobs.get(id);
    return row ? clone(row) : null;
  }

  async listJobItems(opts: JobListOpts = {}) {
    const now = opts.now || new Date().toISOString();
    const rows = [...this.jobs.values()].filter((item) => {
      if (!opts.includeExpired && item.expiresAt <= now) return false;
      if (opts.company && item.company.toLowerCase() !== opts.company.toLowerCase()) return false;
      if (opts.companyId && item.companyId !== opts.companyId) return false;
      if (opts.source && item.source !== opts.source) return false;
      if (opts.remote !== undefined && item.remote !== opts.remote) return false;
      if (opts.tag && !item.tags.includes(opts.tag)) return false;
      if (opts.since && item.publishedAt < opts.since) return false;
      return true;
    }).map(clone);
    return pageItems(rows, opts);
  }

  async deleteJobsBefore(cutoffIso: string) {
    let removed = 0;
    for (const [id, item] of [...this.jobs.entries()]) {
      if (item.expiresAt < cutoffIso || item.publishedAt < cutoffIso) {
        this.jobs.delete(id);
        this.jobDedupe.delete(item.dedupeKey);
        removed += 1;
      }
    }
    return removed;
  }

  private articleKey(ownerId: string, id: string) { return `${ownerId}:${id}`; }
  private periodKey(ownerId: string, goal: string, period: string) { return `${ownerId}:${goal}:${period}`; }

  async upsertUserArticleByPeriod(article: StoredUserArticle): Promise<UpsertResult<StoredUserArticle>> {
    const pKey = this.periodKey(article.ownerId, article.goal, article.periodKey);
    const existingId = this.articlePeriods.get(pKey);
    const existing = existingId ? this.articles.get(this.articleKey(article.ownerId, existingId)) : undefined;
    if (existing) return { item: clone(existing), created: false };
    this.articles.set(this.articleKey(article.ownerId, article.id), clone(article));
    this.articlePeriods.set(pKey, article.id);
    return { item: clone(article), created: true };
  }

  async saveUserArticle(article: StoredUserArticle) {
    const k = this.articleKey(article.ownerId, article.id);
    this.articles.set(k, clone(article));
    this.articlePeriods.set(this.periodKey(article.ownerId, article.goal, article.periodKey), article.id);
    return clone(article);
  }

  async getUserArticle(ownerId: string, id: string) {
    const row = this.articles.get(this.articleKey(ownerId, id));
    return row ? clone(row) : null;
  }

  async listUserArticles(ownerId: string, opts: ArticleListOpts = {}) {
    const limit = Math.min(Math.max(opts.limit || 20, 1), 100);
    return [...this.articles.values()]
      .filter((row) => row.ownerId === ownerId && (!opts.goal || row.goal === opts.goal))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
      .slice(0, limit)
      .map(clone);
  }

  async claimUserArticle(ownerId: string, id: string, holder: string, lockExpiresAtIso: string, nowIso: string) {
    const row = this.articles.get(this.articleKey(ownerId, id));
    if (!row) return null;
    const locked = Boolean(row.lockOwner && row.lockOwner !== holder && row.lockExpiresAt && row.lockExpiresAt > nowIso);
    if (locked) return null;
    row.lockOwner = holder;
    row.lockExpiresAt = lockExpiresAtIso;
    return clone(row);
  }

  async releaseUserArticleLock(ownerId: string, id: string, holder: string) {
    const row = this.articles.get(this.articleKey(ownerId, id));
    if (!row || row.lockOwner !== holder) return false;
    row.lockOwner = null;
    row.lockExpiresAt = null;
    return true;
  }

  async updateUserArticle(ownerId: string, id: string, patch: Partial<StoredUserArticle>, expectedLockOwner?: string) {
    const row = this.articles.get(this.articleKey(ownerId, id));
    if (!row) return null;
    if (expectedLockOwner !== undefined && row.lockOwner !== expectedLockOwner) return null;
    const next: StoredUserArticle = { ...row, ...clone(patch), id: row.id, ownerId: row.ownerId };
    this.articles.set(this.articleKey(ownerId, id), next);
    return clone(next);
  }

  async listStaleUserArticles(nowIso: string, limit = 20) {
    return [...this.articles.values()]
      .filter((row) => Boolean(row.lockOwner) && Boolean(row.lockExpiresAt) && String(row.lockExpiresAt) <= nowIso)
      .sort((a, b) => String(a.lockExpiresAt).localeCompare(String(b.lockExpiresAt)))
      .slice(0, Math.min(Math.max(limit, 1), 100))
      .map(clone);
  }

  async saveBuildBlueprint(blueprint: StoredBuildBlueprint) {
    const existingId = this.blueprintSlugs.get(blueprint.slug) || (this.blueprints.has(blueprint.id) ? blueprint.id : undefined);
    const existing = existingId ? this.blueprints.get(existingId) : undefined;
    const stored: StoredBuildBlueprint = existing
      ? { ...existing, ...clone(blueprint), id: existing.id, createdAt: existing.createdAt }
      : clone(blueprint);
    this.blueprints.set(stored.id, stored);
    this.blueprintSlugs.set(stored.slug, stored.id);
    return clone(stored);
  }

  async getBuildBlueprintBySlug(slug: string) {
    const id = this.blueprintSlugs.get(slug);
    const row = id ? this.blueprints.get(id) : undefined;
    return row ? clone(row) : null;
  }

  async listBuildBlueprints(opts: { goal?: string; limit?: number } = {}) {
    return [...this.blueprints.values()]
      .filter((row) => !opts.goal || row.goal === opts.goal)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id.localeCompare(a.id))
      .slice(0, Math.min(Math.max(opts.limit || 30, 1), 100))
      .map(clone);
  }

  async saveBuildSession(session: StoredBuildSession) {
    this.sessions.set(this.articleKey(session.ownerId, session.id), clone(session));
    return clone(session);
  }

  async getBuildSession(ownerId: string, id: string) {
    const row = this.sessions.get(this.articleKey(ownerId, id));
    return row ? clone(row) : null;
  }

  async listBuildSessions(ownerId: string, limit = 30) {
    return [...this.sessions.values()]
      .filter((row) => row.ownerId === ownerId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id.localeCompare(a.id))
      .slice(0, Math.min(Math.max(limit, 1), 100))
      .map(clone);
  }

  async saveBuildProject(project: StoredBuildProject) {
    const key = this.articleKey(project.ownerId, project.id);
    this.buildProjects.set(key, clone(project));
    this.buildProjectSlugs.set(project.slug, project.id);
    return clone(project);
  }

  async getBuildProject(ownerId: string, id: string) {
    const row = this.buildProjects.get(this.articleKey(ownerId, id));
    return row ? clone(row) : null;
  }

  async getBuildProjectBySlug(slug: string) {
    const id = this.buildProjectSlugs.get(slug);
    if (!id) return null;
    const row = [...this.buildProjects.values()].find((entry) => entry.id === id);
    return row ? clone(row) : null;
  }

  async listBuildProjects(ownerId: string, opts: { status?: string; limit?: number } = {}) {
    return [...this.buildProjects.values()]
      .filter((row) => row.ownerId === ownerId && (!opts.status || row.status === opts.status))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id.localeCompare(a.id))
      .slice(0, Math.min(Math.max(opts.limit || 30, 1), 100))
      .map(clone);
  }

  async saveBuildCommit(commit: StoredBuildCommit) {
    this.buildCommits.set(`${commit.projectId}:${commit.sha}`, clone(commit));
    return clone(commit);
  }

  async getBuildCommit(projectId: string, sha: string) {
    const row = this.buildCommits.get(`${projectId}:${sha}`);
    return row ? clone(row) : null;
  }

  async listBuildCommits(projectId: string, limit = 100) {
    return [...this.buildCommits.values()]
      .filter((row) => row.projectId === projectId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .slice(0, Math.min(Math.max(limit, 1), 200))
      .map(clone);
  }

  async saveBuildCheckpoint(checkpoint: StoredBuildCheckpoint) {
    this.buildCheckpoints.set(`${checkpoint.projectId}:${checkpoint.id}`, clone(checkpoint));
    return clone(checkpoint);
  }

  async getBuildCheckpoint(projectId: string, id: string) {
    const row = this.buildCheckpoints.get(`${projectId}:${id}`);
    return row ? clone(row) : null;
  }

  async listBuildCheckpoints(projectId: string, limit = 100) {
    return [...this.buildCheckpoints.values()]
      .filter((row) => row.projectId === projectId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
      .slice(0, Math.min(Math.max(limit, 1), 200))
      .map(clone);
  }

  async deleteBuildCheckpoint(projectId: string, id: string) {
    return this.buildCheckpoints.delete(`${projectId}:${id}`);
  }

  private profileKey(ownerId: string, goal: string) { return `${ownerId}:${goal}`; }

  async getFeedProfile(ownerId: string, goal: string) {
    const row = this.profiles.get(this.profileKey(ownerId, goal));
    return row ? clone(row) : null;
  }

  async saveFeedProfile(profile: StoredFeedProfile) {
    const key = this.profileKey(profile.ownerId, profile.goal);
    const existing = this.profiles.get(key);
    const stored: StoredFeedProfile = existing
      ? { ...clone(profile), createdAt: existing.createdAt }
      : { ...clone(profile), createdAt: profile.createdAt || profile.updatedAt };
    this.profiles.set(key, stored);
    return clone(stored);
  }

  async listFeedProfiles() {
    return [...this.profiles.values()].map(clone);
  }

  async beginIdempotency(ownerId: string, scope: string, key: string, nowIso = new Date().toISOString()): Promise<IdempotencyBegin> {
    const mapKey = `${ownerId}:${scope}:${key}`;
    const existing = this.idempotency.get(mapKey);
    if (existing && existing.expiresAt > nowIso) {
      if (existing.status === 'completed') return { state: 'completed', record: clone(existing) };
      return { state: 'in_progress', record: clone(existing) };
    }
    const record: StoredIdempotencyRecord = {
      id: mapKey, ownerId, scope, key, status: 'in_progress',
      createdAt: nowIso, updatedAt: nowIso,
      expiresAt: new Date(Date.parse(nowIso) + IDEMPOTENCY_TTL_MS).toISOString(),
    };
    this.idempotency.set(mapKey, record);
    return { state: 'acquired', record: clone(record) };
  }

  async completeIdempotency(ownerId: string, scope: string, key: string, responseStatus: number, responseBody: unknown, nowIso = new Date().toISOString()) {
    const mapKey = `${ownerId}:${scope}:${key}`;
    const existing = this.idempotency.get(mapKey);
    if (!existing) return null;
    const next: StoredIdempotencyRecord = {
      ...existing, status: 'completed', responseStatus, responseBody: clone(responseBody), updatedAt: nowIso,
    };
    this.idempotency.set(mapKey, next);
    return clone(next);
  }

  async failIdempotency(ownerId: string, scope: string, key: string) {
    this.idempotency.delete(`${ownerId}:${scope}:${key}`);
  }

  async upsertCraftSource(source: StoredCraftSource) {
    const existing = this.sources.get(source.id);
    const stored = existing ? { ...clone(source), createdAt: existing.createdAt } : clone(source);
    this.sources.set(stored.id, stored);
    return clone(stored);
  }

  async listCraftSources() {
    return [...this.sources.values()].sort((a, b) => a.id.localeCompare(b.id)).map(clone);
  }

  async upsertCraftCompany(company: StoredCraftCompany) {
    const existing = this.companies.get(company.id);
    const stored = existing ? { ...clone(company), createdAt: existing.createdAt } : clone(company);
    this.companies.set(stored.id, stored);
    return clone(stored);
  }

  async listCraftCompanies() {
    return [...this.companies.values()].sort((a, b) => a.id.localeCompare(b.id)).map(clone);
  }

  async claimCraftRun(kind: StoredCraftRun['kind'], holder: string, leaseExpiresAtIso: string, nowIso: string) {
    const current = this.runs.get(kind);
    if (current && current.status === 'running' && current.lockOwner !== holder
      && current.lockExpiresAt && current.lockExpiresAt > nowIso) {
      return null;
    }
    const next: StoredCraftRun = {
      ...(current || {}), kind, status: 'running', lockOwner: holder,
      lockExpiresAt: leaseExpiresAtIso, startedAt: nowIso, stats: {}, error: null, finishedAt: null,
    };
    this.runs.set(kind, clone(next));
    return clone(next);
  }

  async finishCraftRun(kind: StoredCraftRun['kind'], holder: string, patch: Partial<StoredCraftRun>) {
    const current = this.runs.get(kind);
    if (!current || current.lockOwner !== holder) return null;
    const next: StoredCraftRun = {
      ...current, ...clone(patch), kind, lockOwner: null, lockExpiresAt: null,
      finishedAt: patch.finishedAt ?? new Date().toISOString(),
    };
    this.runs.set(kind, next);
    return clone(next);
  }

  async getCraftRun(kind: StoredCraftRun['kind']) {
    const row = this.runs.get(kind);
    return row ? clone(row) : null;
  }

  async deleteByOwner(ownerId: string) {
    const counts: Record<string, number> = {
      userArticles: 0, feedProfiles: 0, buildSessions: 0, blueprints: 0, idempotencyKeys: 0,
      buildProjects: 0, buildCommits: 0, buildCheckpoints: 0,
    };
    for (const [id, article] of [...this.articles.entries()]) {
      if (article.ownerId === ownerId) {
        this.articles.delete(id);
        this.articlePeriods.delete(this.periodKey(article.ownerId, article.goal, article.periodKey));
        counts.userArticles += 1;
      }
    }
    for (const [key, profile] of [...this.profiles.entries()]) {
      if (profile.ownerId === ownerId) { this.profiles.delete(key); counts.feedProfiles += 1; }
    }
    for (const [key, session] of [...this.sessions.entries()]) {
      if (session.ownerId === ownerId) { this.sessions.delete(key); counts.buildSessions += 1; }
    }
    for (const [id, blueprint] of [...this.blueprints.entries()]) {
      if (blueprint.ownerId === ownerId) {
        this.blueprints.delete(id);
        if (this.blueprintSlugs.get(blueprint.slug) === id) this.blueprintSlugs.delete(blueprint.slug);
        counts.blueprints += 1;
      }
    }
    for (const [key, record] of [...this.idempotency.entries()]) {
      if (record.ownerId === ownerId) { this.idempotency.delete(key); counts.idempotencyKeys += 1; }
    }
    // Projects, their commit snapshots (code!) and checkpoints must not
    // survive account deletion — previously only sessions/blueprints were wiped.
    const ownerProjectIds = new Set<string>();
    for (const [id, project] of [...this.buildProjects.entries()]) {
      if (project.ownerId !== ownerId) continue;
      this.buildProjects.delete(id);
      ownerProjectIds.add(project.id);
      if (this.buildProjectSlugs.get(project.slug) === id) this.buildProjectSlugs.delete(project.slug);
      counts.buildProjects += 1;
    }
    for (const [key, commit] of [...this.buildCommits.entries()]) {
      if (commit.ownerId === ownerId || ownerProjectIds.has(commit.projectId)) {
        this.buildCommits.delete(key);
        counts.buildCommits += 1;
      }
    }
    for (const [key, checkpoint] of [...this.buildCheckpoints.entries()]) {
      if (checkpoint.ownerId === ownerId || ownerProjectIds.has(checkpoint.projectId)) {
        this.buildCheckpoints.delete(key);
        counts.buildCheckpoints += 1;
      }
    }
    return counts;
  }

  async counts() {
    return {
      feedPool: this.feeds.size,
      jobPool: this.jobs.size,
      userArticles: this.articles.size,
      buildBlueprints: this.blueprints.size,
      userBuildSessions: this.sessions.size,
      userFeedProfiles: this.profiles.size,
      idempotencyKeys: this.idempotency.size,
      craftSources: this.sources.size,
      craftCompanies: this.companies.size,
      buildProjects: this.buildProjects.size,
      buildCommits: this.buildCommits.size,
      buildCheckpoints: this.buildCheckpoints.size,
    };
  }
}

// --------------------------------------------------------------------- mongo

export class MongoCraftRepository implements CraftRepository {
  constructor(private db: Db) {}

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private col(name: string): any { return this.db.collection(name); }

  private async idx(name: string, keys: Record<string, unknown>, options?: Record<string, unknown>): Promise<void> {
    await safeCreateIndex(this.col(name), keys, options, name);
  }

  async init() {
    await this.idx('feed_pool', { id: 1 }, { unique: true });
    await this.idx('feed_pool', { dedupeKey: 1 }, { unique: true });
    await this.idx('feed_pool', { publishedAt: -1, id: -1 });
    await this.idx('feed_pool', { sourceKind: 1, publishedAt: -1 });
    await this.idx('feed_pool', { tags: 1 });
    await this.idx('feed_pool', { expiresAt: 1 }, { expireAfterSeconds: 0 });

    await this.idx('job_pool', { id: 1 }, { unique: true });
    await this.idx('job_pool', { dedupeKey: 1 }, { unique: true });
    await this.idx('job_pool', { publishedAt: -1, id: -1 });
    await this.idx('job_pool', { companyId: 1, publishedAt: -1 });
    await this.idx('job_pool', { source: 1, publishedAt: -1 });
    await this.idx('job_pool', { expiresAt: 1 }, { expireAfterSeconds: 0 });

    await this.idx('user_articles', { id: 1 }, { unique: true });
    await this.idx('user_articles', { ownerId: 1, id: 1 }, { unique: true });
    await this.idx('user_articles', { ownerId: 1, goal: 1, periodKey: 1 }, { unique: true });
    await this.idx('user_articles', { ownerId: 1, createdAt: -1 });
    await this.idx('user_articles', { lockExpiresAt: 1 });

    await this.idx('build_blueprints', { id: 1 }, { unique: true });
    await this.idx('build_blueprints', { slug: 1 }, { unique: true });
    await this.idx('build_blueprints', { goal: 1, updatedAt: -1 });

    await this.idx('user_build_sessions', { ownerId: 1, id: 1 }, { unique: true });
    await this.idx('user_build_sessions', { ownerId: 1, updatedAt: -1 });
    await this.idx('build_projects', { ownerId: 1, id: 1 }, { unique: true });
    await this.idx('build_projects', { slug: 1 }, { unique: true });
    await this.idx('build_projects', { ownerId: 1, updatedAt: -1 });
    await this.idx('build_projects', { ownerId: 1, publishedToProfile: 1 });
    await this.idx('build_commits', { projectId: 1, createdAt: 1 });
    await this.idx('build_commits', { ownerId: 1, createdAt: -1 });
    await this.idx('build_commits', { projectId: 1, sha: 1 }, { unique: true });
    await this.idx('build_checkpoints', { projectId: 1, createdAt: -1 });
    await this.idx('build_checkpoints', { ownerId: 1, createdAt: -1 });
    await this.idx('build_checkpoints', { projectId: 1, id: 1 }, { unique: true });

    await this.idx('user_feed_profiles', { ownerId: 1, goal: 1 }, { unique: true });

    await this.idx('idempotency_keys', { ownerId: 1, scope: 1, key: 1 }, { unique: true });
    await this.idx('idempotency_keys', { expiresAt: 1 }, { expireAfterSeconds: 0 });

    await this.idx('craft_sources', { id: 1 }, { unique: true });
    await this.idx('craft_companies', { id: 1 }, { unique: true });
    await this.idx('craft_runs', { kind: 1 }, { unique: true });
  }

  async upsertFeedItem(item: StoredFeedItem): Promise<UpsertResult<StoredFeedItem>> {
    const doc = toBsonTtlDoc(item);
    try {
      await this.col('feed_pool').insertOne(doc);
      return { item: normalizeFeedItem(item), created: true };
    } catch (error: any) {
      if (error?.code !== 11000) throw error;
      const existing = await this.col('feed_pool').findOne({ dedupeKey: item.dedupeKey });
      if (!existing) throw error;
      const richerContent = item.content.length >= String(existing.content || '').length ? item.content : existing.content;
      const patch = {
        title: item.title || existing.title,
        url: item.url || existing.url,
        canonicalUrl: item.canonicalUrl || existing.canonicalUrl,
        author: item.author ?? existing.author,
        summary: item.summary || existing.summary,
        insights: item.insights.length ? item.insights : (existing.insights || []),
        content: richerContent,
        tags: item.tags?.length ? item.tags : (existing.tags || []),
        domain: item.domain || existing.domain,
        publishedAt: item.publishedAt || existing.publishedAt,
        fetchedAt: item.fetchedAt,
        score: item.score ?? existing.score,
        language: item.language ?? existing.language,
        matchedSubject: item.matchedSubject ?? existing.matchedSubject,
        readingMinutes: item.readingMinutes ?? existing.readingMinutes,
        fullText: item.fullText ?? existing.fullText,
        fullTextAt: item.fullTextAt ?? existing.fullTextAt,
        updatedAt: item.updatedAt,
        expiresAt: item.expiresAt ? new Date(item.expiresAt) : existing.expiresAt,
      };
      const updated = await this.col('feed_pool').findOneAndUpdate(
        { dedupeKey: item.dedupeKey },
        { $set: patch },
        { returnDocument: 'after', projection: { _id: 0 } },
      );
      const row = updated || { ...existing, ...patch };
      const { _id, ...clean } = row as any;
      return { item: normalizeFeedItem(clean as StoredFeedItem), created: false };
    }
  }

  async getFeedItem(id: string) {
    const row = await this.col('feed_pool').findOne({ id }, { projection: { _id: 0 } });
    return row ? normalizeFeedItem(row as StoredFeedItem) : null;
  }

  async listFeedItems(opts: FeedListOpts = {}) {
    const limit = Math.min(Math.max(opts.limit || 30, 1), 100);
    const now = new Date(opts.now || new Date().toISOString());
    const query: Record<string, any> = {};
    if (!opts.includeExpired) query.expiresAt = { $gt: now };
    if (opts.hiddenUrls?.length) query.canonicalUrl = { $nin: opts.hiddenUrls };
    if (opts.sourceId) query.sourceId = opts.sourceId;
    if (opts.sourceKind) query.sourceKind = opts.sourceKind;
    if (opts.tags?.length) query.tags = { $in: opts.tags };
    if (opts.since) query.publishedAt = { $gte: opts.since };
    if (opts.cursor) {
      query.$and = [{
        $or: [
          { publishedAt: { $lt: opts.cursor.publishedAt } },
          { publishedAt: opts.cursor.publishedAt, id: { $lt: opts.cursor.id } },
        ],
      }];
    }
    const rows = await this.col('feed_pool').find(query, { projection: { _id: 0 } })
      .sort({ publishedAt: -1, id: -1 }).limit(limit + 1).toArray();
    const items = (rows as StoredFeedItem[]).slice(0, limit).map(normalizeFeedItem);
    const cursorRow = rows[limit] as StoredFeedItem | undefined;
    return { items, nextCursor: cursorRow ? { publishedAt: cursorRow.publishedAt, id: cursorRow.id } : null };
  }

  async deleteFeedBefore(cutoffIso: string) {
    const cutoff = new Date(cutoffIso);
    const res = await this.col('feed_pool').deleteMany({ $or: [{ expiresAt: { $lt: cutoff } }, { publishedAt: { $lt: cutoffIso } }] });
    return res.deletedCount || 0;
  }

  async upsertJobItem(item: StoredJobItem): Promise<UpsertResult<StoredJobItem>> {
    const doc = toBsonTtlDoc(item);
    try {
      await this.col('job_pool').insertOne(doc);
      return { item: normalizeJobItem(item), created: true };
    } catch (error: any) {
      if (error?.code !== 11000) throw error;
      const existing = await this.col('job_pool').findOne({ dedupeKey: item.dedupeKey });
      if (!existing) throw error;
      const patch = {
        title: item.title || existing.title,
        url: item.url || existing.url,
        company: item.company || existing.company,
        location: item.location || existing.location,
        remote: item.remote ?? existing.remote,
        workplaceType: item.workplaceType ?? existing.workplaceType,
        employmentType: item.employmentType !== undefined ? item.employmentType : existing.employmentType,
        seniority: item.seniority || existing.seniority,
        description: item.description.length >= String(existing.description || '').length ? item.description : existing.description,
        tags: item.tags?.length ? item.tags : (existing.tags || []),
        salary: item.salary ?? existing.salary,
        publishedAt: item.publishedAt || existing.publishedAt,
        fetchedAt: item.fetchedAt,
        updatedAt: item.updatedAt,
        expiresAt: item.expiresAt ? new Date(item.expiresAt) : existing.expiresAt,
      };
      const updated = await this.col('job_pool').findOneAndUpdate(
        { dedupeKey: item.dedupeKey },
        { $set: patch },
        { returnDocument: 'after', projection: { _id: 0 } },
      );
      const row = updated || { ...existing, ...patch };
      const { _id, ...clean } = row as any;
      return { item: normalizeJobItem(clean as StoredJobItem), created: false };
    }
  }

  async getJobItem(id: string) {
    const row = await this.col('job_pool').findOne({ id }, { projection: { _id: 0 } });
    return row ? normalizeJobItem(row as StoredJobItem) : null;
  }

  async listJobItems(opts: JobListOpts = {}) {
    const limit = Math.min(Math.max(opts.limit || 30, 1), 100);
    const query: Record<string, any> = {};
    if (!opts.includeExpired) query.expiresAt = { $gt: new Date(opts.now || new Date().toISOString()) };
    if (opts.company) query.company = { $regex: `^${escapeRegex(opts.company)}$`, $options: 'i' };
    if (opts.companyId) query.companyId = opts.companyId;
    if (opts.source) query.source = opts.source;
    if (opts.remote !== undefined) query.remote = opts.remote;
    if (opts.tag) query.tags = opts.tag;
    if (opts.since) query.publishedAt = { $gte: opts.since };
    if (opts.cursor) {
      query.$and = [{
        $or: [
          { publishedAt: { $lt: opts.cursor.publishedAt } },
          { publishedAt: opts.cursor.publishedAt, id: { $lt: opts.cursor.id } },
        ],
      }];
    }
    const rows = await this.col('job_pool').find(query, { projection: { _id: 0 } })
      .sort({ publishedAt: -1, id: -1 }).limit(limit + 1).toArray();
    const items = (rows as StoredJobItem[]).slice(0, limit).map(normalizeJobItem);
    const cursorRow = rows[limit] as StoredJobItem | undefined;
    return { items, nextCursor: cursorRow ? { publishedAt: cursorRow.publishedAt, id: cursorRow.id } : null };
  }

  async deleteJobsBefore(cutoffIso: string) {
    const cutoff = new Date(cutoffIso);
    const res = await this.col('job_pool').deleteMany({ $or: [{ expiresAt: { $lt: cutoff } }, { publishedAt: { $lt: cutoffIso } }] });
    return res.deletedCount || 0;
  }

  async upsertUserArticleByPeriod(article: StoredUserArticle) {
    try {
      await this.col('user_articles').insertOne({ ...article });
      return { item: clone(article), created: true };
    } catch (error: any) {
      if (error?.code !== 11000) throw error;
      const existing = await this.col('user_articles').findOne(
        { ownerId: article.ownerId, goal: article.goal, periodKey: article.periodKey },
        { projection: { _id: 0 } },
      );
      if (existing) return { item: clone(existing as StoredUserArticle), created: false };
      // A duplicate id but different period: replace is never allowed silently.
      throw error;
    }
  }

  async saveUserArticle(article: StoredUserArticle) {
    await this.col('user_articles').replaceOne(
      { ownerId: article.ownerId, id: article.id },
      clone(article),
      { upsert: true },
    );
    return clone(article);
  }

  async getUserArticle(ownerId: string, id: string) {
    return await this.col('user_articles').findOne({ ownerId, id }, { projection: { _id: 0 } }) || null;
  }

  async listUserArticles(ownerId: string, opts: ArticleListOpts = {}) {
    const limit = Math.min(Math.max(opts.limit || 20, 1), 100);
    const query: Record<string, unknown> = { ownerId };
    if (opts.goal) query.goal = opts.goal;
    return await this.col('user_articles').find(query, { projection: { _id: 0 } })
      .sort({ createdAt: -1, id: -1 }).limit(limit).toArray();
  }

  async claimUserArticle(ownerId: string, id: string, holder: string, lockExpiresAtIso: string, nowIso: string) {
    const row = await this.col('user_articles').findOneAndUpdate(
      {
        ownerId, id,
        $or: [
          { lockOwner: { $exists: false } },
          { lockOwner: null },
          { lockOwner: holder },
          { lockExpiresAt: { $lte: new Date(nowIso) } },
        ],
      },
      { $set: { lockOwner: holder, lockExpiresAt: lockExpiresAtIso } },
      { returnDocument: 'after', projection: { _id: 0 } },
    );
    return row || null;
  }

  async releaseUserArticleLock(ownerId: string, id: string, holder: string) {
    const res = await this.col('user_articles').updateOne(
      { ownerId, id, lockOwner: holder },
      { $unset: { lockOwner: '', lockExpiresAt: '' } },
    );
    return Boolean(res.modifiedCount);
  }

  async updateUserArticle(ownerId: string, id: string, patch: Partial<StoredUserArticle>, expectedLockOwner?: string) {
    const filter: Record<string, unknown> = { ownerId, id };
    if (expectedLockOwner !== undefined) filter.lockOwner = expectedLockOwner;
    const update: Record<string, unknown> = { ...clone(patch), id, ownerId };
    delete (update as any).createdAt;
    return await this.col('user_articles').findOneAndUpdate(
      filter,
      { $set: update },
      { returnDocument: 'after', projection: { _id: 0 } },
    ) || null;
  }

  async listStaleUserArticles(nowIso: string, limit = 20) {
    return await this.col('user_articles').find(
      { lockOwner: { $exists: true, $ne: null }, lockExpiresAt: { $lte: nowIso } },
      { projection: { _id: 0 } },
    ).sort({ lockExpiresAt: 1 }).limit(Math.min(Math.max(limit, 1), 100)).toArray();
  }

  async saveBuildBlueprint(blueprint: StoredBuildBlueprint) {
    try {
      const existing = await this.col('build_blueprints').findOne({ $or: [{ id: blueprint.id }, { slug: blueprint.slug }] });
      if (existing) {
        const next = { ...existing, ...clone(blueprint), id: existing.id, createdAt: existing.createdAt };
        await this.col('build_blueprints').replaceOne({ id: existing.id }, next);
        return clone(next as StoredBuildBlueprint);
      }
      await this.col('build_blueprints').insertOne(clone(blueprint));
      return clone(blueprint);
    } catch (error: any) {
      if (error?.code !== 11000) throw error;
      const existing = await this.col('build_blueprints').findOne({ slug: blueprint.slug }, { projection: { _id: 0 } });
      if (existing) return clone(existing as StoredBuildBlueprint);
      throw error;
    }
  }

  async getBuildBlueprintBySlug(slug: string) {
    return await this.col('build_blueprints').findOne({ slug }, { projection: { _id: 0 } }) || null;
  }

  async listBuildBlueprints(opts: { goal?: string; limit?: number } = {}) {
    const query: Record<string, unknown> = {};
    if (opts.goal) query.goal = opts.goal;
    return await this.col('build_blueprints').find(query, { projection: { _id: 0 } })
      .sort({ updatedAt: -1, id: -1 }).limit(Math.min(Math.max(opts.limit || 30, 1), 100)).toArray();
  }

  async saveBuildSession(session: StoredBuildSession) {
    await this.col('user_build_sessions').replaceOne({ ownerId: session.ownerId, id: session.id }, clone(session), { upsert: true });
    return clone(session);
  }

  async getBuildSession(ownerId: string, id: string) {
    return await this.col('user_build_sessions').findOne({ ownerId, id }, { projection: { _id: 0 } }) || null;
  }

  async listBuildSessions(ownerId: string, limit = 30) {
    return await this.col('user_build_sessions').find({ ownerId }, { projection: { _id: 0 } })
      .sort({ updatedAt: -1, id: -1 }).limit(Math.min(Math.max(limit, 1), 100)).toArray();
  }

  async saveBuildProject(project: StoredBuildProject) {
    await this.col('build_projects').replaceOne({ ownerId: project.ownerId, id: project.id }, clone(project), { upsert: true });
    return clone(project);
  }

  async getBuildProject(ownerId: string, id: string) {
    return await this.col('build_projects').findOne({ ownerId, id }, { projection: { _id: 0 } }) || null;
  }

  async getBuildProjectBySlug(slug: string) {
    return await this.col('build_projects').findOne({ slug }, { projection: { _id: 0 } }) || null;
  }

  async listBuildProjects(ownerId: string, opts: { status?: string; limit?: number } = {}) {
    const filter: Record<string, unknown> = { ownerId };
    if (opts.status) filter.status = opts.status;
    return await this.col('build_projects').find(filter, { projection: { _id: 0 } })
      .sort({ updatedAt: -1, id: -1 }).limit(Math.min(Math.max(opts.limit || 30, 1), 100)).toArray();
  }

  async saveBuildCommit(commit: StoredBuildCommit) {
    await this.col('build_commits').replaceOne({ projectId: commit.projectId, sha: commit.sha }, clone(commit), { upsert: true });
    return clone(commit);
  }

  async getBuildCommit(projectId: string, sha: string) {
    return await this.col('build_commits').findOne({ projectId, sha }, { projection: { _id: 0 } }) || null;
  }

  async listBuildCommits(projectId: string, limit = 100) {
    return await this.col('build_commits').find({ projectId }, { projection: { _id: 0 } })
      .sort({ createdAt: 1 }).limit(Math.min(Math.max(limit, 1), 200)).toArray();
  }

  async saveBuildCheckpoint(checkpoint: StoredBuildCheckpoint) {
    await this.col('build_checkpoints').replaceOne({ projectId: checkpoint.projectId, id: checkpoint.id }, clone(checkpoint), { upsert: true });
    return clone(checkpoint);
  }

  async getBuildCheckpoint(projectId: string, id: string) {
    return await this.col('build_checkpoints').findOne({ projectId, id }, { projection: { _id: 0 } }) || null;
  }

  async listBuildCheckpoints(projectId: string, limit = 100) {
    return await this.col('build_checkpoints').find({ projectId }, { projection: { _id: 0 } })
      .sort({ createdAt: -1, id: -1 }).limit(Math.min(Math.max(limit, 1), 200)).toArray();
  }

  async deleteBuildCheckpoint(projectId: string, id: string) {
    const result = await this.col('build_checkpoints').deleteOne({ projectId, id });
    return result.deletedCount > 0;
  }

  async getFeedProfile(ownerId: string, goal: string) {
    return await this.col('user_feed_profiles').findOne({ ownerId, goal }, { projection: { _id: 0 } }) || null;
  }

  async saveFeedProfile(profile: StoredFeedProfile) {
    const existing = await this.col('user_feed_profiles').findOne({ ownerId: profile.ownerId, goal: profile.goal });
    const stored: StoredFeedProfile = existing
      ? { ...clone(profile), createdAt: existing.createdAt }
      : { ...clone(profile), createdAt: profile.createdAt || profile.updatedAt };
    await this.col('user_feed_profiles').replaceOne(
      { ownerId: stored.ownerId, goal: stored.goal },
      clone(stored),
      { upsert: true },
    );
    return clone(stored);
  }

  async listFeedProfiles() {
    return await this.col('user_feed_profiles').find({}, { projection: { _id: 0 } }).toArray();
  }

  async beginIdempotency(ownerId: string, scope: string, key: string, nowIso = new Date().toISOString()): Promise<IdempotencyBegin> {
    const now = new Date(nowIso);
    const expires = new Date(now.getTime() + IDEMPOTENCY_TTL_MS);
    const fresh: StoredIdempotencyRecord = {
      id: `${ownerId}:${scope}:${key}`, ownerId, scope, key, status: 'in_progress',
      createdAt: nowIso, updatedAt: nowIso, expiresAt: expires.toISOString(),
    };
    // Try an atomic takeover of an expired row first, then a fresh insert.
    const takeover = await this.col('idempotency_keys').findOneAndUpdate(
      { ownerId, scope, key, expiresAt: { $lte: now } },
      { $set: { ...fresh, expiresAt: expires } },
      { returnDocument: 'after', projection: { _id: 0 } },
    );
    if (takeover) return { state: 'acquired', record: normalizeIdempotency(takeover) };
    try {
      await this.col('idempotency_keys').insertOne({ ...fresh, expiresAt: expires });
      return { state: 'acquired', record: fresh };
    } catch (error: any) {
      if (error?.code !== 11000) throw error;
      const existing = await this.col('idempotency_keys').findOne({ ownerId, scope, key }, { projection: { _id: 0 } });
      if (!existing) throw error;
      const record = normalizeIdempotency(existing);
      if (record.expiresAt <= nowIso) {
        // Expired between takeover attempt and insert; retry takeover once.
        const retried = await this.beginIdempotency(ownerId, scope, key, nowIso);
        return retried;
      }
      return { state: record.status === 'completed' ? 'completed' : 'in_progress', record };
    }
  }

  async completeIdempotency(ownerId: string, scope: string, key: string, responseStatus: number, responseBody: unknown, nowIso = new Date().toISOString()) {
    const row = await this.col('idempotency_keys').findOneAndUpdate(
      { ownerId, scope, key },
      { $set: { status: 'completed', responseStatus, responseBody: clone(responseBody), updatedAt: nowIso } },
      { returnDocument: 'after', projection: { _id: 0 } },
    );
    return row ? normalizeIdempotency(row) : null;
  }

  async failIdempotency(ownerId: string, scope: string, key: string) {
    await this.col('idempotency_keys').deleteOne({ ownerId, scope, key });
  }

  async upsertCraftSource(source: StoredCraftSource) {
    const existing = await this.col('craft_sources').findOne({ id: source.id });
    const stored = existing ? { ...clone(source), createdAt: existing.createdAt } : clone(source);
    await this.col('craft_sources').replaceOne({ id: stored.id }, clone(stored), { upsert: true });
    return clone(stored);
  }

  async listCraftSources() {
    return await this.col('craft_sources').find({}, { projection: { _id: 0 } }).sort({ id: 1 }).toArray();
  }

  async upsertCraftCompany(company: StoredCraftCompany) {
    const existing = await this.col('craft_companies').findOne({ id: company.id });
    const stored = existing ? { ...clone(company), createdAt: existing.createdAt } : clone(company);
    await this.col('craft_companies').replaceOne({ id: stored.id }, clone(stored), { upsert: true });
    return clone(stored);
  }

  async listCraftCompanies() {
    return await this.col('craft_companies').find({}, { projection: { _id: 0 } }).sort({ id: 1 }).toArray();
  }

  async claimCraftRun(kind: StoredCraftRun['kind'], holder: string, leaseExpiresAtIso: string, nowIso: string) {
    const next: StoredCraftRun = {
      kind, status: 'running', lockOwner: holder, lockExpiresAt: leaseExpiresAtIso,
      startedAt: nowIso, stats: {}, error: null, finishedAt: null,
    };
    const existing = await this.col('craft_runs').findOneAndUpdate(
      {
        kind,
        $or: [
          { status: { $ne: 'running' } },
          { lockOwner: holder },
          { lockExpiresAt: { $lte: nowIso } },
          { lockExpiresAt: { $exists: false } },
        ],
      },
      { $set: next },
      { upsert: true, returnDocument: 'after', projection: { _id: 0 } },
    ).catch(async (error: any) => {
      if (error?.code !== 11000) throw error;
      return null;
    });
    if (existing) return existing as StoredCraftRun;
    // Upsert can race on the unique kind index: re-check whether the
    // current row is still a live lock owned by someone else.
    const current = await this.getCraftRun(kind);
    if (!current) return null;
    if (current.status === 'running' && current.lockOwner !== holder && current.lockExpiresAt && current.lockExpiresAt > nowIso) return null;
    const updated = await this.col('craft_runs').findOneAndUpdate(
      { kind, $or: [{ status: { $ne: 'running' } }, { lockOwner: holder }, { lockExpiresAt: { $lte: nowIso } }] },
      { $set: next },
      { returnDocument: 'after', projection: { _id: 0 } },
    );
    return updated || null;
  }

  async finishCraftRun(kind: StoredCraftRun['kind'], holder: string, patch: Partial<StoredCraftRun>) {
    const update = { ...clone(patch), kind, lockOwner: null, lockExpiresAt: null, finishedAt: patch.finishedAt ?? new Date().toISOString() };
    const row = await this.col('craft_runs').findOneAndUpdate(
      { kind, lockOwner: holder },
      { $set: update },
      { returnDocument: 'after', projection: { _id: 0 } },
    );
    return row || null;
  }

  async getCraftRun(kind: StoredCraftRun['kind']) {
    return await this.col('craft_runs').findOne({ kind }, { projection: { _id: 0 } }) || null;
  }

  async deleteByOwner(ownerId: string) {
    const counts: Record<string, number> = {};
    const sweep = async (key: string, collection: string, filter: Record<string, unknown>) => {
      const res = await this.db.collection(collection).deleteMany(filter);
      counts[key] = res.deletedCount || 0;
    };
    await sweep('userArticles', 'user_articles', { ownerId });
    await sweep('feedProfiles', 'user_feed_profiles', { ownerId });
    await sweep('buildSessions', 'user_build_sessions', { ownerId });
    await sweep('blueprints', 'build_blueprints', { ownerId });
    await sweep('idempotencyKeys', 'idempotency_keys', { ownerId });
    // Project code snapshots must not survive account deletion.
    await sweep('buildProjects', 'build_projects', { ownerId });
    await sweep('buildCommits', 'build_commits', { ownerId });
    await sweep('buildCheckpoints', 'build_checkpoints', { ownerId });
    return counts;
  }

  async counts() {
    const names = [
      'feed_pool', 'job_pool', 'user_articles', 'build_blueprints',
      'user_build_sessions', 'user_feed_profiles', 'idempotency_keys',
      'craft_sources', 'craft_companies',
      'build_projects', 'build_commits', 'build_checkpoints',
    ];
    const entries = await Promise.all(names.map(async (name) => [name, await this.db.collection(name).estimatedDocumentCount().catch(() => 0)] as const));
    return Object.fromEntries(entries);
  }
}

function normalizeIdempotency(row: any): StoredIdempotencyRecord {
  return { ...row, expiresAt: isoField(row.expiresAt) || row.expiresAt };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Test helper: a fresh default profile without requiring the store. */
export function emptyProfile(ownerId: string, goal: string, nowIso: string): StoredFeedProfile {
  return defaultFeedProfile(ownerId, goal, nowIso);
}

export { feedExpiry, jobExpiry };
