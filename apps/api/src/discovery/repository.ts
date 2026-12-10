/**
 * Discovery repository: Mongo + Memory pair mirroring store.ts patterns.
 * Collections: discovery_sources, discovery_candidates, feed_editions,
 * feed_feedback, followed_sources, saved_discoveries, feed_preferences,
 * agent_runs, swarm_originals, learning_artifacts.
 */
import type { Db } from 'mongodb';
import { MAX_ATTEMPTS } from './schemas.js';
import type {
  CoverageStatus, FeedView, FollowKind, ProviderId,
  StoredArtifact, StoredCandidate, StoredEdition, StoredFeedback, StoredFollow,
  StoredPreferences, StoredRun, StoredSaved, StoredSource, StoredSwarmOriginal,
} from './schemas.js';
import { externalDedupeKey } from './candidates.js';

export type CandidateListFilter = {
  providers?: string[];
  goal?: string;
  limit?: number;
};

export interface DiscoveryRepository {
  init(): Promise<void>;
  upsertSource(source: StoredSource): Promise<StoredSource>;
  listSources(): Promise<StoredSource[]>;
  /** Insert or update by provider+itemId, then canonicalKey, then external id. Returns stored row. */
  upsertCandidate(candidate: StoredCandidate): Promise<StoredCandidate>;
  getCandidate(id: string): Promise<StoredCandidate | null>;
  findCandidateByProviderItem(provider: ProviderId, providerItemId: string): Promise<StoredCandidate | null>;
  findCandidateByCanonicalKey(canonicalKey: string): Promise<StoredCandidate | null>;
  listCandidates(filter?: CandidateListFilter): Promise<StoredCandidate[]>;
  saveEdition(edition: StoredEdition): Promise<StoredEdition>;
  latestEdition(ownerId: string, scopeKey: string, view: FeedView): Promise<StoredEdition | null>;
  listEditions(ownerId: string, scopeKey: string, view: FeedView, limit?: number): Promise<StoredEdition[]>;
  editionsSince(ownerId: string, sinceIso: string, limit?: number): Promise<StoredEdition[]>;
  saveFeedback(feedback: StoredFeedback): Promise<StoredFeedback>;
  /** Most-recent-first, capped (item 8): ranking only ever needs recent history. */
  listFeedback(ownerId: string, limit?: number): Promise<StoredFeedback[]>;
  /** Item 8: candidateIds hidden/reported by the owner (warm path projection). */
  listFeedbackForWarmFilter(ownerId: string): Promise<Array<{ candidateId: string }>>;
  /** Item 8: which of `candidateIds` the owner has already seen (one query). */
  listSeenCandidateIds(ownerId: string, candidateIds: string[]): Promise<Set<string>>;
  saveFollow(follow: StoredFollow): Promise<StoredFollow>;
  listFollows(ownerId: string): Promise<StoredFollow[]>;
  deleteFollow(ownerId: string, id: string): Promise<boolean>;
  findFollowByTarget(ownerId: string, kind: FollowKind, target: string): Promise<StoredFollow | null>;
  saveSaved(saved: StoredSaved): Promise<StoredSaved>;
  getSaved(ownerId: string, candidateId: string): Promise<StoredSaved | null>;
  deleteSaved(ownerId: string, idOrCandidateId: string): Promise<boolean>;
  listSaved(ownerId: string, opts?: { limit?: number; cursor?: { createdAt: string; id: string } | null }): Promise<{ items: StoredSaved[]; nextCursor: { createdAt: string; id: string } | null }>;
  getPreferences(ownerId: string): Promise<StoredPreferences | null>;
  savePreferences(prefs: StoredPreferences): Promise<StoredPreferences>;
  createRun(run: StoredRun): Promise<StoredRun>;
  getRun(id: string): Promise<StoredRun | null>;
  findRunByIdempotency(ownerId: string, key: string): Promise<StoredRun | null>;
  findActiveRun(ownerId: string, scopeKey: string, view: FeedView): Promise<StoredRun | null>;
  latestRun(ownerId: string, scopeKey: string, view: FeedView): Promise<StoredRun | null>;
  updateRun(id: string, patch: Partial<StoredRun>, fencingToken?: number, bumpFencingToken?: boolean): Promise<StoredRun | null>;
  /** Atomic fenced completion: edition persists only while the run still holds `token` in 'running'. */
  completeRunWithEdition(runId: string, fencingToken: number, edition: StoredEdition, coverage: Record<string, CoverageStatus>, coverageDetail?: StoredRun['providerCoverageDetail']): Promise<boolean>;
  saveOriginalFenced(runId: string, fencingToken: number, original: StoredSwarmOriginal): Promise<StoredSwarmOriginal | null>;
  updateSource(id: string, patch: Partial<StoredSource>): Promise<StoredSource | null>;
  listCandidatesByIds(ids: string[]): Promise<StoredCandidate[]>;
  listActiveRuns(ownerId: string): Promise<StoredRun[]>;
  /** All owners' active runs whose lease expired at/before cutoff (sweeper). */
  listStaleJobs(cutoffIso: string, limit?: number): Promise<StoredRun[]>;
  listRunsByOwner(ownerId: string, limit?: number): Promise<StoredRun[]>;
  getProviderUsage(provider: string, day: string): Promise<number>;
  incrementProviderUsage(provider: string, day: string, n?: number): Promise<number>;
  findArtifactByIdempotency(ownerId: string, key: string): Promise<StoredArtifact | null>;
  findArtifactForCandidate(ownerId: string, candidateId: string, sinceIso: string, statuses?: Array<StoredArtifact['status']>): Promise<StoredArtifact | null>;
  deleteByOwner(ownerId: string, collections: string[]): Promise<Record<string, number>>;
  pruneExpired(nowIso: string): Promise<Record<string, number>>;
  claimRun(id: string, leaseOwner: string, leaseExpiresAtIso: string, nowIso: string): Promise<StoredRun | null>;
  saveOriginal(original: StoredSwarmOriginal): Promise<StoredSwarmOriginal>;
  getOriginal(id: string): Promise<StoredSwarmOriginal | null>;
  saveArtifact(artifact: StoredArtifact): Promise<StoredArtifact>;
  getArtifact(ownerId: string, id: string): Promise<StoredArtifact | null>;
  listArtifactsByOwner(ownerId: string): Promise<StoredArtifact[]>;
  deleteArtifact(ownerId: string, id: string): Promise<boolean>;
}

