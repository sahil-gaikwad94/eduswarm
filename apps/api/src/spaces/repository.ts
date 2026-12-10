/**
 * Spaces repository: Mongo + Memory pair mirroring discovery/sources
 * patterns. Collections: spaces, space_versions, space_members, space_jobs.
 * Version bumps are conditional on the expected version (optimistic
 * concurrency enforced by the query filter, not read-modify-write).
 */
import type { Db } from 'mongodb';
import { MAX_ATTEMPTS } from './schemas.js';
import { safeCreateIndex } from '../store.js';
import type { StoredSpace, StoredSpaceJob, StoredSpaceMember, StoredSpaceVersion } from './schemas.js';

export type ListOpts = { limit?: number; cursor?: { updatedAt: string; id: string } | null };
export type Page<T> = { items: T[]; nextCursor: { updatedAt: string; id: string } | null };
export type UpdateResult =
  | { space: StoredSpace }
  | { conflict: true; currentVersion: number }
  | { missing: true };

export interface SpacesRepository {
  init(): Promise<void>;
  createSpace(space: StoredSpace): Promise<StoredSpace>;
  findSpaceByIdempotency(ownerId: string, key: string): Promise<StoredSpace | null>;
  getSpace(id: string): Promise<StoredSpace | null>;
  /** Conditional update: applies only while version === expectedVersion; bumps version by 1. */
  updateSpaceAtomic(id: string, expectedVersion: number, patch: Partial<StoredSpace>): Promise<UpdateResult>;
  listSpacesForUser(userId: string, opts?: ListOpts): Promise<Page<StoredSpace>>;
  listOwnedSpaceIds(ownerId: string): Promise<string[]>;
  deleteSpaceCascade(spaceId: string): Promise<Record<string, number>>;
  appendVersion(version: StoredSpaceVersion): Promise<StoredSpaceVersion>;
  listVersions(spaceId: string, limit?: number): Promise<StoredSpaceVersion[]>;
  getMember(spaceId: string, userId: string): Promise<StoredSpaceMember | null>;
  listMembers(spaceId: string): Promise<StoredSpaceMember[]>;
  upsertMember(member: StoredSpaceMember): Promise<StoredSpaceMember>;
  deleteMember(spaceId: string, userId: string): Promise<boolean>;
  createJob(job: StoredSpaceJob): Promise<StoredSpaceJob>;
  getJob(id: string): Promise<StoredSpaceJob | null>;
  findJobByIdempotency(ownerId: string, key: string): Promise<StoredSpaceJob | null>;
  updateJob(id: string, patch: Partial<StoredSpaceJob>, fencingToken?: number, bumpFencingToken?: boolean): Promise<StoredSpaceJob | null>;
  claimJob(id: string, leaseOwner: string, leaseExpiresAtIso: string, nowIso: string): Promise<StoredSpaceJob | null>;
  listActiveJobs(ownerId: string): Promise<StoredSpaceJob[]>;
  /** All owners' active jobs whose lease expired at/before cutoff (sweeper). */
  listStaleJobs(cutoffIso: string, limit?: number): Promise<StoredSpaceJob[]>;
  deleteByOwner(ownerId: string): Promise<Record<string, number>>;
}

function pageOf<T extends { updatedAt: string; id: string }>(all: T[], opts: ListOpts): Page<T> {
  const limit = Math.min(Math.max(opts.limit || 30, 1), 100);
  let items = [...all].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id.localeCompare(a.id));
  if (opts.cursor) {
    const { updatedAt, id } = opts.cursor;
    items = items.filter((x) => x.updatedAt < updatedAt || (x.updatedAt === updatedAt && x.id < id));
  }
  const page = items.slice(0, limit + 1);
  return {
    items: page.slice(0, limit),
    nextCursor: page.length > limit ? { updatedAt: page[limit - 1].updatedAt, id: page[limit - 1].id } : null,
  };
}

// ------------------------------------------------------------------- memory

export class MemorySpacesRepository implements SpacesRepository {
  private spaces = new Map<string, StoredSpace>();
  private versions = new Map<string, StoredSpaceVersion>();
  private members = new Map<string, StoredSpaceMember>();
  private jobs = new Map<string, StoredSpaceJob>();

  async init() { /* no-op */ }

