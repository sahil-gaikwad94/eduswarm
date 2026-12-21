/**
 * Craft Build (Part 3) route tests on an in-memory harness.
 * Covers compile SSE (runtime JSON/SSE, local fallback, cache replay,
 * idempotency, rate limits), verify, workspace persistence, repair limits,
 * diff-aware hints (runtime + local fallback), GitHub export (422 retry,
 * sanitized files, token never stored, idempotency) and the zero-COOP/COEP
 * middleware. No network: runtime + GitHub fetches are injected.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { createStore, type StoredUser } from '../store.js';
import { hasZeroCoopCoep, zeroCoopCoep } from '../zeroCoopCoep.js';
import { MemoryCraftRepository } from './repository.js';
import { registerCraftBuildRoutes } from './buildRoutes.js';
import {
  localCompiledBlueprint,
  normalizeCompiledBlueprint,
  sanitizeBuildSvg,
  stripBuildSentinels,
  BUILD_SENTINEL_END,
  BUILD_SENTINEL_START,
} from './buildSchemas.js';
import type { StoredFeedItem } from './schemas.js';

const NOW = '2026-06-15T12:00:00.000Z';
type RuntimeFetch = (input: string, init?: RequestInit) => Promise<Response>;

type HarnessOpts = {
  runtimeFetch?: RuntimeFetch;
  githubFetch?: RuntimeFetch;
  rateLimits?: Record<string, number>;
  rateWindowMs?: number;
  heartbeatMs?: number;
  runtimeTimeoutMs?: number;
  runtime?: string;
};

async function makeHarness(opts: HarnessOpts = {}) {
  const store = createStore();
  const repo = new MemoryCraftRepository();
  const app = express();
  app.use(express.json({ limit: '2mb' }));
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
  registerCraftBuildRoutes(app, {
    repo,
    store,
    requireUser,
    param: (value) => (Array.isArray(value) ? value[0] ?? '' : value ?? ''),
    now: () => NOW,
    runtime: opts.runtime ?? 'http://runtime.test',
    runtimeFetch: opts.runtimeFetch,
    githubFetch: opts.githubFetch,
    rateLimits: opts.rateLimits as any,
    rateWindowMs: opts.rateWindowMs,
    heartbeatMs: opts.heartbeatMs,
    runtimeTimeoutMs: opts.runtimeTimeoutMs,
  });
  return { app, store, repo, users };
}

type Reply = { status: number; body: any; raw: string; headers: http.IncomingHttpHeaders };

function request(app: express.Express, path: string, options: { method?: string; headers?: Record<string, string>; body?: unknown } = {}): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, () => {
      const address = server.address() as any;
      const req = http.request({
        hostname: '127.0.0.1', port: address.port, path, method: options.method || 'GET',
        headers: { 'content-type': 'application/json', ...(options.headers || {}) },
      }, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          server.close();
          let body: any = null;
          try { body = data && !data.startsWith('event:') && !data.startsWith(':') ? JSON.parse(data) : null; } catch { body = null; }
          resolve({ status: res.statusCode || 0, body, raw: data, headers: res.headers });
        });
      });
      req.on('error', (error) => { server.close(); reject(error); });
      if (options.body !== undefined) req.write(typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
      req.end();
    });
  });
}

function parseSse(raw: string): Array<{ event: string; data: any }> {
  const out: Array<{ event: string; data: any }> = [];
  for (const block of raw.replace(/\r\n/g, '\n').split('\n\n')) {
    let event = '';
    const dataLines: string[] = [];
    for (const line of block.split('\n')) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
    }
    if (!event || !dataLines.length) continue;
    out.push({ event, data: JSON.parse(dataLines.join('\n')) });
  }
  return out;
}

function feedItem(overrides: Partial<StoredFeedItem> = {}): StoredFeedItem {
  const id = overrides.id || 'feed_build_1';
  return {
    id, dedupeKey: `dedupe-${id}`, canonicalUrl: 'https://example.com/post', url: 'https://example.com/post',
    title: 'Ring buffers in practice', sourceId: 'source-1', sourceName: 'Source one', sourceKind: 'rss',
    summary: 'Keep the last N items in order.', insights: ['Bounded memory'], content: 'A ring buffer stores items in a fixed array.',
    tags: ['systems'], domain: 'example.com', publishedAt: '2026-06-10T00:00:00.000Z', fetchedAt: NOW,
    score: 1, createdAt: NOW, updatedAt: NOW, expiresAt: '2026-12-31T00:00:00.000Z', ...overrides,
  };
}

function runtimeBlueprint(overrides: Record<string, unknown> = {}) {
  const commits = [0, 1, 2, 3].map((index) => ({
    index,
    title: `Step ${index + 1}`,
    mentalModel: `Mental model ${index + 1}: keep one invariant at a time.`,
    diagramSvg: '',
    productionReality: 'Validate boundary inputs before mutating state.',
    contractSpec: `Implement step ${index + 1} so the shipped test passes.`,
    focusFile: 'src/app.js',
    seedCode: `// seed ${index + 1}\n// ${BUILD_SENTINEL_START}\n// TODO: implement step ${index + 1}\n// ${BUILD_SENTINEL_END}\n`,
    referenceSolution: `// reference ${index + 1}\n// ${BUILD_SENTINEL_START}\nfunction step${index + 1}() { return ${index + 1}; }\n// ${BUILD_SENTINEL_END}\n`,
    testCode: `test('step ${index + 1} returns ${index + 1}', () => { assertEqual(step${index + 1}(), ${index + 1}); });`,
    chaosTestCode: `test('chaos step ${index + 1}', () => { assert(true); });`,
  }));
  return {
    title: 'Runtime build',
    subtitle: 'Compiled by the runtime',
    runtime: 'webworker_js',
    track: 'read_practical',
    language: 'javascript',
    difficulty: 'beginner',
    estimatedMins: 30,
    conceptTags: ['javascript'],
    sourceCardId: null,
    verificationStatus: 'pending_client_verify',
    verificationErrors: [],
    repairAttempts: 0,
    starterFiles: [{ path: 'README.md', content: '# Runtime build' }],
    commits,
    generatedBy: 'runtime',
    ...overrides,
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

const AUTH = { 'x-test-user': 'builder' };

/* --------------------------------------------------------- compile + cache */

