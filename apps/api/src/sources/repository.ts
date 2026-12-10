/**
 * Sources repository: Mongo + Memory pair mirroring discovery patterns.
 * Collections: sources, source_versions, source_sections, source_chunks,
 * import_jobs, learning_attempts, and the SHARED learning_artifacts
 * collection (Part I rows live there too — additive fields only, never a
 * second artifacts store). In-process Memory artifacts delegate to the
 * discovery repository when wired, so both surfaces share one store;
 * Mongo hits the same collection directly via getDatabase().
 */
import type { Db } from 'mongodb';
import type { StoredArtifact } from '../discovery/schemas.js';
import type { DiscoveryRepository } from '../discovery/repository.js';
import { MAX_ATTEMPTS } from './schemas.js';
import { safeCreateIndex } from '../store.js';
import type {
  StoredChunk, StoredLearningAttempt, StoredSection, StoredSource, StoredSourceJob, StoredSourceVersion,
} from './schemas.js';

export type ArtifactDelegate = Pick<DiscoveryRepository, 'saveArtifact' | 'getArtifact' | 'findArtifactByIdempotency' | 'listArtifactsByOwner' | 'deleteArtifact'>;

export interface SourcesRepository {
  init(): Promise<void>;
  createSource(source: StoredSource): Promise<StoredSource>;
  getSource(id: string): Promise<StoredSource | null>;
  getOwnedSource(ownerId: string, id: string): Promise<StoredSource | null>;
  findSourceByIdentity(ownerId: string, identityKey: string): Promise<StoredSource | null>;
  findSourceByVersionHash(ownerId: string, contentHash: string): Promise<StoredSource | null>;
  updateSource(id: string, patch: Partial<StoredSource>): Promise<StoredSource | null>;
  hardDeleteSource(id: string): Promise<boolean>;
  listSources(ownerId: string, opts?: { limit?: number; cursor?: { createdAt: string; id: string } | null }): Promise<{ items: StoredSource[]; nextCursor: { createdAt: string; id: string } | null }>;
  createVersion(version: StoredSourceVersion): Promise<StoredSourceVersion>;
  /** Item 5a: total stored bytes across the owner's versions (quota check). */
  sumOwnerBytes(ownerId: string): Promise<number>;
  updateVersion(id: string, patch: Partial<StoredSourceVersion>): Promise<StoredSourceVersion | null>;
  getVersion(id: string): Promise<StoredSourceVersion | null>;
  listVersions(sourceId: string): Promise<StoredSourceVersion[]>;
  saveSections(sections: StoredSection[]): Promise<StoredSection[]>;
  listSections(versionId: string, opts?: { limit?: number; cursorIndex?: number | null }): Promise<{ items: StoredSection[]; nextCursorIndex: number | null; total: number }>;
  countSections(versionId: string): Promise<number>;
  saveChunks(chunks: StoredChunk[]): Promise<StoredChunk[]>;
  listChunks(ownerId: string, sourceId: string, versionId: string): Promise<StoredChunk[]>;
  createJob(job: StoredSourceJob): Promise<StoredSourceJob>;
  getJob(id: string): Promise<StoredSourceJob | null>;
  findJobByIdempotency(ownerId: string, key: string): Promise<StoredSourceJob | null>;
  updateJob(id: string, patch: Partial<StoredSourceJob>, fencingToken?: number, bumpFencingToken?: boolean): Promise<StoredSourceJob | null>;
  claimJob(id: string, leaseOwner: string, leaseExpiresAtIso: string, nowIso: string): Promise<StoredSourceJob | null>;
  listActiveJobs(ownerId: string): Promise<StoredSourceJob[]>;
  /** All owners' active jobs whose lease expired at/before cutoff (sweeper). */
  listStaleJobs(cutoffIso: string, limit?: number): Promise<StoredSourceJob[]>;
  latestJobsForSource(sourceId: string, limit?: number): Promise<StoredSourceJob[]>;
  saveArtifact(artifact: StoredArtifact): Promise<StoredArtifact>;
  getArtifact(ownerId: string, id: string): Promise<StoredArtifact | null>;
  findArtifactByIdempotency(ownerId: string, key: string): Promise<StoredArtifact | null>;
  findDedupeArtifact(ownerId: string, paramsHash: string, sinceIso: string, statuses: Array<StoredArtifact['status']>): Promise<StoredArtifact | null>;
  listArtifactsBySource(ownerId: string, sourceId: string): Promise<StoredArtifact[]>;
  listArtifactsByOwner(ownerId: string): Promise<StoredArtifact[]>;
  saveAttempt(attempt: StoredLearningAttempt): Promise<StoredLearningAttempt>;
  listAttempts(ownerId: string, artifactId: string): Promise<StoredLearningAttempt[]>;
  getProviderUsage(provider: string, day: string): Promise<number>;
  incrementProviderUsage(provider: string, day: string, n?: number): Promise<number>;
  deleteSourceCascade(sourceId: string): Promise<{ versions: number; sections: number; chunks: number; jobs: number }>;
  deleteArtifactsBySource(ownerId: string, sourceId: string): Promise<number>;
  deleteAttemptsByArtifacts(ownerId: string, artifactIds: string[]): Promise<number>;
  countBySource(sourceId: string): Promise<{ versions: number; sections: number; chunks: number; artifacts: number; attempts: number; jobs: number }>;
  deleteByOwner(ownerId: string): Promise<Record<string, number>>;
}

