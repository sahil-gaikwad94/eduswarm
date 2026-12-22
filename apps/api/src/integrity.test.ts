/**
 * API-integrity fix program tests (items 1-14): XP/attempt integrity, goal
 * resolution, legacy job claiming/sweeping, quiz oracle limits, chat
 * persistence, store parity, authored-pack honesty. A stub agent runtime
 * is bound BEFORE importing server.ts (its URL is read at module load).
 */
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { toBsonTtlDoc } from './store.js';
import { buildLocalPack } from './localPack.js';
import { getTopic } from './curriculum.js';
import { signPendingActionId } from './chat.js';

let runtimeMode: 'reject' | 'error' = 'error';
const stub = http.createServer((req, res) => {
  const url = req.url || '';
  if (req.method === 'POST' && url.startsWith('/v1/topic-jobs')) {
    if (runtimeMode === 'reject') {
      res.writeHead(400, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ detail: 'bad job' }));
      return;
    }
    res.writeHead(500, { 'content-type': 'application/json' });
    res.end('{}');
    return;
  }
  if (url === '/ready') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end('{"ok":true}');
    return;
  }
  res.writeHead(404, { 'content-type': 'application/json' });
  res.end('{}');
});
// Bootstrap: bind the stub first (ephemeral port), point the env at it,
// THEN import server.ts (runtime URL is captured at module load).
let booted: Promise<any> | null = null;
let store: any; let goalFor: any; let classifyRuntimeFailure: any; let sweepStaleLegacyJobs: any; let resolveClientIp: any;
function boot() {
  if (!booted) {
    booted = (async () => {
      await new Promise<void>((resolve) => stub.listen(0, '127.0.0.1', resolve));
      const stubPort = (stub.address() as any).port as number;
      process.env.AGENT_RUNTIME_URL = `http://127.0.0.1:${stubPort}`;
      const mod = await import('./server.js');
      store = mod.store; goalFor = mod.goalFor; classifyRuntimeFailure = mod.classifyRuntimeFailure;
      sweepStaleLegacyJobs = mod.sweepStaleLegacyJobs; resolveClientIp = mod.resolveClientIp;
      return mod;
    })();
  }
  return booted;
}

after(() => { (stub as any).closeAllConnections?.(); stub.close(); });