test('compile falls back to an offline blueprint and replays it from storage', async () => {
  let runtimeCalls = 0;
  const h = await makeHarness({
    rateLimits: { compile: 1 },
    runtimeFetch: async () => { runtimeCalls += 1; throw new Error('runtime offline'); },
  });
  await h.repo.upsertFeedItem(feedItem({ id: 'feed_offline' }));

  const first = await request(h.app, '/api/craft/build/compile', {
    method: 'POST', headers: AUTH, body: { itemId: 'feed_offline', runtime: 'webworker_js' },
  });
  assert.equal(first.status, 200, first.raw.slice(0, 300));
  assert.match(String(first.headers['content-type']), /text\/event-stream/);
  const events = parseSse(first.raw);
  const blueprintEvent = events.find((entry) => entry.event === 'blueprint');
  assert.ok(blueprintEvent, 'blueprint event emitted');
  assert.equal(blueprintEvent!.data.generatedBy, 'local');
  assert.equal(blueprintEvent!.data.offline, true);
  assert.equal(blueprintEvent!.data.blueprint.generatedBy, 'local');
  assert.equal(blueprintEvent!.data.blueprint.verificationStatus, 'pending_client_verify');
  assert.equal(blueprintEvent!.data.blueprint.commits.length, 4);
  assert.ok(events.some((entry) => entry.event === 'status' && entry.data.stage === 'fallback'));
  assert.equal(events[events.length - 1].event, 'done');
  const session = blueprintEvent!.data.session;
  assert.equal(session.currentCommitIndex, 0);
  assert.deepEqual(session.passedCommits, []);
  assert.ok(session.workspaceFiles.some((file: any) => file.path === 'src/core.js' && file.content.includes('TODO')));
  assert.equal(runtimeCalls, 1);

  // Second call: cache hit before the rate limiter (limit was 1) and no runtime call.
  const second = await request(h.app, '/api/craft/build/compile', {
    method: 'POST', headers: AUTH, body: { itemId: 'feed_offline', runtime: 'webworker_js' },
  });
  assert.equal(second.status, 200, second.raw.slice(0, 300));
  const replay = parseSse(second.raw);
  const replayBlueprint = replay.find((entry) => entry.event === 'blueprint');
  assert.equal(replayBlueprint!.data.replayed, true);
  assert.equal(replayBlueprint!.data.blueprint.id, blueprintEvent!.data.blueprint.id);
  assert.equal(runtimeCalls, 1, 'cache hit skipped the runtime');
});

test('compile normalises a runtime JSON blueprint and sends the brief to the runtime', async () => {
  const calls: Array<{ url: string; payload: any }> = [];
  const h = await makeHarness({
    runtimeFetch: async (input, init) => {
      const url = String(input);
      calls.push({ url, payload: init?.body ? JSON.parse(String(init.body)) : null });
      if (url.endsWith('/v1/craft/build/compile')) {
        return jsonResponse(runtimeBlueprint({ sourceCardId: 'feed_runtime' }));
      }
      return jsonResponse({}, 404);
    },
  });
  await h.repo.upsertFeedItem(feedItem({ id: 'feed_runtime', title: 'Runtime source' }));
  const reply = await request(h.app, '/api/craft/build/compile', {
    method: 'POST', headers: AUTH, body: { itemId: 'feed_runtime', runtime: 'js', track: 'interview_prep' },
  });
  assert.equal(reply.status, 200, reply.raw.slice(0, 300));
  const events = parseSse(reply.raw);
  const payload = events.find((entry) => entry.event === 'blueprint')!.data;
  assert.equal(payload.generatedBy, 'runtime');
  assert.equal(payload.blueprint.generatedBy, 'runtime');
  assert.equal(payload.blueprint.runtime, 'webworker_js');
  assert.equal(payload.blueprint.language, 'javascript');
  assert.equal(payload.blueprint.track, 'interview_prep');
  assert.equal(payload.blueprint.sourceCardId, 'feed_runtime');
  assert.deepEqual(payload.blueprint.starterFiles.map((file: any) => file.path), ['README.md']);
  assert.equal(payload.blueprint.commits[0].focusFile, 'src/app.js');
  assert.equal(calls[0].url, 'http://runtime.test/v1/craft/build/compile');
  assert.equal(calls[0].payload.runtime, 'webworker_js');
  assert.equal(calls[0].payload.track, 'interview_prep');
  assert.equal(calls[0].payload.title, 'Runtime source');
  assert.match(calls[0].payload.source_context, /Title: Runtime source/);
  assert.match(calls[0].payload.source_context, /A ring buffer stores items in a fixed array/);
});