function sortDesc(a: { createdAt: string }, b: { createdAt: string }) {
  return b.createdAt.localeCompare(a.createdAt);
}

// ------------------------------------------------------------------- memory

export class MemorySourcesRepository implements SourcesRepository {
  private sources = new Map<string, StoredSource>();
  private versions = new Map<string, StoredSourceVersion>();
  private sections = new Map<string, StoredSection>();
  private chunks = new Map<string, StoredChunk>();
  private jobs = new Map<string, StoredSourceJob>();
  private ownArtifacts = new Map<string, StoredArtifact>();
  private attempts = new Map<string, StoredLearningAttempt>();
  private providerUsage = new Map<string, number>();

  constructor(private artifactDelegate?: ArtifactDelegate) {}

  setArtifactDelegate(delegate: ArtifactDelegate): void { this.artifactDelegate = delegate; }

  async init() { /* no-op */ }

  private artifactsMap(): Map<string, StoredArtifact> { return this.ownArtifacts; }

  async createSource(s: StoredSource) {
    if (s.status !== 'deleted') {
      const existing = [...this.sources.values()].find((x) => x.ownerId === s.ownerId && x.identityKey === s.identityKey && x.status !== 'deleted');
      if (existing) return existing;
    }
    this.sources.set(s.id, s);
    return s;
  }
  async getSource(id: string) { return this.sources.get(id) || null; }
  async getOwnedSource(ownerId: string, id: string) {
    const s = this.sources.get(id);
    return s && s.ownerId === ownerId ? s : null;
  }
  async findSourceByIdentity(ownerId: string, identityKey: string) {
    return [...this.sources.values()].find((x) => x.ownerId === ownerId && x.identityKey === identityKey && x.status !== 'deleted') || null;
  }
  async findSourceByVersionHash(ownerId: string, contentHash: string) {
    const v = [...this.versions.values()].find((x) => x.ownerId === ownerId && x.contentHash === contentHash);
    if (!v) return null;
    const s = this.sources.get(v.sourceId);
    return s && s.status !== 'deleted' ? s : null;
  }
  async updateSource(id: string, patch: Partial<StoredSource>) {
    const cur = this.sources.get(id);
    if (!cur) return null;
    const next = { ...cur, ...patch, id: cur.id };
    this.sources.set(id, next);
    return next;
  }
  async hardDeleteSource(id: string) { return this.sources.delete(id); }
  async listSources(ownerId: string, opts: { limit?: number; cursor?: { createdAt: string; id: string } | null } = {}) {
    const limit = Math.min(Math.max(opts.limit || 30, 1), 100);
    let items = [...this.sources.values()]
      .filter((s) => s.ownerId === ownerId && s.status !== 'deleted')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
    if (opts.cursor) {
      const { createdAt, id } = opts.cursor;
      items = items.filter((x) => x.createdAt < createdAt || (x.createdAt === createdAt && x.id < id));
    }
    const page = items.slice(0, limit + 1);
    const nextCursor = page.length > limit ? { createdAt: page[limit - 1].createdAt, id: page[limit - 1].id } : null;
    return { items: page.slice(0, limit), nextCursor };
  }

  async createVersion(v: StoredSourceVersion) {
    const versions = [...this.versions.values()].filter((x) => x.sourceId === v.sourceId);
    const existing = versions.find((x) => x.contentHash === v.contentHash);
    if (existing) return existing;
    this.versions.set(v.id, v);
    return v;
  }
  async updateVersion(id: string, patch: Partial<StoredSourceVersion>) {
    const cur = this.versions.get(id);
    if (!cur) return null;
    const next = { ...cur, ...patch, id: cur.id };
    this.versions.set(id, next);
    return next;
  }
  async getVersion(id: string) { return this.versions.get(id) || null; }
  async listVersions(sourceId: string) {
    return [...this.versions.values()].filter((v) => v.sourceId === sourceId).sort((a, b) => a.versionNumber - b.versionNumber);
  }
  async sumOwnerBytes(ownerId: string) {
    let total = 0;
    for (const v of this.versions.values()) if (v.ownerId === ownerId) total += Number(v.sizeBytes) || 0;
    return total;
  }

