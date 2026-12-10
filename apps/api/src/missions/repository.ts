/**
 * Missions repository: Mongo + Memory pair mirroring discovery/sources
 * patterns. Collections: missions, mission_plan_versions, mission_steps,
 * mission_events (+ mission_event_counters), mission_jobs.
 * Event sequences come from a per-mission counter (Mongo findOneAndUpdate
 * $inc; Memory increments synchronously — no await between check and set),
 * keeping {missionId, sequence} unique and strictly increasing.
 */
import type { Db } from 'mongodb';
import { MAX_ATTEMPTS } from './schemas.js';
import { safeCreateIndex } from '../store.js';
import type {
  StoredMission, StoredMissionEvent, StoredMissionJob, StoredMissionStep, StoredPlanVersion,
} from './schemas.js';

export type MissionListFilter = {
  ownerId: string;
  spaceIds?: string[];
  status?: string;
  limit?: number;
  cursor?: { updatedAt: string; id: string } | null;
};
export type Page<T> = { items: T[]; nextCursor: { updatedAt: string; id: string } | null };
export type UpdateResult =
  | { mission: StoredMission }
  | { conflict: true; currentVersion: number }
  | { missing: true };

export type AppendEventInput = {
  missionId: string;
  spaceId: string;
  ownerId: string;
  type: string;
  actorId: string;
  stepId?: string;
  payload?: Record<string, unknown>;
  idempotencyKey?: string;
  createdAt: string;
  id: string;
};

export interface MissionsRepository {
  init(): Promise<void>;
  createMission(mission: StoredMission): Promise<StoredMission>;
  findMissionByIdempotency(ownerId: string, key: string): Promise<StoredMission | null>;
  getMission(id: string): Promise<StoredMission | null>;
  updateMissionAtomic(id: string, expectedVersion: number, patch: Partial<StoredMission>): Promise<UpdateResult>;
  listMissions(filter: MissionListFilter): Promise<Page<StoredMission>>;
  deleteMissionCascade(missionId: string): Promise<Record<string, number>>;
  deleteMissionsForSpace(spaceId: string): Promise<Record<string, number>>;
  createPlanVersion(pv: StoredPlanVersion): Promise<StoredPlanVersion>;
  getPlanVersion(missionId: string, version: number): Promise<StoredPlanVersion | null>;
  getPlanVersionById(id: string): Promise<StoredPlanVersion | null>;
  listPlanVersions(missionId: string): Promise<StoredPlanVersion[]>;
  updatePlanVersion(id: string, patch: Partial<StoredPlanVersion>): Promise<StoredPlanVersion | null>;
  createStep(step: StoredMissionStep): Promise<StoredMissionStep>;
  getStepRecord(id: string): Promise<StoredMissionStep | null>;
  /** Prefer the record under the mission's current plan version; else latest non-cancelled. */
  getStep(mission: StoredMission, stepId: string): Promise<StoredMissionStep | null>;
  listSteps(missionId: string): Promise<StoredMissionStep[]>;
  updateStep(id: string, patch: Partial<StoredMissionStep>): Promise<StoredMissionStep | null>;
  appendEvent(input: AppendEventInput): Promise<StoredMissionEvent>;
  listEvents(missionId: string, opts?: { afterSequence?: number; limit?: number }): Promise<StoredMissionEvent[]>;
  createJob(job: StoredMissionJob): Promise<StoredMissionJob>;
  getJob(id: string): Promise<StoredMissionJob | null>;
  findJobByIdempotency(ownerId: string, key: string): Promise<StoredMissionJob | null>;
  updateJob(id: string, patch: Partial<StoredMissionJob>, fencingToken?: number, bumpFencingToken?: boolean): Promise<StoredMissionJob | null>;
  claimJob(id: string, leaseOwner: string, leaseExpiresAtIso: string, nowIso: string): Promise<StoredMissionJob | null>;
  listActiveJobs(ownerId: string): Promise<StoredMissionJob[]>;
  /** All owners' active jobs whose lease expired at/before cutoff (sweeper). */
  listStaleJobs(cutoffIso: string, limit?: number): Promise<StoredMissionJob[]>;
  /** Atomic per-mission plan counter ($inc; item 7f). */
  nextPlanVersion(missionId: string): Promise<number>;
  deleteByOwner(ownerId: string, ownedSpaceIds: string[]): Promise<Record<string, number>>;
}

