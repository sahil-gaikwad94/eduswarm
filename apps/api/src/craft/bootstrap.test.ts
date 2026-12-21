import test from 'node:test';
import assert from 'node:assert/strict';
import { CRAFT_ATTEMPT_COOLDOWN_MS, ensureCraftContent } from './bootstrap.js';
import type { CraftRepository } from './repository.js';

const NOW = Date.parse('2026-06-15T12:00:00.000Z');
const now = () => NOW;
const iso = (offsetMs: number) => new Date(NOW - offsetMs).toISOString();

function fakeRepo(opts: { feedPool?: number; jobPool?: number; feedRun?: any; jobRun?: any }): CraftRepository {
  return {
    counts: async () => ({
      feedPool: opts.feedPool ?? 0,
      jobPool: opts.jobPool ?? 0,
      userArticles: 0, buildBlueprints: 0, userBuildSessions: 0, userFeedProfiles: 0,
      idempotencyKeys: 0, craftSources: 0, craftCompanies: 0,
    }),
    getCraftRun: async (kind: string) => (kind === 'feeds' ? opts.feedRun ?? null : opts.jobRun ?? null),
  } as unknown as CraftRepository;
}

function recorder(failFeeds = false) {
  const calls: string[] = [];
  return {
    calls,
    ingestors: {
      feeds: async () => { calls.push('feeds'); if (failFeeds) throw new Error('provider down'); return {}; },
      jobs: async () => { calls.push('jobs'); return {}; },
    },
  };
}

test('an empty pool boots both workers', async () => {
  const { calls, ingestors } = recorder();
  const result = await ensureCraftContent(fakeRepo({}), { now, ingestors });
  assert.deepEqual(calls, ['feeds', 'jobs']);
  assert.deepEqual(result, { feeds: true, jobs: true });
});

test('a healthy pool does nothing even after a deploy', async () => {
  const { calls, ingestors } = recorder();
  const result = await ensureCraftContent(fakeRepo({ feedPool: 400, jobPool: 300 }), { now, ingestors });
  assert.deepEqual(calls, []);
  assert.deepEqual(result, { feeds: false, jobs: false });
});

test('a recent attempt suppresses a retry storm', async () => {
  const { calls, ingestors } = recorder();
  const recent = { kind: 'feeds', status: 'failed', startedAt: iso(CRAFT_ATTEMPT_COOLDOWN_MS / 2), stats: {} };
  await ensureCraftContent(fakeRepo({ feedRun: recent, jobRun: recent }), { now, ingestors });
  assert.deepEqual(calls, []);
});

test('an old attempt lets the next boot retry', async () => {
  const { calls, ingestors } = recorder();
  const old = { kind: 'feeds', status: 'failed', startedAt: iso(CRAFT_ATTEMPT_COOLDOWN_MS * 2), stats: {} };
  await ensureCraftContent(fakeRepo({ feedRun: old, jobRun: old }), { now, ingestors });
  assert.deepEqual(calls, ['feeds', 'jobs']);
});

test('a failing ingestor never rejects boot and does not stop the other worker', async () => {
  const { calls, ingestors } = recorder(true);
  const result = await ensureCraftContent(fakeRepo({}), { now, ingestors });
  assert.deepEqual(calls, ['feeds', 'jobs']);
  assert.deepEqual(result, { feeds: false, jobs: true });
});

test('an unreachable repository is a quiet no-op', async () => {
  const repo = {
    counts: async () => { throw new Error('mongo down'); },
    getCraftRun: async () => null,
  } as unknown as CraftRepository;
  const { calls, ingestors } = recorder();
  const result = await ensureCraftContent(repo, { now, ingestors });
  assert.deepEqual(calls, []);
  assert.deepEqual(result, { feeds: false, jobs: false });
});