  async saveSections(sections: StoredSection[]) {
    if (sections.length) {
      const vid = sections[0].versionId;
      for (const [id, s] of [...this.sections.entries()]) if (s.versionId === vid) this.sections.delete(id);
    }
    for (const s of sections) this.sections.set(s.id, s);
    return sections;
  }
  async listSections(versionId: string, opts: { limit?: number; cursorIndex?: number | null } = {}) {
    const limit = Math.min(Math.max(opts.limit || 50, 1), 200);
    const all = [...this.sections.values()].filter((s) => s.versionId === versionId).sort((a, b) => a.index - b.index);
    const after = opts.cursorIndex === null || opts.cursorIndex === undefined ? all : all.filter((s) => s.index > (opts.cursorIndex as number));
    const page = after.slice(0, limit + 1);
    return { items: page.slice(0, limit), nextCursorIndex: page.length > limit ? page[limit - 1].index : null, total: all.length };
  }
  async countSections(versionId: string) { return [...this.sections.values()].filter((s) => s.versionId === versionId).length; }

  async saveChunks(chunks: StoredChunk[]) {
    if (chunks.length) {
      const vid = chunks[0].versionId;
      for (const [id, c] of [...this.chunks.entries()]) if (c.versionId === vid) this.chunks.delete(id);
    }
    for (const c of chunks) this.chunks.set(c.id, c);
    return chunks;
  }
  async listChunks(ownerId: string, sourceId: string, versionId: string) {
    return [...this.chunks.values()]
      .filter((c) => c.ownerId === ownerId && c.sourceId === sourceId && c.versionId === versionId)
      .sort((a, b) => a.index - b.index);
  }

  async createJob(j: StoredSourceJob) {
    if (j.idempotencyKey) {
      const existing = [...this.jobs.values()].find((x) => x.ownerId === j.ownerId && x.idempotencyKey === j.idempotencyKey);
      if (existing) return existing;
    }
    this.jobs.set(j.id, j);
    return j;
  }
  async getJob(id: string) { return this.jobs.get(id) || null; }
  async findJobByIdempotency(ownerId: string, key: string) {
    return [...this.jobs.values()].find((x) => x.ownerId === ownerId && x.idempotencyKey === key) || null;
  }
  async updateJob(id: string, patch: Partial<StoredSourceJob>, fencingToken?: number, bumpFencingToken?: boolean) {
    const cur = this.jobs.get(id);
    if (!cur) return null;
    if (fencingToken !== undefined && cur.fencingToken !== fencingToken) return null;
    const next = { ...cur, ...patch, fencingToken: bumpFencingToken ? cur.fencingToken + 1 : (patch.fencingToken ?? cur.fencingToken) };
    this.jobs.set(id, next);
    return next;
  }
  async claimJob(id: string, leaseOwner: string, leaseExpiresAtIso: string, nowIso: string) {
    const cur = this.jobs.get(id);
    if (!cur) return null;
    const claimable = cur.status === 'queued'
      || (cur.status === 'running' && cur.leaseExpiresAt !== undefined && cur.leaseExpiresAt <= nowIso);
    if (!claimable) return null;
    if (cur.attempt >= MAX_ATTEMPTS) {
      this.jobs.set(id, { ...cur, status: 'failed', errorCode: 'attempts_exceeded', retryable: false, fencingToken: cur.fencingToken + 1, updatedAt: nowIso });
      return null;
    }
    const next: StoredSourceJob = { ...cur, status: 'running', leaseOwner, leaseExpiresAt: leaseExpiresAtIso, fencingToken: cur.fencingToken + 1, attempt: cur.attempt + 1, updatedAt: nowIso };
    this.jobs.set(id, next);
    return next;
  }
  async listActiveJobs(ownerId: string) {
    return [...this.jobs.values()].filter((j) => j.ownerId === ownerId && (j.status === 'queued' || j.status === 'running')).sort(sortDesc);
  }
  async listStaleJobs(cutoffIso: string, limit = 10) {
    return [...this.jobs.values()]
      .filter((j) => (j.status === 'queued' || j.status === 'running') && j.leaseExpiresAt !== undefined && j.leaseExpiresAt <= cutoffIso)
      .sort((a, b) => String(a.leaseExpiresAt).localeCompare(String(b.leaseExpiresAt)))
      .slice(0, limit);
  }
  async latestJobsForSource(sourceId: string, limit = 10) {
    return [...this.jobs.values()].filter((j) => j.sourceId === sourceId).sort(sortDesc).slice(0, limit);
  }

