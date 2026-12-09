/**
 * Import/transform job lifecycle: durable rows with lease + fencing +
 * heartbeat, attempt cap, sweeper-on-read recovery, SSE publishing via
 * store.publish on `eduswarm:srcjob:{id}`. Mirrors discovery/jobs.ts.
 */
import { randomUUID } from 'node:crypto';
import type { SourcesRepository } from './repository.js';
import { MAX_ATTEMPTS, type StoredSourceJob } from './schemas.js';

export const LEASE_MS = 90_000;
export const QUEUED_LEASE_MS = 120_000;

export function jobChannel(jobId: string): string {
  return `eduswarm:srcjob:${jobId}`;
}

export function makeJob(input: {
  ownerId: string; kind: StoredSourceJob['kind']; sourceId?: string; sourceVersionId?: string;
  transformType?: string; idempotencyKey?: string; payload: Record<string, unknown>; nowIso: string;
}): StoredSourceJob {
  const createdMs = Date.parse(input.nowIso);
  return {
    id: randomUUID(),
    ownerId: input.ownerId,
    kind: input.kind,
    status: 'queued',
    stage: 'queued',
    sourceId: input.sourceId,
    sourceVersionId: input.sourceVersionId,
    transformType: input.transformType,
    attempt: 0,
    leaseExpiresAt: Number.isNaN(createdMs) ? undefined : new Date(createdMs + QUEUED_LEASE_MS).toISOString(),
    fencingToken: 0,
    idempotencyKey: input.idempotencyKey,
    payload: input.payload || {},
    transitions: [{ stage: 'queued', status: 'queued', at: input.nowIso }],
    createdAt: input.nowIso,
    updatedAt: input.nowIso,
  };
}

export async function publishJob(publish: (channel: string, event: unknown) => Promise<void>, job: StoredSourceJob): Promise<void> {
  await publish(jobChannel(job.id), job).catch(() => undefined);
}

export async function claimJob(repo: SourcesRepository, jobId: string, nowIso: string, nowMs: number): Promise<StoredSourceJob | null> {
  const leaseOwner = `worker-${randomUUID().slice(0, 8)}`;
  return repo.claimJob(jobId, leaseOwner, new Date(nowMs + LEASE_MS).toISOString(), nowIso);
}

function leaseExpired(job: StoredSourceJob, nowMs: number): boolean {
  if (!job.leaseExpiresAt) return false;
  const t = Date.parse(job.leaseExpiresAt);
  return !Number.isNaN(t) && t <= nowMs;
}

export type JobSweepResult = { recovered: StoredSourceJob[]; requeueIds: string[] };

export async function recoverStaleJobs(
  repo: SourcesRepository,
  ownerId: string,
  publish: (channel: string, event: unknown) => Promise<void>,
  nowMs: number = Date.now(),
): Promise<JobSweepResult> {
  const nowIso = new Date(nowMs).toISOString();
  const recovered: StoredSourceJob[] = [];
  const requeueIds: string[] = [];
  let active: StoredSourceJob[] = [];
  try { active = await repo.listActiveJobs(ownerId); } catch { return { recovered, requeueIds }; }
  for (const job of active) {
    if (!leaseExpired(job, nowMs)) continue;
    if (job.status === 'running') {
      const failed = await repo.updateJob(job.id, {
        status: 'failed', errorCode: 'lease_expired', retryable: true, updatedAt: nowIso,
      }, job.fencingToken, true).catch(() => null);
      if (failed) { recovered.push(failed); await publishJob(publish, failed); }
      continue;
    }
    if (job.status === 'queued') {
      if (job.attempt >= MAX_ATTEMPTS) {
        const failed = await repo.updateJob(job.id, {
          status: 'failed', errorCode: 'attempts_exceeded', retryable: false, updatedAt: nowIso,
        }, job.fencingToken, true).catch(() => null);
        if (failed) { recovered.push(failed); await publishJob(publish, failed); }
      } else {
        requeueIds.push(job.id);
      }
    }
  }
  return { recovered, requeueIds };
}

export class JobCancelledError extends Error {
  readonly code = 'cancelled';
  constructor() { super('Job cancelled.'); }
}