async function request(path: string, options: any = {}) {
  const { app } = await boot();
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
            try { body = data ? JSON.parse(data) : null; } catch { body = null; }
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

async function pollJob(id: string, headers: any, timeoutMs = 9000) {
  const deadline = Date.now() + timeoutMs;
  let last: any = null;
  while (Date.now() < deadline) {
    last = await request(`/api/jobs/${id}`, { headers });
    if (['completed', 'failed'].includes(last.body?.status)) return last;
    await new Promise((r) => setTimeout(r, 120));
  }
  return last;
}

// --------------------------------------------------------------- item 1: XP

test('item1: unknown/absent questionId attempts earn nothing', async () => {
  const headers = { 'x-demo-user': 'integrity-farm' };
  const before = await request('/api/dashboard?goal=gate-cs', { headers });
  assert.equal(before.status, 200);
  const unknown = await request('/api/practice/attempts', {
    method: 'POST', headers,
    body: { topicId: 'algo-complexity', questionId: 'totally-invented-1', selectedAnswer: 'O(log n)', correct: true },
  });
  assert.equal(unknown.status, 400);
  assert.equal(unknown.body.code, 'UNKNOWN_QUESTION');
  const absent = await request('/api/practice/attempts', {
    method: 'POST', headers,
    body: { topicId: 'algo-complexity', selectedAnswer: 'O(log n)' },
  });
  assert.equal(absent.status, 400);
  assert.equal(absent.body.code, 'QUESTION_ID_REQUIRED');
  const afterDash = await request('/api/dashboard?goal=gate-cs', { headers });
  assert.equal(afterDash.body.xp, before.body.xp, 'farmed attempts must not move XP');
});

test('item1: explicit kit attempts record unverified with no XP/mastery', async () => {
  const headers = { 'x-demo-user': 'integrity-kit' };
  const kit = await request('/api/practice/attempts', {
    method: 'POST', headers,
    body: { topicId: 'algo-complexity', questionId: 'algo-complexity:0', source: 'kit', selectedAnswer: 'A', correctAnswer: 'A', correct: true, question: 'Kit Q?', subject: 'Algorithms' },
  });
  assert.equal(kit.status, 201);
  assert.equal(kit.body.attempt.verified, false);
  const dash = await request('/api/dashboard?goal=gate-cs', { headers });
  assert.equal(dash.body.xp, 0, 'kit attempts earn no XP');
  const row = dash.body.topicMastery.find((t: any) => t.topicId === 'algo-complexity');
  assert.equal(row.attempts, 0, 'kit attempts do not count as mastery attempts');
});

test('item1: XP balance survives >5000 activities and replays dedupe', async () => {
  await boot();
  const userId = 'integrity-xp-balance';
  await (store as any).upsertUser({
    id: userId, name: 'XP', skillLevel: 'beginner', dailyMinutes: 60, avatar: {},
    goals: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  });
  for (let i = 0; i < 5010; i += 1) {
    await store.adjustUserXp(userId, 1, { dedupeKey: `xp-test-${i}`, kind: 'test' });
  }
  assert.equal(await store.getUserXpBalance(userId), 5010);
  // Replay of an already-recorded award changes nothing.
  assert.equal(await store.adjustUserXp(userId, 1, { dedupeKey: 'xp-test-0', kind: 'test' }), 5010);
  const listed = await store.listActivities(userId, 6000);
  assert.equal(listed.length, 5000, 'activity retention bound holds');
});

test('item1: authors cannot attempt their own flaw card (403 SELF_ATTEMPT)', async () => {
  const author = { 'x-demo-user': 'integrity-flaw-author' };
  const created = await request('/api/agora/flaws', {
    method: 'POST', headers: author,
    body: { title: 'Own flaw', lines: ['a = 1', 'b = a + undefined', 'print(b)'], buggyLine: 2, explanation: 'bool', topicId: 'algo-complexity' },
  });
  assert.equal(created.status, 201, created.raw);
  const attempt = await request(`/api/agora/flaws/${created.body.flaw.id}/attempt`, {
    method: 'POST', headers: author, body: { line: 2 },
  });
  assert.equal(attempt.status, 403);
  assert.equal(attempt.body.code, 'SELF_ATTEMPT');
});

test('item2: duel breaks are self-reported (verified:false, 0 XP)', async () => {
  const author = { 'x-demo-user': 'integrity-duel-author' };
  const created = await request('/api/agora/duels', {
    method: 'POST', headers: author,
    body: { title: 'Break f', language: 'python', code: 'def f(n):\n  return True', problem: 'True iff prime', topicId: 'algo-complexity' },
  });
  assert.equal(created.status, 201);
  const peer = { 'x-demo-user': 'integrity-duel-peer' };
  const before = await request('/api/dashboard?goal=gate-cs', { headers: peer });
  const breaking = await request(`/api/agora/duels/${created.body.duel.id}/tests`, {
    method: 'POST', headers: peer,
    body: { input: '1', status: 'completed', observedOutput: 'True', expectedOutput: 'False' },
  });
  assert.equal(breaking.status, 201);
  assert.equal(breaking.body.verified, false);
  assert.equal(breaking.body.verification, 'self_reported');
  assert.equal(breaking.body.xpAwarded, 0);
  const after = await request('/api/dashboard?goal=gate-cs', { headers: peer });
  assert.equal(after.body.xp, before.body.xp);
});

test('item1: identical annotation resubmission earns XP once (content dedupe)', async () => {
  const headers = { 'x-demo-user': 'integrity-annot-replay' };
  const body = { anchorType: 'lesson', anchorId: 'algo-complexity', passage: 'binary search halves', body: 'probe annotation note for replay test' };
  const first = await request('/api/agora/annotations', { method: 'POST', headers, body });
  assert.equal(first.status, 201, first.raw);
  await new Promise((r) => setTimeout(r, 80));
  await boot();
  const afterFirst = await (store as any).getUserXpBalance('integrity-annot-replay');
  assert.equal(afterFirst, 5);
  const second = await request('/api/agora/annotations', { method: 'POST', headers, body });
  assert.equal(second.status, 201, second.raw);
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(await (store as any).getUserXpBalance('integrity-annot-replay'), 5, 'identical replay must not farm XP');
  const distinct = await request('/api/agora/annotations', { method: 'POST', headers, body: { ...body, body: 'a different probe annotation note entirely' } });
  assert.equal(distinct.status, 201, distinct.raw);
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(await (store as any).getUserXpBalance('integrity-annot-replay'), 10, 'genuinely new annotation still earns');
});

// ------------------------------------------------------------- item 3: goals

test('item3: goalFor precedence and dashboard/study-plan agreement', async () => {
  const mk = (over: any) => ({ id: 'u', goals: [], ...over } as any);
  assert.equal(goalFor(mk({ goals: [{ type: 'ai-ml' }] }), 'web-dev'), 'web-dev', 'explicit valid wins');
  assert.equal(goalFor(mk({ goals: [{ type: 'ai-ml' }], activeGoal: 'web-dev' })), 'web-dev', 'activeGoal beats goals[0]');
  assert.equal(goalFor(mk({ goals: [{ type: 'ai-ml' }] })), 'ai-ml', 'goals[0] when no activeGoal');
  assert.equal(goalFor(mk({ goals: [] })), 'gate-cs', 'gate-cs only as legacy last resort');
  assert.equal(goalFor(mk({ goals: [{ type: 'ai-ml' }] }), 'bogus'), 'ai-ml', 'invalid explicit falls through');

  const headers = { 'x-demo-user': 'integrity-goal-user' };
  const onboarded = await request('/api/onboarding', { method: 'POST', headers, body: { name: 'Goal User', goal: 'ai-ml', dailyMinutes: 30 } });
  assert.equal(onboarded.status, 201);
  const dash1 = await request('/api/dashboard', { headers });
  assert.equal(dash1.body.goal, 'ai-ml');
  const patched = await request('/api/me', { method: 'PATCH', headers, body: { activeGoal: 'web-dev' } });
  assert.equal(patched.status, 200);
  const dash2 = await request('/api/dashboard', { headers });
  const plan = await request('/api/study-plan', { headers });
  assert.equal(dash2.body.goal, 'web-dev', 'dashboard follows activeGoal switch');
  assert.equal(plan.body.goal, 'web-dev', 'study-plan agrees with dashboard');

  // User WITH goals but no activeGoal must never fall back to gate-cs.
  await boot();
  await (store as any).upsertUser({
    id: 'integrity-goals-only', name: 'G', skillLevel: 'beginner', dailyMinutes: 60, avatar: {},
    goals: [{ id: 'g1', type: 'ai-ml', title: 'AI', progress: 0, paused: false }],
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  });
  const dash3 = await request('/api/dashboard', { headers: { 'x-demo-user': 'integrity-goals-only' } });
  assert.equal(dash3.body.goal, 'ai-ml');
});

// -------------------------------------------------------------- item 4: jobs

test('item4: Idempotency-Key replay returns the same job', async () => {
  const headers = { 'x-demo-user': 'integrity-idem', 'idempotency-key': 'integrity-key-1' };
  const first = await request('/api/jobs', { method: 'POST', headers, body: { topicId: 'algo-complexity' } });
  assert.equal(first.status, 202);
  const second = await request('/api/jobs', { method: 'POST', headers, body: { topicId: 'algo-complexity' } });
  assert.equal(second.body.id, first.body.id, 'replay must return the original job');
});

test('item4: concurrent stale GETs dispatch exactly once (claim winner)', async () => {
  await boot();
  const ownerId = 'integrity-sweep-user';
  const old = new Date(Date.now() - 3_700_000).toISOString();
  const jobId = randomUUID();
  await store.saveJob({
    id: jobId, ownerId, topicId: 'algo-complexity', depth: 'standard', status: 'queued',
    dispatchAttempts: 0, createdAt: old, updatedAt: old,
  } as any);
  const headers = { 'x-demo-user': ownerId };
  await store.getUser(ownerId).then(async (u: any) => { if (!u) await (store as any).upsertUser({ id: ownerId, name: 'S', skillLevel: 'beginner', dailyMinutes: 60, avatar: {}, goals: [], createdAt: old, updatedAt: old }); });
  const [a, b] = await Promise.all([
    request(`/api/jobs/${jobId}`, { headers }),
    request(`/api/jobs/${jobId}`, { headers }),
  ]);
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  const deadline = Date.now() + 4000;
  let stored: any = null;
  while (Date.now() < deadline) {
    stored = await store.getJob(jobId);
    if ((stored?.dispatchAttempts || 0) >= 1) break;
    await new Promise((r) => setTimeout(r, 60));
  }
  assert.equal(stored?.dispatchAttempts, 1, 'exactly one claim winner dispatched');
});

test('item4: sweeper recovers an expired queued legacy job', async () => {
  await boot();
  const ownerId = 'integrity-sweep-user';
  const headers = { 'x-demo-user': ownerId };
  const old = new Date(Date.now() - 3_700_000).toISOString();
  const jobId = randomUUID();
  await store.saveJob({
    id: jobId, ownerId, topicId: 'algo-sorting', depth: 'standard', status: 'queued',
    dispatchAttempts: 0, createdAt: old, updatedAt: old,
  } as any);
  const recovered = await sweepStaleLegacyJobs();
  assert.ok(recovered.includes(jobId), 'sweeper claimed the expired job');
  const done = await pollJob(jobId, headers);
  assert.equal(done.body.status, 'completed', 'swept job completed via local fallback');
});

test('item4: runtime 400 fails fast (no retry loop), classifier unit', async () => {
  assert.equal(classifyRuntimeFailure(400), 'fatal');
  assert.equal(classifyRuntimeFailure(404), 'fatal');
  assert.equal(classifyRuntimeFailure(429), 'retryable');
  assert.equal(classifyRuntimeFailure(500), 'retryable');
  runtimeMode = 'reject';
  try {
    const headers = { 'x-demo-user': 'integrity-400' };
    const created = await request('/api/jobs', { method: 'POST', headers, body: { topicId: 'algo-complexity' } });
    assert.equal(created.status, 202);
    const started = Date.now();
    const done = await pollJob(created.body.id, headers, 6000);
    assert.equal(done.body.status, 'failed');
    assert.equal(done.body.errorCode, 'runtime_rejected');
    assert.ok(Date.now() - started < 5000, 'fatal 4xx must not burn the retry deadline');
  } finally {
    runtimeMode = 'error';
  }
});

// ------------------------------------------------------- item 10: quiz grade

test('item10: quiz grade requires a selection and rate-limits the oracle', async () => {
  const qid = 'gate-cse-2021-algo-complexity';
  const none = await request('/api/quiz/grade', { method: 'POST', body: { questionId: qid } });
  assert.equal(none.status, 400);
  assert.equal('correctIndex' in none.body, false, 'no key leak without a committed answer');
  const both = await request('/api/quiz/grade', { method: 'POST', body: { questionId: qid, selectedIndex: 1, selectedAnswer: 'O(log n)' } });
  assert.equal(both.status, 400);
  const badIndex = await request('/api/quiz/grade', { method: 'POST', body: { questionId: qid, selectedIndex: 9 } });
  assert.equal(badIndex.status, 400);

  const headers = { 'x-demo-user': 'integrity-oracle' };
  let lastStatus = 0;
  // Phase 2B raised the oracle budget from 30 → 90/min so a fast 3-Min Surge
  // run never hits 429 mid-streak; the 91st request in a minute is still cut.
  for (let i = 0; i < 91; i += 1) {
    const res = await request('/api/quiz/grade', { method: 'POST', headers, body: { questionId: qid, selectedIndex: 1 } });
    lastStatus = res.status;
    if (i < 90) assert.equal(res.status, 200, `request ${i + 1} within budget`);
  }
  assert.equal(lastStatus, 429, '91st grade within a minute is rate-limited');
});

// ------------------------------------------------------------- item 5: chat

test('item5: concurrent chat turns lose no messages', async () => {
  const headers = { 'x-demo-user': 'integrity-chat' };
  const created = await request('/api/chat/sessions', { method: 'POST', headers, body: {} });
  assert.equal(created.status, 201, created.raw);
  const sessionId = created.body.id;
  const send = (content: string) => request(`/api/chat/sessions/${sessionId}/messages`, { method: 'POST', headers, body: { content } });
  const [r1, r2] = await Promise.all([send('first integrity question'), send('second integrity question')]);
  const statuses = [r1.status, r2.status].sort();
  assert.ok(statuses[0] === 200, `one turn must stream (got ${statuses})`);
  if (r1.status === 409) assert.equal((await send('first integrity question')).status, 200);
  if (r2.status === 409) assert.equal((await send('second integrity question')).status, 200);
  const renamed = await request(`/api/chat/sessions/${sessionId}`, { method: 'PATCH', headers, body: { title: 'Integrity chat' } });
  assert.equal(renamed.status, 200);
  const session = await request(`/api/chat/sessions/${sessionId}`, { headers });
  const userTexts = (session.body.messages || []).filter((m: any) => m.role === 'user').map((m: any) => m.content);
  assert.ok(userTexts.includes('first integrity question'), 'first message persisted');
  assert.ok(userTexts.includes('second integrity question'), 'second message persisted');
});

test('item5: confirm apply-failure leaves the action consumable; retry succeeds', async () => {
  const ownerId = 'integrity-confirm';
  const headers = { 'x-demo-user': ownerId };
  await request('/api/me', { headers });
  const actionId = randomUUID();
  const stamp = new Date().toISOString();
  await store.savePendingChatAction({
    id: actionId, ownerId, sessionId: 'integrity-session', kind: 'flashcards',
    payload: { cards: [{ topicId: 'algo-complexity', question: 'Integrity Q?', answer: 'Integrity A' }] },
    createdAt: stamp, expiresAt: new Date(Date.now() + 600_000).toISOString(),
  });
  const secret = process.env.SESSION_SECRET || 'development-only-session-secret';
  const signed = signPendingActionId(actionId, ownerId, secret);
  const originalSaveReview = (store as any).saveReview;
  (store as any).saveReview = async () => { throw new Error('simulated db failure'); };
  try {
    const failed = await request(`/api/chat/actions/${signed}/confirm`, { method: 'POST', headers, body: {} });
    assert.equal(failed.status, 502, failed.raw);
    assert.equal(failed.body.code, 'ACTION_APPLY_FAILED');
    assert.equal(failed.body.results[0].ok, false);
  } finally {
    delete (store as any).saveReview;
  }
  const pending = await store.getPendingChatAction(ownerId, actionId);
  assert.equal(pending?.consumedAt ?? null, null, 'failed apply must not consume the action');
  const ok = await request(`/api/chat/actions/${signed}/confirm`, { method: 'POST', headers, body: {} });
  assert.equal(ok.status, 200, ok.raw);
  assert.equal(ok.body.applied.cardsAdded, 1);
  assert.equal(ok.body.results[0].ok, true);
  const replay = await request(`/api/chat/actions/${signed}/confirm`, { method: 'POST', headers, body: {} });
  assert.equal(replay.status, 409, 'consumed actions cannot replay');
  void originalSaveReview;
});

// ------------------------------------------------- item 6/8/11/12 unit-ish

test('item6: ordering parity, bumpKitForks by id, expired reader cache', async () => {
  await boot();
  const ownerId = 'integrity-parity';
  await store.saveMistake({ id: 'm-old', ownerId, questionId: 'q-old', topicId: 'algo-complexity', createdAt: '2026-01-01T00:00:00.000Z' } as any);
  await store.saveMistake({ id: 'm-new', ownerId, questionId: 'q-new', topicId: 'algo-complexity', createdAt: '2026-01-02T00:00:00.000Z' } as any);
  const mistakes = await store.listMistakes(ownerId);
  assert.deepEqual(mistakes.map((m: any) => m.id), ['m-new', 'm-old'], 'newest-first like Mongo');

  await store.logActivity({ id: 'act-old', ownerId, kind: 'attempt', date: '2026-01-01', createdAt: '2026-01-01T00:00:00.000Z', xp: 1 });
  await store.logActivity({ id: 'act-new', ownerId, kind: 'attempt', date: '2026-01-02', createdAt: '2026-01-02T00:00:00.000Z', xp: 1 });
  const activities = await store.listActivities(ownerId, 10);
  assert.equal(activities[0].id, 'act-new', 'activities newest-first like Mongo');

  await store.saveSharedKit({
    id: 'kit-integrity', slug: 'my-kit', ownerId, authorName: 'P', title: 'Kit',
    topicId: 'algo-complexity', goal: 'gate-cs', cards: [], forkCount: 0, createdAt: new Date().toISOString(),
  });
  await store.bumpKitForks('kit-integrity');
  const kit = await store.getSharedKitBySlug('my-kit');
  assert.equal(kit?.forkCount, 1, 'bumpKitForks resolves by kit id, not only slug');

  await store.saveReaderCache({ key: 'integrity-expired', url: 'https://example.com/x', article: {}, fetchedAt: new Date().toISOString(), expiresAt: new Date(Date.now() - 1000).toISOString() });
  assert.equal(await store.getReaderCache('integrity-expired'), null, 'expired entries read null (both impls)');
});

test('item6: TTL write converter produces BSON Dates', () => {
  const out = toBsonTtlDoc({ key: 'k', expiresAt: '2027-01-01T00:00:00.000Z' });
  assert.ok(out.expiresAt instanceof Date, 'expiresAt must be a Date for Mongo TTL');
  const untouched = toBsonTtlDoc({ key: 'k', expiresAt: 'not-a-date' });
  assert.equal(untouched.expiresAt, 'not-a-date');
});

test('item11: XFF spoof does not rotate the limiter identity without TRUST_PROXY', () => {
  const saved = process.env.TRUST_PROXY;
  delete process.env.TRUST_PROXY;
  try {
    const fakeReq: any = { headers: { 'x-forwarded-for': '9.9.9.9' }, ip: '127.0.0.1' };
    assert.equal(resolveClientIp(fakeReq), '127.0.0.1');
  } finally {
    if (saved === undefined) delete process.env.TRUST_PROXY; else process.env.TRUST_PROXY = saved;
  }
});

test('item8a/8e: authored pack ships internal refs and answer-free quiz', async () => {
  const pack = buildLocalPack('algo-complexity', getTopic('algo-complexity')!, 'standard');
  assert.ok(pack.verification.sourceRefs.some((r: any) => r.type === 'internal'), 'internal refs carried, not filtered out');
  assert.ok(pack.verification.claimsChecked > 0);
  assert.ok(pack.quiz.length >= 1);
  assert.equal(pack.quiz[0].answer, undefined, 'quiz ships no answer key');
  assert.ok(pack.quiz[0].id, 'quiz carries bank id for verdict grading');
  const delivered = await request('/api/learning/content/algo-complexity', { headers: { 'x-demo-user': 'integrity-content' } });
  assert.equal(delivered.status, 200);
  assert.ok((delivered.body.quiz || []).every((q: any) => q.answer === undefined), 'content delivery strips answers pre-attempt');
});

// ------------------------------------------- backend fix program (audit round)

function readFirstSseFrame(path: string, headers: Record<string, string>): Promise<string> {
  return new Promise((resolve) => {
    let buf = '';
    let settled = false;
    const finish = () => { if (!settled) { settled = true; resolve(buf); } };
    void boot().then(({ app }: any) => {
      const server = app.listen(0, () => {
        const address = server.address() as any;
        const req = http.get({ hostname: '127.0.0.1', port: address.port, path, headers }, (res) => {
          res.on('data', (c) => {
            buf += c.toString();
            if (buf.includes('\n\n')) { req.destroy(); server.close(); finish(); }
          });
          res.on('end', () => { server.close(); finish(); });
        });
        req.on('error', () => { server.close(); finish(); });
        setTimeout(() => { req.destroy(); server.close(); finish(); }, 3000).unref?.();
      });
    });
  });
}

test('H1: job/package serialization strips runtime pack answers on GET job, SSE, and content list', async () => {
  await boot();
  const ownerId = 'integrity-pack-strip';
  const headers = { 'x-demo-user': ownerId };
  await request('/api/me', { headers });
  const pack: any = {
    topicId: 'algo-complexity', title: 'Runtime pack',
    quiz: [{ id: 'rq1', question: 'Packet Q?', options: ['a', 'b', 'c'], answer: 2, explanation: 'SECRET-EXPLANATION-MARKER', correctIndex: 2 }],
    examSection: [{ question: 'Exam Q?', answer: 'SECRET-EXAM-ANSWER' }],
    notes: { sections: [{ heading: 'Exam practice with full solutions', body: '### Question 1\n\nE Q?\n\n**Full solution.** SECRET-NOTE-SOLUTION' }] },
  };
  const jobId = randomUUID();
  await store.saveJob({
    id: jobId, ownerId, topicId: 'algo-complexity', depth: 'standard', status: 'completed',
    package: pack, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  } as any);
  await store.saveContent({ id: jobId, ownerId, topicId: 'algo-complexity', package: pack, savedAt: new Date().toISOString() } as any);

  const got = await request(`/api/jobs/${jobId}`, { headers });
  assert.equal(got.status, 200);
  assert.ok(!got.raw.includes('SECRET'), `GET /api/jobs/:id leaked: ${got.raw.slice(0, 300)}`);
  assert.equal(got.body.package.quiz[0].question, 'Packet Q?');

  const list = await request('/api/learning/content', { headers });
  assert.equal(list.status, 200);
  assert.ok(!list.raw.includes('SECRET'), 'GET /api/learning/content list leaked a pack answer');

  const sse = await readFirstSseFrame(`/api/jobs/${jobId}/events`, headers);
  assert.ok(sse.includes(jobId), 'SSE initial frame is the job');
  assert.ok(!sse.includes('SECRET'), 'SSE initial frame leaked a pack answer');

  const stored = await store.getJob(jobId);
  assert.equal(stored.package.quiz[0].answer, 2, 'stored pack keeps its answer (delivery-only stripping)');
  assert.equal(stored.package.quiz[0].explanation, 'SECRET-EXPLANATION-MARKER');
});

test('M1: adaptive practice + mock-exams default to the user goal, never blanket gate-cs', async () => {
  await boot();
  const userId = 'integrity-goal-course';
  await store.upsertUser({
    id: userId, name: 'AI Learner', skillLevel: 'beginner', dailyMinutes: 60, avatar: {},
    goals: [{ id: 'g1', type: 'ai-ml', title: 'AI/ML', progress: 0, paused: false }],
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  });
  const headers = { 'x-demo-user': userId };
  const adaptive = await request('/api/practice/adaptive', { headers });
  assert.equal(adaptive.status, 200, adaptive.raw);
  assert.equal(adaptive.body.question?.course, 'ai-ml', 'adaptive question comes from the user goal course');
  const mock = await request('/api/mock-exams', { method: 'POST', headers, body: {} });
  assert.equal(mock.status, 201, mock.raw);
  assert.equal(mock.body.course, 'ai-ml', 'mock exam defaults to the user goal');
  const invalid = await request('/api/mock-exams', { method: 'POST', headers, body: { course: 'bogus-course' } });
  assert.equal(invalid.status, 400, 'explicit invalid course still 400s');
});

test('M3: legacy job create race on idempotency unique → winner returned with 200', async () => {
  await boot();
  const ownerId = 'integrity-job-race';
  const headers = { 'x-demo-user': ownerId };
  await request('/api/me', { headers });
  const winnerId = randomUUID();
  await store.saveJob({
    id: winnerId, ownerId, topicId: 'algo-complexity', depth: 'standard', status: 'completed', package: null,
    idempotencyKey: 'race-key-1', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  } as any);
  // Bind to the store instance: findJobByIdempotency is a prototype method
  // that reads `this.jobs`; calling the captured reference unbound throws
  // (the server's catch → null then re-threw the dup error as a 500). The
  // production code always calls it as a method, so the stub must too.
  const origFind = (store as any).findJobByIdempotency.bind(store);
  const origSave = (store as any).saveJob;
  let findCalls = 0;
  (store as any).findJobByIdempotency = async (...a: any[]) => {
    findCalls += 1;
    return findCalls === 1 ? null : origFind(...a); // pre-check misses (race), re-read hits
  };
  (store as any).saveJob = async () => { const e: any = new Error('E11000 duplicate key'); e.code = 11000; throw e; };
  try {
    const res = await request('/api/jobs', {
      method: 'POST', headers: { ...headers, 'idempotency-key': 'race-key-1' },
      body: { topicId: 'algo-complexity' },
    });
    assert.equal(res.status, 200, `race winner must return 200, got ${res.status}: ${res.raw}`);
    assert.equal(res.body.id, winnerId);
  } finally {
    delete (store as any).findJobByIdempotency;
    delete (store as any).saveJob;
  }
});

test('H8: lost chat lease aborts the final append (CHAT_TURN_LOST, no clobber)', async () => {
  await boot();
  const headers = { 'x-demo-user': 'integrity-lease-lost' };
  const created = await request('/api/chat/sessions', { method: 'POST', headers, body: {} });
  assert.equal(created.status, 201, created.raw);
  const sessionId = created.body.id;
  (store as any).renewTurnLease = async () => false; // lease lost before the checkpoint
  try {
    const sent = await request(`/api/chat/sessions/${sessionId}/messages`, {
      method: 'POST', headers, body: { content: 'lease probe question' },
    });
    assert.equal(sent.status, 200, sent.raw);
    assert.ok(sent.raw.includes('CHAT_TURN_LOST'), `expected CHAT_TURN_LOST in SSE stream: ${sent.raw.slice(0, 400)}`);
  } finally {
    delete (store as any).renewTurnLease;
  }
  const session = await request(`/api/chat/sessions/${sessionId}`, { headers });
  const assistants = (session.body.messages || []).filter((m: any) => m.role === 'assistant');
  assert.equal(assistants.length, 0, 'no assistant message appended after lease loss');
});
