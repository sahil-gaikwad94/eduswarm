/**
 * Craft ingestion worker CLI (zero-cost, cron-friendly).
 *
 *   tsx src/craft/workerCli.ts feeds | jobs | notes | all
 *   CRAFT_WORKER_MODE=feeds tsx src/craft/workerCli.ts
 *
 * Uses the same store/database selection as the API (Mongo + Redis when
 * MONGODB_URI/REDIS_URL are set, in-memory otherwise for local smoke tests)
 * and the same repository pair as the Craft routes. Run-leases in
 * `craft_runs` make overlapping cron invocations safe. Emits a single JSON
 * summary on stdout for CI logs; structured progress goes to stderr.
 */
import { MemoryCraftRepository, MongoCraftRepository, type CraftRepository } from './repository.js';
import { createStore } from '../store.js';
import { runFeedIngestion } from './feedWorker.js';
import { runJobIngestion } from './jobWorker.js';
import { runFieldNotesJob } from './fieldNotes.js';

export type CraftWorkerMode = 'feeds' | 'jobs' | 'notes' | 'all';
const MODES: CraftWorkerMode[] = ['feeds', 'jobs', 'notes', 'all'];

function parseMode(argv: string[]): CraftWorkerMode {
  const flag = argv.find((arg) => arg.startsWith('--mode='));
  const raw = (flag ? flag.slice('--mode='.length) : argv.find((arg) => !arg.startsWith('-')) || process.env.CRAFT_WORKER_MODE || 'all')
    .trim()
    .toLowerCase();
  const normalized = raw === 'field-notes' || raw === 'fieldnotes' ? 'notes' : raw;
  if (!(MODES as string[]).includes(normalized)) {
    throw new Error(`Unknown Craft worker mode "${raw}". Use one of: ${MODES.join(', ')}`);
  }
  return normalized as CraftWorkerMode;
}

async function main(): Promise<void> {
  const mode = parseMode(process.argv.slice(2));
  const store = createStore();
  let repo: CraftRepository | null = null;
  const startedAt = Date.now();
  const summary: Record<string, unknown> = { ok: true, mode, startedAt: new Date(startedAt).toISOString() };
  try {
    await store.connect();
    const db = store.getDatabase?.() as any;
    repo = db ? new MongoCraftRepository(db) : new MemoryCraftRepository();
    await repo.init();
    if (mode === 'feeds' || mode === 'all') {
      summary.feeds = await runFeedIngestion(repo);
    }
    if (mode === 'jobs' || mode === 'all') {
      summary.jobs = await runJobIngestion(repo);
    }
    if (mode === 'notes' || mode === 'all') {
      summary.notes = await runFieldNotesJob(repo, store);
    }
    summary.durationMs = Date.now() - startedAt;
    console.log(JSON.stringify(summary));
  } catch (error) {
    summary.ok = false;
    summary.durationMs = Date.now() - startedAt;
    summary.error = String((error as Error)?.message || error).slice(0, 400);
    console.log(JSON.stringify(summary));
    process.exitCode = 1;
  } finally {
    await store.close().catch(() => undefined);
  }
}

if (typeof require !== 'undefined' && require.main === module) {
  main().catch((error) => {
    console.error(JSON.stringify({ craft: true, worker: 'cli', error: String((error as Error)?.message || error).slice(0, 400) }));
    process.exitCode = 1;
  });
}

export { parseMode, main };