function sortDesc(a: { createdAt?: string; updatedAt?: string }, b: { createdAt?: string; updatedAt?: string }) {
  return String(b.createdAt || b.updatedAt || '').localeCompare(String(a.createdAt || a.updatedAt || ''));
}

// ------------------------------------------------------------------- memory

export class MemoryDiscoveryRepository implements DiscoveryRepository {
  private sources = new Map<string, StoredSource>();
  private candidates = new Map<string, StoredCandidate>();
  private editions = new Map<string, StoredEdition>();
  private feedback = new Map<string, StoredFeedback>();
  private follows = new Map<string, StoredFollow>();
  private saved = new Map<string, StoredSaved>();
  private prefs = new Map<string, StoredPreferences>();
  private runs = new Map<string, StoredRun>();
  private originals = new Map<string, StoredSwarmOriginal>();
  private artifacts = new Map<string, StoredArtifact>();
  private providerUsage = new Map<string, number>();

  async init() {
    // Backfill targetLower on legacy follow rows (pre-fix rows lack it) so
    // case-insensitive dedupe/index keys are uniform from boot.
    for (const follow of this.follows.values()) {
      if (!follow.targetLower && follow.target) follow.targetLower = follow.target.toLowerCase();
    }
  }

  async upsertSource(s: StoredSource) { this.sources.set(s.id, s); return s; }
  async listSources() { return [...this.sources.values()].sort((a, b) => a.id.localeCompare(b.id)); }
  async updateSource(id: string, patch: Partial<StoredSource>) {
    const cur = this.sources.get(id);
    if (!cur) return null;
    const next = { ...cur, ...patch, id: cur.id };
    this.sources.set(id, next);
    return next;
  }
  async listCandidatesByIds(ids: string[]) {
    const out: StoredCandidate[] = [];
    for (const id of ids) { const c = this.candidates.get(id); if (c) out.push(c); }
    return out;
  }

  private findExisting(c: StoredCandidate): StoredCandidate | null {
    // Order: provider+itemId -> canonicalKey -> DOI/arXivId/repo/video.
    for (const existing of this.candidates.values()) {
      if (existing.provider === c.provider && existing.providerItemId === c.providerItemId && c.providerItemId) return existing;
    }
    for (const existing of this.candidates.values()) {
      if (existing.canonicalKey === c.canonicalKey) return existing;
    }
    const ext = externalDedupeKey(c);
    if (ext) {
      for (const existing of this.candidates.values()) {
        if (externalDedupeKey(existing) === ext) return existing;
      }
    }
    return null;
  }

  async upsertCandidate(c: StoredCandidate) {
    const existing = c.id && this.candidates.has(c.id) ? this.candidates.get(c.id)! : this.findExisting(c);
    const stored: StoredCandidate = existing
      ? { ...c, id: existing.id, firstSeenAt: existing.firstSeenAt, externalIds: { ...existing.externalIds, ...c.externalIds } }
      : c;
    this.candidates.set(stored.id, stored);
    return stored;
  }
  async getCandidate(id: string) { return this.candidates.get(id) || null; }
  async findCandidateByProviderItem(provider: ProviderId, providerItemId: string) {
    return [...this.candidates.values()].find((c) => c.provider === provider && c.providerItemId === providerItemId) || null;
  }
  async findCandidateByCanonicalKey(canonicalKey: string) {
    return [...this.candidates.values()].find((c) => c.canonicalKey === canonicalKey) || null;
  }
  async listCandidates(filter: CandidateListFilter = {}) {
    const limit = Math.min(Math.max(filter.limit || 300, 1), 1000);
    return [...this.candidates.values()]
      .filter((c) => !filter.providers?.length || filter.providers.includes(c.provider))
      .filter((c) => !filter.goal || !c.goal || c.goal === filter.goal)
      .sort((a, b) => sortDesc(a, b))
      .slice(0, limit);
  }

  async saveEdition(e: StoredEdition) { this.editions.set(e.id, e); return e; }
  async latestEdition(ownerId: string, scopeKey: string, view: FeedView) {
    return this.listEditions(ownerId, scopeKey, view, 1).then((l) => l[0] || null);
  }
  async listEditions(ownerId: string, scopeKey: string, view: FeedView, limit = 20) {
    return [...this.editions.values()]
      .filter((e) => e.ownerId === ownerId && e.scopeKey === scopeKey && e.view === view)
      .sort(sortDesc)
      .slice(0, limit);
  }
  async editionsSince(ownerId: string, sinceIso: string, limit = 50) {
    return [...this.editions.values()]
      .filter((e) => e.ownerId === ownerId && e.createdAt >= sinceIso)
      .sort(sortDesc)
      .slice(0, limit);
  }