  async saveArtifact(a: StoredArtifact) {
    if (this.artifactDelegate) return this.artifactDelegate.saveArtifact(a);
    if (a.idempotencyKey) {
      const existing = [...this.artifactsMap().values()].find((x) => x.ownerId === a.ownerId && x.idempotencyKey === a.idempotencyKey);
      if (existing) return existing;
    }
    this.artifactsMap().set(a.id, a);
    return a;
  }
  async getArtifact(ownerId: string, id: string) {
    if (this.artifactDelegate) return this.artifactDelegate.getArtifact(ownerId, id);
    const a = this.artifactsMap().get(id);
    return a && a.ownerId === ownerId ? a : null;
  }
  async findArtifactByIdempotency(ownerId: string, key: string) {
    if (this.artifactDelegate) return this.artifactDelegate.findArtifactByIdempotency(ownerId, key);
    return [...this.artifactsMap().values()].find((x) => x.ownerId === ownerId && x.idempotencyKey === key) || null;
  }
  private async allArtifacts(ownerId: string): Promise<StoredArtifact[]> {
    if (this.artifactDelegate) return this.artifactDelegate.listArtifactsByOwner(ownerId);
    return [...this.artifactsMap().values()].filter((x) => x.ownerId === ownerId);
  }
  async findDedupeArtifact(ownerId: string, paramsHash: string, sinceIso: string, statuses: Array<StoredArtifact['status']>) {
    const all = await this.allArtifacts(ownerId);
    return all.filter((a) => a.paramsHash === paramsHash && a.createdAt >= sinceIso && statuses.includes(a.status)).sort(sortDesc)[0] || null;
  }
  async listArtifactsBySource(ownerId: string, sourceId: string) {
    const all = await this.allArtifacts(ownerId);
    return all.filter((a) => a.sourceId === sourceId || (a.sourceIds || []).includes(sourceId)).sort(sortDesc);
  }
  async listArtifactsByOwner(ownerId: string) { return this.allArtifacts(ownerId); }

  async saveAttempt(at: StoredLearningAttempt) { this.attempts.set(at.id, at); return at; }
  async listAttempts(ownerId: string, artifactId: string) {
    return [...this.attempts.values()].filter((a) => a.ownerId === ownerId && a.artifactId === artifactId).sort(sortDesc);
  }
  async getProviderUsage(provider: string, day: string) { return this.providerUsage.get(`${day}:${provider}`) || 0; }
  async incrementProviderUsage(provider: string, day: string, n = 1) {
    const key = `${day}:${provider}`;
    const next = (this.providerUsage.get(key) || 0) + n;
    this.providerUsage.set(key, next);
    return next;
  }

