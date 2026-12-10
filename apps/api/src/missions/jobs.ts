/**
 * Mission job lifecycle (plan / adaptation / evaluation): durable rows with
 * lease + fencing + heartbeat, attempt cap, sweeper-on-read recovery, SSE
 * via store.publish on `eduswarm:mission:{id}`. Mirrors sources/jobs.ts.
 */
import { randomUUID } from 'node:crypto';
import type { MissionsRepository } from './repository.js';
import { MAX_ATTEMPTS, MISSIONS_WORKFLOW_VERSION, type StoredMissionJob } from './schemas.js';

export const LEASE_MS = 90_000;
export const QUEUED_LEASE_MS = 120_000;

export function jobChannel(jobId: string): string {
  return `eduswarm:mission:${jobId}`;
}

export function makeJob(input: {
  ownerId: string;
  spaceId: string;
  missionId?: string;
  stepId?: string;
  kind: StoredMissionJob['kind'];
  workflowType: string;
  idempotencyKey?: string;
  payload: Record<string, unknown>;
  nowIso: string;
}): StoredMissionJob {
  const createdMs = Date.parse(input.nowIso);
  return {
    id: randomUUID(),
    ownerId: input.ownerId,
    spaceId: input.spaceId,
    missionId: input.missionId,
    stepId: input.stepId,
    kind: input.kind,
    workflowType: input.workflowType,
    workflowVersion: MISSIONS_WORKFLOW_VERSION,
    status: 'queued',
    attempt: 0,
    leaseExpiresAt: Number.isNaN(createdMs) ? undefined : new Date(createdMs + QUEUED_LEASE_MS).toISOString(),
    fencingToken: 0,
    idempotencyKey: input.idempotencyKey,
    payload: input.payload,
    createdAt: input.nowIso,
    updatedAt: input.nowIso,
  };
}

export async function publishJob(publish: (channel: string, event: unknown) => Promise<void>, job: StoredMissionJob): Promise<void> {
  await publish(jobChannel(job.id), job).catch(() => undefined);
}

export async function claimJob(repo: MissionsRepository, jobId: string, nowIso: string, nowMs: number): Promise<StoredMissionJob | null> {
  const leaseOwner = `worker-${randomUUID().slice(0, 8)}`;
  return repo.claimJob(jobId, leaseOwner, new Date(nowMs + LEASE_MS).toISOString(), nowIso);
}

function leaseExpired(job: StoredMissionJob, nowMs: number): boolean {
  if (!job.leaseExpiresAt) return false;
  const t = Date.parse(job.leaseExpiresAt);
  return !Number.isNaN(t) && t <= nowMs;
}

export type JobSweepResult = { recovered: StoredMissionJob[]; requeueIds: string[] };

export async function recoverStaleJobs(
  repo: MissionsRepository,
  ownerId: string,
  publish: (channel: string, event: unknown) => Promise<void>,
  nowMs: number = Date.now(),
): Promise<JobSweepResult> {
  const nowIso = new Date(nowMs).toISOString();
  const recovered: StoredMissionJob[] = [];
  const requeueIds: string[] = [];
  let active: StoredMissionJob[] = [];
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