test('compile relays upstream SSE status events and falls back on an invalid blueprint', async () => {
  const h = await makeHarness({
    runtimeFetch: async (input) => {
      if (String(input).endsWith('/v1/craft/build/compile')) {
        const upstream = [
          'event: status',
          'data: {"type":"status","stage":"architect","message":"Planning commits"}',
          '',
          'event: blueprint',
          `data: ${JSON.stringify({ type: 'blueprint', blueprint: runtimeBlueprint() })}`,
          '',
          'event: done',
          'data: {"type":"done","ok":true}',
          '',
        ].join('\n');
        return new Response(upstream, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      }
      return new Response('{}', { status: 404 });
    },
  });
  const first = await request(h.app, '/api/craft/build/compile', {
    method: 'POST', headers: AUTH, body: { title: 'SSE runtime', sourceContext: 'Build a queue from an article.' },
  });
  assert.equal(first.status, 200, first.raw.slice(0, 300));
  const events = parseSse(first.raw);
  assert.ok(events.some((entry) => entry.event === 'status' && entry.data.stage === 'architect'));
  const payload = events.find((entry) => entry.event === 'blueprint')!.data;
  assert.equal(payload.blueprint.title, 'Runtime build');

  // Malformed upstream blueprint -> local fallback with a warning status.
  const h2 = await makeHarness({
    runtimeFetch: async () => jsonResponse({ title: 'Broken', commits: [] }),
  });
  const second = await request(h2.app, '/api/craft/build/compile', {
    method: 'POST', headers: AUTH, body: { title: 'Malformed runtime reply', sourceContext: 'Some brief.' },
  });
  assert.equal(second.status, 200);
  const events2 = parseSse(second.raw);
  assert.ok(events2.some((entry) => entry.event === 'status' && entry.data.stage === 'fallback'));
  assert.equal(events2.find((entry) => entry.event === 'blueprint')!.data.blueprint.generatedBy, 'local');
});

test('compile emits SSE heartbeats while waiting for the runtime', async () => {
  const h = await makeHarness({
    heartbeatMs: 10,
    runtimeFetch: async () => {
      await new Promise((resolve) => setTimeout(resolve, 45));
      return jsonResponse(runtimeBlueprint({ title: 'Slow runtime' }));
    },
  });
  const reply = await request(h.app, '/api/craft/build/compile', {
    method: 'POST', headers: AUTH, body: { title: 'Slow runtime', sourceContext: 'Wait for the runtime.' },
  });
  assert.equal(reply.status, 200);
  assert.match(reply.raw, /: heartbeat/);
  assert.ok(reply.raw.includes('event: blueprint'));
});

test('compile validates input, requires auth and enforces idempotency', async () => {
  let runtimeCalls = 0;
  const h = await makeHarness({
    runtimeFetch: async () => {
      runtimeCalls += 1;
      return jsonResponse(runtimeBlueprint());
    },
  });
  const unauth = await request(h.app, '/api/craft/build/compile', { method: 'POST', body: { title: 'x' } });
  assert.equal(unauth.status, 401);
  const empty = await request(h.app, '/api/craft/build/compile', { method: 'POST', headers: AUTH, body: {} });
  assert.equal(empty.status, 400);
  assert.equal(empty.body.code, 'BAD_REQUEST');
  const badRuntime = await request(h.app, '/api/craft/build/compile', { method: 'POST', headers: AUTH, body: { title: 'x', runtime: 5 } });
  assert.equal(badRuntime.status, 400);
  assert.equal(badRuntime.body.code, 'BAD_RUNTIME');
  const missingItem = await request(h.app, '/api/craft/build/compile', { method: 'POST', headers: AUTH, body: { itemId: 'feed_missing' } });
  assert.equal(missingItem.status, 404);
  assert.equal(missingItem.body.code, 'NOT_FOUND');
  const badKey = await request(h.app, '/api/craft/build/compile', {
    method: 'POST', headers: { ...AUTH, 'idempotency-key': 'has space' }, body: { title: 'x' },
  });
  assert.equal(badKey.status, 400);
  assert.equal(badKey.body.code, 'BAD_IDEMPOTENCY_KEY');

  const headers = { ...AUTH, 'idempotency-key': 'compile-key-1' };
  const body = { title: 'Idempotent build', sourceContext: 'Compile a tiny store.' };
  const first = await request(h.app, '/api/craft/build/compile', { method: 'POST', headers, body });
  assert.equal(first.status, 200);
  assert.equal(runtimeCalls, 1);
  const second = await request(h.app, '/api/craft/build/compile', { method: 'POST', headers, body });
  assert.equal(second.status, 200);
  assert.equal(second.headers['idempotency-replayed'], 'true');
  assert.equal(parseSse(second.raw).find((entry) => entry.event === 'blueprint')!.data.replayed, true);
  assert.equal(runtimeCalls, 1, 'idempotent replay skipped the runtime');

  // A concurrent duplicate is rejected with 409 before the stream starts.
  await h.repo.beginIdempotency('builder', 'craft:build:compile', 'compile-key-2', NOW);
  const concurrent = await request(h.app, '/api/craft/build/compile', {
    method: 'POST', headers: { ...AUTH, 'idempotency-key': 'compile-key-2' }, body: { title: 'Concurrent', sourceContext: 'x' },
  });
  assert.equal(concurrent.status, 409);
  assert.equal(concurrent.body.code, 'IDEMPOTENCY_IN_PROGRESS');
});

test('compile rate limit is 5 per hour by default and returns 429', async () => {
  const h = await makeHarness({ runtimeFetch: async () => { throw new Error('offline'); } });
  for (let i = 0; i < 5; i += 1) {
    const reply = await request(h.app, '/api/craft/build/compile', {
      method: 'POST', headers: AUTH, body: { title: `Limit ${i}`, sourceContext: `Unique brief ${i}` },
    });
    assert.equal(reply.status, 200, `compile ${i} allowed`);
  }
  const limited = await request(h.app, '/api/craft/build/compile', {
    method: 'POST', headers: AUTH, body: { title: 'Limit overflow', sourceContext: 'One too many' },
  });
  assert.equal(limited.status, 429);
  assert.equal(limited.body.code, 'RATE_LIMITED');
  assert.equal(limited.body.retryable, true);
  assert.ok(Number(limited.headers['retry-after']) >= 1);
});

/* ------------------------------------------------------ verify + workspace */

test('verify marks a blueprint verified or failed and hides it from other users', async () => {
  const h = await makeHarness({ runtimeFetch: async () => { throw new Error('offline'); } });
  const compiled = await request(h.app, '/api/craft/build/compile', {
    method: 'POST', headers: AUTH, body: { title: 'Verify me', sourceContext: 'A brief for verification.' },
  });
  const blueprint = parseSse(compiled.raw).find((entry) => entry.event === 'blueprint')!.data.blueprint;
  const path = `/api/craft/build/${blueprint.id}/verify`;

  const verified = await request(h.app, path, { method: 'POST', headers: AUTH, body: { status: 'verified' } });
  assert.equal(verified.status, 200, verified.raw);
  assert.equal(verified.body.blueprint.verificationStatus, 'verified');
  assert.equal(verified.body.blueprint.verifiedAt, NOW);
  assert.deepEqual(verified.body.blueprint.verificationErrors, []);

  const failed = await request(h.app, path, {
    method: 'POST', headers: AUTH, body: { status: 'failed', errors: ['Commit 0 step 1: expected 1, got 2'] },
  });
  assert.equal(failed.body.blueprint.verificationStatus, 'failed');
  assert.equal(failed.body.blueprint.verifiedAt, null);
  assert.deepEqual(failed.body.blueprint.verificationErrors, ['Commit 0 step 1: expected 1, got 2']);

  const foreign = await request(h.app, path, { method: 'POST', headers: { 'x-test-user': 'intruder' }, body: { status: 'verified' } });
  assert.equal(foreign.status, 404);
  const badStatus = await request(h.app, path, { method: 'POST', headers: AUTH, body: { status: 'maybe' } });
  assert.equal(badStatus.status, 400);
  assert.equal(badStatus.body.code, 'BAD_VERIFY_STATUS');
  const fetched = await request(h.app, `/api/craft/build/blueprints/${blueprint.id}`, { headers: AUTH });
  assert.equal(fetched.status, 200);
  assert.equal(fetched.body.blueprint.id, blueprint.id);
  assert.equal(fetched.body.session.blueprintId, blueprint.id);
  const foreignGet = await request(h.app, `/api/craft/build/blueprints/${blueprint.id}`, { headers: { 'x-test-user': 'intruder' } });
  assert.equal(foreignGet.status, 404);
});

test('workspace PATCH sanitizes files and clamps commit progress', async () => {
  const h = await makeHarness({ runtimeFetch: async () => { throw new Error('offline'); } });
  const compiled = await request(h.app, '/api/craft/build/compile', {
    method: 'POST', headers: AUTH, body: { title: 'Workspace build', sourceContext: 'Persist my work.' },
  });
  const payload = parseSse(compiled.raw).find((entry) => entry.event === 'blueprint')!.data;
  const sessionId = payload.session.id;
  const patched = await request(h.app, `/api/craft/build/sessions/${sessionId}/workspace`, {
    method: 'PATCH', headers: AUTH,
    body: {
      workspaceFiles: [
        { path: '../evil.js', content: 'nope' },
        { path: 'src/core.js', content: 'class CoreStore {}' },
        { path: './notes/../ok.md', content: 'skipped' },
      ],
      passedCommits: [0, 99, 1, 0],
      currentCommitIndex: 999,
      chaosPassed: true,
      hintLevelByCommit: { 0: 3, 1: 9, bad: 2, 2: 1 },
    },
  });
  assert.equal(patched.status, 200, patched.raw);
  assert.deepEqual(patched.body.session.workspaceFiles.map((file: any) => file.path), ['src/core.js']);
  assert.deepEqual(patched.body.session.passedCommits, [0, 1]);
  assert.equal(patched.body.session.currentCommitIndex, 3, 'clamped to last commit');
  assert.equal(patched.body.session.chaosPassed, true);
  assert.deepEqual(patched.body.session.hintLevelByCommit, { 0: 3, 2: 1 });
  const foreign = await request(h.app, `/api/craft/build/sessions/${sessionId}/workspace`, {
    method: 'PATCH', headers: { 'x-test-user': 'intruder' }, body: { chaosPassed: false },
  });
  assert.equal(foreign.status, 404);
});

/* ---------------------------------------------------------------- repair */

test('repair uses the failure trace, enforces the two-cycle limit and replays idempotently', async () => {
  const runtimeCalls: Array<{ url: string; payload: any }> = [];
  let repairCalls = 0;
  const h = await makeHarness({
    runtimeFetch: async (input, init) => {
      const url = String(input);
      const payload = init?.body ? JSON.parse(String(init.body)) : null;
      runtimeCalls.push({ url, payload });
      if (url.endsWith('/v1/craft/build/compile')) {
        return jsonResponse(runtimeBlueprint({
          verificationStatus: 'failed',
          verificationErrors: ['Commit 0 step 1: expected 1, got 2'],
        }));
      }
      if (url.endsWith('/v1/craft/build/repair')) {
        repairCalls += 1;
        return jsonResponse(runtimeBlueprint({ repairAttempts: 0, sourceContext: payload.blueprint.sourceContext }));
      }
      return jsonResponse({}, 404);
    },
  });
  const compiled = await request(h.app, '/api/craft/build/compile', {
    method: 'POST', headers: AUTH, body: { title: 'Repairable build', sourceContext: 'Repair this build.' },
  });
  const payload = parseSse(compiled.raw).find((entry) => entry.event === 'blueprint')!.data;
  assert.equal(payload.blueprint.verificationStatus, 'failed');
  const blueprintId = payload.blueprint.id;
  const trace = [{ commitIndex: 0, testName: 'step 1 returns 1', error: 'expected 1, got 2' }];

  const headers = { ...AUTH, 'idempotency-key': 'repair-key-1' };
  const first = await request(h.app, `/api/craft/build/${blueprintId}/repair`, { method: 'POST', headers, body: { failureTrace: trace } });
  assert.equal(first.status, 200, first.raw);
  assert.equal(first.body.repairAttempts, 1);
  assert.equal(first.body.blueprint.verificationStatus, 'pending_client_verify');
  assert.equal(first.body.session.passedCommits.length, 0);
  assert.ok(first.body.session.workspaceFiles.length > 0);
  const repairRequest = runtimeCalls.find((call) => call.url.endsWith('/v1/craft/build/repair'))!;
  assert.equal(repairRequest.payload.failure_trace[0].testName, 'step 1 returns 1');
  assert.equal(repairRequest.payload.blueprint.commits.length, 4);
  assert.ok(repairRequest.payload.blueprint.sourceContext.includes('Repair this build'));

  const replay = await request(h.app, `/api/craft/build/${blueprintId}/repair`, { method: 'POST', headers, body: { failureTrace: trace } });
  assert.equal(replay.status, 200);
  assert.equal(replay.headers['idempotency-replayed'], 'true');
  assert.equal(repairCalls, 1, 'idempotent repair did not call the runtime again');

  const secondHeaders = { ...AUTH, 'idempotency-key': 'repair-key-2' };
  const second = await request(h.app, `/api/craft/build/${blueprintId}/repair`, {
    method: 'POST', headers: secondHeaders, body: { failureTrace: trace },
  });
  assert.equal(second.status, 200, second.raw);
  assert.equal(second.body.repairAttempts, 2);
  assert.equal(repairCalls, 2);

  // Replaying the second key after the limit is reached must still return the
  // stored 200 (not 409 REPAIR_LIMIT_REACHED).
  const replaySecond = await request(h.app, `/api/craft/build/${blueprintId}/repair`, {
    method: 'POST', headers: secondHeaders, body: { failureTrace: trace },
  });
  assert.equal(replaySecond.status, 200, replaySecond.raw);
  assert.equal(replaySecond.headers['idempotency-replayed'], 'true');
  assert.equal(replaySecond.body.repairAttempts, 2);
  assert.equal(repairCalls, 2);

  const third = await request(h.app, `/api/craft/build/${blueprintId}/repair`, {
    method: 'POST', headers: AUTH, body: { failureTrace: trace },
  });
  assert.equal(third.status, 409);
  assert.equal(third.body.code, 'REPAIR_LIMIT_REACHED');
  assert.equal(third.body.retryable, false);
  assert.equal(repairCalls, 2);
});

test('repair reports 503 without burning an attempt when the runtime is offline', async () => {
  let offline = false;
  const h = await makeHarness({
    runtimeFetch: async (input) => {
      if (String(input).endsWith('/v1/craft/build/compile')) {
        return jsonResponse(runtimeBlueprint({ verificationStatus: 'failed', verificationErrors: ['boom'] }));
      }
      if (offline) throw new Error('runtime down');
      return jsonResponse(runtimeBlueprint());
    },
  });
  const compiled = await request(h.app, '/api/craft/build/compile', {
    method: 'POST', headers: AUTH, body: { title: 'Offline repair', sourceContext: 'Repair offline.' },
  });
  const blueprintId = parseSse(compiled.raw).find((entry) => entry.event === 'blueprint')!.data.blueprint.id;
  offline = true;
  const failed = await request(h.app, `/api/craft/build/${blueprintId}/repair`, {
    method: 'POST', headers: AUTH, body: { failureTrace: [{ commitIndex: 0, testName: 't', error: 'boom' }] },
  });
  assert.equal(failed.status, 503);
  assert.equal(failed.body.code, 'BUILD_REPAIR_UNAVAILABLE');
  assert.equal(failed.body.retryable, true);
  const stored = await h.repo.getBuildBlueprint(blueprintId);
  assert.equal(stored!.repairAttempts, 0, 'offline failure did not consume a repair cycle');
});

/* -------------------------------------------------------------- co-pilot */

test('hint prefers the runtime, falls back locally, and enforces rate limits', async () => {
  let runtimeHints = 0;
  let runtimeOnline = true;
  const h = await makeHarness({
    rateLimits: { hint: 2 },
    runtimeFetch: async (input, init) => {
      runtimeHints += 1;
      if (!runtimeOnline) throw new Error('offline');
      const payload = JSON.parse(String(init?.body || '{}'));
      assert.equal(payload.level, 2);
      assert.match(payload.diff, /includes/);
      return jsonResponse({ hint: 'Runtime hint: inspect the duplicate check.', provider: 'openrouter', level: 2 });
    },
  });
  const online = await request(h.app, '/api/craft/build/hint', {
    method: 'POST', headers: AUTH,
    body: { level: 2, title: 'Tiny store', contractSpec: 'add rejects duplicates.', diff: '+ if (items.includes(x)) return true;', failure: 'duplicate accepted' },
  });
  assert.equal(online.status, 200, online.raw);
  assert.equal(online.body.hint, 'Runtime hint: inspect the duplicate check.');
  assert.equal(online.body.provider, 'openrouter');
  assert.equal(runtimeHints, 1);

  runtimeOnline = false;
  const offline = await request(h.app, '/api/craft/build/hint', {
    method: 'POST', headers: AUTH,
    body: { level: 1, title: 'Tiny store', contractSpec: 'add rejects duplicates.', diff: '+ // TODO: implement add', failure: 'duplicate accepted' },
  });
  assert.equal(offline.status, 200, offline.raw);
  assert.equal(offline.body.provider, 'local');
  assert.match(offline.body.hint, /duplicate accepted|invariant/i);
  assert.ok(offline.body.hint.length > 20);

  const limited = await request(h.app, '/api/craft/build/hint', {
    method: 'POST', headers: AUTH, body: { level: 1, title: 'Tiny store', contractSpec: 'x', diff: '', failure: '' },
  });
  assert.equal(limited.status, 429);
  assert.equal(limited.body.code, 'RATE_LIMITED');
});

test('hint with a blueprintId reads the contract server-side and validates the commit index', async () => {
  const h = await makeHarness({ runtimeFetch: async () => { throw new Error('offline'); } });
  const compiled = await request(h.app, '/api/craft/build/compile', {
    method: 'POST', headers: AUTH, body: { title: 'Hint build', sourceContext: 'A brief for hints.' },
  });
  const blueprintId = parseSse(compiled.raw).find((entry) => entry.event === 'blueprint')!.data.blueprint.id;
  const hint = await request(h.app, '/api/craft/build/hint', {
    method: 'POST', headers: AUTH,
    body: { blueprintId, commitIndex: 2, level: 3, diff: '+ // TODO: implement their operations', failure: 'missing method' },
  });
  assert.equal(hint.status, 200, hint.raw);
  assert.equal(hint.body.provider, 'local');
  assert.match(hint.body.hint, /Pseudocode outline/i);
  assert.match(hint.body.hint, /TODO/);
  const outside = await request(h.app, '/api/craft/build/hint', {
    method: 'POST', headers: AUTH, body: { blueprintId, commitIndex: 12, level: 1 },
  });
  assert.equal(outside.status, 400);
  assert.equal(outside.body.code, 'BAD_COMMIT_INDEX');
  const foreign = await request(h.app, '/api/craft/build/hint', {
    method: 'POST', headers: { 'x-test-user': 'intruder' }, body: { blueprintId, commitIndex: 0, level: 1 },
  });
  assert.equal(foreign.status, 404);
});

/* ----------------------------------------------------------- GitHub export */

test('GitHub export retries a 422 name clash, strips sentinels and never stores the token', async () => {
  const token = 'ghp_test_token_1234567890';
  const ghCalls: Array<{ method: string; url: string; body: any; auth: string }> = [];
  let createAttempts = 0;
  let uploadSeq = 0;
  const h = await makeHarness({
    rateLimits: { export: 1 },
    runtimeFetch: async () => { throw new Error('offline'); },
    githubFetch: async (input, init) => {
      const url = String(input);
      const method = init?.method || 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : null;
      const headers = new Headers(init?.headers || {});
      ghCalls.push({ method, url, body, auth: String(headers.get('authorization') || '') });
      if (url === 'https://api.github.com/user/repos') {
        createAttempts += 1;
        if (createAttempts === 1) return jsonResponse({ message: 'name already exists on this account' }, 422);
        return jsonResponse({
          full_name: body.name ? `tester/${body.name}` : 'tester/repo',
          html_url: `https://github.com/tester/${body.name}`,
          default_branch: 'main',
        }, 201);
      }
      if (url.startsWith('https://api.github.com/repos/') && url.includes('/contents/')) {
        uploadSeq += 1;
        return jsonResponse({ content: { path: url, sha: `sha-${uploadSeq}` } }, 201);
      }
      return jsonResponse({}, 404);
    },
  });
  const compiled = await request(h.app, '/api/craft/build/compile', {
    method: 'POST', headers: AUTH, body: { title: 'Exportable Store', sourceContext: 'Export this build.' },
  });
  const payload = parseSse(compiled.raw).find((entry) => entry.event === 'blueprint')!.data;
  const blueprintId = payload.blueprint.id;
  const sessionId = payload.session.id;

  const exported = await request(h.app, '/api/craft/github/export', {
    method: 'POST', headers: { ...AUTH, 'idempotency-key': 'export-key-1' },
    body: { blueprintId, sessionId, githubAccessToken: token, repoName: 'exportable-store', private: true },
  });
  assert.equal(exported.status, 200, exported.raw);
  assert.equal(exported.body.ok, true);
  assert.match(exported.body.repoUrl, /^https:\/\/github\.com\/tester\/exportable-store-/);
  assert.equal(exported.body.fullName, `tester/${exported.body.repoName}`);
  assert.equal(exported.body.private, true);
  assert.equal(exported.body.commits, 4);
  assert.equal(exported.body.filesUploaded, 4 + 4 + 1, 'focus files + tests + README');
  assert.equal(exported.headers['idempotency-replayed'], undefined);

  const creates = ghCalls.filter((call) => call.url === 'https://api.github.com/user/repos');
  assert.equal(creates.length, 2, '422 triggered a rename retry');
  assert.notEqual(creates[0].body.name, creates[1].body.name);
  assert.equal(creates[1].body.private, true);
  assert.ok(ghCalls.every((call) => call.auth === `Bearer ${token}`), 'token sent only as a header');
  assert.ok(!JSON.stringify(ghCalls.map((call) => call.body)).includes(token), 'token never in request bodies');

  const uploads = ghCalls.filter((call) => call.method === 'PUT');
  const paths = uploads.map((call) => decodeURIComponent(call.url.split('/contents/')[1]));
  assert.ok(paths.includes('src/core.js'));
  assert.ok(paths.includes('tests/commit-1.test.js'));
  assert.ok(paths.includes('README.md'));
  const coreUpload = uploads.find((call) => call.url.endsWith('/src/core.js'))!;
  const coreContent = Buffer.from(coreUpload.body.content, 'base64').toString('utf8');
  assert.ok(!coreContent.includes(BUILD_SENTINEL_START) && !coreContent.includes(BUILD_SENTINEL_END));
  assert.ok(coreContent.includes('class CoreStore'));
  const coreUploads = uploads.filter((call) => call.url.endsWith('/src/core.js'));
  assert.equal(coreUploads.length, 4, 'one focus-file upload per commit');
  assert.equal(coreUploads[0].body.sha, undefined, 'first upload creates the focus file');
  assert.equal(coreUploads[1].body.sha, 'sha-1', 'updates send the previous blob sha');
  assert.equal(coreUploads[2].body.sha, 'sha-2');
  assert.equal(coreUploads[3].body.sha, 'sha-3');
  const readmeUpload = uploads.find((call) => call.url.endsWith('/README.md'))!;
  const readme = Buffer.from(readmeUpload.body.content, 'base64').toString('utf8');
  assert.match(readme, /EduSwarm/);
  assert.match(readme, /Exportable Store/);

  const storedBlueprint = await h.repo.getBuildBlueprint(blueprintId);
  const storedSession = await h.repo.getBuildSession('builder', sessionId);
  assert.equal(storedSession!.githubRepoUrl, exported.body.repoUrl);
  assert.ok(!JSON.stringify(storedBlueprint).includes(token), 'blueprint never stores the token');
  assert.ok(!JSON.stringify(storedSession).includes(token), 'session never stores the token');

  const callsBeforeReplay = ghCalls.length;
  const replay = await request(h.app, '/api/craft/github/export', {
    method: 'POST', headers: { ...AUTH, 'idempotency-key': 'export-key-1' },
    body: { blueprintId, sessionId, githubAccessToken: token, repoName: 'exportable-store', private: true },
  });
  assert.equal(replay.status, 200);
  assert.equal(replay.headers['idempotency-replayed'], 'true');
  assert.equal(ghCalls.length, callsBeforeReplay, 'idempotent replay skipped GitHub');

  const rateLimited = await request(h.app, '/api/craft/github/export', {
    method: 'POST', headers: AUTH,
    body: { blueprintId, sessionId, githubAccessToken: token, repoName: 'another-name' },
  });
  assert.equal(rateLimited.status, 429);
  assert.equal(rateLimited.body.code, 'RATE_LIMITED');
});

test('GitHub export maps token rejection to 403 and validates the token + blueprint', async () => {
  const token = 'ghp_bad_token_1234567890';
  const h = await makeHarness({
    runtimeFetch: async () => { throw new Error('offline'); },
    githubFetch: async () => jsonResponse({ message: `Bad credentials for ${token}` }, 401),
  });
  const compiled = await request(h.app, '/api/craft/build/compile', {
    method: 'POST', headers: AUTH, body: { title: 'Reject export', sourceContext: 'Token rejection.' },
  });
  const blueprintId = parseSse(compiled.raw).find((entry) => entry.event === 'blueprint')!.data.blueprint.id;
  const missingToken = await request(h.app, '/api/craft/github/export', {
    method: 'POST', headers: AUTH, body: { blueprintId },
  });
  assert.equal(missingToken.status, 400);
  assert.equal(missingToken.body.code, 'GITHUB_TOKEN_REQUIRED');
  const rejected = await request(h.app, '/api/craft/github/export', {
    method: 'POST', headers: AUTH, body: { blueprintId, githubAccessToken: token },
  });
  assert.equal(rejected.status, 403);
  assert.equal(rejected.body.code, 'GITHUB_TOKEN_REJECTED');
  assert.equal(rejected.body.retryable, false);
  assert.ok(!rejected.raw.includes(token), 'token never echoed in errors');
  const foreign = await request(h.app, '/api/craft/github/export', {
    method: 'POST', headers: { 'x-test-user': 'intruder' }, body: { blueprintId, githubAccessToken: token },
  });
  assert.equal(foreign.status, 404);
});

/* -------------------------------------------------- zero-COOP/COEP + fallback */

test('zeroCoopCoep middleware strips isolation headers and keeps CORP cross-origin', async () => {
  const app = express();
  app.use((_req, res, next) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
    next();
  });
  app.use(zeroCoopCoep);
  app.get('/health', (_req, res) => {
    assert.equal(hasZeroCoopCoep(res), true);
    res.json({ ok: true });
  });
  const reply = await request(app, '/health');
  assert.equal(reply.status, 200);
  assert.equal(reply.headers['cross-origin-opener-policy'], undefined);
  assert.equal(reply.headers['cross-origin-embedder-policy'], undefined);
  assert.equal(reply.headers['cross-origin-resource-policy'], 'cross-origin');
});