  async deleteSourceCascade(sourceId: string) {
    const versionIds = new Set([...this.versions.values()].filter((v) => v.sourceId === sourceId).map((v) => v.id));
    let sections = 0; let chunks = 0; let jobs = 0;
    for (const [id, s] of [...this.sections.entries()]) if (versionIds.has(s.versionId)) { this.sections.delete(id); sections += 1; }
    for (const [id, c] of [...this.chunks.entries()]) if (versionIds.has(c.versionId)) { this.chunks.delete(id); chunks += 1; }
    for (const [id, j] of [...this.jobs.entries()]) if (j.sourceId === sourceId) { this.jobs.delete(id); jobs += 1; }
    const versions = versionIds.size;
    for (const id of versionIds) this.versions.delete(id);
    return { versions, sections, chunks, jobs };
  }
  async deleteArtifactsBySource(ownerId: string, sourceId: string): Promise<number> {
    const mine = (await this.listArtifactsBySource(ownerId, sourceId));
    let n = 0;
    for (const a of mine) {
      if (this.artifactDelegate) { if (await this.artifactDelegate.deleteArtifact(ownerId, a.id)) n += 1; }
      else if (this.artifactsMap().delete(a.id)) n += 1;
    }
    return n;
  }
  async deleteAttemptsByArtifacts(ownerId: string, artifactIds: string[]): Promise<number> {
    const set = new Set(artifactIds);
    let n = 0;
    for (const [id, a] of [...this.attempts.entries()]) if (a.ownerId === ownerId && set.has(a.artifactId)) { this.attempts.delete(id); n += 1; }
    return n;
  }
  async countBySource(sourceId: string) {
    const versionIds = new Set([...this.versions.values()].filter((v) => v.sourceId === sourceId).map((v) => v.id));
    const source = this.sources.get(sourceId);
    const arts = source ? await this.listArtifactsBySource(source.ownerId, sourceId) : [];
    const artIds = new Set(arts.map((a) => a.id));
    return {
      versions: versionIds.size,
      sections: [...this.sections.values()].filter((s) => versionIds.has(s.versionId)).length,
      chunks: [...this.chunks.values()].filter((c) => versionIds.has(c.versionId)).length,
      artifacts: arts.length,
      attempts: [...this.attempts.values()].filter((a) => artIds.has(a.artifactId)).length,
      jobs: [...this.jobs.values()].filter((j) => j.sourceId === sourceId).length,
    };
  }
  async deleteByOwner(ownerId: string) {
    const counts: Record<string, number> = {};
    const srcs = [...this.sources.values()].filter((s) => s.ownerId === ownerId);
    let arts = 0;
    for (const s of srcs) {
      const c = await this.deleteSourceCascade(s.id);
      counts.versions = (counts.versions || 0) + c.versions;
      counts.sections = (counts.sections || 0) + c.sections;
      counts.chunks = (counts.chunks || 0) + c.chunks;
      counts.jobs = (counts.jobs || 0) + c.jobs;
      const before = (await this.listArtifactsBySource(ownerId, s.id)).length;
      arts += before;
      await this.deleteArtifactsBySource(ownerId, s.id);
      this.sources.delete(s.id);
    }
    for (const [id, a] of [...this.attempts.entries()]) if (a.ownerId === ownerId) { this.attempts.delete(id); counts.attempts = (counts.attempts || 0) + 1; }
    counts.sources = srcs.length;
    counts.artifacts = arts;
    return counts;
  }
}

// --------------------------------------------------------------------- mongo

export class MongoSourcesRepository implements SourcesRepository {
  constructor(private db: Db) {}

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private col(name: string): any { return this.db.collection(name); }
  /** C2: tolerant createIndex — logs `index_failed` and init continues. */
  private async idx(name: string, keys: Record<string, unknown>, options?: Record<string, unknown>): Promise<void> {
    await safeCreateIndex(this.col(name), keys, options, name);
  }

  async init() {
    await this.idx('sources', { id: 1 }, { unique: true });
    // Unique among live sources; tombstones keep identityKey for dedupe semantics.
    await this.idx('sources', 
      { ownerId: 1, identityKey: 1 },
      { unique: true, partialFilterExpression: { status: { $ne: 'deleted' } } },
    );
    await this.idx('sources', { ownerId: 1, createdAt: -1, id: -1 });
    await this.idx('source_versions', { id: 1 }, { unique: true });
    await this.idx('source_versions', { sourceId: 1, versionNumber: 1 });
    await this.idx('source_versions', { sourceId: 1, contentHash: 1 }, { unique: true, sparse: true });
    await this.idx('source_versions', { ownerId: 1, contentHash: 1 }, { sparse: true });
    await this.idx('source_versions', { ownerId: 1, sizeBytes: 1 });
    await this.idx('source_sections', { id: 1 }, { unique: true });
    await this.idx('source_sections', { versionId: 1, index: 1 });
    await this.idx('source_chunks', { id: 1 }, { unique: true });
    await this.idx('source_chunks', { sourceId: 1, versionId: 1, index: 1 });
    await this.idx('source_chunks', { ownerId: 1, versionId: 1 });
    await this.idx('import_jobs', { id: 1 }, { unique: true });
    await this.idx('import_jobs', { ownerId: 1, idempotencyKey: 1 }, { unique: true, sparse: true });
    await this.idx('import_jobs', { ownerId: 1, status: 1 });
    await this.idx('import_jobs', { sourceId: 1, createdAt: -1 });
    await this.idx('learning_attempts', { id: 1 }, { unique: true });
    await this.idx('learning_attempts', { ownerId: 1, artifactId: 1, createdAt: -1 });
    await this.idx('learning_artifacts', { ownerId: 1, sourceId: 1, createdAt: -1 }, { sparse: true });
    await this.idx('learning_artifacts', { paramsHash: 1 }, { sparse: true });
    await this.idx('provider_usage', { day: 1, provider: 1 }, { unique: true });
  }