  async createSpace(s: StoredSpace) {
    if (s.idempotencyKey) {
      const existing = [...this.spaces.values()].find((x) => x.ownerId === s.ownerId && x.idempotencyKey === s.idempotencyKey);
      if (existing) return existing;
    }
    this.spaces.set(s.id, s);
    return s;
  }
  async findSpaceByIdempotency(ownerId: string, key: string) {
    return [...this.spaces.values()].find((x) => x.ownerId === ownerId && x.idempotencyKey === key) || null;
  }
  async getSpace(id: string) { return this.spaces.get(id) || null; }
  async updateSpaceAtomic(id: string, expectedVersion: number, patch: Partial<StoredSpace>): Promise<UpdateResult> {
    const cur = this.spaces.get(id);
    if (!cur) return { missing: true };
    if (cur.version !== expectedVersion) return { conflict: true, currentVersion: cur.version };
    const next: StoredSpace = { ...cur, ...patch, id: cur.id, version: cur.version + 1 };
    this.spaces.set(id, next);
    return { space: next };
  }
  async listSpacesForUser(userId: string, opts: ListOpts = {}) {
    const memberSpaceIds = new Set([...this.members.values()].filter((m) => m.userId === userId).map((m) => m.spaceId));
    const all = [...this.spaces.values()].filter(
      (s) => s.status !== 'deleted' && (s.ownerId === userId || memberSpaceIds.has(s.id)),
    );
    return pageOf(all, opts);
  }
  async listOwnedSpaceIds(ownerId: string) {
    return [...this.spaces.values()].filter((s) => s.ownerId === ownerId).map((s) => s.id);
  }
  async deleteSpaceCascade(spaceId: string) {
    const counts: Record<string, number> = { spaces: 0, versions: 0, members: 0, jobs: 0 };
    if (this.spaces.delete(spaceId)) counts.spaces = 1;
    for (const [id, v] of [...this.versions.entries()]) if (v.spaceId === spaceId) { this.versions.delete(id); counts.versions += 1; }
    for (const [id, m] of [...this.members.entries()]) if (m.spaceId === spaceId) { this.members.delete(id); counts.members += 1; }
    return counts;
  }
  async appendVersion(v: StoredSpaceVersion) { this.versions.set(v.id, v); return v; }
  async listVersions(spaceId: string, limit = 50) {
    return [...this.versions.values()]
      .filter((v) => v.spaceId === spaceId)
      .sort((a, b) => b.version - a.version || b.createdAt.localeCompare(a.createdAt))
      .slice(0, Math.min(Math.max(limit, 1), 200));
  }
  async getMember(spaceId: string, userId: string) {
    return [...this.members.values()].find((m) => m.spaceId === spaceId && m.userId === userId) || null;
  }
  async listMembers(spaceId: string) {
    return [...this.members.values()].filter((m) => m.spaceId === spaceId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  async upsertMember(m: StoredSpaceMember) {
    const existing = [...this.members.values()].find((x) => x.spaceId === m.spaceId && x.userId === m.userId);
    const stored = existing ? { ...existing, role: m.role, updatedAt: m.updatedAt } : m;
    this.members.set(stored.id, stored);
    return stored;
  }
  async deleteMember(spaceId: string, userId: string) {
    const existing = [...this.members.values()].find((x) => x.spaceId === spaceId && x.userId === userId);
    if (!existing) return false;
    this.members.delete(existing.id);
    return true;
  }
  async createJob(j: StoredSpaceJob) {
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
  async updateJob(id: string, patch: Partial<StoredSpaceJob>, fencingToken?: number, bumpFencingToken?: boolean) {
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
    const next: StoredSpaceJob = { ...cur, status: 'running', leaseOwner, leaseExpiresAt: leaseExpiresAtIso, fencingToken: cur.fencingToken + 1, attempt: cur.attempt + 1, updatedAt: nowIso };
    this.jobs.set(id, next);
    return next;
  }
  async listActiveJobs(ownerId: string) {
    return [...this.jobs.values()].filter((j) => j.ownerId === ownerId && (j.status === 'queued' || j.status === 'running')).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  async listStaleJobs(cutoffIso: string, limit = 10) {
    return [...this.jobs.values()]
      .filter((j) => (j.status === 'queued' || j.status === 'running') && j.leaseExpiresAt !== undefined && j.leaseExpiresAt <= cutoffIso)
      .sort((a, b) => String(a.leaseExpiresAt).localeCompare(String(b.leaseExpiresAt)))
      .slice(0, limit);
  }
  async deleteByOwner(ownerId: string) {
    const counts: Record<string, number> = { spaces: 0, versions: 0, members: 0, jobs: 0 };
    const ownedIds = new Set(await this.listOwnedSpaceIds(ownerId));
    for (const id of [...ownedIds]) {
      const c = await this.deleteSpaceCascade(id);
      counts.spaces += c.spaces; counts.versions += c.versions; counts.members += c.members;
    }
    // Memberships in other people's spaces + own jobs.
    for (const [id, m] of [...this.members.entries()]) if (m.userId === ownerId) { this.members.delete(id); counts.members += 1; }
    for (const [id, j] of [...this.jobs.entries()]) if (j.ownerId === ownerId) { this.jobs.delete(id); counts.jobs += 1; }
    return counts;
  }
}

// --------------------------------------------------------------------- mongo

export class MongoSpacesRepository implements SpacesRepository {
  constructor(private db: Db) {}

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private col(name: string): any { return this.db.collection(name); }
  /** C2: tolerant createIndex — logs `index_failed` and init continues. */
  private async idx(name: string, keys: Record<string, unknown>, options?: Record<string, unknown>): Promise<void> {
    await safeCreateIndex(this.col(name), keys, options, name);
  }

  async init() {
    await this.idx('spaces', { id: 1 }, { unique: true });
    await this.idx('spaces', { ownerId: 1, updatedAt: -1, id: -1 });
    await this.idx('spaces', { ownerId: 1, idempotencyKey: 1 }, { unique: true, sparse: true });
    await this.idx('space_versions', { id: 1 }, { unique: true });
    await this.idx('space_versions', { spaceId: 1, version: -1, createdAt: -1 });
    await this.idx('space_members', { spaceId: 1, userId: 1 }, { unique: true });
    await this.idx('space_members', { userId: 1 });
    await this.idx('space_jobs', { id: 1 }, { unique: true });
    await this.idx('space_jobs', { ownerId: 1, idempotencyKey: 1 }, { unique: true, sparse: true });
    await this.idx('space_jobs', { ownerId: 1, status: 1, leaseExpiresAt: 1 });
  }

  async createSpace(s: StoredSpace) {
    try {
      await this.col('spaces').replaceOne({ id: s.id }, s, { upsert: true });
      return s;
    } catch (error: any) {
      if (error?.code === 11000 && s.idempotencyKey) {
        const winner = await this.findSpaceByIdempotency(s.ownerId, s.idempotencyKey);
        if (winner) return winner;
      }
      throw error;
    }
  }
  async findSpaceByIdempotency(ownerId: string, key: string) {
    return await this.col('spaces').findOne({ ownerId, idempotencyKey: key }, { projection: { _id: 0 } });
  }
  async getSpace(id: string) { return await this.col('spaces').findOne({ id }, { projection: { _id: 0 } }); }
  async updateSpaceAtomic(id: string, expectedVersion: number, patch: Partial<StoredSpace>): Promise<UpdateResult> {
    const updated = await this.col('spaces').findOneAndUpdate(
      { id, version: expectedVersion },
      { $set: patch, $inc: { version: 1 } },
      { returnDocument: 'after', projection: { _id: 0 } },
    );
    if (updated) return { space: updated as StoredSpace };
    const cur = await this.getSpace(id);
    if (!cur) return { missing: true };
    return { conflict: true, currentVersion: cur.version };
  }
  async listSpacesForUser(userId: string, opts: ListOpts = {}) {
    const limit = Math.min(Math.max(opts.limit || 30, 1), 100);
    const memberRows = await this.col('space_members').find({ userId }, { projection: { _id: 0, spaceId: 1 } }).toArray();
    const memberIds = (memberRows as Array<{ spaceId: string }>).map((r) => r.spaceId);
    const query: Record<string, unknown> = {
      status: { $ne: 'deleted' },
      $or: [{ ownerId: userId }, ...(memberIds.length ? [{ id: { $in: memberIds } }] : [])],
    };
    if (opts.cursor) {
      query.$and = [{ $or: [{ updatedAt: { $lt: opts.cursor.updatedAt } }, { updatedAt: opts.cursor.updatedAt, id: { $lt: opts.cursor.id } }] }];
    }
    const items = await this.col('spaces').find(query, { projection: { _id: 0 } }).sort({ updatedAt: -1, id: -1 }).limit(limit + 1).toArray();
    return {
      items: items.slice(0, limit),
      nextCursor: items.length > limit ? { updatedAt: items[limit - 1].updatedAt, id: items[limit - 1].id } : null,
    };
  }
  async listOwnedSpaceIds(ownerId: string) {
    const rows = await this.col('spaces').find({ ownerId }, { projection: { _id: 0, id: 1 } }).toArray();
    return (rows as Array<{ id: string }>).map((r) => r.id);
  }
  async deleteSpaceCascade(spaceId: string) {
    const counts: Record<string, number> = { spaces: 0, versions: 0, members: 0, jobs: 0 };
    counts.spaces = (await this.col('spaces').deleteOne({ id: spaceId })).deletedCount || 0;
    counts.versions = (await this.col('space_versions').deleteMany({ spaceId })).deletedCount || 0;
    counts.members = (await this.col('space_members').deleteMany({ spaceId })).deletedCount || 0;
    return counts;
  }
  async appendVersion(v: StoredSpaceVersion) {
    await this.col('space_versions').replaceOne({ id: v.id }, v, { upsert: true });
    return v;
  }
  async listVersions(spaceId: string, limit = 50) {
    return await this.col('space_versions').find({ spaceId }, { projection: { _id: 0 } })
      .sort({ version: -1, createdAt: -1 }).limit(Math.min(Math.max(limit, 1), 200)).toArray();
  }
  async getMember(spaceId: string, userId: string) {
    return await this.col('space_members').findOne({ spaceId, userId }, { projection: { _id: 0 } });
  }
  async listMembers(spaceId: string) {
    return await this.col('space_members').find({ spaceId }, { projection: { _id: 0 } }).sort({ createdAt: 1 }).toArray();
  }
  async upsertMember(m: StoredSpaceMember) {
    const updated = await this.col('space_members').findOneAndUpdate(
      { spaceId: m.spaceId, userId: m.userId },
      { $set: { role: m.role, updatedAt: m.updatedAt }, $setOnInsert: { id: m.id, spaceId: m.spaceId, userId: m.userId, createdAt: m.createdAt } },
      { upsert: true, returnDocument: 'after', projection: { _id: 0 } },
    );
    return updated as StoredSpaceMember;
  }
  async deleteMember(spaceId: string, userId: string) {
    const res = await this.col('space_members').deleteOne({ spaceId, userId });
    return res.deletedCount > 0;
  }
  async createJob(j: StoredSpaceJob) {
    try {
      await this.col('space_jobs').replaceOne({ id: j.id }, j, { upsert: true });
      return j;
    } catch (error: any) {
      if (error?.code === 11000 && j.idempotencyKey) {
        const winner = await this.findJobByIdempotency(j.ownerId, j.idempotencyKey);
        if (winner) return winner;
      }
      throw error;
    }
  }
  async getJob(id: string) { return await this.col('space_jobs').findOne({ id }, { projection: { _id: 0 } }); }
  async findJobByIdempotency(ownerId: string, key: string) {
    return await this.col('space_jobs').findOne({ ownerId, idempotencyKey: key }, { projection: { _id: 0 } });
  }
  async updateJob(id: string, patch: Partial<StoredSpaceJob>, fencingToken?: number, bumpFencingToken?: boolean) {
    const filter: Record<string, unknown> = { id };
    if (fencingToken !== undefined) filter.fencingToken = fencingToken;
    const update: Record<string, unknown> = { $set: patch };
    if (bumpFencingToken) update.$inc = { fencingToken: 1 };
    return await this.col('space_jobs').findOneAndUpdate(filter, update, { returnDocument: 'after', projection: { _id: 0 } });
  }
  async claimJob(id: string, leaseOwner: string, leaseExpiresAtIso: string, nowIso: string) {
    const current = await this.getJob(id);
    if (!current) return null;
    const claimable = current.status === 'queued'
      || (current.status === 'running' && current.leaseExpiresAt !== undefined && current.leaseExpiresAt <= nowIso);
    if (!claimable) return null;
    if (current.attempt >= MAX_ATTEMPTS) {
      await this.col('space_jobs').findOneAndUpdate(
        { id, fencingToken: current.fencingToken },
        { $set: { status: 'failed', errorCode: 'attempts_exceeded', retryable: false, updatedAt: nowIso }, $inc: { fencingToken: 1 } },
        { returnDocument: 'after', projection: { _id: 0 } },
      );
      return null;
    }
    return await this.col('space_jobs').findOneAndUpdate(
      { id, fencingToken: current.fencingToken },
      { $set: { status: 'running', leaseOwner, leaseExpiresAt: leaseExpiresAtIso, updatedAt: nowIso }, $inc: { fencingToken: 1, attempt: 1 } },
      { returnDocument: 'after', projection: { _id: 0 } },
    );
  }
  async listActiveJobs(ownerId: string) {
    return await this.col('space_jobs').find({ ownerId, status: { $in: ['queued', 'running'] } }, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray();
  }
  async listStaleJobs(cutoffIso: string, limit = 10) {
    return await this.col('space_jobs')
      .find({ status: { $in: ['queued', 'running'] }, leaseExpiresAt: { $lte: cutoffIso } }, { projection: { _id: 0 } })
      .sort({ leaseExpiresAt: 1 }).limit(limit).toArray();
  }
  async deleteByOwner(ownerId: string) {
    const counts: Record<string, number> = { spaces: 0, versions: 0, members: 0, jobs: 0 };
    const ownedIds = await this.listOwnedSpaceIds(ownerId);
    for (const id of ownedIds) {
      const c = await this.deleteSpaceCascade(id);
      counts.spaces += c.spaces; counts.versions += c.versions; counts.members += c.members;
    }
    counts.members += (await this.col('space_members').deleteMany({ userId: ownerId })).deletedCount || 0;
    counts.jobs = (await this.col('space_jobs').deleteMany({ ownerId })).deletedCount || 0;
    return counts;
  }
}