  async saveFeedback(f: StoredFeedback) {
    const key = `${f.ownerId}:${f.candidateId}:${f.kind}`;
    const existing = [...this.feedback.values()].find((x) => x.ownerId === f.ownerId && x.candidateId === f.candidateId && x.kind === f.kind);
    const stored = existing ? { ...existing, reason: f.reason ?? existing.reason } : f;
    this.feedback.set(existing?.id || key, stored);
    return stored;
  }
  async listFeedback(ownerId: string, limit = 1000) {
    const cap = Math.min(Math.max(limit || 1000, 1), 5000);
    return [...this.feedback.values()].filter((f) => f.ownerId === ownerId)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, cap);
  }
  async listFeedbackForWarmFilter(ownerId: string) {
    return [...this.feedback.values()]
      .filter((f) => f.ownerId === ownerId && (f.kind === 'hidden' || f.kind === 'reported'))
      .map((f) => ({ candidateId: f.candidateId }));
  }
  async listSeenCandidateIds(ownerId: string, candidateIds: string[]) {
    const wanted = new Set(candidateIds);
    const out = new Set<string>();
    for (const f of this.feedback.values()) {
      if (f.ownerId === ownerId && f.kind === 'seen' && wanted.has(f.candidateId)) out.add(f.candidateId);
    }
    return out;
  }

  async saveFollow(f: StoredFollow) {
    const normalized: StoredFollow = { ...f, targetLower: f.targetLower || f.target.toLowerCase() };
    const existing = [...this.follows.values()].find((x) => x.ownerId === f.ownerId && x.kind === f.kind && (x.targetLower || x.target.toLowerCase()) === normalized.targetLower);
    const stored = existing || normalized;
    this.follows.set(stored.id, stored);
    return stored;
  }
  async listFollows(ownerId: string) { return [...this.follows.values()].filter((f) => f.ownerId === ownerId).sort((a, b) => a.createdAt.localeCompare(b.createdAt)); }
  async deleteFollow(ownerId: string, id: string) {
    const f = this.follows.get(id);
    if (!f || f.ownerId !== ownerId) return false;
    this.follows.delete(id);
    return true;
  }
  async findFollowByTarget(ownerId: string, kind: FollowKind, target: string) {
    return [...this.follows.values()].find((f) => f.ownerId === ownerId && f.kind === kind && (f.targetLower || f.target.toLowerCase()) === target.toLowerCase()) || null;
  }

  async saveSaved(s: StoredSaved) {
    const existing = [...this.saved.values()].find((x) => x.ownerId === s.ownerId && x.candidateId === s.candidateId);
    const stored = existing || s;
    this.saved.set(stored.id, stored);
    return stored;
  }
  async getSaved(ownerId: string, candidateId: string) {
    return [...this.saved.values()].find((x) => x.ownerId === ownerId && x.candidateId === candidateId) || null;
  }
  async deleteSaved(ownerId: string, idOrCandidateId: string) {
    const found = [...this.saved.values()].find((x) => x.ownerId === ownerId && (x.id === idOrCandidateId || x.candidateId === idOrCandidateId));
    if (!found) return false;
    this.saved.delete(found.id);
    return true;
  }
  async listSaved(ownerId: string, opts: { limit?: number; cursor?: { createdAt: string; id: string } | null } = {}) {
    const limit = Math.min(Math.max(opts.limit || 30, 1), 100);
    let items = [...this.saved.values()].filter((x) => x.ownerId === ownerId).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
    if (opts.cursor) {
      const { createdAt, id } = opts.cursor;
      items = items.filter((x) => x.createdAt < createdAt || (x.createdAt === createdAt && x.id < id));
    }
    const page = items.slice(0, limit + 1);
    const nextCursor = page.length > limit ? (() => { const last = page[limit - 1]; return { createdAt: last.createdAt, id: last.id }; })() : null;
    return { items: page.slice(0, limit), nextCursor };
  }

  async getPreferences(ownerId: string) { return this.prefs.get(ownerId) || null; }
  async savePreferences(p: StoredPreferences) { this.prefs.set(p.ownerId, p); return p; }

  async createRun(r: StoredRun) {
    // Idempotency keys are unique per owner: a concurrent retry that lost
    // the race returns the winning run instead of creating a second one.
    // (No await between check and set, so this is atomic in-process.)
    if (r.idempotencyKey) {
      const existing = [...this.runs.values()].find((x) => x.ownerId === r.ownerId && x.idempotencyKey === r.idempotencyKey);
      if (existing) return existing;
    }
    this.runs.set(r.id, r);
    return r;
  }
  async getRun(id: string) { return this.runs.get(id) || null; }
  async findRunByIdempotency(ownerId: string, key: string) {
    return [...this.runs.values()].find((r) => r.ownerId === ownerId && r.idempotencyKey === key) || null;
  }
  async findActiveRun(ownerId: string, scopeKey: string, view: FeedView) {
    return [...this.runs.values()]
      .filter((r) => r.ownerId === ownerId && r.scopeKey === scopeKey && r.view === view && (r.status === 'queued' || r.status === 'running'))
      .sort(sortDesc)[0] || null;
  }
  async latestRun(ownerId: string, scopeKey: string, view: FeedView) {
    return [...this.runs.values()]
      .filter((r) => r.ownerId === ownerId && r.scopeKey === scopeKey && r.view === view)
      .sort(sortDesc)[0] || null;
  }
  async updateRun(id: string, patch: Partial<StoredRun>, fencingToken?: number, bumpFencingToken?: boolean) {
    const current = this.runs.get(id);
    if (!current) return null;
    if (fencingToken !== undefined && current.fencingToken !== fencingToken) return null;
    const next = { ...current, ...patch, fencingToken: bumpFencingToken ? current.fencingToken + 1 : (patch.fencingToken ?? current.fencingToken) };
    this.runs.set(id, next);
    return next;
  }
  async claimRun(id: string, leaseOwner: string, leaseExpiresAtIso: string, nowIso: string) {
    const current = this.runs.get(id);
    if (!current) return null;
    const claimable = current.status === 'queued'
      || (current.status === 'running' && current.leaseExpiresAt !== undefined && current.leaseExpiresAt <= nowIso);
    if (!claimable) return null;
    if (current.attempt >= MAX_ATTEMPTS) {
      const failed: StoredRun = { ...current, status: 'failed', errorCode: 'attempts_exceeded', retryable: false, fencingToken: current.fencingToken + 1, updatedAt: nowIso };
      this.runs.set(id, failed);
      return null;
    }
    const next: StoredRun = {
      ...current, status: 'running', leaseOwner, leaseExpiresAt: leaseExpiresAtIso,
      fencingToken: current.fencingToken + 1, attempt: current.attempt + 1, updatedAt: nowIso,
    };
    this.runs.set(id, next);
    return next;
  }
  async completeRunWithEdition(runId: string, fencingToken: number, edition: StoredEdition, coverage: Record<string, CoverageStatus>, coverageDetail?: StoredRun['providerCoverageDetail']) {
    const current = this.runs.get(runId);
    if (!current || current.fencingToken !== fencingToken || current.status !== 'running') return false;
    const completed: StoredRun = { ...current, status: 'completed', providerCoverage: coverage, ...(coverageDetail ? { providerCoverageDetail: coverageDetail } : {}), editionId: edition.id, updatedAt: edition.createdAt };
    this.runs.set(runId, completed);
    this.editions.set(edition.id, edition);
    return true;
  }
  async saveOriginalFenced(runId: string, fencingToken: number, original: StoredSwarmOriginal) {
    const current = this.runs.get(runId);
    if (!current || current.fencingToken !== fencingToken || current.status !== 'running') return null;
    this.originals.set(original.id, original);
    return original;
  }
  async listActiveRuns(ownerId: string) {
    return [...this.runs.values()].filter((r) => r.ownerId === ownerId && (r.status === 'queued' || r.status === 'running')).sort(sortDesc);
  }
  async listStaleJobs(cutoffIso: string, limit = 10) {
    return [...this.runs.values()]
      .filter((r) => (r.status === 'queued' || r.status === 'running') && r.leaseExpiresAt !== undefined && r.leaseExpiresAt <= cutoffIso)
      .sort((a, b) => String(a.leaseExpiresAt).localeCompare(String(b.leaseExpiresAt)))
      .slice(0, limit);
  }
  async listRunsByOwner(ownerId: string, limit = 100) {
    return [...this.runs.values()].filter((r) => r.ownerId === ownerId).sort(sortDesc).slice(0, Math.min(Math.max(limit, 1), 1000));
  }
  async getProviderUsage(provider: string, day: string) { return this.providerUsage.get(`${day}:${provider}`) || 0; }
  async incrementProviderUsage(provider: string, day: string, n = 1) {
    const key = `${day}:${provider}`;
    const next = (this.providerUsage.get(key) || 0) + n;
    this.providerUsage.set(key, next);
    return next;
  }
  async findArtifactByIdempotency(ownerId: string, key: string) {
    return [...this.artifacts.values()].find((a) => a.ownerId === ownerId && a.idempotencyKey === key) || null;
  }
  async findArtifactForCandidate(ownerId: string, candidateId: string, sinceIso: string, statuses?: Array<StoredArtifact['status']>) {
    const allowed = statuses?.length ? statuses : (['ready', 'needs_attention'] as Array<StoredArtifact['status']>);
    return [...this.artifacts.values()]
      .filter((a) => a.ownerId === ownerId && a.candidateId === candidateId && a.createdAt >= sinceIso && allowed.includes(a.status))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] || null;
  }
  async deleteByOwner(ownerId: string, collections: string[]) {
    const counts: Record<string, number> = {};
    const del = (name: string, map: Map<string, { ownerId: string }>) => {
      if (!collections.includes(name)) return;
      let n = 0;
      for (const [k, v] of [...map.entries()]) if (v.ownerId === ownerId) { map.delete(k); n += 1; }
      counts[name] = n;
    };
    del('feedback', this.feedback as Map<string, { ownerId: string }>);
    del('editions', this.editions as Map<string, { ownerId: string }>);
    del('runs', this.runs as Map<string, { ownerId: string }>);
    del('artifacts', this.artifacts as Map<string, { ownerId: string }>);
    del('saved', this.saved as Map<string, { ownerId: string }>);
    del('follows', this.follows as Map<string, { ownerId: string }>);
    del('originals', this.originals as Map<string, { ownerId: string }>);
    if (collections.includes('preferences')) { counts.preferences = this.prefs.delete(ownerId) ? 1 : 0; }
    return counts;
  }
  async pruneExpired(nowIso: string) {
    const nowMs = Date.parse(nowIso);
    const day = 86_400_000;
    const counts: Record<string, number> = {};
    // Editions: delete >30d except the latest per owner+scope+view.
    const latestByGroup = new Map<string, StoredEdition>();
    for (const e of this.editions.values()) {
      const k = `${e.ownerId}|${e.scopeKey}|${e.view}`;
      const cur = latestByGroup.get(k);
      if (!cur || e.createdAt > cur.createdAt) latestByGroup.set(k, e);
    }
    let nEd = 0;
    for (const [id, e] of [...this.editions.entries()]) {
      const k = `${e.ownerId}|${e.scopeKey}|${e.view}`;
      if (latestByGroup.get(k)?.id === id) continue;
      if (nowMs - Date.parse(e.createdAt) > 30 * day) { this.editions.delete(id); nEd += 1; }
    }
    counts.editions = nEd;
    let nRun = 0;
    for (const [id, r] of [...this.runs.entries()]) {
      if ((r.status === 'completed' || r.status === 'failed' || r.status === 'cancelled') && nowMs - Date.parse(r.createdAt) > 30 * day) { this.runs.delete(id); nRun += 1; }
    }
    counts.runs = nRun;
    let nArt = 0;
    for (const [id, a] of [...this.artifacts.entries()]) if (nowMs - Date.parse(a.createdAt) > 90 * day) { this.artifacts.delete(id); nArt += 1; }
    counts.artifacts = nArt;
    let nFb = 0;
    for (const [id, f] of [...this.feedback.entries()]) if (nowMs - Date.parse(f.createdAt) > 180 * day) { this.feedback.delete(id); nFb += 1; }
    counts.feedback = nFb;
    // Item 5c: swarm originals age out at 90d (editions pinning them die at 30d).
    let nOrig = 0;
    for (const [id, o] of [...this.originals.entries()]) if (nowMs - Date.parse(o.createdAt) > 90 * day) { this.originals.delete(id); nOrig += 1; }
    counts.originals = nOrig;
    // Candidates are intentionally never pruned: they are the shared catalog.
    return counts;
  }

  async saveOriginal(o: StoredSwarmOriginal) { this.originals.set(o.id, o); return o; }
  async getOriginal(id: string) { return this.originals.get(id) || null; }
  async saveArtifact(a: StoredArtifact) {
    if (a.idempotencyKey) {
      const existing = [...this.artifacts.values()].find((x) => x.ownerId === a.ownerId && x.idempotencyKey === a.idempotencyKey);
      if (existing) return existing;
    }
    this.artifacts.set(a.id, a);
    return a;
  }
  async getArtifact(ownerId: string, id: string) {
    const a = this.artifacts.get(id);
    return a && a.ownerId === ownerId ? a : null;
  }
  async listArtifactsByOwner(ownerId: string) {
    return [...this.artifacts.values()].filter((a) => a.ownerId === ownerId).sort(sortDesc);
  }
  async deleteArtifact(ownerId: string, id: string) {
    const a = this.artifacts.get(id);
    if (!a || a.ownerId !== ownerId) return false;
    this.artifacts.delete(id);
    return true;
  }
}