function pageOf<T extends { updatedAt: string; id: string }>(all: T[], limitRaw: number | undefined, cursor: MissionListFilter['cursor']): Page<T> {
  const limit = Math.min(Math.max(limitRaw || 30, 1), 100);
  let items = [...all].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id.localeCompare(a.id));
  if (cursor) {
    items = items.filter((x) => x.updatedAt < cursor.updatedAt || (x.updatedAt === cursor.updatedAt && x.id < cursor.id));
  }
  const page = items.slice(0, limit + 1);
  return {
    items: page.slice(0, limit),
    nextCursor: page.length > limit ? { updatedAt: page[limit - 1].updatedAt, id: page[limit - 1].id } : null,
  };
}

// ------------------------------------------------------------------- memory

export class MemoryMissionsRepository implements MissionsRepository {
  private missions = new Map<string, StoredMission>();
  private plans = new Map<string, StoredPlanVersion>();
  private steps = new Map<string, StoredMissionStep>();
  private events: StoredMissionEvent[] = [];
  private counters = new Map<string, number>();
  private jobs = new Map<string, StoredMissionJob>();

  async init() { /* no-op */ }

  async createMission(m: StoredMission) {
    if (m.idempotencyKey) {
      const existing = [...this.missions.values()].find((x) => x.ownerId === m.ownerId && x.idempotencyKey === m.idempotencyKey);
      if (existing) return existing;
    }
    this.missions.set(m.id, m);
    return m;
  }
  async findMissionByIdempotency(ownerId: string, key: string) {
    return [...this.missions.values()].find((x) => x.ownerId === ownerId && x.idempotencyKey === key) || null;
  }
  async getMission(id: string) { return this.missions.get(id) || null; }
  async updateMissionAtomic(id: string, expectedVersion: number, patch: Partial<StoredMission>): Promise<UpdateResult> {
    const cur = this.missions.get(id);
    if (!cur) return { missing: true };
    if (cur.version !== expectedVersion) return { conflict: true, currentVersion: cur.version };
    const next: StoredMission = { ...cur, ...patch, id: cur.id, version: cur.version + 1 };
    this.missions.set(id, next);
    return { mission: next };
  }
  async listMissions(filter: MissionListFilter) {
    const spaceSet = new Set(filter.spaceIds || []);
    const all = [...this.missions.values()].filter((m) =>
      (m.ownerId === filter.ownerId || spaceSet.has(m.spaceId))
      && (!filter.status || m.status === filter.status));
    return pageOf(all, filter.limit, filter.cursor);
  }
  async deleteMissionCascade(missionId: string) {
    const counts: Record<string, number> = { missions: 0, plans: 0, steps: 0, events: 0, jobs: 0 };
    if (this.missions.delete(missionId)) counts.missions = 1;
    for (const [id, p] of [...this.plans.entries()]) if (p.missionId === missionId) { this.plans.delete(id); counts.plans += 1; }
    for (const [id, s] of [...this.steps.entries()]) if (s.missionId === missionId) { this.steps.delete(id); counts.steps += 1; }
    const before = this.events.length;
    this.events = this.events.filter((e) => e.missionId !== missionId);
    counts.events = before - this.events.length;
    this.counters.delete(missionId);
    for (const [id, j] of [...this.jobs.entries()]) if (j.missionId === missionId) { this.jobs.delete(id); counts.jobs += 1; }
    return counts;
  }
  async deleteMissionsForSpace(spaceId: string) {
    const totals: Record<string, number> = { missions: 0, plans: 0, steps: 0, events: 0, jobs: 0 };
    for (const m of [...this.missions.values()].filter((x) => x.spaceId === spaceId)) {
      const c = await this.deleteMissionCascade(m.id);
      for (const k of Object.keys(totals)) totals[k] += c[k] || 0;
    }
    return totals;
  }
  async createPlanVersion(pv: StoredPlanVersion) {
    // H3: payloadHash is NOT unique anymore. Winner-return happens only for
    // a true version collision, or a payloadHash collision with a DRAFT row
    // from the same job context (createdByJobId when both sides carry it,
    // status check only otherwise). A superseded version with identical
    // content never blocks a fresh draft.
    const byVersion = [...this.plans.values()].find((x) => x.missionId === pv.missionId && x.version === pv.version);
    if (byVersion) return byVersion;
    const byHash = [...this.plans.values()].find((x) => x.missionId === pv.missionId && x.payloadHash === pv.payloadHash);
    if (byHash && byHash.status === 'draft') {
      const sameJob = (row: StoredPlanVersion) => !(row.createdByJobId && pv.createdByJobId) || row.createdByJobId === pv.createdByJobId;
      if (sameJob(byHash)) return byHash;
    }
    this.plans.set(pv.id, pv);
    return pv;
  }
  async getPlanVersion(missionId: string, version: number) {
    return [...this.plans.values()].find((x) => x.missionId === missionId && x.version === version) || null;
  }
  async getPlanVersionById(id: string) { return this.plans.get(id) || null; }
  async listPlanVersions(missionId: string) {
    return [...this.plans.values()].filter((x) => x.missionId === missionId).sort((a, b) => a.version - b.version);
  }
  async updatePlanVersion(id: string, patch: Partial<StoredPlanVersion>) {
    const cur = this.plans.get(id);
    if (!cur) return null;
    const next = { ...cur, ...patch, id: cur.id };
    this.plans.set(id, next);
    return next;
  }
  async createStep(s: StoredMissionStep) {
    const existing = [...this.steps.values()].find((x) => x.missionId === s.missionId && x.planVersion === s.planVersion && x.stepId === s.stepId);
    if (existing) return existing;
    this.steps.set(s.id, s);
    return s;
  }
  async getStepRecord(id: string) { return this.steps.get(id) || null; }
  async getStep(mission: StoredMission, stepId: string) {
    const matches = [...this.steps.values()].filter((x) => x.missionId === mission.id && x.stepId === stepId);
    if (!matches.length) return null;
    const current = matches.find((x) => x.planVersion === mission.currentPlanVersion && x.state !== 'cancelled');
    if (current) return current;
    return matches.filter((x) => x.state !== 'cancelled').sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
      || [...matches].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  }
  async listSteps(missionId: string) {
    return [...this.steps.values()].filter((x) => x.missionId === missionId)
      .sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt));
  }
  async updateStep(id: string, patch: Partial<StoredMissionStep>) {
    const cur = this.steps.get(id);
    if (!cur) return null;
    const next = { ...cur, ...patch, id: cur.id };
    this.steps.set(id, next);
    return next;
  }
  async appendEvent(input: AppendEventInput) {
    // No await between dedupe check, counter increment and insert: atomic here.
    if (input.idempotencyKey) {
      const dup = this.events.find((e) => e.missionId === input.missionId && e.idempotencyKey === input.idempotencyKey);
      if (dup) return dup;
    }
    const sequence = (this.counters.get(input.missionId) || 0) + 1;
    this.counters.set(input.missionId, sequence);
    const event: StoredMissionEvent = {
      id: input.id,
      missionId: input.missionId,
      spaceId: input.spaceId,
      ownerId: input.ownerId,
      sequence,
      type: input.type,
      actorId: input.actorId,
      ...(input.stepId ? { stepId: input.stepId } : {}),
      ...(input.payload ? { payload: input.payload } : {}),
      ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
      createdAt: input.createdAt,
    };
    this.events.push(event);
    return event;
  }
  async listEvents(missionId: string, opts: { afterSequence?: number; limit?: number } = {}) {
    const limit = Math.min(Math.max(opts.limit || 50, 1), 200);
    return this.events
      .filter((e) => e.missionId === missionId && (opts.afterSequence === undefined || e.sequence > opts.afterSequence))
      .sort((a, b) => a.sequence - b.sequence)
      .slice(0, limit);
  }
  async createJob(j: StoredMissionJob) {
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
  async updateJob(id: string, patch: Partial<StoredMissionJob>, fencingToken?: number, bumpFencingToken?: boolean) {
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
    const next: StoredMissionJob = { ...cur, status: 'running', leaseOwner, leaseExpiresAt: leaseExpiresAtIso, fencingToken: cur.fencingToken + 1, attempt: cur.attempt + 1, updatedAt: nowIso };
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
  private planCounters = new Map<string, number>();
  async nextPlanVersion(missionId: string) {
    // Synchronous increment (no await between read and write): atomic here.
    let current = this.planCounters.get(missionId) || 0;
    for (const pv of this.plans.values()) if (pv.missionId === missionId) current = Math.max(current, pv.version);
    const next = current + 1;
    this.planCounters.set(missionId, next);
    return next;
  }
  async deleteByOwner(ownerId: string, ownedSpaceIds: string[]) {
    const counts: Record<string, number> = { missions: 0, plans: 0, steps: 0, events: 0, jobs: 0 };
    const targets = [...this.missions.values()].filter((m) => m.ownerId === ownerId || ownedSpaceIds.includes(m.spaceId));
    for (const m of targets) {
      const c = await this.deleteMissionCascade(m.id);
      for (const k of Object.keys(counts)) counts[k] += c[k] || 0;
    }
    for (const [id, j] of [...this.jobs.entries()]) if (j.ownerId === ownerId) { this.jobs.delete(id); counts.jobs += 1; }
    return counts;
  }
}

// --------------------------------------------------------------------- mongo

export class MongoMissionsRepository implements MissionsRepository {
  constructor(private db: Db) {}

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private col(name: string): any { return this.db.collection(name); }
  /** C2: tolerant createIndex — logs `index_failed` and init continues. */
  private async idx(name: string, keys: Record<string, unknown>, options?: Record<string, unknown>): Promise<void> {
    await safeCreateIndex(this.col(name), keys, options, name);
  }

  async init() {
    // H3: payloadHash uniqueness is GONE (an adaptation may legitimately
    // revert to content identical to a superseded version). Drop the legacy
    // unique index if an older deploy created it (guarded).
    await this.col('mission_plan_versions').dropIndex('missionId_1_payloadHash_1').catch(() => undefined);
    await this.idx('missions', { id: 1 }, { unique: true });
    await this.idx('missions', { spaceId: 1, status: 1, updatedAt: -1 });
    await this.idx('missions', { ownerId: 1, updatedAt: -1, id: -1 });
    await this.idx('missions', { ownerId: 1, idempotencyKey: 1 }, { unique: true, sparse: true });
    await this.idx('mission_plan_versions', { id: 1 }, { unique: true });
    await this.idx('mission_plan_versions', { missionId: 1, version: 1 }, { unique: true });
    await this.idx('mission_steps', { id: 1 }, { unique: true });
    await this.idx('mission_steps', { missionId: 1, planVersion: 1, stepId: 1 }, { unique: true });
    await this.idx('mission_steps', { missionId: 1, order: 1 });
    await this.idx('mission_events', { id: 1 }, { unique: true });
    await this.idx('mission_events', { missionId: 1, sequence: 1 }, { unique: true });
    await this.idx('mission_events', { missionId: 1, idempotencyKey: 1 }, { unique: true, sparse: true });
    await this.idx('mission_event_counters', { _id: 1 }, { unique: true });
    await this.idx('mission_plan_counters', { _id: 1 }, { unique: true });
    await this.idx('mission_jobs', { id: 1 }, { unique: true });
    await this.idx('mission_jobs', { ownerId: 1, idempotencyKey: 1 }, { unique: true, sparse: true });
    await this.idx('mission_jobs', { ownerId: 1, status: 1, leaseExpiresAt: 1 });
    await this.idx('mission_jobs', { missionId: 1, createdAt: -1 });
  }

  async createMission(m: StoredMission) {
    try {
      await this.col('missions').replaceOne({ id: m.id }, m, { upsert: true });
      return m;
    } catch (error: any) {
      if (error?.code === 11000 && m.idempotencyKey) {
        const winner = await this.findMissionByIdempotency(m.ownerId, m.idempotencyKey);
        if (winner) return winner;
      }
      throw error;
    }
  }
  async findMissionByIdempotency(ownerId: string, key: string) {
    return await this.col('missions').findOne({ ownerId, idempotencyKey: key }, { projection: { _id: 0 } });
  }
  async getMission(id: string) { return await this.col('missions').findOne({ id }, { projection: { _id: 0 } }); }
  async updateMissionAtomic(id: string, expectedVersion: number, patch: Partial<StoredMission>): Promise<UpdateResult> {
    const updated = await this.col('missions').findOneAndUpdate(
      { id, version: expectedVersion },
      { $set: patch, $inc: { version: 1 } },
      { returnDocument: 'after', projection: { _id: 0 } },
    );
    if (updated) return { mission: updated as StoredMission };
    const cur = await this.getMission(id);
    if (!cur) return { missing: true };
    return { conflict: true, currentVersion: cur.version };
  }
  async listMissions(filter: MissionListFilter) {
    const limit = Math.min(Math.max(filter.limit || 30, 1), 100);
    const or: Record<string, unknown>[] = [{ ownerId: filter.ownerId }];
    if (filter.spaceIds?.length) or.push({ spaceId: { $in: filter.spaceIds } });
    const query: Record<string, unknown> = { $or: or };
    if (filter.status) query.status = filter.status;
    if (filter.cursor) {
      query.$and = [{ $or: [{ updatedAt: { $lt: filter.cursor.updatedAt } }, { updatedAt: filter.cursor.updatedAt, id: { $lt: filter.cursor.id } }] }];
    }
    const items = await this.col('missions').find(query, { projection: { _id: 0 } }).sort({ updatedAt: -1, id: -1 }).limit(limit + 1).toArray();
    return {
      items: items.slice(0, limit),
      nextCursor: items.length > limit ? { updatedAt: items[limit - 1].updatedAt, id: items[limit - 1].id } : null,
    };
  }
  async deleteMissionCascade(missionId: string) {
    const counts: Record<string, number> = { missions: 0, plans: 0, steps: 0, events: 0, jobs: 0 };
    counts.missions = (await this.col('missions').deleteOne({ id: missionId })).deletedCount || 0;
    counts.plans = (await this.col('mission_plan_versions').deleteMany({ missionId })).deletedCount || 0;
    counts.steps = (await this.col('mission_steps').deleteMany({ missionId })).deletedCount || 0;
    counts.events = (await this.col('mission_events').deleteMany({ missionId })).deletedCount || 0;
    await this.col('mission_event_counters').deleteOne({ _id: missionId });
    counts.jobs = (await this.col('mission_jobs').deleteMany({ missionId })).deletedCount || 0;
    return counts;
  }
  async deleteMissionsForSpace(spaceId: string) {
    const totals: Record<string, number> = { missions: 0, plans: 0, steps: 0, events: 0, jobs: 0 };
    const rows = await this.col('missions').find({ spaceId }, { projection: { _id: 0, id: 1 } }).toArray();
    for (const row of rows as Array<{ id: string }>) {
      const c = await this.deleteMissionCascade(row.id);
      for (const k of Object.keys(totals)) totals[k] += c[k] || 0;
    }
    return totals;
  }
  async createPlanVersion(pv: StoredPlanVersion) {
    try {
      await this.col('mission_plan_versions').replaceOne({ id: pv.id }, pv, { upsert: true });
      return pv;
    } catch (error: any) {
      if (error?.code === 11000) {
        // H3: winner-return ONLY for a version collision, or a draft
        // payloadHash collision in the same job context. The payloadHash
        // unique index is dropped, so the hash path is defensive only.
        const byVersion = await this.getPlanVersion(pv.missionId, pv.version);
        if (byVersion) return byVersion;
        const byHash = await this.col('mission_plan_versions').findOne(
          { missionId: pv.missionId, payloadHash: pv.payloadHash, status: 'draft' }, { projection: { _id: 0 } }) as StoredPlanVersion | null;
        if (byHash && (!(byHash.createdByJobId && pv.createdByJobId) || byHash.createdByJobId === pv.createdByJobId)) {
          return byHash;
        }
      }
      throw error;
    }
  }
  async getPlanVersion(missionId: string, version: number) {
    return await this.col('mission_plan_versions').findOne({ missionId, version }, { projection: { _id: 0 } });
  }
  async getPlanVersionById(id: string) {
    return await this.col('mission_plan_versions').findOne({ id }, { projection: { _id: 0 } });
  }
  async listPlanVersions(missionId: string) {
    return await this.col('mission_plan_versions').find({ missionId }, { projection: { _id: 0 } }).sort({ version: 1 }).toArray();
  }
  async updatePlanVersion(id: string, patch: Partial<StoredPlanVersion>) {
    return await this.col('mission_plan_versions').findOneAndUpdate({ id }, { $set: patch }, { returnDocument: 'after', projection: { _id: 0 } });
  }
  async createStep(s: StoredMissionStep) {
    try {
      await this.col('mission_steps').replaceOne({ id: s.id }, s, { upsert: true });
      return s;
    } catch (error: any) {
      if (error?.code === 11000) {
        const winner = await this.col('mission_steps').findOne(
          { missionId: s.missionId, planVersion: s.planVersion, stepId: s.stepId }, { projection: { _id: 0 } });
        if (winner) return winner as StoredMissionStep;
      }
      throw error;
    }
  }
  async getStepRecord(id: string) {
    return await this.col('mission_steps').findOne({ id }, { projection: { _id: 0 } });
  }
  async getStep(mission: StoredMission, stepId: string) {
    const current = await this.col('mission_steps').findOne(
      { missionId: mission.id, planVersion: mission.currentPlanVersion, stepId, state: { $ne: 'cancelled' } },
      { projection: { _id: 0 } });
    if (current) return current as StoredMissionStep;
    const matches = await this.col('mission_steps').find({ missionId: mission.id, stepId }, { projection: { _id: 0 } })
      .sort({ createdAt: -1 }).toArray() as StoredMissionStep[];
    return matches.find((m) => m.state !== 'cancelled') || matches[0] || null;
  }
  async listSteps(missionId: string) {
    return await this.col('mission_steps').find({ missionId }, { projection: { _id: 0 } }).sort({ order: 1, createdAt: 1 }).toArray();
  }
  async updateStep(id: string, patch: Partial<StoredMissionStep>) {
    return await this.col('mission_steps').findOneAndUpdate({ id }, { $set: patch }, { returnDocument: 'after', projection: { _id: 0 } });
  }
  async appendEvent(input: AppendEventInput) {
    if (input.idempotencyKey) {
      const dup = await this.col('mission_events').findOne(
        { missionId: input.missionId, idempotencyKey: input.idempotencyKey }, { projection: { _id: 0 } });
      if (dup) return dup as StoredMissionEvent;
    }
    // Counter collection: one atomic $inc per mission yields the sequence.
    const counter = await this.col('mission_event_counters').findOneAndUpdate(
      { _id: input.missionId },
      { $inc: { seq: 1 }, $setOnInsert: { _id: input.missionId } },
      { upsert: true, returnDocument: 'after', projection: { _id: 0, seq: 1 } },
    );
    const sequence = Number(counter?.seq || 1);
    const event: StoredMissionEvent = {
      id: input.id,
      missionId: input.missionId,
      spaceId: input.spaceId,
      ownerId: input.ownerId,
      sequence,
      type: input.type,
      actorId: input.actorId,
      ...(input.stepId ? { stepId: input.stepId } : {}),
      ...(input.payload ? { payload: input.payload } : {}),
      ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
      createdAt: input.createdAt,
    };
    try {
      await this.col('mission_events').replaceOne({ id: event.id }, event, { upsert: true });
    } catch (error: any) {
      if (error?.code === 11000 && input.idempotencyKey) {
        const dup = await this.col('mission_events').findOne(
          { missionId: input.missionId, idempotencyKey: input.idempotencyKey }, { projection: { _id: 0 } });
        if (dup) return dup as StoredMissionEvent;
      }
      throw error;
    }
    return event;
  }
  async listEvents(missionId: string, opts: { afterSequence?: number; limit?: number } = {}) {
    const limit = Math.min(Math.max(opts.limit || 50, 1), 200);
    const query: Record<string, unknown> = { missionId };
    if (opts.afterSequence !== undefined) query.sequence = { $gt: opts.afterSequence };
    return await this.col('mission_events').find(query, { projection: { _id: 0 } }).sort({ sequence: 1 }).limit(limit).toArray();
  }
  async createJob(j: StoredMissionJob) {
    try {
      await this.col('mission_jobs').replaceOne({ id: j.id }, j, { upsert: true });
      return j;
    } catch (error: any) {
      if (error?.code === 11000 && j.idempotencyKey) {
        const winner = await this.findJobByIdempotency(j.ownerId, j.idempotencyKey);
        if (winner) return winner;
      }
      throw error;
    }
  }
  async getJob(id: string) { return await this.col('mission_jobs').findOne({ id }, { projection: { _id: 0 } }); }
  async findJobByIdempotency(ownerId: string, key: string) {
    return await this.col('mission_jobs').findOne({ ownerId, idempotencyKey: key }, { projection: { _id: 0 } });
  }
  async updateJob(id: string, patch: Partial<StoredMissionJob>, fencingToken?: number, bumpFencingToken?: boolean) {
    const filter: Record<string, unknown> = { id };
    if (fencingToken !== undefined) filter.fencingToken = fencingToken;
    const update: Record<string, unknown> = { $set: patch };
    if (bumpFencingToken) update.$inc = { fencingToken: 1 };
    return await this.col('mission_jobs').findOneAndUpdate(filter, update, { returnDocument: 'after', projection: { _id: 0 } });
  }
  async claimJob(id: string, leaseOwner: string, leaseExpiresAtIso: string, nowIso: string) {
    const current = await this.getJob(id);
    if (!current) return null;
    const claimable = current.status === 'queued'
      || (current.status === 'running' && current.leaseExpiresAt !== undefined && current.leaseExpiresAt <= nowIso);
    if (!claimable) return null;
    if (current.attempt >= MAX_ATTEMPTS) {
      await this.col('mission_jobs').findOneAndUpdate(
        { id, fencingToken: current.fencingToken },
        { $set: { status: 'failed', errorCode: 'attempts_exceeded', retryable: false, updatedAt: nowIso }, $inc: { fencingToken: 1 } },
        { returnDocument: 'after', projection: { _id: 0 } },
      );
      return null;
    }
    return await this.col('mission_jobs').findOneAndUpdate(
      { id, fencingToken: current.fencingToken },
      { $set: { status: 'running', leaseOwner, leaseExpiresAt: leaseExpiresAtIso, updatedAt: nowIso }, $inc: { fencingToken: 1, attempt: 1 } },
      { returnDocument: 'after', projection: { _id: 0 } },
    );
  }
  async listActiveJobs(ownerId: string) {
    return await this.col('mission_jobs').find({ ownerId, status: { $in: ['queued', 'running'] } }, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray();
  }
  async listStaleJobs(cutoffIso: string, limit = 10) {
    return await this.col('mission_jobs')
      .find({ status: { $in: ['queued', 'running'] }, leaseExpiresAt: { $lte: cutoffIso } }, { projection: { _id: 0 } })
      .sort({ leaseExpiresAt: 1 }).limit(limit).toArray();
  }
  async nextPlanVersion(missionId: string) {
    // Seed from the current max once (the counter doc then owns the
    // sequence via atomic $inc on every later call; item 7f).
    const existing = await this.col('mission_plan_counters').findOne({ _id: missionId });
    if (!existing) {
      const rows = await this.col('mission_plan_versions').find({ missionId }, { projection: { _id: 0, version: 1 } }).sort({ version: -1 }).limit(1).toArray();
      const seed = Number(rows[0]?.version || 0);
      await this.col('mission_plan_counters').updateOne({ _id: missionId }, { $setOnInsert: { _id: missionId, seq: seed } }, { upsert: true }).catch(() => undefined);
    }
    const counter = await this.col('mission_plan_counters').findOneAndUpdate(
      { _id: missionId }, { $inc: { seq: 1 } },
      { upsert: true, returnDocument: 'after', projection: { _id: 0, seq: 1 } });
    return Number(counter?.seq || 1);
  }
  async deleteByOwner(ownerId: string, ownedSpaceIds: string[]) {
    const counts: Record<string, number> = { missions: 0, plans: 0, steps: 0, events: 0, jobs: 0 };
    const rows = await this.col('missions').find(
      { $or: [{ ownerId }, ...(ownedSpaceIds.length ? [{ spaceId: { $in: ownedSpaceIds } }] : [])] },
      { projection: { _id: 0, id: 1 } },
    ).toArray();
    for (const row of rows as Array<{ id: string }>) {
      const c = await this.deleteMissionCascade(row.id);
      for (const k of Object.keys(counts)) counts[k] += c[k] || 0;
    }
    counts.jobs += (await this.col('mission_jobs').deleteMany({ ownerId })).deletedCount || 0;
    return counts;
  }
}