test('local offline blueprint JS commits pass their own tests and seeds fail', () => {
  const normalised = normalizeCompiledBlueprint(localCompiledBlueprint({ title: 'Local JS', runtime: 'webworker_js' }));
  assert.equal(normalised.commits.length, 4);
  for (const commit of normalised.commits) {
    const harness = () => {
      const names: string[] = [];
      const testFn = (name: string, fn: () => unknown) => { names.push(name); fn(); };
      const assertFn = (condition: unknown, message?: string) => { if (!condition) throw new Error(message || 'assert failed'); };
      const assertEqual = (actual: unknown, expected: unknown) => {
        if (JSON.stringify(actual) !== JSON.stringify(expected)) {
          throw new Error(`expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
        }
      };
      const assertThrows = (fn: () => unknown) => {
        let threw = false;
        try { fn(); } catch { threw = true; }
        if (!threw) throw new Error('expected function to throw');
      };
      return { testFn, assertFn, assertEqual, assertThrows, names };
    };
    const run = (focusCode: string) => {
      const h = harness();
      const body = `${focusCode}\n${commit.testCode}\n${commit.chaosTestCode}`;
      // eslint-disable-next-line no-new-func
      new Function('test', 'assert', 'assertEqual', 'assertThrows', body)(h.testFn, h.assertFn, h.assertEqual, h.assertThrows);
      return h.names;
    };
    const passed = run(stripBuildSentinels(commit.referenceSolution));
    assert.ok(passed.length >= 2, `commit ${commit.index} ran tests`);
    assert.throws(() => run(stripBuildSentinels(commit.seedCode)), `commit ${commit.index} seed fails`);
  }
});

test('normalize rejects identical seed/reference focus zones and runtime-claimed verified status', () => {
  const claimed = normalizeCompiledBlueprint(runtimeBlueprint({ verificationStatus: 'verified' }));
  assert.equal(claimed.verificationStatus, 'pending_client_verify', 'only the browser verify route can mark verified');
  const failed = normalizeCompiledBlueprint(runtimeBlueprint({ verificationStatus: 'failed', verificationErrors: ['gate failed'] }));
  assert.equal(failed.verificationStatus, 'failed');
  assert.deepEqual(failed.verificationErrors, ['gate failed']);

  const tampered = runtimeBlueprint();
  tampered.commits[0].seedCode = tampered.commits[0].referenceSolution;
  assert.throws(
    () => normalizeCompiledBlueprint(tampered),
    (error: any) => Array.isArray(error?.details) && error.details.some((detail: string) => /same focus zone/.test(detail)),
  );
});

test('SVG sanitiser strips unquoted and external hrefs while keeping fragments', () => {
  const clean = sanitizeBuildSvg(
    '<svg viewBox="0 0 4 4"><a href=javascript:alert(1)><rect width="1" height="1"/></a>'
    + '<a xlink:href="https://evil.example/x"><rect/></a>'
    + '<a href="data:text/html,<script>alert(1)</script>">x</a>'
    + '<a href=#local><circle r="1"/></a><use href="#gone"/></svg>',
  );
  assert.ok(clean);
  assert.ok(!/javascript:/i.test(clean), 'javascript URL removed');
  assert.ok(!/evil\.example/i.test(clean), 'external href removed');
  assert.ok(!/data:text\/html/i.test(clean), 'data html URL removed');
  assert.ok(!/<use/i.test(clean), 'use tag removed');
  assert.match(clean, /href=["']?#local/, 'fragment href kept');
});

test('compile skips the cache for an exhausted failed blueprint and resets the workspace', async () => {
  let runtimeCalls = 0;
  const h = await makeHarness({
    runtimeFetch: async () => {
      runtimeCalls += 1;
      return jsonResponse(runtimeBlueprint({ title: `Fresh runtime ${runtimeCalls}` }));
    },
  });
  const body = { title: 'Exhausted build', sourceContext: 'Recompile after an exhausted failure.' };
  const first = await request(h.app, '/api/craft/build/compile', { method: 'POST', headers: AUTH, body });
  const payload = parseSse(first.raw).find((entry) => entry.event === 'blueprint')!.data;
  const blueprintId = payload.blueprint.id;
  const sessionId = payload.session.id;
  const stored = await h.repo.getBuildBlueprint(blueprintId);
  await h.repo.saveBuildBlueprint({
    ...stored!, verificationStatus: 'failed', verificationErrors: ['still broken'], repairAttempts: 2,
  });
  const session = await h.repo.getBuildSession('builder', sessionId);
  await h.repo.saveBuildSession({
    ...session!, passedCommits: [0, 1],
    workspaceFiles: [{ path: 'src/app.js', content: 'learner edited code' }],
  });

  const second = await request(h.app, '/api/craft/build/compile', { method: 'POST', headers: AUTH, body });
  assert.equal(second.status, 200, second.raw.slice(0, 200));
  const payload2 = parseSse(second.raw).find((entry) => entry.event === 'blueprint')!.data;
  assert.equal(runtimeCalls, 2, 'exhausted failed blueprint was not replayed from cache');
  assert.equal(payload2.blueprint.id, blueprintId);
  assert.equal(payload2.blueprint.title, 'Fresh runtime 2');
  assert.equal(payload2.blueprint.verificationStatus, 'pending_client_verify');
  assert.equal(payload2.blueprint.repairAttempts, 0);
  assert.equal(payload2.session.id, sessionId);
  assert.deepEqual(payload2.session.passedCommits, []);
  assert.ok(payload2.session.workspaceFiles.some((file: any) => file.path === 'src/app.js' && file.content.includes('TODO')));
});