  async createSource(s: StoredSource) {
    try {
      const r = await this.col('sources').findOneAndUpdate(
        { id: s.id },
        { $set: s },
        { upsert: true, returnDocument: 'after', projection: { _id: 0 } },
      );
      return r as StoredSource;
    } catch (error: any) {
      if (error?.code === 11000 && s.status !== 'deleted') {
        const winner = await this.findSourceByIdentity(s.ownerId, s.identityKey);
        if (winner) return winner;
      }
      throw error;
    }
  }
  async getSource(id: string) { return await this.col('sources').findOne({ id }, { projection: { _id: 0 } }); }
  async getOwnedSource(ownerId: string, id: string) { return await this.col('sources').findOne({ ownerId, id }, { projection: { _id: 0 } }); }
  async findSourceByIdentity(ownerId: string, identityKey: string) {
    return await this.col('sources').findOne({ ownerId, identityKey, status: { $ne: 'deleted' } }, { projection: { _id: 0 } });
  }
  async findSourceByVersionHash(ownerId: string, contentHash: string) {
    const v = await this.col('source_versions').findOne({ ownerId, contentHash }, { projection: { _id: 0 } });
    if (!v) return null;
    const s = await this.getSource(v.sourceId);
    return s && s.status !== 'deleted' ? s : null;
  }
  async updateSource(id: string, patch: Partial<StoredSource>) {
    return await this.col('sources').findOneAndUpdate({ id }, { $set: patch }, { returnDocument: 'after', projection: { _id: 0 } });
  }
  async hardDeleteSource(id: string) {
    const res = await this.col('sources').deleteOne({ id });
    return res.deletedCount > 0;
  }
  async listSources(ownerId: string, opts: { limit?: number; cursor?: { createdAt: string; id: string } | null } = {}) {
    const limit = Math.min(Math.max(opts.limit || 30, 1), 100);
    const query: Record<string, unknown> = { ownerId, status: { $ne: 'deleted' } };
    if (opts.cursor) query.$or = [{ createdAt: { $lt: opts.cursor.createdAt } }, { createdAt: opts.cursor.createdAt, id: { $lt: opts.cursor.id } }];
    const items = await this.col('sources').find(query, { projection: { _id: 0 } }).sort({ createdAt: -1, id: -1 }).limit(limit + 1).toArray();
    const nextCursor = items.length > limit ? { createdAt: items[limit - 1].createdAt, id: items[limit - 1].id } : null;
    return { items: items.slice(0, limit), nextCursor };
  }

  async createVersion(v: StoredSourceVersion) {
    try {
      await this.col('source_versions').replaceOne({ id: v.id }, v, { upsert: true });
      return v;
    } catch (error: any) {
      if (error?.code === 11000) {
        const existing = await this.col('source_versions').findOne({ sourceId: v.sourceId, contentHash: v.contentHash }, { projection: { _id: 0 } });
        if (existing) return existing;
      }
      throw error;
    }
  }
  async updateVersion(id: string, patch: Partial<StoredSourceVersion>) {
    return await this.col('source_versions').findOneAndUpdate({ id }, { $set: patch }, { returnDocument: 'after', projection: { _id: 0 } });
  }
  async getVersion(id: string) { return await this.col('source_versions').findOne({ id }, { projection: { _id: 0 } }); }
  async listVersions(sourceId: string) {
    return await this.col('source_versions').find({ sourceId }, { projection: { _id: 0 } }).sort({ versionNumber: 1 }).toArray();
  }
  async sumOwnerBytes(ownerId: string) {
    const rows = await this.col('source_versions').aggregate([
      { $match: { ownerId } },
      { $group: { _id: null, total: { $sum: { $cond: [{ $isNumber: '$sizeBytes' }, '$sizeBytes', 0] } } } },
    ]).toArray();
    return Number(rows[0]?.total || 0);
  }

  async saveSections(sections: StoredSection[]) {
    if (sections.length) await this.col('source_sections').deleteMany({ versionId: sections[0].versionId });
    for (const s of sections) await this.col('source_sections').replaceOne({ id: s.id }, s, { upsert: true });
    return sections;
  }
  async listSections(versionId: string, opts: { limit?: number; cursorIndex?: number | null } = {}) {
    const limit = Math.min(Math.max(opts.limit || 50, 1), 200);
    const query: Record<string, unknown> = { versionId };
    if (opts.cursorIndex !== null && opts.cursorIndex !== undefined) query.index = { $gt: opts.cursorIndex };
    const items = await this.col('source_sections').find(query, { projection: { _id: 0 } }).sort({ index: 1 }).limit(limit + 1).toArray();
    const total = await this.col('source_sections').countDocuments({ versionId });
    return { items: items.slice(0, limit), nextCursorIndex: items.length > limit ? items[limit - 1].index : null, total };
  }
  async countSections(versionId: string) { return await this.col('source_sections').countDocuments({ versionId }); }

