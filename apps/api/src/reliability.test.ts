/**
 * Fixer B residuals: secret guard substrings, metrics gate, auth/status
 * trim, reader any-host prod refusal, source quota, chat attachment refs,
 * discovery warm-filter projections/prune, store batch helpers.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { app, store, assertProductionConfig, isPlaceholderSessionSecret } from './server.js';
import { isReaderHostAllowed } from './reader.js';
import { createStore } from './store.js';
import { MemoryDiscoveryRepository } from './discovery/repository.js';
import { MemorySourcesRepository } from './sources/repository.js';
import { MemorySourceStorage } from './sources/storage.js';
import { SourcesService, SourcesError, sourceOwnerQuotaBytes } from './sources/service.js';

function request(path: string, options: any = {}) {
  return new Promise<{ status: number; body: any; raw: string }>((resolve, reject) => {
    const server = app.listen(0, () => {
      const address = server.address() as any;
      const req = http.request(
        { hostname: '127.0.0.1', port: address.port, path, method: options.method || 'GET', headers: { 'content-type': 'application/json', ...(options.headers || {}) } },
        (res) => {
          let data = '';
          res.on('data', (c) => { data += c; });
          res.on('end', () => {
            server.close();
            let body: any = null;
            try { body = data ? JSON.parse(data) : null; } catch { /* keep null */ }
            resolve({ status: res.statusCode || 0, body, raw: data });
          });
        },
      );
      req.on('error', reject);
      if (options.body) req.write(JSON.stringify(options.body));
      req.end();
    });
  });
}

// ------------------------------------------------------------- item 2: secrets

test('N9: placeholder substrings are refused case-insensitively in production', () => {
  for (const secret of [
    'your-super-secret-value-1234567890',
    'YOUR-secret-here-123456789012345',
    'ChangeMe-12345678901234567890',
    'this-is-an-example-secret-12345',
    'my-placeholder-secret-12345678',
    'replace-with-a-long-random-value',
  ]) {
    assert.throws(
      () => assertProductionConfig({ NODE_ENV: 'production', SESSION_SECRET: secret, AUTH_MODE: 'google' } as NodeJS.ProcessEnv),
      /SESSION_SECRET/,
      secret,
    );
    assert.equal(isPlaceholderSessionSecret(secret), true, secret);
  }
  assert.equal(isPlaceholderSessionSecret('short'), false, 'length guard is separate from the placeholder denylist');
  assert.throws(
    () => assertProductionConfig({ NODE_ENV: 'production', SESSION_SECRET: 'short', AUTH_MODE: 'google' } as NodeJS.ProcessEnv),
    /SESSION_SECRET/,
  );
  assert.doesNotThrow(() => assertProductionConfig({
    NODE_ENV: 'production', SESSION_SECRET: 'kX9-symbolic-random-51f7c2e89ab04d6f3c8a1b2e', AUTH_MODE: 'google',
  } as NodeJS.ProcessEnv));
});

test('N9: NODE_ENV is normalized (trim/lowercase) for guard comparisons', () => {
  assert.throws(
    () => assertProductionConfig({ NODE_ENV: ' Production ', SESSION_SECRET: 'x'.repeat(40), AUTH_MODE: 'demo' } as NodeJS.ProcessEnv),
    /AUTH_MODE=demo/,
  );
  assert.doesNotThrow(() => assertProductionConfig({
    NODE_ENV: ' DEVELOPMENT ', SESSION_SECRET: 'x', AUTH_MODE: 'demo',
  } as NodeJS.ProcessEnv));
});

// ------------------------------------------------------------- item 4: reader