// --------------------------------------------------------------------- mongo

export class MongoDiscoveryRepository implements DiscoveryRepository {
  constructor(private db: Db) {}

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private col<T>(name: string): any { void (null as unknown as T); return this.db.collection(name); }

  async init() {
    await this.col<StoredSource>('discovery_sources').createIndex({ id: 1 }, { unique: true });
    await this.col<StoredSource>('discovery_sources').createIndex({ provider: 1, url: 1 }, { unique: true, sparse: true });
    await this.col<StoredCandidate>('discovery_candidates').createIndex({ provider: 1, providerItemId: 1 }, { unique: true, sparse: true });
    await this.col<StoredCandidate>('discovery_candidates').createIndex({ canonicalKey: 1 }, { unique: true });
    await this.col<StoredCandidate>('discovery_candidates').createIndex({ id: 1 }, { unique: true });
    await this.col<StoredCandidate>('discovery_candidates').createIndex({ provider: 1, updatedAt: -1 });
    await this.col<StoredCandidate>('discovery_candidates').createIndex({ 'externalIds.doi': 1 }, { sparse: true });
    await this.col<StoredCandidate>('discovery_candidates').createIndex({ 'externalIds.arxivId': 1 }, { sparse: true });
    await this.col<StoredCandidate>('discovery_candidates').createIndex({ 'externalIds.repoFullName': 1 }, { sparse: true });
    await this.col<StoredCandidate>('discovery_candidates').createIndex({ 'externalIds.videoId': 1 }, { sparse: true });
    await this.col<StoredCandidate>('discovery_candidates').createIndex({ updatedAt: -1 });
    await this.col<StoredEdition>('feed_editions').createIndex({ ownerId: 1, scopeKey: 1, view: 1, createdAt: -1 });
    await this.col<StoredEdition>('feed_editions').createIndex({ id: 1 }, { unique: true });
    await this.col<StoredFeedback>('feed_feedback').createIndex({ ownerId: 1, candidateId: 1, kind: 1 }, { unique: true });
    // Backfill targetLower on legacy follow rows BEFORE the unique
    // {ownerId,kind,targetLower} index: pre-fix rows lack the field and
    // would all collide on null under the unique index.
    {
      const legacy = await this.col<StoredFollow>('followed_sources')
        .find({ targetLower: { $exists: false }, target: { $exists: true } }, { projection: { _id: 1, target: 1 } })
        .limit(5000)
        .toArray();
      for (const row of legacy as Array<{ _id: unknown; target?: unknown }>) {
        if (typeof row.target !== 'string' || !row.target) continue;
        await this.col<StoredFollow>('followed_sources').updateOne({ _id: row._id }, { $set: { targetLower: row.target.toLowerCase() } });
      }
    }
    await this.col<StoredFollow>('followed_sources').createIndex({ ownerId: 1, kind: 1, targetLower: 1 }, { unique: true });
    await this.col<StoredSaved>('saved_discoveries').createIndex({ ownerId: 1, candidateId: 1 }, { unique: true });
    await this.col<StoredSaved>('saved_discoveries').createIndex({ ownerId: 1, createdAt: -1, id: -1 });
    await this.col<StoredPreferences>('feed_preferences').createIndex({ ownerId: 1 }, { unique: true });
    await this.col<StoredRun>('agent_runs').createIndex({ id: 1 }, { unique: true });
    await this.col<StoredRun>('agent_runs').createIndex({ ownerId: 1, idempotencyKey: 1 }, { unique: true, sparse: true });
    await this.col<StoredRun>('agent_runs').createIndex({ ownerId: 1, scopeKey: 1, view: 1, createdAt: -1 });
    await this.col<StoredSwarmOriginal>('swarm_originals').createIndex({ id: 1 }, { unique: true });
    await this.col<StoredSwarmOriginal>('swarm_originals').createIndex({ runId: 1 });
    await this.col<StoredArtifact>('learning_artifacts').createIndex({ id: 1 }, { unique: true });
    await this.col<StoredArtifact>('learning_artifacts').createIndex({ ownerId: 1, candidateId: 1, createdAt: -1 });
    await this.col<StoredArtifact>('learning_artifacts').createIndex({ ownerId: 1, idempotencyKey: 1 }, { unique: true, sparse: true });
    await this.col('provider_usage').createIndex({ day: 1, provider: 1 }, { unique: true });
  }

