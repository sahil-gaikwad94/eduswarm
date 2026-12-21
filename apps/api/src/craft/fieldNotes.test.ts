/**
 * Field-note generator tests: real learner rows in the store, an in-memory
 * Craft repository, an injected runtime fetch, and deterministic clocks.
 * No network and no model: the runtime is either a local fake or unreachable
 * so the deterministic local fallback is exercised.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, type StoredUser } from '../store.js';
import { MemoryCraftRepository, articlePeriodKey } from './repository.js';
import {
  FIELD_NOTE_LOCK_MS,
  generateFieldNote,
  pickFieldNoteDepth,
  recoverStaleArticleLocks,
  runFieldNotesJob,
} from './fieldNotes.js';
import type { StoredFeedItem } from './schemas.js';

const NOW = '2026-06-15T12:00:00.000Z';
const PERIOD = '2026-06';

async function makeUser(store: ReturnType<typeof createStore>, overrides: Partial<StoredUser> = {}): Promise<StoredUser> {
  const id = overrides.id || 'learner-1';
  return store.upsertUser({
    id,
    name: 'Learner One',
    skillLevel: 'intermediate',
    dailyMinutes: 60,
    avatar: {},
    goals: [{ type: 'gate-cs', createdAt: NOW } as any],
    activeGoal: 'gate-cs',
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  } as StoredUser);
}

function feedItem(overrides: Partial<StoredFeedItem> = {}): StoredFeedItem {
  return {
    id: 'feed_1', dedupeKey: 'd1', canonicalUrl: 'https://example.com/gate', url: 'https://example.com/gate',
    title: 'Gate CS algorithms deep dive', sourceId: 'src', sourceName: 'Example', sourceKind: 'rss',
    summary: 'A summary about gate algorithms and dynamic programming.', insights: [], content: 'Content about algorithms.',
    tags: ['algorithms', 'gate'], domain: 'example.com', publishedAt: '2026-06-10T00:00:00.000Z',
    fetchedAt: NOW, score: 2, createdAt: NOW, updatedAt: NOW, expiresAt: '2026-12-31T00:00:00.000Z',
    ...overrides,
  };
}

function runtimeFetchReturning(note: Record<string, unknown>) {
  const calls: Array<{ url: string; payload: any }> = [];
  const fetch = async (input: string, init?: RequestInit) => {
    calls.push({ url: input, payload: init?.body ? JSON.parse(String(init.body)) : null });
    return new Response(JSON.stringify(note), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  return { fetch, calls };
}

// ------------------------------------------------------------------ depth

test('depth is dynamic but an explicit override always wins', () => {
  assert.equal(pickFieldNoteDepth({ dailyMinutes: 10 }, { activityScore: 0 }), 'quick');
  assert.equal(pickFieldNoteDepth({ dailyMinutes: 60 }, { activityScore: 0 }), 'standard');
  assert.equal(pickFieldNoteDepth({ dailyMinutes: 120 }, { activityScore: 35 }), 'deep');
  assert.equal(pickFieldNoteDepth({ dailyMinutes: 10 }, { activityScore: 80 }), 'deep');
  assert.equal(pickFieldNoteDepth({ dailyMinutes: 120 }, { activityScore: 80 }, 'quick'), 'quick');
  assert.equal(pickFieldNoteDepth({ dailyMinutes: 10 }, {}, 'nonsense'), 'quick', 'an unknown override falls back to the computed depth');
});

// ------------------------------------------------------------- generation

test('an unreachable runtime still produces a complete local field note', async () => {
  const store = createStore();
  const repo = new MemoryCraftRepository();
  const user = await makeUser(store);
  await repo.upsertFeedItem(feedItem());

  const result = await generateFieldNote(repo, store, user, {
    now: NOW,
    runtimeUrl: 'http://127.0.0.1:1',
    runtimeFetch: async () => { throw new Error('runtime offline'); },
    log: () => {},
  });
  assert.equal(result.skipped, false);
  assert.equal(result.generatedBy, 'local');
  assert.equal(result.article.status, 'ready');
  assert.equal(result.article.ownerId, user.id);
  assert.equal(result.article.goal, 'gate-cs');
  assert.equal(result.article.periodKey, articlePeriodKey('gate-cs', new Date(NOW)));
  assert.equal(result.article.periodKey, `gate-cs:${PERIOD}`);
  assert.equal((await repo.getUserArticle(user.id, result.article.id))?.lockOwner, null, 'the lock is released after generation');
  assert.ok(result.article.sections.length >= 3);
  assert.equal(result.article.evidence.length, 1, 'grounding evidence comes from the feed pool');
  assert.equal((await repo.listUserArticles(user.id)).length, 1);
});

test('a runtime note is preferred when the runtime answers with a valid shape', async () => {
  const store = createStore();
  const repo = new MemoryCraftRepository();
  const user = await makeUser(store);
  const runtime = runtimeFetchReturning({
    title: 'Runtime note',
    summary: 'From the runtime',
    topics: ['algorithms'],
    sections: [
      { heading: 'One', body: 'First body paragraph with enough detail to read.' },
      { heading: 'Two', body: 'Second body paragraph with enough detail to read.' },
      { heading: 'Three', body: 'Third body paragraph with enough detail to read.' },
    ],
  });
  const result = await generateFieldNote(repo, store, user, {
    now: NOW, depth: 'deep', runtimeUrl: 'http://runtime.test', runtimeFetch: runtime.fetch, log: () => {},
  });
  assert.equal(result.generatedBy, 'runtime');
  assert.equal(result.article.title, 'Runtime note');
  assert.equal(result.article.depth, 'deep');
  assert.equal(runtime.calls.length, 1);
  assert.equal(runtime.calls[0].url, 'http://runtime.test/v1/craft/field-note');
  assert.equal(runtime.calls[0].payload.goal, 'gate-cs');
  assert.equal(runtime.calls[0].payload.periodKey, `gate-cs:${PERIOD}`);
});

test('a malformed runtime reply falls back locally instead of failing the month', async () => {
  const store = createStore();
  const repo = new MemoryCraftRepository();
  const user = await makeUser(store);
  const runtime = runtimeFetchReturning({ title: '', sections: [] });
  const result = await generateFieldNote(repo, store, user, {
    now: NOW, runtimeUrl: 'http://runtime.test', runtimeFetch: runtime.fetch, log: () => {},
  });
  assert.equal(result.generatedBy, 'local');
  assert.equal(result.article.status, 'ready');
  assert.ok(result.article.title.length > 0);
});

test('one note per learner/goal/month is reused unless a regeneration is forced', async () => {
  const store = createStore();
  const repo = new MemoryCraftRepository();
  const user = await makeUser(store);

  const first = await generateFieldNote(repo, store, user, { now: NOW, log: () => {} });
  assert.equal(first.skipped, false);
  const second = await generateFieldNote(repo, store, user, { now: NOW, log: () => {} });
  assert.equal(second.skipped, true);
  assert.equal(second.reason, 'exists');
  assert.equal(second.article.id, first.article.id);

  const forced = await generateFieldNote(repo, store, user, { now: NOW, force: true, log: () => {} });
  assert.equal(forced.skipped, false);
  assert.equal(forced.article.id, first.article.id, 'the same row is regenerated, never duplicated');
  assert.equal((await repo.listUserArticles(user.id)).length, 1);
});

test('a live article lock blocks a second writer; releasing it unblocks', async () => {
  const store = createStore();
  const repo = new MemoryCraftRepository();
  const user = await makeUser(store);
  const first = await generateFieldNote(repo, store, user, { now: NOW, log: () => {} });
  const lockExpiresAt = new Date(Date.parse(NOW) + FIELD_NOTE_LOCK_MS).toISOString();
  assert.ok(await repo.claimUserArticle(user.id, first.article.id, 'other-writer', lockExpiresAt, NOW));

  const blocked = await generateFieldNote(repo, store, user, { now: NOW, force: true, log: () => {} });
  assert.equal(blocked.skipped, true);
  assert.equal(blocked.reason, 'locked');

  assert.equal(await repo.releaseUserArticleLock(user.id, first.article.id, 'other-writer'), true);
  const unblocked = await generateFieldNote(repo, store, user, { now: NOW, force: true, log: () => {} });
  assert.equal(unblocked.skipped, false);
});

test('stale locks from a crashed writer are recovered', async () => {
  const store = createStore();
  const repo = new MemoryCraftRepository();
  const user = await makeUser(store);
  const first = await generateFieldNote(repo, store, user, { now: NOW, log: () => {} });
  await repo.claimUserArticle(user.id, first.article.id, 'crashed-writer', '2026-06-15T11:00:00.000Z', NOW);

  assert.equal(await recoverStaleArticleLocks(repo, NOW), 1);
  const row = await repo.getUserArticle(user.id, first.article.id);
  assert.equal(row?.lockOwner, null);
});

test('an SSE caller can pass its own lock holder and keeps ownership of the lock', async () => {
  const store = createStore();
  const repo = new MemoryCraftRepository();
  const user = await makeUser(store);
  const first = await generateFieldNote(repo, store, user, { now: NOW, log: () => {} });
  const holder = 'sse-holder';
  const lockExpiresAt = new Date(Date.parse(NOW) + FIELD_NOTE_LOCK_MS).toISOString();
  assert.ok(await repo.claimUserArticle(user.id, first.article.id, holder, lockExpiresAt, NOW));

  const result = await generateFieldNote(repo, store, user, {
    now: NOW, force: true, articleId: first.article.id, lockHolder: holder, log: () => {},
  });
  assert.equal(result.skipped, false);
  const row = await repo.getUserArticle(user.id, first.article.id);
  assert.equal(row?.lockOwner, holder, 'the external caller releases the lock, not the generator');
});

test('generateFieldNote rejects an article id the owner does not own', async () => {
  const store = createStore();
  const repo = new MemoryCraftRepository();
  const user = await makeUser(store);
  await assert.rejects(
    generateFieldNote(repo, store, user, { now: NOW, articleId: 'article_missing', log: () => {} }),
    /Article not found/,
  );
});

// --------------------------------------------------------------- job runner

test('the field-notes job iterates learners, leases the run and skips existing notes', async () => {
  const store = createStore();
  const repo = new MemoryCraftRepository();
  const user = await makeUser(store);

  const first = await runFieldNotesJob(repo, store, { now: NOW, log: () => {} });
  assert.equal(first.claimed, true);
  assert.equal(first.targets, 1, 'users come from store.listUsers when none are passed');
  assert.equal(first.generated, 1);
  assert.equal(first.failed, 0);

  const second = await runFieldNotesJob(repo, store, { now: NOW, log: () => {} });
  assert.equal(second.claimed, true, 'the lease is released when the run finishes');
  assert.equal(second.skipped, 1);

  await repo.claimCraftRun('field-notes', 'other-worker', '2026-06-15T13:00:00.000Z', NOW);
  const blocked = await runFieldNotesJob(repo, store, { now: NOW, log: () => {} });
  assert.equal(blocked.claimed, false);
  assert.equal(blocked.targets, 0);
});

test('the field-notes job isolates one failing learner', async () => {
  const store = createStore();
  const repo = new MemoryCraftRepository();
  const good = await makeUser(store, { id: 'learner-good' });
  const bad = await makeUser(store, { id: 'learner-bad' });
  const brokenRepo = Object.create(repo) as MemoryCraftRepository;
  brokenRepo.claimUserArticle = async () => { throw new Error('db hiccup'); };

  const stats = await runFieldNotesJob(brokenRepo, store, { now: NOW, users: [bad, good], maxUsers: 10, log: () => {} });
  assert.equal(stats.targets, 2);
  assert.equal(stats.failed, 2);
  assert.equal(stats.generated, 0);
  assert.equal(stats.failures.length, 2);
  assert.match(stats.failures[0].error, /db hiccup/);
});
