/**
 * Agent-run lifecycle helpers: durable runs with lease + fencing token,
 * lazy stale recovery on read, SSE publishing via store.publish.
 * Mirrors the jobs pattern; no auto-redispatch loops except the bounded
 * sweeper-on-read requeue of expired queued runs.
 */
import { randomUUID } from 'node:crypto';
import type { DiscoveryRepository } from './repository.js';
import type { FeedView, StoredRun } from './schemas.js';
import { MAX_ADAPTER_CALLS, MAX_ATTEMPTS, MAX_CANDIDATES_PER_RUN, WALL_CLOCK_MS } from './schemas.js';

export const LEASE_MS = 90_000;
/** Queued runs carry a short lease so a lost dispatch is recoverable. */
export const QUEUED_LEASE_MS = 120_000;

export function runChannel(runId: string): string {
  return `eduswarm:run:${runId}`;
}

export function newRunId(): string {
  return randomUUID();
}

export function makeRun(input: {
  ownerId: string; scopeKey: string; view: FeedView; trigger: string; idempotencyKey: string; nowIso: string;
}): StoredRun {
  const createdMs = Date.parse(input.nowIso);
  return {
    id: newRunId(),
    ownerId: input.ownerId,
    scopeKey: input.scopeKey,
    view: input.view,
    status: 'queued',
    trigger: input.trigger,
    attempt: 0,
    leaseExpiresAt: Number.isNaN(createdMs) ? undefined : new Date(createdMs + QUEUED_LEASE_MS).toISOString(),
    fencingToken: 0,
    idempotencyKey: input.idempotencyKey,
    budgets: { maxAdapterCalls: MAX_ADAPTER_CALLS, maxCandidates: MAX_CANDIDATES_PER_RUN, wallClockMs: WALL_CLOCK_MS },
    providerCoverage: {},
    createdAt: input.nowIso,
    updatedAt: input.nowIso,
  };
}

export async function publishRun(publish: (channel: string, event: unknown) => Promise<void>, run: StoredRun): Promise<void> {
  await publish(runChannel(run.id), run).catch(() => undefined);
}

/** Claim with a conditional update bumping the fencing token. */
export async function claimRun(repo: DiscoveryRepository, runId: string, nowIso: string, nowMs: number): Promise<StoredRun | null> {
  const leaseOwner = `worker-${randomUUID().slice(0, 8)}`;
  const leaseExpiresAt = new Date(nowMs + LEASE_MS).toISOString();
  return repo.claimRun(runId, leaseOwner, leaseExpiresAt, nowIso);
}

function leaseExpired(run: StoredRun, nowMs: number): boolean {
  if (!run.leaseExpiresAt) return false;
  const t = Date.parse(run.leaseExpiresAt);
  return !Number.isNaN(t) && t <= nowMs;
}

/**
 * Single-run recovery: a running run past its lease is marked failed
 * (retryable) AND its fencing token is bumped so a zombie worker holding
 * the old token can no longer save anything.
 */
export async function recoverStaleRun(
  repo: DiscoveryRepository,
  run: StoredRun,
  publish: (channel: string, event: unknown) => Promise<void>,
  nowMs: number = Date.now(),
): Promise<StoredRun> {
  if (run.status !== 'running' || !leaseExpired(run, nowMs)) return run;
  const failed = await repo.updateRun(run.id, {
    status: 'failed',
    errorCode: 'lease_expired',
    retryable: true,
    updatedAt: new Date(nowMs).toISOString(),
  }, run.fencingToken, true);
  const next = failed || run;
  if (failed) await publishRun(publish, next);
  return next;
}

export type SweepResult = { recovered: StoredRun[]; requeueIds: string[] };

/**
 * Sweeper-on-read for one owner:
 * - expired running  -> failed (retryable) with fencing-token bump;
 * - expired queued   -> claimable again (caller re-dispatches), up to the
 *   MAX_ATTEMPTS cap; past the cap -> failed(attempts_exceeded) with bump.
 */
export async function recoverStaleRuns(
  repo: DiscoveryRepository,
  ownerId: string,
  publish: (channel: string, event: unknown) => Promise<void>,
  nowMs: number = Date.now(),
): Promise<SweepResult> {
  const nowIso = new Date(nowMs).toISOString();
  const recovered: StoredRun[] = [];
  const requeueIds: string[] = [];
  let active: StoredRun[] = [];
  try { active = await repo.listActiveRuns(ownerId); } catch { return { recovered, requeueIds }; }
  for (const run of active) {
    if (!leaseExpired(run, nowMs)) continue;
    if (run.status === 'running') {
      const failed = await repo.updateRun(run.id, {
        status: 'failed', errorCode: 'lease_expired', retryable: true, updatedAt: nowIso,
      }, run.fencingToken, true).catch(() => null);
      if (failed) { recovered.push(failed); await publishRun(publish, failed); }
      continue;
    }
    if (run.status === 'queued') {
      if (run.attempt >= MAX_ATTEMPTS) {
        const failed = await repo.updateRun(run.id, {
          status: 'failed', errorCode: 'attempts_exceeded', retryable: false, updatedAt: nowIso,
        }, run.fencingToken, true).catch(() => null);
        if (failed) { recovered.push(failed); await publishRun(publish, failed); }
      } else {
        requeueIds.push(run.id);
      }
    }
  }
  return { recovered, requeueIds };
}