  async saveChunks(chunks: StoredChunk[]) {
    if (chunks.length) await this.col('source_chunks').deleteMany({ versionId: chunks[0].versionId });
    for (const c of chunks) await this.col('source_chunks').replaceOne({ id: c.id }, c, { upsert: true });
    return chunks;
  }
  async listChunks(ownerId: string, sourceId: string, versionId: string) {
    return await this.col('source_chunks').find({ ownerId, sourceId, versionId }, { projection: { _id: 0 } }).sort({ index: 1 }).toArray();
  }

  async createJob(j: StoredSourceJob) {
    try {
      await this.col('import_jobs').replaceOne({ id: j.id }, j, { upsert: true });
      return j;
    } catch (error: any) {
      if (error?.code === 11000 && j.idempotencyKey) {
        const winner = await this.findJobByIdempotency(j.ownerId, j.idempotencyKey);
        if (winner) return winner;
      }
      throw error;
    }
  }
  async getJob(id: string) { return await this.col('import_jobs').findOne({ id }, { projection: { _id: 0 } }); }
  async findJobByIdempotency(ownerId: string, key: string) {
    return await this.col('import_jobs').findOne({ ownerId, idempotencyKey: key }, { projection: { _id: 0 } });
  }
  async updateJob(id: string, patch: Partial<StoredSourceJob>, fencingToken?: number, bumpFencingToken?: boolean) {
    const filter: Record<string, unknown> = { id };
    if (fencingToken !== undefined) filter.fencingToken = fencingToken;
    const update: Record<string, unknown> = { $set: patch };
    if (bumpFencingToken) update.$inc = { fencingToken: 1 };
    return await this.col('import_jobs').findOneAndUpdate(filter, update, { returnDocument: 'after', projection: { _id: 0 } });
  }
  async claimJob(id: string, leaseOwner: string, leaseExpiresAtIso: string, nowIso: string) {
    const current = await this.getJob(id);
    if (!current) return null;
    const claimable = current.status === 'queued'
      || (current.status === 'running' && current.leaseExpiresAt !== undefined && current.leaseExpiresAt <= nowIso);
    if (!claimable) return null;
    if (current.attempt >= MAX_ATTEMPTS) {
      await this.col('import_jobs').findOneAndUpdate(
        { id, fencingToken: current.fencingToken },
        { $set: { status: 'failed', errorCode: 'attempts_exceeded', retryable: false, updatedAt: nowIso }, $inc: { fencingToken: 1 } },
        { returnDocument: 'after', projection: { _id: 0 } },
      );
      return null;
    }
    return await this.col('import_jobs').findOneAndUpdate(
      { id, fencingToken: current.fencingToken },
      { $set: { status: 'running', leaseOwner, leaseExpiresAt: leaseExpiresAtIso, updatedAt: nowIso }, $inc: { fencingToken: 1, attempt: 1 } },
      { returnDocument: 'after', projection: { _id: 0 } },
    );
  }
  async listActiveJobs(ownerId: string) {
    return await this.col('import_jobs').find({ ownerId, status: { $in: ['queued', 'running'] } }, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray();
  }
  async listStaleJobs(cutoffIso: string, limit = 10) {
    return await this.col('import_jobs')
      .find({ status: { $in: ['queued', 'running'] }, leaseExpiresAt: { $lte: cutoffIso } }, { projection: { _id: 0 } })
      .sort({ leaseExpiresAt: 1 }).limit(limit).toArray();
  }
  async latestJobsForSource(sourceId: string, limit = 10) {
    return await this.col('import_jobs').find({ sourceId }, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(limit).toArray();
  }

  async saveArtifact(a: StoredArtifact) {
    try {
      await this.col('learning_artifacts').replaceOne({ id: a.id }, a, { upsert: true });
    } catch (error: any) {
      if (error?.code === 11000 && a.idempotencyKey) {
        const winner = await this.findArtifactByIdempotency(a.ownerId, a.idempotencyKey);
        if (winner) return winner;
      }
      throw error;
    }
    return a;
  }
  async getArtifact(ownerId: string, id: string) {
    return await this.col('learning_artifacts').findOne({ ownerId, id }, { projection: { _id: 0 } });
  }
  async findArtifactByIdempotency(ownerId: string, key: string) {
    return await this.col('learning_artifacts').findOne({ ownerId, idempotencyKey: key }, { projection: { _id: 0 } });
  }
  async findDedupeArtifact(ownerId: string, paramsHash: string, sinceIso: string, statuses: Array<StoredArtifact['status']>) {
    return await this.col('learning_artifacts').findOne(
      { ownerId, paramsHash, createdAt: { $gte: sinceIso }, status: { $in: statuses } },
      { projection: { _id: 0 }, sort: { createdAt: -1 } },
    );
  }
  async listArtifactsBySource(ownerId: string, sourceId: string) {
    return await this.col('learning_artifacts').find(
      { ownerId, $or: [{ sourceId }, { sourceIds: sourceId }] },
      { projection: { _id: 0 } },
    ).sort({ createdAt: -1 }).toArray();
  }
  async listArtifactsByOwner(ownerId: string) {
    return await this.col('learning_artifacts').find({ ownerId }, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray();
  }

  async saveAttempt(at: StoredLearningAttempt) {
    await this.col('learning_attempts').replaceOne({ id: at.id }, at, { upsert: true });
    return at;
  }
  async listAttempts(ownerId: string, artifactId: string) {
    return await this.col('learning_attempts').find({ ownerId, artifactId }, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray();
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

  async deleteSourceCascade(sourceId: string) {
    const versionIds = (await this.col('source_versions').find({ sourceId }, { projection: { _id: 0, id: 1 } }).toArray()).map((v: any) => v.id);
    const secRes = await this.col('source_sections').deleteMany({ versionId: { $in: versionIds } });
    const chkRes = await this.col('source_chunks').deleteMany({ versionId: { $in: versionIds } });
    const verRes = await this.col('source_versions').deleteMany({ sourceId });
    const jobRes = await this.col('import_jobs').deleteMany({ sourceId });
    return { versions: verRes.deletedCount || 0, sections: secRes.deletedCount || 0, chunks: chkRes.deletedCount || 0, jobs: jobRes.deletedCount || 0 };
  }
  async deleteArtifactsBySource(ownerId: string, sourceId: string): Promise<number> {
    const res = await this.col('learning_artifacts').deleteMany({ ownerId, $or: [{ sourceId }, { sourceIds: sourceId }] });
    return res.deletedCount || 0;
  }
  async deleteAttemptsByArtifacts(ownerId: string, artifactIds: string[]): Promise<number> {
    if (!artifactIds.length) return 0;
    const res = await this.col('learning_attempts').deleteMany({ ownerId, artifactId: { $in: artifactIds } });
    return res.deletedCount || 0;
  }
  async countBySource(sourceId: string) {
    const versionIds = (await this.col('source_versions').find({ sourceId }, { projection: { _id: 0, id: 1 } }).toArray()).map((v: any) => v.id);
    const source = await this.getSource(sourceId);
    const arts: StoredArtifact[] = source ? await this.listArtifactsBySource(source.ownerId, sourceId) : [];
    const artIds = arts.map((a: StoredArtifact) => a.id);
    return {
      versions: versionIds.length,
      sections: await this.col('source_sections').countDocuments({ versionId: { $in: versionIds } }),
      chunks: await this.col('source_chunks').countDocuments({ versionId: { $in: versionIds } }),
      artifacts: arts.length,
      attempts: artIds.length ? await this.col('learning_attempts').countDocuments({ artifactId: { $in: artIds } }) : 0,
      jobs: await this.col('import_jobs').countDocuments({ sourceId }),
    };
  }
  async deleteByOwner(ownerId: string) {
    const counts: Record<string, number> = {};
    const srcs = await this.col('sources').find({ ownerId }, { projection: { _id: 0, id: 1 } }).toArray();
    for (const s of srcs as Array<{ id: string }>) {
      const c = await this.deleteSourceCascade(s.id);
      counts.versions = (counts.versions || 0) + c.versions;
      counts.sections = (counts.sections || 0) + c.sections;
      counts.chunks = (counts.chunks || 0) + c.chunks;
      counts.jobs = (counts.jobs || 0) + c.jobs;
    }
    const artIds = (await this.col('learning_artifacts').find({ ownerId }, { projection: { _id: 0, id: 1 } }).toArray()).map((a: any) => a.id);
    if (artIds.length) counts.attempts = await this.deleteAttemptsByArtifacts(ownerId, artIds);
    const artRes = await this.col('learning_artifacts').deleteMany({ ownerId });
    counts.artifacts = artRes.deletedCount || 0;
    const attRes = await this.col('learning_attempts').deleteMany({ ownerId });
    counts.attempts = attRes.deletedCount || 0;
    const srcRes = await this.col('sources').deleteMany({ ownerId });
    counts.sources = srcRes.deletedCount || 0;
    return counts;
  }
}
