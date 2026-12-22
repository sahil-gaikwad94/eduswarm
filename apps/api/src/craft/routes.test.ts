/**
 * Craft Read API route tests on an in-memory harness: MemoryStore + Memory
 * Craft repository, injected auth (header), runtime fetch and clocks.
 * Covers guest vs personalized reads, sanitized mutations, idempotency
 * (replay + in-progress 409), rate limits, owner-only 404 hiding and the SSE
 * stream (headers, heartbeat, on-demand generation, done payload).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { createStore, type StoredUser } from '../store.js';
import { MemoryCraftRepository } from './repository.js';
import { registerCraftRoutes } from './routes.js';
import type { StoredFeedItem, StoredJobItem, StoredUserArticle } from './schemas.js';

const NOW = '2026-06-15T12:00:00.000Z';

type RuntimeFetch = (input: string, init?: RequestInit) => Promise<Response>;

type HarnessOpts = {
  rateLimits?: Record<string, number>;
  heartbeatMs?: number;
  runtimeFetch?: RuntimeFetch;
  runtime?: string;
  readFullText?: (url: string) => Promise<{ title?: string; text: string; wordCount?: number; sourceTier?: string } | null>;
};

type Harness = Awaited<ReturnType<typeof makeHarness>>;

async function makeHarness(opts: HarnessOpts = {}) {
  const store = createStore();
  const repo = new MemoryCraftRepository();
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  const users = new Map<string, StoredUser>();
  const ensureUser = async (id: string): Promise<StoredUser> => {
    const existing = users.get(id);
    if (existing) return existing;
    const user = {
      id, name: id, skillLevel: 'beginner', dailyMinutes: 60, avatar: {},
      goals: [], activeGoal: 'gate-cs', createdAt: NOW, updatedAt: NOW,
    } as StoredUser;
    users.set(id, user);
    await store.upsertUser(user);
    return user;
  };
  const requireUser = async (req: any, res: any) => {
    const id = String(req.headers['x-test-user'] || '');
    if (!id) { res.status(401).json({ error: 'Authentication required' }); return null; }
    return ensureUser(id);
  };
  const optionalUser = async (req: any) => {
    const id = String(req.headers['x-test-user'] || '');
    return id ? ensureUser(id) : null;
  };
  registerCraftRoutes(app, {
    repo,
    store,
    requireUser,
    optionalUser,
    param: (value) => (Array.isArray(value) ? value[0] ?? '' : value ?? ''),
    now: () => NOW,
    runtime: opts.runtime ?? 'http://runtime.test',
    runtimeFetch: opts.runtimeFetch,
    heartbeatMs: opts.heartbeatMs,
    rateLimits: opts.rateLimits as any,
    readFullText: opts.readFullText,
  });
  return { app, store, repo, users };
}

type Reply = { status: number; body: any; raw: string; headers: http.IncomingHttpHeaders };

function request(app: express.Express, path: string, options: { method?: string; headers?: Record<string, string>; body?: unknown } = {}): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, () => {
      const address = server.address() as any;
      const req = http.request({
        hostname: '127.0.0.1',
        port: address.port,
        path,
        method: options.method || 'GET',
        headers: { 'content-type': 'application/json', ...(options.headers || {}) },
      }, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          server.close();
          let body: any = null;
          try { body = data ? JSON.parse(data) : null; } catch { body = null; }
          resolve({ status: res.statusCode || 0, body, raw: data, headers: res.headers });
        });
      });
      req.on('error', (error) => { server.close(); reject(error); });
      if (options.body !== undefined) req.write(typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
      req.end();
    });
  });
}

function feedItem(overrides: Partial<StoredFeedItem> = {}): StoredFeedItem {
  const id = overrides.id || 'feed_1';
  return {
    id, dedupeKey: `dedupe-${id}`, canonicalUrl: 'https://example.com/post', url: 'https://example.com/post',
    title: 'A post', sourceId: 'source-1', sourceName: 'Source one', sourceKind: 'rss',
    summary: 'Summary', insights: ['Insight'], content: 'Body', tags: ['typescript'], domain: 'example.com',
    matchedSubject: 'engineering-mathematics', readingMinutes: 4,
    publishedAt: '2026-06-10T00:00:00.000Z', fetchedAt: NOW, score: 1, createdAt: NOW, updatedAt: NOW,
    expiresAt: '2026-12-31T00:00:00.000Z', ...overrides,
  };
}

function jobItem(overrides: Partial<StoredJobItem> = {}): StoredJobItem {
  const id = overrides.id || 'job_1';
  return {
    id, dedupeKey: `job-dedupe-${id}`, companyId: 'greenhouse:acme', company: 'Acme', source: 'greenhouse',
    title: 'Backend Engineer', url: 'https://jobs.example.com/acme/backend', location: 'Remote',
    remote: true, workplaceType: 'remote', employmentType: 'full_time', seniority: 'mid', description: 'Build reliable distributed services.',
    tags: ['backend', 'typescript'], salary: '$140k-$170k', publishedAt: '2026-06-12T00:00:00.000Z',
    fetchedAt: NOW, createdAt: NOW, updatedAt: NOW, expiresAt: '2026-12-31T00:00:00.000Z', ...overrides,
  };
}

async function seedArticle(repo: MemoryCraftRepository, overrides: Partial<StoredUserArticle> = {}): Promise<StoredUserArticle> {
  return repo.saveUserArticle({
    id: 'article_1', ownerId: 'user-a', goal: 'gate-cs', periodKey: 'gate-cs:2026-06',
    title: 'Monthly note', summary: 'Summary', depth: 'standard', readingMinutes: 3,
    topics: ['algorithms'], sections: [{ heading: 'Month at a glance', body: 'Existing body text.' }],
    evidence: [], delta: { weakTopics: ['algorithms'], current: { reviews: 5, topicsCompleted: 2 } },
    status: 'pending', error: null, lockOwner: null, lockExpiresAt: null, createdAt: NOW, updatedAt: NOW,
    ...overrides,
  });
}

function noteFetch(): RuntimeFetch {
  return async () => new Response(JSON.stringify({
    title: 'Generated note',
    summary: 'Generated summary',
    topics: ['algorithms'],
    sections: [
      { heading: 'One', body: 'First section body with enough words to be useful.' },
      { heading: 'Two', body: 'Second section body with enough words to be useful.' },
      { heading: 'Three', body: 'Third section body with enough words to be useful.' },
    ],
  }), { status: 200, headers: { 'content-type': 'application/json' } });
}

function expandFetch(heading = 'New practice section', body = 'A'.repeat(80)): RuntimeFetch {
  return async () => new Response(JSON.stringify({ heading, body }), { status: 200, headers: { 'content-type': 'application/json' } });
}

// ------------------------------------------------------------------- feed

test('the feed is guest-open and never creates a demo identity', async () => {
  const h = await makeHarness();
  await h.repo.upsertFeedItem(feedItem({ id: 'feed_2', publishedAt: '2026-06-09T00:00:00.000Z' }));
  await h.repo.upsertFeedItem(feedItem({ id: 'feed_1', publishedAt: '2026-06-10T00:00:00.000Z' }));

  const reply = await request(h.app, '/api/craft/read/feed');
  assert.equal(reply.status, 200);
  assert.equal(reply.body.personalized, false);
  assert.equal(reply.body.goal, null);
  assert.deepEqual(reply.body.items.map((item: any) => item.id), ['feed_1', 'feed_2']);
  assert.equal('rank' in reply.body.items[0], false, 'guests get the objective order, no personal rank');
  assert.equal(reply.body.items[0].matchedSubject, 'engineering-mathematics');
  assert.equal(reply.body.items[0].readingMinutes, 4);
  assert.equal(h.users.size, 0);
  assert.equal(await h.store.getUser('demo-user'), null);
  assert.ok(reply.headers['x-correlation-id']);
});

test('the feed validates and applies query parameters', async () => {
  const h = await makeHarness();
  await h.repo.upsertFeedItem(feedItem({ id: 'feed_ml', tags: ['ml'], sourceKind: 'arxiv', sourceId: 'arxiv-cs' }));
  await h.repo.upsertFeedItem(feedItem({ id: 'feed_web', tags: ['web'], sourceKind: 'rss', sourceId: 'blog', publishedAt: '2026-06-09T00:00:00.000Z' }));

  assert.deepEqual((await request(h.app, '/api/craft/read/feed?tags=ml')).body.items.map((item: any) => item.id), ['feed_ml']);
  assert.deepEqual((await request(h.app, '/api/craft/read/feed?sourceKind=arxiv')).body.items.map((item: any) => item.id), ['feed_ml']);
  assert.deepEqual((await request(h.app, '/api/craft/read/feed?sourceId=blog')).body.items.map((item: any) => item.id), ['feed_web']);
  assert.deepEqual((await request(h.app, '/api/craft/read/feed?since=2026-06-10T00:00:00.000Z')).body.items.map((item: any) => item.id), ['feed_ml']);

  for (const bad of ['limit=0', 'limit=abc', 'cursor=not-a-cursor', 'sourceKind=unknown', 'since=not-a-date', 'sourceId=%21%21%21']) {
    const reply = await request(h.app, `/api/craft/read/feed?${bad}`);
    assert.equal(reply.status, 400, bad);
    assert.ok(reply.body.code, bad);
  }
});

test('a signed-in feed filters mutes/hides and ranks by profile signals', async () => {
  const h = await makeHarness();
  await h.repo.saveFeedProfile({
    ownerId: 'user-a', goal: 'gate-cs', instructions: 'prefer algorithms', mutedSources: ['muted-src'], mutedDomains: [],
    preferredTags: ['algorithms'], tagWeights: { algorithms: 6 }, sourceWeights: {}, hiddenUrls: ['https://hidden.example.com/'],
    savedItemIds: [], createdAt: NOW, updatedAt: NOW,
  });
  await h.repo.upsertFeedItem(feedItem({ id: 'feed_muted', sourceId: 'muted-src', publishedAt: '2026-06-12T00:00:00.000Z' }));
  await h.repo.upsertFeedItem(feedItem({ id: 'feed_hidden', canonicalUrl: 'https://hidden.example.com/', url: 'https://hidden.example.com/', publishedAt: '2026-06-11T00:00:00.000Z' }));
  await h.repo.upsertFeedItem(feedItem({ id: 'feed_algo', tags: ['algorithms'], publishedAt: '2026-06-10T00:00:00.000Z' }));
  await h.repo.upsertFeedItem(feedItem({ id: 'feed_other', tags: ['cooking'], sourceId: 'other-src', publishedAt: '2026-06-09T00:00:00.000Z' }));

  const reply = await request(h.app, '/api/craft/read/feed', { headers: { 'x-test-user': 'user-a' } });
  assert.equal(reply.status, 200);
  assert.equal(reply.body.personalized, true);
  assert.equal(reply.body.goal, 'gate-cs');
  assert.deepEqual(reply.body.items.map((item: any) => item.id), ['feed_algo', 'feed_other']);
  assert.ok(reply.body.items[0].rank > reply.body.items[1].rank);
  assert.equal(reply.body.items[0].saved, false);
});

// ----------------------------------------------------------- instructions

test('instructions are owner-only, sanitized and persisted per goal', async () => {
  const h = await makeHarness();
  assert.equal((await request(h.app, '/api/craft/read/instructions', { method: 'PUT', body: { instructions: 'x' } })).status, 401);

  const reply = await request(h.app, '/api/craft/read/instructions', {
    method: 'PUT',
    headers: { 'x-test-user': 'user-a' },
    body: { instructions: '<b>Prefer</b> systems &amp; ML\n\nwith fewer listicles', goal: 'web-dev' },
  });
  assert.equal(reply.status, 200);
  assert.equal(reply.body.ok, true);
  assert.equal(reply.body.goal, 'web-dev');
  assert.equal(reply.body.instructions, 'Prefer systems & ML\nwith fewer listicles');
  const stored = await h.repo.getFeedProfile('user-a', 'web-dev');
  assert.equal(stored?.instructions, 'Prefer systems & ML\nwith fewer listicles');

  const badType = await request(h.app, '/api/craft/read/instructions', { method: 'PUT', headers: { 'x-test-user': 'user-a' }, body: { instructions: 5 } });
  assert.equal(badType.status, 400);
  assert.equal(badType.body.code, 'BAD_INSTRUCTIONS');
  const tooLong = await request(h.app, '/api/craft/read/instructions', { method: 'PUT', headers: { 'x-test-user': 'user-a' }, body: { instructions: 'x'.repeat(20_001) } });
  assert.equal(tooLong.status, 400);
  assert.equal(tooLong.body.code, 'INSTRUCTIONS_TOO_LONG');
});

// ---------------------------------------------------------------- feedback

test('feedback updates weights, saves and hides items', async () => {
  const h = await makeHarness();
  await h.repo.upsertFeedItem(feedItem({ id: 'feed_1', tags: ['algorithms'], canonicalUrl: 'https://example.com/post', url: 'https://example.com/post' }));
  const headers = { 'x-test-user': 'user-a' };

  const saved = await request(h.app, '/api/craft/read/feedback', { method: 'POST', headers, body: { signal: 'save', itemId: 'feed_1' } });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.item.saved, true);
  assert.deepEqual(saved.body.profile.savedItemIds, ['feed_1']);
  assert.ok(saved.body.profile.tagWeights.algorithms > 0);

  const more = await request(h.app, '/api/craft/read/feedback', { method: 'POST', headers, body: { signal: 'more', itemId: 'feed_1' } });
  assert.equal(more.status, 200);
  assert.ok(more.body.profile.tagWeights.algorithms > saved.body.profile.tagWeights.algorithms);
  assert.ok(more.body.profile.sourceWeights['source-1'] > 0);

  const hidden = await request(h.app, '/api/craft/read/feedback', { method: 'POST', headers, body: { signal: 'hide', url: 'https://example.com/post' } });
  assert.equal(hidden.status, 200);
  assert.deepEqual(hidden.body.profile.hiddenUrls, ['https://example.com/post']);
  assert.deepEqual((await request(h.app, '/api/craft/read/feed', { headers })).body.items, []);

  assert.equal((await request(h.app, '/api/craft/read/feedback', { method: 'POST', headers, body: { signal: 'nope', itemId: 'feed_1' } })).status, 400);
  assert.equal((await request(h.app, '/api/craft/read/feedback', { method: 'POST', headers, body: { signal: 'more' } })).status, 400);
  assert.equal((await request(h.app, '/api/craft/read/feedback', { method: 'POST', headers, body: { signal: 'more', itemId: 'missing-item' } })).status, 404);
});

test('mutations replay completed idempotency keys and reject concurrent duplicates', async () => {
  const h = await makeHarness();
  await h.repo.upsertFeedItem(feedItem({ id: 'feed_1', tags: ['algorithms'] }));
  const headers = { 'x-test-user': 'user-a', 'idempotency-key': 'K1' };

  const first = await request(h.app, '/api/craft/read/feedback', { method: 'POST', headers, body: { signal: 'more', itemId: 'feed_1' } });
  assert.equal(first.status, 200);
  const replay = await request(h.app, '/api/craft/read/feedback', { method: 'POST', headers, body: { signal: 'more', itemId: 'feed_1' } });
  assert.equal(replay.status, 200);
  assert.equal(replay.headers['idempotency-replayed'], 'true');
  assert.deepEqual(replay.body, first.body, 'the stored response is replayed, work runs once');
  assert.equal(replay.body.profile.tagWeights.algorithms, first.body.profile.tagWeights.algorithms, 'the weight was bumped exactly once');

  await h.repo.beginIdempotency('user-a', 'craft:feedback', 'K2', NOW);
  const concurrent = await request(h.app, '/api/craft/read/feedback', { method: 'POST', headers: { ...headers, 'idempotency-key': 'K2' }, body: { signal: 'more', itemId: 'feed_1' } });
  assert.equal(concurrent.status, 409);
  assert.equal(concurrent.body.code, 'IDEMPOTENCY_IN_PROGRESS');
  assert.equal(concurrent.body.retryable, true);

  const invalid = await request(h.app, '/api/craft/read/feedback', { method: 'POST', headers: { ...headers, 'idempotency-key': 'has space' }, body: { signal: 'more', itemId: 'feed_1' } });
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.code, 'BAD_IDEMPOTENCY_KEY');
});

test('per-user rate limits return 429 with Retry-After', async () => {
  const h = await makeHarness({ rateLimits: { feedback: 1 } });
  await h.repo.upsertFeedItem(feedItem({ id: 'feed_1' }));
  const headers = { 'x-test-user': 'user-a' };
  assert.equal((await request(h.app, '/api/craft/read/feedback', { method: 'POST', headers, body: { signal: 'more', itemId: 'feed_1' } })).status, 200);
  const limited = await request(h.app, '/api/craft/read/feedback', { method: 'POST', headers, body: { signal: 'more', itemId: 'feed_1' } });
  assert.equal(limited.status, 429);
  assert.equal(limited.body.code, 'RATE_LIMITED');
  assert.equal(limited.headers['retry-after'], '60');
});

// -------------------------------------------------------------------- SSE

test('the article stream sends SSE headers, sections and a done event', async () => {
  const h = await makeHarness({ runtimeFetch: noteFetch() });
  await seedArticle(h.repo);
  const reply = await request(h.app, '/api/craft/read/articles/article_1/stream', { headers: { 'x-test-user': 'user-a' } });
  assert.equal(reply.status, 200);
  assert.match(String(reply.headers['content-type']), /text\/event-stream/);
  assert.equal(reply.headers['x-accel-buffering'], 'no');
  assert.match(reply.raw, /event: meta/);
  assert.match(reply.raw, /event: status\ndata: \{"status":"generating"\}/);
  assert.match(reply.raw, /event: section/);
  assert.match(reply.raw, /event: done/);
  const doneLine = reply.raw.split('\n').filter((line) => line.startsWith('data: ') && line.includes('"ok":true')).pop();
  const done = JSON.parse(String(doneLine).slice(6));
  assert.equal(done.ok, true);
  assert.equal(done.generatedBy, 'runtime');
  assert.equal(done.article.status, 'ready');
  assert.equal(done.article.sections.length, 3);
  const stored = await h.repo.getUserArticle('user-a', 'article_1');
  assert.equal(stored?.status, 'ready');
  assert.equal(stored?.lockOwner, null, 'the stream releases its lock');
});

test('the stream heartbeats while generation is slow', async () => {
  const slowNote: RuntimeFetch = async () => {
    await new Promise((resolve) => setTimeout(resolve, 90));
    return noteFetch()('http://runtime.test/v1/craft/field-note', {});
  };
  const h = await makeHarness({ runtimeFetch: slowNote, heartbeatMs: 20 });
  await seedArticle(h.repo);
  const reply = await request(h.app, '/api/craft/read/articles/article_1/stream', { headers: { 'x-test-user': 'user-a' } });
  assert.equal(reply.status, 200);
  assert.match(reply.raw, /: heartbeat/);
});

test('a ready article streams without generating, and foreign owners get 404', async () => {
  const h = await makeHarness({ runtimeFetch: async () => { throw new Error('must not be called'); } });
  await seedArticle(h.repo, { status: 'ready' });
  const reply = await request(h.app, '/api/craft/read/articles/article_1/stream', { headers: { 'x-test-user': 'user-a' } });
  assert.equal(reply.status, 200);
  assert.doesNotMatch(reply.raw, /event: status/);
  assert.match(reply.raw, /event: section/);
  assert.match(reply.raw, /event: done/);

  const foreign = await request(h.app, '/api/craft/read/articles/article_1/stream', { headers: { 'x-test-user': 'user-b' } });
  assert.equal(foreign.status, 404);
  assert.equal(foreign.body.code, 'NOT_FOUND');
  assert.equal((await request(h.app, '/api/craft/read/articles/-bad-/stream', { headers: { 'x-test-user': 'user-a' } })).status, 400);
  assert.equal((await request(h.app, '/api/craft/read/articles/article_1/stream')).status, 401);
});

test('the stream falls back locally when the runtime fails', async () => {
  const h = await makeHarness({ runtimeFetch: async () => { throw new Error('runtime offline'); } });
  await seedArticle(h.repo);
  const reply = await request(h.app, '/api/craft/read/articles/article_1/stream', { headers: { 'x-test-user': 'user-a' } });
  assert.equal(reply.status, 200);
  assert.match(reply.raw, /event: done/);
  const stored = await h.repo.getUserArticle('user-a', 'article_1');
  assert.equal(stored?.status, 'ready');
  assert.ok((stored?.sections.length || 0) >= 3);
});

// ----------------------------------------------------------------- expand

test('expand appends a runtime section, recalculates reading time and is idempotent', async () => {
  const h = await makeHarness({ runtimeFetch: expandFetch() });
  await seedArticle(h.repo, { status: 'ready' });
  const headers = { 'x-test-user': 'user-a', 'idempotency-key': 'E1' };
  const first = await request(h.app, '/api/craft/read/articles/article_1/expand', { method: 'POST', headers, body: { focus: 'dynamic programming' } });
  assert.equal(first.status, 200);
  assert.equal(first.body.expandedBy, 'runtime');
  assert.equal(first.body.section.heading, 'New practice section');
  assert.equal(first.body.article.sections.length, 2);
  assert.ok(first.body.article.readingMinutes >= 1);

  const replay = await request(h.app, '/api/craft/read/articles/article_1/expand', { method: 'POST', headers, body: { focus: 'dynamic programming' } });
  assert.equal(replay.status, 200);
  assert.equal(replay.headers['idempotency-replayed'], 'true');
  assert.deepEqual(replay.body, first.body);
  assert.equal((await h.repo.getUserArticle('user-a', 'article_1'))?.sections.length, 2, 'the section was appended once');
});

test('expand falls back locally with a unique heading when the runtime is down', async () => {
  const h = await makeHarness({ runtimeFetch: async () => { throw new Error('down'); } });
  await seedArticle(h.repo, { status: 'ready' });
  const reply = await request(h.app, '/api/craft/read/articles/article_1/expand', { method: 'POST', headers: { 'x-test-user': 'user-a' }, body: { focus: 'algorithms' } });
  assert.equal(reply.status, 200);
  assert.equal(reply.body.expandedBy, 'local');
  assert.ok(reply.body.section.heading.length > 0);
  assert.ok(reply.body.section.body.length >= 40);
  const headings = reply.body.article.sections.map((section: any) => section.heading.toLowerCase());
  assert.equal(new Set(headings).size, headings.length, 'headings stay unique');
});

test('expand hides foreign articles, rejects unready ones and honours live locks', async () => {
  const h = await makeHarness({ runtimeFetch: expandFetch() });
  await seedArticle(h.repo, { status: 'ready' });
  assert.equal((await request(h.app, '/api/craft/read/articles/article_1/expand', { method: 'POST', headers: { 'x-test-user': 'user-b' }, body: {} })).status, 404);

  await seedArticle(h.repo, { id: 'article_pending', periodKey: 'gate-cs:2026-05', status: 'pending' });
  const pending = await request(h.app, '/api/craft/read/articles/article_pending/expand', { method: 'POST', headers: { 'x-test-user': 'user-a' }, body: {} });
  assert.equal(pending.status, 409);
  assert.equal(pending.body.code, 'ARTICLE_NOT_READY');

  await h.repo.claimUserArticle('user-a', 'article_1', 'other-writer', '2026-06-15T13:00:00.000Z', NOW);
  const busy = await request(h.app, '/api/craft/read/articles/article_1/expand', { method: 'POST', headers: { 'x-test-user': 'user-a' }, body: {} });
  assert.equal(busy.status, 409);
  assert.equal(busy.body.code, 'ARTICLE_BUSY');
});


// -------------------------------------------------------------------- jobs

test('job views omit unspecified employment types and keep workplaceType', async () => {
  const h = await makeHarness();
  await h.repo.upsertJobItem(jobItem({ id: 'job_unspec', workplaceType: 'hybrid', remote: false, employmentType: 'unspecified' }));
  const reply = await request(h.app, '/api/craft/read/jobs');
  assert.equal(reply.status, 200);
  assert.equal(reply.body.items[0].workplaceType, 'hybrid');
  assert.equal('employmentType' in reply.body.items[0], false);
  assert.equal(reply.body.items[0].remote, false);
});

test('jobs are guest-open, filterable and honour signed-in hides/saves', async () => {
  const h = await makeHarness();
  await h.repo.upsertJobItem(jobItem({ id: 'job_old', url: 'https://jobs.example.com/acme/old', publishedAt: '2026-06-10T00:00:00.000Z', remote: false }));
  await h.repo.upsertJobItem(jobItem({ id: 'job_new', url: 'https://jobs.example.com/acme/new' }));

  const guest = await request(h.app, '/api/craft/read/jobs');
  assert.equal(guest.status, 200);
  assert.equal(guest.body.personalized, false);
  assert.deepEqual(guest.body.items.map((item: any) => item.id), ['job_new', 'job_old']);
  assert.equal(guest.body.items[0].company, 'Acme');
  assert.equal(guest.body.items[0].workplaceType, 'remote');
  assert.equal(guest.body.items[0].saved, false);
  assert.equal(h.users.size, 0);

  assert.deepEqual((await request(h.app, '/api/craft/read/jobs?remote=true')).body.items.map((item: any) => item.id), ['job_new']);
  assert.deepEqual((await request(h.app, '/api/craft/read/jobs?tag=backend&company=Acme')).body.items.map((item: any) => item.id), ['job_new', 'job_old']);
  for (const bad of ['limit=0', 'limit=abc', 'cursor=nope', 'remote=maybe', 'tag=%21', 'since=nope']) {
    assert.equal((await request(h.app, `/api/craft/read/jobs?${bad}`)).status, 400, bad);
  }

  await h.repo.saveFeedProfile({
    ownerId: 'user-a', goal: 'gate-cs', instructions: '', mutedSources: [], mutedDomains: [],
    preferredTags: [], tagWeights: {}, sourceWeights: {}, hiddenUrls: ['https://jobs.example.com/acme/new'],
    savedItemIds: ['job_old'], createdAt: NOW, updatedAt: NOW,
  });
  const personal = await request(h.app, '/api/craft/read/jobs', { headers: { 'x-test-user': 'user-a' } });
  assert.equal(personal.status, 200);
  assert.equal(personal.body.personalized, true);
  assert.deepEqual(personal.body.items.map((item: any) => item.id), ['job_old']);
  assert.equal(personal.body.items[0].saved, true);
});

// ------------------------------------------------------------ build plans

test('build plans generate once, replay from storage and persist the step', async () => {
  let runtimeCalls = 0;
  const h = await makeHarness({
    runtimeFetch: async (input, init) => {
      if (String(input).endsWith('/v1/craft/build-plan')) {
        runtimeCalls += 1;
        const body = JSON.parse(String(init?.body || '{}'));
        assert.equal(body.title, 'A post');
        return new Response(JSON.stringify({
          title: 'Build a tiny cache', pitch: 'Hands-on.', minutes: 30,
          steps: [
            { title: 'One', task: 'Run it.', code: 'print(1)', language: 'python', checkpoint: 'Prints 1.' },
            { title: 'Two', task: 'Change it.', code: 'print(2)', language: 'py' },
            { title: 'Three', task: 'Break it.', code: 'print(3)', language: 'text' },
          ],
          stretch: ['Add tests'],
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      return new Response('{}', { status: 200 });
    },
  });
  await h.repo.upsertFeedItem(feedItem({ id: 'feed_build' }));
  const headers = { 'x-test-user': 'builder' };

  const first = await request(h.app, '/api/craft/build/plan', { method: 'POST', headers, body: { itemId: 'feed_build' } });
  assert.equal(first.status, 200, first.raw);
  assert.equal(first.body.plan.title, 'Build a tiny cache');
  assert.equal(first.body.plan.steps.length, 3);
  assert.equal(first.body.plan.steps[1].language, 'python');
  assert.equal(first.body.plan.generatedBy, 'runtime');
  assert.equal(first.body.plan.currentStep, 0);
  const sessionId = first.body.plan.sessionId;
  assert.ok(sessionId);

  const second = await request(h.app, '/api/craft/build/plan', { method: 'POST', headers, body: { itemId: 'feed_build' } });
  assert.equal(second.body.plan.title, 'Build a tiny cache');
  assert.equal(runtimeCalls, 1, 'reopening reuses the stored plan');

  const moved = await request(h.app, `/api/craft/build/sessions/${sessionId}`, { method: 'PATCH', headers, body: { currentStep: 2 } });
  assert.equal(moved.status, 200);
  assert.equal(moved.body.session.currentStep, 2);
  const clamped = await request(h.app, `/api/craft/build/sessions/${sessionId}`, { method: 'PATCH', headers, body: { currentStep: 99 } });
  assert.equal(clamped.body.session.currentStep, 2, 'clamped to the last step');
  const resumed = await request(h.app, '/api/craft/build/plan', { method: 'POST', headers, body: { itemId: 'feed_build' } });
  assert.equal(resumed.body.plan.currentStep, 2, 'reopening resumes the learner step');
  const foreign = await request(h.app, `/api/craft/build/sessions/${sessionId}`, { method: 'PATCH', headers: { 'x-test-user': 'someone-else' }, body: { currentStep: 0 } });
  assert.equal(foreign.status, 404);
});

test('build plans fall back to an offline outline when the runtime is down', async () => {
  const h = await makeHarness({ runtimeFetch: async () => { throw new Error('offline'); } });
  await h.repo.upsertFeedItem(feedItem({ id: 'feed_offline', content: 'Body\n\n```python\nprint(7)\n```' }));
  const reply = await request(h.app, '/api/craft/build/plan', {
    method: 'POST', headers: { 'x-test-user': 'offline-builder' }, body: { itemId: 'feed_offline' },
  });
  assert.equal(reply.status, 200, reply.raw);
  assert.equal(reply.body.plan.generatedBy, 'local');
  assert.ok(reply.body.plan.steps.length >= 3);
  assert.ok(reply.body.plan.steps.some((step: any) => String(step.code).includes('print(7)')), 'the article code is reused offline');
});

// ---------------------------------------------------------- full text

test('full article text is extracted once and cached on the row', async () => {
  let calls = 0;
  const h = await makeHarness({
    readFullText: async (url) => {
      calls += 1;
      assert.equal(url, 'https://example.com/post');
      return { title: 'Full title', text: 'The complete article body. '.repeat(30), wordCount: 120, sourceTier: 'defuddle' };
    },
  });
  await h.repo.upsertFeedItem(feedItem({ id: 'feed_full' }));

  const first = await request(h.app, '/api/craft/read/items/feed_full/full');
  assert.equal(first.status, 200);
  assert.equal(first.body.ok, true);
  assert.equal(first.body.title, 'Full title');
  assert.equal(first.body.sourceTier, 'defuddle');

  const second = await request(h.app, '/api/craft/read/items/feed_full/full');
  assert.equal(second.status, 200);
  assert.equal(second.body.sourceTier, 'cached');
  assert.equal(calls, 1, 'the second read comes from the cached row');

  const missing = await request(h.app, '/api/craft/read/items/feed_nope/full');
  assert.equal(missing.status, 404);
  const badId = await request(h.app, '/api/craft/read/items/bad%20id/full');
  assert.equal(badId.status, 400);
});

test('a blocked publisher keeps the source summary usable', async () => {
  const h = await makeHarness({ readFullText: async () => { throw new Error('publisher blocked'); } });
  await h.repo.upsertFeedItem(feedItem({ id: 'feed_blocked' }));
  const reply = await request(h.app, '/api/craft/read/items/feed_blocked/full');
  assert.equal(reply.status, 502);
  assert.equal(reply.body.code, 'FULL_TEXT_UNAVAILABLE');
  assert.equal(reply.body.retryable, true);
});

// ------------------------------------------------------------- field notes

test('field notes are owner-scoped, list by goal and can be generated on demand', async () => {
  const h = await makeHarness({ runtimeFetch: async () => { throw new Error('runtime offline'); } });
  await seedArticle(h.repo, { id: 'note_ready', status: 'ready', goal: 'gate-cs' });
  await seedArticle(h.repo, { id: 'note_other', status: 'ready', goal: 'web-dev', periodKey: 'web-dev:2026-06' });

  assert.equal((await request(h.app, '/api/craft/read/field-notes')).status, 401);
  const list = await request(h.app, '/api/craft/read/field-notes', { headers: { 'x-test-user': 'user-a' } });
  assert.equal(list.status, 200);
  assert.equal(list.body.personalized, true);
  assert.equal(list.body.goal, 'gate-cs');
  assert.deepEqual(list.body.items.map((item: any) => item.id), ['note_ready']);
  assert.equal(list.body.items[0].kind, 'field_note');
  assert.equal(list.body.items[0].saved, false);

  // A Field Note is a first-class save target and the list reports the bookmark.
  const savedNote = await request(h.app, '/api/craft/read/feedback', {
    method: 'POST', headers: { 'x-test-user': 'user-a' }, body: { signal: 'save', itemId: 'note_ready', goal: 'gate-cs' },
  });
  assert.equal(savedNote.status, 200);
  assert.equal(savedNote.body.item.kind, 'field_note');
  assert.equal(savedNote.body.item.saved, true);
  const relisted = await request(h.app, '/api/craft/read/field-notes', { headers: { 'x-test-user': 'user-a' } });
  assert.equal(relisted.body.items[0].saved, true);

  const foreign = await request(h.app, '/api/craft/read/field-notes', { headers: { 'x-test-user': 'user-b' } });
  assert.deepEqual(foreign.body.items, []);

  // user-b has no note for the current month: generate locally without runtime.
  const generated = await request(h.app, '/api/craft/read/field-notes', {
    method: 'POST', headers: { 'x-test-user': 'user-b' }, body: { goal: 'full-stack', depth: 'quick' },
  });
  assert.equal(generated.status, 200);
  assert.equal(generated.body.ok, true);
  assert.equal(generated.body.created, true);
  assert.equal(generated.body.article.kind, 'field_note');
  assert.equal(generated.body.article.goal, 'full-stack');
  assert.equal(generated.body.generatedBy, 'local');

  const again = await request(h.app, '/api/craft/read/field-notes', {
    method: 'POST', headers: { 'x-test-user': 'user-b' }, body: { goal: 'full-stack' },
  });
  assert.equal(again.status, 200);
  assert.equal(again.body.created, false);
  assert.equal(again.body.article.id, generated.body.article.id);

  assert.equal((await request(h.app, '/api/craft/read/field-notes', { method: 'POST', body: {} })).status, 401);
  assert.equal((await request(h.app, '/api/craft/read/field-notes', { method: 'POST', headers: { 'x-test-user': 'user-b' }, body: { depth: 'huge' } })).status, 400);
});

// ------------------------------------------------------------------ saved

test('saved lists feed items, jobs and field notes; unsave and job feedback update the profile', async () => {
  const h = await makeHarness();
  await h.repo.upsertFeedItem(feedItem({ id: 'feed_1', tags: ['algorithms'] }));
  await h.repo.upsertJobItem(jobItem({ id: 'job_1' }));
  await seedArticle(h.repo, { id: 'note_1', status: 'ready' });
  const headers = { 'x-test-user': 'user-a' };

  // Save a feed item and a job through the feedback endpoint.
  const savedFeed = await request(h.app, '/api/craft/read/feedback', { method: 'POST', headers, body: { signal: 'save', itemId: 'feed_1' } });
  assert.equal(savedFeed.status, 200);
  assert.equal(savedFeed.body.item.saved, true);
  const savedJob = await request(h.app, '/api/craft/read/feedback', { method: 'POST', headers, body: { signal: 'save', itemId: 'job_1' } });
  assert.equal(savedJob.status, 200);
  assert.equal(savedJob.body.item.saved, true);
  assert.equal(savedJob.body.item.company, 'Acme');
  assert.ok(savedJob.body.profile.sourceWeights['job:greenhouse:acme'] > 0);

  // Save the field-note id directly on the profile to verify mixed listing.
  const profile = (await h.repo.getFeedProfile('user-a', 'gate-cs'))!;
  await h.repo.saveFeedProfile({ ...profile, savedItemIds: [...(profile.savedItemIds || []), 'note_1'] });

  assert.equal((await request(h.app, '/api/craft/read/saved')).status, 401);
  const saved = await request(h.app, '/api/craft/read/saved', { headers });
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.body.items.map((item: any) => item.id), ['note_1', 'job_1', 'feed_1']);
  assert.deepEqual(saved.body.items.map((item: any) => item.kind), ['field_note', 'job', 'feed']);
  assert.equal(saved.body.items[1].saved, true);

  const unsaved = await request(h.app, '/api/craft/read/feedback', { method: 'POST', headers, body: { signal: 'unsave', itemId: 'feed_1' } });
  assert.equal(unsaved.status, 200);
  assert.equal(unsaved.body.item.saved, false);
  assert.ok(!unsaved.body.profile.savedItemIds.includes('feed_1'));
  const unsavedJob = await request(h.app, '/api/craft/read/feedback', { method: 'POST', headers, body: { signal: 'unsave', itemId: 'job_1' } });
  assert.equal(unsavedJob.status, 200);
  assert.ok(!unsavedJob.body.profile.savedItemIds.includes('job_1'));
  const unsaveMissing = await request(h.app, '/api/craft/read/feedback', { method: 'POST', headers, body: { signal: 'unsave', itemId: 'already-gone' } });
  assert.equal(unsaveMissing.status, 200);
  assert.equal(unsaveMissing.body.item, null);

  // Hiding a job works by URL and removes it from the jobs listing.
  const hidden = await request(h.app, '/api/craft/read/feedback', { method: 'POST', headers, body: { signal: 'hide', url: 'https://jobs.example.com/acme/backend' } });
  assert.equal(hidden.status, 200);
  assert.ok(hidden.body.profile.hiddenUrls.includes('https://jobs.example.com/acme/backend'));
  assert.deepEqual((await request(h.app, '/api/craft/read/jobs', { headers })).body.items, []);
});
