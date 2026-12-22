/**
 * Self-healing Craft content bootstrap.
 *
 * A fresh deployment has an empty editorial pool and no worker has run yet,
 * so every learner opens Read to "the edition is being assembled". On API
 * boot we check the pool and the last ingestion attempt and kick the real
 * workers off in the background when content is thin or stale.
 *
 * Safety across a fleet:
 *  - the workers claim a lease in `craft_runs`, so exactly one instance
 *    fetches even when a hundred boot at the same moment;
 *  - a 15-minute attempt cooldown stops restart storms from hammering
 *    providers when sources are down;
 *  - failures are logged and swallowed: boot must never depend on the
 *    network.
 */
import type { CraftRepository } from './repository.js';
import { runFeedIngestion } from './feedWorker.js';
import { runJobIngestion } from './jobWorker.js';

/** Below this many pool rows the edition is effectively empty. */
export const CRAFT_THIN_POOL = 25;
export const CRAFT_ATTEMPT_COOLDOWN_MS = 15 * 60_000;

export type CraftIngestors = {
  feeds: (repo: CraftRepository) => Promise<unknown>;
  jobs: (repo: CraftRepository) => Promise<unknown>;
};

export type CraftBootstrapResult = { feeds: boolean; jobs: boolean };

function attemptedRecently(startedAt: string | null | undefined, nowMs: number): boolean {
  const started = Date.parse(startedAt || '');
  return Number.isFinite(started) && nowMs - started < CRAFT_ATTEMPT_COOLDOWN_MS;
}

export async function ensureCraftContent(
  repo: CraftRepository,
  opts: { now?: () => number; ingestors?: CraftIngestors; thinPool?: number } = {},
): Promise<CraftBootstrapResult> {
  const nowMs = (opts.now || Date.now)();
  const thin = opts.thinPool ?? CRAFT_THIN_POOL;
  // API-boot bootstrap never runs cron-only excerpt extraction (linkedom /
  // defuddle stay in workerCli.ts feeds on GitHub Actions).
  const ingestors: CraftIngestors = opts.ingestors || {
    feeds: (repo) => runFeedIngestion(repo, { maxExcerptExtractionsPerSource: 0 }),
    jobs: runJobIngestion,
  };
  const done: CraftBootstrapResult = { feeds: false, jobs: false };

  const [counts, feedRun, jobRun] = await Promise.all([
    repo.counts().catch(() => null),
    repo.getCraftRun('feeds').catch(() => null),
    repo.getCraftRun('jobs').catch(() => null),
  ]);
  if (!counts) return done;

  const run = async (name: 'feeds' | 'jobs', ingestor: (repo: CraftRepository) => Promise<unknown>): Promise<boolean> => {
    try {
      await ingestor(repo);
      return true;
    } catch (error) {
      console.error(JSON.stringify({
        kind: 'craft_bootstrap_ingest_failed', worker: name,
        error: String((error as Error)?.message || error).slice(0, 300),
      }));
      return false;
    }
  };

  // Sequential on purpose: both workers sync the same source/company registry.
  if (Number(counts.feedPool || 0) < thin && !attemptedRecently(feedRun?.startedAt, nowMs)) {
    done.feeds = await run('feeds', ingestors.feeds);
  }
  if (Number(counts.jobPool || 0) < thin && !attemptedRecently(jobRun?.startedAt, nowMs)) {
    done.jobs = await run('jobs', ingestors.jobs);
  }
  return done;
}