  async upsertSource(s: StoredSource) { await this.col<StoredSource>('discovery_sources').replaceOne({ id: s.id }, s, { upsert: true }); return s; }
  async listSources() { return await this.col<StoredSource>('discovery_sources').find({}, { projection: { _id: 0 } }).sort({ id: 1 }).toArray(); }
  async updateSource(id: string, patch: Partial<StoredSource>) {
    return await this.col<StoredSource>('discovery_sources').findOneAndUpdate({ id }, { $set: patch }, { returnDocument: 'after', projection: { _id: 0 } });
  }
  async listCandidatesByIds(ids: string[]) {
    if (!ids.length) return [];
    const rows = await this.col<StoredCandidate>('discovery_candidates').find({ id: { $in: ids } }, { projection: { _id: 0 } }).toArray();
    const byId = new Map<string, StoredCandidate>(rows.map((r: StoredCandidate) => [r.id, r]));
    return ids.map((id) => byId.get(id)).filter((c): c is StoredCandidate => !!c);
  }

  async upsertCandidate(c: StoredCandidate) {
    const byPid = c.providerItemId ? await this.findCandidateByProviderItem(c.provider, c.providerItemId) : null;
    const ext = externalDedupeKey(c);
    let existing = byPid || await this.findCandidateByCanonicalKey(c.canonicalKey);
    if (!existing && ext) {
      const sep = ext.indexOf(':');
      const field = ext.slice(0, sep);
      const value = ext.slice(sep + 1);
      const indexField = { doi: 'externalIds.doi', arxiv: 'externalIds.arxivId', repo: 'externalIds.repoFullName', video: 'externalIds.videoId' }[field];
      if (indexField) {
        existing = await this.col<StoredCandidate>('discovery_candidates').findOne({ [indexField]: value }, { projection: { _id: 0 } });
      } else {
        console.log('[discovery] externalIds fallback scan (capped 200)');
        const all = await this.col<StoredCandidate>('discovery_candidates').find({ externalIds: { $exists: true } }, { projection: { _id: 0 } }).limit(200).toArray();
        existing = all.find((x: StoredCandidate) => externalDedupeKey(x) === ext) || null;
      }
    }
    const stored: StoredCandidate = existing
      ? { ...c, id: existing.id, firstSeenAt: existing.firstSeenAt, externalIds: { ...existing.externalIds, ...c.externalIds } }
      : c;
    try {
      await this.col<StoredCandidate>('discovery_candidates').replaceOne({ id: stored.id }, stored, { upsert: true });
    } catch (error: any) {
      if (error?.code === 11000) {
        const winner = (c.providerItemId ? await this.findCandidateByProviderItem(c.provider, c.providerItemId) : null)
          || await this.findCandidateByCanonicalKey(c.canonicalKey);
        if (winner) return winner;
      }
      throw error;
    }
    return stored;
  }
  async getCandidate(id: string) { return await this.col<StoredCandidate>('discovery_candidates').findOne({ id }, { projection: { _id: 0 } }); }
  async findCandidateByProviderItem(provider: ProviderId, providerItemId: string) {
    return await this.col<StoredCandidate>('discovery_candidates').findOne({ provider, providerItemId }, { projection: { _id: 0 } });
  }
  async findCandidateByCanonicalKey(canonicalKey: string) {
    return await this.col<StoredCandidate>('discovery_candidates').findOne({ canonicalKey }, { projection: { _id: 0 } });
  }
  async listCandidates(filter: CandidateListFilter = {}) {
    const limit = Math.min(Math.max(filter.limit || 300, 1), 1000);
    const query: Record<string, unknown> = {};
    if (filter.providers?.length) query.provider = { $in: filter.providers };
    if (filter.goal) query.$or = [{ goal: filter.goal }, { goal: { $exists: false } }];
    return await this.col<StoredCandidate>('discovery_candidates').find(query, { projection: { _id: 0 } }).sort({ updatedAt: -1 }).limit(limit).toArray();
  }