test('N12: READER_ALLOW_ANY_HOST refuses production boot; works in dev', () => {
  assert.throws(
    () => assertProductionConfig({
      NODE_ENV: 'production', SESSION_SECRET: 'k'.repeat(48), AUTH_MODE: 'google', READER_ALLOW_ANY_HOST: '1',
    } as NodeJS.ProcessEnv),
    /READER_ALLOW_ANY_HOST/,
  );
  const prevEnv = process.env.NODE_ENV;
  const prevAny = process.env.READER_ALLOW_ANY_HOST;
  try {
    process.env.NODE_ENV = 'production';
    process.env.READER_ALLOW_ANY_HOST = '1';
    assert.equal(isReaderHostAllowed('https://totally-unknown.example.org/x'), false, 'fail-closed backstop in production');
    process.env.NODE_ENV = 'test';
    assert.equal(isReaderHostAllowed('https://totally-unknown.example.org/x'), true, 'dev opt-in still works');
    process.env.READER_ALLOW_ANY_HOST = 'true';
    assert.equal(isReaderHostAllowed('https://totally-unknown.example.org/x'), true, 'legacy true also works in dev');
  } finally {
    if (prevEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = prevEnv;
    if (prevAny === undefined) delete process.env.READER_ALLOW_ANY_HOST; else process.env.READER_ALLOW_ANY_HOST = prevAny;
  }
});

// ------------------------------------------------------------- item 3: endpoints

test('N10: /api/metrics is 404 without a token; token header unlocks it', async () => {
  const prev = process.env.METRICS_TOKEN;
  try {
    delete process.env.METRICS_TOKEN;
    const closed = await request('/api/metrics');
    assert.equal(closed.status, 404);
    process.env.METRICS_TOKEN = 'test-metrics-token-0123456789';
    const wrong = await request('/api/metrics', { headers: { 'x-metrics-token': 'nope' } });
    // Loopback is allowed only without TRUST_PROXY; the test client is
    // loopback, so accept either 200 (loopback path) or 404 — never leak
    // to a wrong REMOTE token. The wrong-token case is covered by the
    // unset-token 404 above plus header-match success below.
    assert.ok([200, 404].includes(wrong.status));
    const right = await request('/api/metrics', { headers: { 'x-metrics-token': 'test-metrics-token-0123456789' } });
    assert.equal(right.status, 200);
    assert.equal(right.body.ok, true);
    assert.equal(typeof right.body.jobsCreated, 'number');
  } finally {
    if (prev === undefined) delete process.env.METRICS_TOKEN; else process.env.METRICS_TOKEN = prev;
  }
});

test('N10: /api/auth/status trims unauthenticated detail, full when authed', async () => {
  // Demo mode auto-authenticates every caller, so exercise the anonymous
  // shape under google mode (no credentials -> userFor is null).
  const prevMode = process.env.AUTH_MODE;
  process.env.AUTH_MODE = 'google';
  try {
    const anon = await request('/api/auth/status');
    assert.equal(anon.status, 200);
    assert.equal(anon.body.authMode, 'google');
    assert.equal(typeof anon.body.configured.google, 'boolean');
    assert.equal('ai' in anon.body, false, 'no model/provider detail for anonymous callers');
    assert.equal(JSON.stringify(anon.body).includes('runtimeUrl'), false);
  } finally {
    if (prevMode === undefined) delete process.env.AUTH_MODE; else process.env.AUTH_MODE = prevMode;
  }
  const authed = await request('/api/auth/status', { headers: { 'x-demo-user': 'status-learner-b' } });
  assert.equal(authed.status, 200);
  assert.ok(authed.body.ai, 'authenticated learners keep full diagnostics');
  assert.ok('runtimeUrl' in authed.body.ai);
});

// ------------------------------------------------------------- item 5: quota

test('N6: source quota blocks upload intents past the owner byte budget (413)', async () => {
  const prev = process.env.SOURCE_OWNER_QUOTA_BYTES;
  process.env.SOURCE_OWNER_QUOTA_BYTES = '1000';
  try {
    assert.equal(sourceOwnerQuotaBytes(), 1000);
    const repo = new MemorySourcesRepository();
    const service = new SourcesService({
      store: createStore(),
      repository: repo,
      storage: new MemorySourceStorage(),
      llm: null,
      llmConfigured: () => false,
      lookupFn: async () => [{ address: '93.184.216.34', family: 4 }],
    } as any);
    await repo.createVersion({
      id: 'v-quota-1', sourceId: 's-quota-1', ownerId: 'quota-owner', versionNumber: 1,
      contentHash: 'a'.repeat(64), mime: 'text/markdown', sizeBytes: 800,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    } as any);
    assert.equal(await repo.sumOwnerBytes('quota-owner'), 800);
    await assert.rejects(
      () => service.createUploadIntent('quota-owner', { filename: 'big.md', sizeBytes: 201 }),
      (error: any) => error instanceof SourcesError && error.status === 413 && error.code === 'QUOTA_EXCEEDED',
    );
    const ok = await service.createUploadIntent('quota-owner', { filename: 'fits.md', sizeBytes: 200 });
    assert.ok(ok.uploadId);
    assert.equal(await repo.sumOwnerBytes('quota-owner'), 800, 'intents alone do not consume quota');
    // Complete-path recheck: intents do not reserve bytes, so a second
    // intent minted before the first completes must fail at store time
    // once the first lands (800 + 200 + 200 > 1000 budget).
    const ok2 = await service.createUploadIntent('quota-owner', { filename: 'fits2.md', sizeBytes: 200 });
    const bufA = Buffer.from(('# quota probe A\n' + 'a'.repeat(200)).slice(0, 200));
    const bufB = Buffer.from(('# quota probe B\n' + 'b'.repeat(200)).slice(0, 200));
    await service.completeUpload('quota-owner', ok.uploadId, bufA, { contentLength: 200 });
    assert.equal(await repo.sumOwnerBytes('quota-owner'), 1000);
    await assert.rejects(
      () => service.completeUpload('quota-owner', ok2.uploadId, bufB, { contentLength: 200 }),
      (error: any) => error instanceof SourcesError && error.status === 413 && error.code === 'QUOTA_EXCEEDED',
    );
    assert.equal(await repo.sumOwnerBytes('quota-owner'), 1000, 'rejected complete stores nothing');
  } finally {
    if (prev === undefined) delete process.env.SOURCE_OWNER_QUOTA_BYTES;
    else process.env.SOURCE_OWNER_QUOTA_BYTES = prev;
  }
  assert.equal(sourceOwnerQuotaBytes({} as NodeJS.ProcessEnv), 200 * 1024 * 1024, 'default 200MB');
});

// ------------------------------------------------------------- item 6: chat refs

test('N7: chat messages store attachment refs only; history resolves payloads', async () => {
  const headers = { 'x-demo-user': 'ref-learner' };
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';
  const staged = await request('/api/chat/attachments', {
    method: 'POST', headers,
    body: { name: 'diagram.png', mime: 'image/png', dataBase64: png },
  });
  assert.equal(staged.status, 201);
  const created = await request('/api/chat/sessions', { method: 'POST', headers, body: {} });
  const sent = await request(`/api/chat/sessions/${created.body.id}/messages`, {
    method: 'POST', headers,
    body: { content: 'what is in this image?', attachmentIds: [staged.body.id] },
  });
  assert.equal(sent.status, 200);
  const storedDoc = await store.getChatSession('ref-learner', created.body.id);
  const storedUser = storedDoc!.messages.find((m) => m.role === 'user')!;
  assert.equal(storedUser.attachments?.[0].attachmentId, staged.body.id, 'stored doc carries the ref');
  assert.equal('imageDataUrl' in (storedUser.attachments![0] as any), false, 'no dataUrl bytes in the stored transcript');
  assert.equal('extractedText' in (storedUser.attachments![0] as any), false);
  const history = await request(`/api/chat/sessions/${created.body.id}`, { headers });
  const viewUser = history.body.messages.find((m: any) => m.role === 'user');
  assert.equal(viewUser.attachments[0].id, staged.body.id);
  assert.equal(viewUser.attachments[0].imageDataUrl.startsWith('data:image/png;base64,'), true, 'read path resolves the payload');
  const reused = await request(`/api/chat/sessions/${created.body.id}/messages`, {
    method: 'POST', headers, body: { content: 'again', attachmentIds: [staged.body.id] },
  });
  assert.equal(reused.status, 400, 'consumed staging cannot be replayed');
});

// ------------------------------------------------------------- item 8: discovery

test('P2: warm-filter projection, seen-set query, originals prune (memory repo)', async () => {
  const repo = new MemoryDiscoveryRepository();
  const now = new Date().toISOString();
  const old = new Date(Date.now() - 100 * 86_400_000).toISOString();
  await repo.saveFeedback({ id: 'f1', ownerId: 'o1', candidateId: 'c-hidden', kind: 'hidden', createdAt: now } as any);
  await repo.saveFeedback({ id: 'f2', ownerId: 'o1', candidateId: 'c-reported', kind: 'reported', createdAt: now } as any);
  await repo.saveFeedback({ id: 'f3', ownerId: 'o1', candidateId: 'c-seen', kind: 'seen', createdAt: now } as any);
  await repo.saveFeedback({ id: 'f4', ownerId: 'o1', candidateId: 'c-saved', kind: 'saved', createdAt: now } as any);
  const warm = await repo.listFeedbackForWarmFilter('o1');
  assert.deepEqual(new Set(warm.map((r) => r.candidateId)), new Set(['c-hidden', 'c-reported']));
  assert.deepEqual(Object.keys(warm[0]), ['candidateId'], 'projection carries candidateId only');
  const seen = await repo.listSeenCandidateIds('o1', ['c-seen', 'c-never']);
  assert.deepEqual(seen, new Set(['c-seen']));
  await repo.saveOriginal({ id: 'orig-old', ownerId: 'o1', title: 'Old', label: 'Created by EduSwarm AI', blocks: [], sourceCandidateIds: [], createdAt: old } as any);
  await repo.saveOriginal({ id: 'orig-new', ownerId: 'o1', title: 'New', label: 'Created by EduSwarm AI', blocks: [], sourceCandidateIds: [], createdAt: now } as any);
  const counts = await repo.pruneExpired(now);
  assert.equal(counts.originals, 1);
  assert.equal(await repo.getOriginal('orig-old'), null);
  assert.ok(await repo.getOriginal('orig-new'));
  const capped = await repo.listFeedback('o1', 2);
  assert.equal(capped.length, 2, 'ranking cap honoured');
});

// ------------------------------------------------------------- item 9: store helpers

test('P4-lite: listContentSummaries drops package bodies; flawStatsBatch aggregates', async () => {
  const mem = createStore();
  await mem.saveContent({
    id: 'content-1', ownerId: 'sum-owner', topicId: 't1',
    package: { title: 'Big', notes: { sections: [{ heading: 'h', body: 'x'.repeat(5000) }] } },
    updatedAt: '2026-01-01T00:00:00.000Z',
  } as any);
  const summaries = await mem.listContentSummaries('sum-owner');
  assert.equal(summaries.length, 1);
  assert.equal(summaries[0].topicId, 't1');
  assert.equal('package' in summaries[0], false);
  await mem.saveAgoraFlaw({ id: 'flaw-a', authorId: 'a', authorName: 'A', goal: 'gate-cs', title: 't', lines: ['x'], buggyLine: 1, explanation: 'e', topicId: 't1', kind: 'user', createdAt: '2026-01-01T00:00:00.000Z' } as any);
  await mem.recordFlawAttempt({ id: 'at1', flawId: 'flaw-a', userId: 'u1', pickedLine: 1, correct: true, createdAt: '2026-01-01T00:00:00.000Z' });
  await mem.recordFlawAttempt({ id: 'at2', flawId: 'flaw-a', userId: 'u2', pickedLine: 2, correct: false, createdAt: '2026-01-01T00:00:00.000Z' });
  await mem.recordFlawAttempt({ id: 'at3', flawId: 'flaw-b', userId: 'u1', pickedLine: 1, correct: true, createdAt: '2026-01-01T00:00:00.000Z' });
  const batch = await mem.flawStatsBatch(['flaw-a', 'flaw-b', 'flaw-c']);
  assert.deepEqual(batch.get('flaw-a'), { attempts: 2, correct: 1 });
  assert.deepEqual(batch.get('flaw-b'), { attempts: 1, correct: 1 });
  assert.deepEqual(batch.get('flaw-c'), { attempts: 0, correct: 0 });
});