  async saveEdition(e: StoredEdition) { await this.col<StoredEdition>('feed_editions').replaceOne({ id: e.id }, e, { upsert: true }); return e; }
  async latestEdition(ownerId: string, scopeKey: string, view: FeedView) {
    return await this.col<StoredEdition>('feed_editions').findOne({ ownerId, scopeKey, view }, { projection: { _id: 0 }, sort: { createdAt: -1 } });
  }
  async listEditions(ownerId: string, scopeKey: string, view: FeedView, limit = 20) {
    return await this.col<StoredEdition>('feed_editions').find({ ownerId, scopeKey, view }, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(limit).toArray();
  }
  async editionsSince(ownerId: string, sinceIso: string, limit = 50) {
    return await this.col<StoredEdition>('feed_editions').find({ ownerId, createdAt: { $gte: sinceIso } }, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(limit).toArray();
  }

  async saveFeedback(f: StoredFeedback) {
    const existing = await this.col<StoredFeedback>('feed_feedback').findOne({ ownerId: f.ownerId, candidateId: f.candidateId, kind: f.kind }, { projection: { _id: 0 } });
    const stored = existing ? { ...existing, reason: f.reason ?? existing.reason } : f;
    await this.col<StoredFeedback>('feed_feedback').replaceOne({ ownerId: f.ownerId, candidateId: f.candidateId, kind: f.kind }, stored, { upsert: true });
    return stored;
  }
  async listFeedback(ownerId: string, limit = 1000) {
    const cap = Math.min(Math.max(limit || 1000, 1), 5000);
    return await this.col<StoredFeedback>('feed_feedback').find({ ownerId }, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(cap).toArray();
  }
  async listFeedbackForWarmFilter(ownerId: string) {
    return await this.col<StoredFeedback>('feed_feedback')
      .find({ ownerId, kind: { $in: ['hidden', 'reported'] } }, { projection: { _id: 0, candidateId: 1 } }).toArray();
  }
  async listSeenCandidateIds(ownerId: string, candidateIds: string[]) {
    if (!candidateIds.length) return new Set<string>();
    const rows = await this.col<StoredFeedback>('feed_feedback')
      .find({ ownerId, kind: 'seen', candidateId: { $in: candidateIds } }, { projection: { _id: 0, candidateId: 1 } }).toArray();
    return new Set<string>(rows.map((r: StoredFeedback) => r.candidateId));
  }

  async saveFollow(f: StoredFollow) {
    const normalized: StoredFollow = { ...f, targetLower: f.targetLower || f.target.toLowerCase() };
    const existing = await this.findFollowByTarget(f.ownerId, f.kind, f.target);
    const stored = existing || normalized;
    try {
      await this.col<StoredFollow>('followed_sources').replaceOne({ id: stored.id }, stored, { upsert: true });
    } catch (error: any) {
      if (error?.code === 11000) {
        const winner = await this.findFollowByTarget(f.ownerId, f.kind, f.target);
        if (winner) return winner;
      }
      throw error;
    }
    return stored;
  }
  async listFollows(ownerId: string) { return await this.col<StoredFollow>('followed_sources').find({ ownerId }, { projection: { _id: 0 } }).sort({ createdAt: 1 }).toArray(); }
  async deleteFollow(ownerId: string, id: string) {
    const res = await this.col<StoredFollow>('followed_sources').deleteOne({ ownerId, id });
    return res.deletedCount > 0;
  }
  async findFollowByTarget(ownerId: string, kind: FollowKind, target: string) {
    const byLower = await this.col<StoredFollow>('followed_sources').findOne({ ownerId, kind, targetLower: target.toLowerCase() }, { projection: { _id: 0 } });
    if (byLower) return byLower;
    const all = await this.col<StoredFollow>('followed_sources').find({ ownerId, kind }, { projection: { _id: 0 } }).toArray();
    return all.find((f: StoredFollow) => (f.targetLower || f.target.toLowerCase()) === target.toLowerCase()) || null;
  }

  async saveSaved(s: StoredSaved) {
    const existing = await this.getSaved(s.ownerId, s.candidateId);
    const stored = existing || s;
    try {
      await this.col<StoredSaved>('saved_discoveries').replaceOne({ id: stored.id }, stored, { upsert: true });
    } catch (error: any) {
      if (error?.code === 11000) {
        const winner = await this.getSaved(s.ownerId, s.candidateId);
        if (winner) return winner;
      }
      throw error;
    }
    return stored;
  }
  async getSaved(ownerId: string, candidateId: string) {
    return await this.col<StoredSaved>('saved_discoveries').findOne({ ownerId, candidateId }, { projection: { _id: 0 } });
  }
  async deleteSaved(ownerId: string, idOrCandidateId: string) {
    const res = await this.col<StoredSaved>('saved_discoveries').deleteOne({ ownerId, $or: [{ id: idOrCandidateId }, { candidateId: idOrCandidateId }] });
    return res.deletedCount > 0;
  }
  async listSaved(ownerId: string, opts: { limit?: number; cursor?: { createdAt: string; id: string } | null } = {}) {
    const limit = Math.min(Math.max(opts.limit || 30, 1), 100);
    const query: Record<string, unknown> = { ownerId };
    if (opts.cursor) query.$or = [{ createdAt: { $lt: opts.cursor.createdAt } }, { createdAt: opts.cursor.createdAt, id: { $lt: opts.cursor.id } }];
    const items = await this.col<StoredSaved>('saved_discoveries').find(query, { projection: { _id: 0 } }).sort({ createdAt: -1, id: -1 }).limit(limit + 1).toArray();
    const nextCursor = items.length > limit ? { createdAt: items[limit - 1].createdAt, id: items[limit - 1].id } : null;
    return { items: items.slice(0, limit), nextCursor };
  }

  async getPreferences(ownerId: string) { return await this.col<StoredPreferences>('feed_preferences').findOne({ ownerId }, { projection: { _id: 0 } }); }
  async savePreferences(p: StoredPreferences) { await this.col<StoredPreferences>('feed_preferences').replaceOne({ ownerId: p.ownerId }, p, { upsert: true }); return p; }

  async createRun(r: StoredRun) {
    try {
      await this.col<StoredRun>('agent_runs').replaceOne({ id: r.id }, r, { upsert: true });
      return r;
    } catch (error: any) {
      // Unique {ownerId,idempotencyKey} index: a concurrent same-key create
      // on another instance lost the race — return the winning run.
      if (error?.code === 11000 && r.idempotencyKey) {
        const existing = await this.findRunByIdempotency(r.ownerId, r.idempotencyKey);
        if (existing) return existing;
      }
      throw error;
    }
  }
  async getRun(id: string) { return await this.col<StoredRun>('agent_runs').findOne({ id }, { projection: { _id: 0 } }); }
  async findRunByIdempotency(ownerId: string, key: string) {
    return await this.col<StoredRun>('agent_runs').findOne({ ownerId, idempotencyKey: key }, { projection: { _id: 0 } });
  }
  async findActiveRun(ownerId: string, scopeKey: string, view: FeedView) {
    return await this.col<StoredRun>('agent_runs').findOne({ ownerId, scopeKey, view, status: { $in: ['queued', 'running'] } }, { projection: { _id: 0 }, sort: { createdAt: -1 } });
  }
  async latestRun(ownerId: string, scopeKey: string, view: FeedView) {
    return await this.col<StoredRun>('agent_runs').findOne({ ownerId, scopeKey, view }, { projection: { _id: 0 }, sort: { createdAt: -1 } });
  }
  async updateRun(id: string, patch: Partial<StoredRun>, fencingToken?: number, bumpFencingToken?: boolean) {
    const filter: Record<string, unknown> = { id };
    if (fencingToken !== undefined) filter.fencingToken = fencingToken;
    const update: Record<string, unknown> = { $set: patch };
    if (bumpFencingToken) update.$inc = { fencingToken: 1 };
    return await this.col<StoredRun>('agent_runs').findOneAndUpdate(filter, update, { returnDocument: 'after', projection: { _id: 0 } });
  }
  async claimRun(id: string, leaseOwner: string, leaseExpiresAtIso: string, nowIso: string) {
    const current = await this.getRun(id);
    if (!current) return null;
    const claimable = current.status === 'queued'
      || (current.status === 'running' && current.leaseExpiresAt !== undefined && current.leaseExpiresAt <= nowIso);
    if (!claimable) return null;
    if (current.attempt >= MAX_ATTEMPTS) {
      await this.col<StoredRun>('agent_runs').findOneAndUpdate(
        { id, fencingToken: current.fencingToken },
        { $set: { status: 'failed', errorCode: 'attempts_exceeded', retryable: false, updatedAt: nowIso }, $inc: { fencingToken: 1 } },
        { returnDocument: 'after', projection: { _id: 0 } },
      );
      return null;
    }
    return await this.col<StoredRun>('agent_runs').findOneAndUpdate(
      { id, fencingToken: current.fencingToken },
      { $set: { status: 'running', leaseOwner, leaseExpiresAt: leaseExpiresAtIso, updatedAt: nowIso }, $inc: { fencingToken: 1, attempt: 1 } },
      { returnDocument: 'after', projection: { _id: 0 } },
    );
  }
  async completeRunWithEdition(runId: string, fencingToken: number, edition: StoredEdition, coverage: Record<string, CoverageStatus>, coverageDetail?: StoredRun['providerCoverageDetail']) {
    const completed = await this.col<StoredRun>('agent_runs').findOneAndUpdate(
      { id: runId, fencingToken, status: 'running' },
      { $set: { status: 'completed', providerCoverage: coverage, ...(coverageDetail ? { providerCoverageDetail: coverageDetail } : {}), editionId: edition.id, updatedAt: edition.createdAt } },
      { returnDocument: 'after', projection: { _id: 0 } },
    );
    if (!completed) return false;
    await this.col<StoredEdition>('feed_editions').replaceOne({ id: edition.id }, edition, { upsert: true });
    return true;
  }
  async saveOriginalFenced(runId: string, fencingToken: number, original: StoredSwarmOriginal) {
    const run = await this.col<StoredRun>('agent_runs').findOne({ id: runId, fencingToken, status: 'running' }, { projection: { _id: 0 } });
    if (!run) return null;
    await this.col<StoredSwarmOriginal>('swarm_originals').replaceOne({ id: original.id }, original, { upsert: true });
    return original;
  }
  async listActiveRuns(ownerId: string) {
    return await this.col<StoredRun>('agent_runs').find({ ownerId, status: { $in: ['queued', 'running'] } }, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray();
  }
  async listStaleJobs(cutoffIso: string, limit = 10) {
    return await this.col<StoredRun>('agent_runs')
      .find({ status: { $in: ['queued', 'running'] }, leaseExpiresAt: { $lte: cutoffIso } }, { projection: { _id: 0 } })
      .sort({ leaseExpiresAt: 1 }).limit(limit).toArray();
  }
  async listRunsByOwner(ownerId: string, limit = 100) {
    return await this.col<StoredRun>('agent_runs').find({ ownerId }, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(Math.min(Math.max(limit, 1), 1000)).toArray();
  }
  async getProviderUsage(provider: string, day: string) {
    const row = await this.col('provider_usage').findOne({ day, provider }, { projection: { _id: 0 } });
    return Number(row?.count || 0);
  }
  async incrementProviderUsage(provider: string, day: string, n = 1) {
    const row = await this.col('provider_usage').findOneAndUpdate(
      { day, provider },
      { $inc: { count: n }, $setOnInsert: { day, provider } },
      { upsert: true, returnDocument: 'after', projection: { _id: 0 } },
    );
    return Number(row?.count || 0);
  }
  async findArtifactByIdempotency(ownerId: string, key: string) {
    return await this.col<StoredArtifact>('learning_artifacts').findOne({ ownerId, idempotencyKey: key }, { projection: { _id: 0 } });
  }
  async findArtifactForCandidate(ownerId: string, candidateId: string, sinceIso: string, statuses?: Array<StoredArtifact['status']>) {
    return await this.col<StoredArtifact>('learning_artifacts').findOne(
      { ownerId, candidateId, createdAt: { $gte: sinceIso }, status: { $in: statuses?.length ? statuses : ['ready', 'needs_attention'] } },
      { projection: { _id: 0 }, sort: { createdAt: -1 } },
    );
  }
  async deleteByOwner(ownerId: string, collections: string[]) {
    const map: Record<string, string> = {
      feedback: 'feed_feedback', editions: 'feed_editions', runs: 'agent_runs',
      artifacts: 'learning_artifacts', saved: 'saved_discoveries', follows: 'followed_sources', preferences: 'feed_preferences',
      originals: 'swarm_originals',
    };
    const counts: Record<string, number> = {};
    for (const name of collections) {
      const colName = map[name];
      if (!colName) continue;
      const res = await this.col(colName).deleteMany({ ownerId });
      counts[name] = res.deletedCount || 0;
    }
    return counts;
  }
  async pruneExpired(nowIso: string) {
    const nowMs = Date.parse(nowIso);
    const day = 86_400_000;
    const counts: Record<string, number> = {};
    const cutoff30 = new Date(nowMs - 30 * day).toISOString();
    // Editions >30d except latest per owner+scope+view (projected scan only).
    const metas = await this.col<StoredEdition>('feed_editions').find({}, { projection: { _id: 0, id: 1, ownerId: 1, scopeKey: 1, view: 1, createdAt: 1 } }).toArray();
    const latest = new Map<string, string>();
    for (const e of metas as StoredEdition[]) {
      const k = `${e.ownerId}|${e.scopeKey}|${e.view}`;
      const curId = latest.get(k);
      const cur = metas.find((m: StoredEdition) => m.id === curId) as StoredEdition | undefined;
      if (!cur || e.createdAt > cur.createdAt) latest.set(k, e.id);
    }
    const keepIds = new Set(latest.values());
    const delIds = (metas as StoredEdition[]).filter((e) => e.createdAt < cutoff30 && !keepIds.has(e.id)).map((e) => e.id);
    if (delIds.length) await this.col<StoredEdition>('feed_editions').deleteMany({ id: { $in: delIds } });
    counts.editions = delIds.length;
    const rRes = await this.col<StoredRun>('agent_runs').deleteMany({ createdAt: { $lt: cutoff30 }, status: { $in: ['completed', 'failed', 'cancelled'] } });
    counts.runs = rRes.deletedCount || 0;
    const aRes = await this.col<StoredArtifact>('learning_artifacts').deleteMany({ createdAt: { $lt: new Date(nowMs - 90 * day).toISOString() } });
    counts.artifacts = aRes.deletedCount || 0;
    const fRes = await this.col<StoredFeedback>('feed_feedback').deleteMany({ createdAt: { $lt: new Date(nowMs - 180 * day).toISOString() } });
    counts.feedback = fRes.deletedCount || 0;
    const oRes = await this.col<StoredSwarmOriginal>('swarm_originals').deleteMany({ createdAt: { $lt: new Date(nowMs - 90 * day).toISOString() } });
    counts.originals = oRes.deletedCount || 0;
    return counts;
  }
  async saveOriginal(o: StoredSwarmOriginal) { await this.col<StoredSwarmOriginal>('swarm_originals').replaceOne({ id: o.id }, o, { upsert: true }); return o; }
  async getOriginal(id: string) { return await this.col<StoredSwarmOriginal>('swarm_originals').findOne({ id }, { projection: { _id: 0 } }); }
  async saveArtifact(a: StoredArtifact) {
    try {
      await this.col<StoredArtifact>('learning_artifacts').replaceOne({ id: a.id }, a, { upsert: true });
    } catch (error: any) {
      if (error?.code === 11000 && a.idempotencyKey) {
        const winner = await this.findArtifactByIdempotency(a.ownerId, a.idempotencyKey);
        if (winner) return winner;
      }
      throw error;
    }
    return a;
  }
  async getArtifact(ownerId: string, id: string) { return await this.col<StoredArtifact>('learning_artifacts').findOne({ ownerId, id }, { projection: { _id: 0 } }); }
  async listArtifactsByOwner(ownerId: string) { return await this.col<StoredArtifact>('learning_artifacts').find({ ownerId }, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray(); }
  async deleteArtifact(ownerId: string, id: string) {
    const res = await this.col<StoredArtifact>('learning_artifacts').deleteOne({ ownerId, id });
    return res.deletedCount > 0;
  }
}
