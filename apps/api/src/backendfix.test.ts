/**
 * Backend audit fix-program regression tests (C2/H5/H6/H8/L1/L2/L3/L8/M2/M6/M7
 * unit-level items). HTTP-level regressions live in integrity.test.ts (server
 * routes) and missions.test.ts (engine scenarios); discovery transform budget
 * in discovery.test.ts. Mongo-only paths are covered at the helper level —
 * no Mongo is available in this environment.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  createStore, safeCreateIndex, duplicateJobIds, duplicateContentIds,
} from './store.js';
import { canonicalJson, canonicalHash } from './spaces/schemas.js';
import { answersMatch, normalizeAnswerText } from './intelligence.js';
import { MemoryDiscoveryRepository, MongoDiscoveryRepository } from './discovery/repository.js';
import { MongoMissionsRepository, MemoryMissionsRepository } from './missions/repository.js';
import { pickQuizQuestions } from './missions/planner.js';
import { goalFor, resolveClientIp, warnRuntimeSecretMismatchOnce, stripPackQuizAnswers, stripJobAnswers } from './server.js';
import { validatePlan, hasErrors } from './missions/validators.js';
import { getCatalog } from './curriculum.js';

// ------------------------------------------------------------------- C2

test('C2: safeCreateIndex tolerates failure (logs index_failed, resolves false)', async () => {
  const logged: any[] = [];
  const origError = console.error;
  console.error = (...args: any[]) => { logged.push(args[0]); };
  try {
    const fakeCol: any = { collectionName: 'jobs', createIndex: async () => { throw new Error('E11000 duplicate key'); } };
    const ok = await safeCreateIndex(fakeCol, { ownerId: 1, idempotencyKey: 1 }, { unique: true }, 'jobs');
    assert.equal(ok, false);
    assert.equal(logged.length, 1);
    assert.equal(logged[0].kind, 'index_failed');
    assert.equal(logged[0].collection, 'jobs');
    assert.deepEqual(logged[0].index, { ownerId: 1, idempotencyKey: 1 });

    const goodCol: any = { createIndex: async () => 'ok' };
    assert.equal(await safeCreateIndex(goodCol, { id: 1 }, { unique: true }, 'jobs'), true);
    assert.equal(logged.length, 1, 'success stays quiet');
  } finally {
    console.error = origError;
  }
});

test('C2: Mongo missions repo init resolves when every createIndex throws', async () => {
  const fakeDb: any = {
    collection: () => ({
      createIndex: async () => { throw new Error('dup key data'); },
      dropIndex: async () => { throw new Error('no such index'); },
    }),
  };
  const repo = new MongoMissionsRepository(fakeDb);
  const logged: any[] = [];
  const origError = console.error;
  console.error = (...args: any[]) => { logged.push(args[0]); };
  try {
    await repo.init(); // must resolve, not reject
  } finally {
    console.error = origError;
  }
  assert.ok(logged.length >= 10, `expected per-index failure logs, got ${logged.length}`);
  assert.ok(logged.every((l) => l.kind === 'index_failed'));
});

test('C2: Mongo discovery repo init resolves when every createIndex throws (incl. provider_usage)', async () => {
  const fakeCol: any = {
    createIndex: async () => { throw new Error('dup key data'); },
    find: () => ({ limit: () => ({ toArray: async () => [] }) }),
  };
  const fakeDb: any = { collection: () => fakeCol };
  const repo = new MongoDiscoveryRepository(fakeDb);
  const logged: any[] = [];
  const origError = console.error;
  console.error = (...args: any[]) => { logged.push(args[0]); };
  try {
    await repo.init(); // must resolve, not reject — boot continues
  } finally {
    console.error = origError;
  }
  assert.ok(logged.length >= 20, `expected per-index failure logs, got ${logged.length}`);
  assert.ok(logged.some((l) => l?.collection === 'provider_usage'), 'provider_usage index also goes through safeCreateIndex');
});

test('C2: dedupe helpers keep earliest job / latest content', () => {
  const jobRows = [
    { _id: 'late', id: 'j2', ownerId: 'o1', idempotencyKey: 'k1', createdAt: '2026-01-02T00:00:00.000Z' },
    { _id: 'early', id: 'j1', ownerId: 'o1', idempotencyKey: 'k1', createdAt: '2026-01-01T00:00:00.000Z' },
    { _id: 'other', id: 'j3', ownerId: 'o1', idempotencyKey: 'k2', createdAt: '2026-01-03T00:00:00.000Z' },
    { _id: 'nokey', id: 'j4', ownerId: 'o1', createdAt: '2026-01-01T00:00:00.000Z' },
  ];
  assert.deepEqual(duplicateJobIds(jobRows), ['late']);
  const contentRows = [
    { _id: 'old', id: 'c1', ownerId: 'o1', topicId: 't1', updatedAt: '2026-01-01T00:00:00.000Z' },
    { _id: 'new', id: 'c2', ownerId: 'o1', topicId: 't1', updatedAt: '2026-01-05T00:00:00.000Z' },
  ];
  assert.deepEqual(duplicateContentIds(contentRows), ['old']);
});

test('C2: MemoryStore.connect dedupes pre-seeded duplicate jobs + contents', async () => {
  const store: any = createStore();
  const now = new Date().toISOString();
  const early = { id: 'job-early', ownerId: 'dupe-user', idempotencyKey: 'dup-key', status: 'queued', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: now };
  const late = { id: 'job-late', ownerId: 'dupe-user', idempotencyKey: 'dup-key', status: 'queued', createdAt: '2026-01-02T00:00:00.000Z', updatedAt: now };
  (store as any).jobs.set(early.id, early);
  (store as any).jobs.set(late.id, late);
  (store as any).contents.set('dupe-user:t1-alt', { id: 'c-old', ownerId: 'dupe-user', topicId: 't1', updatedAt: '2026-01-01T00:00:00.000Z' });
  (store as any).contents.set('dupe-user:t1', { id: 'c-new', ownerId: 'dupe-user', topicId: 't1', updatedAt: '2026-01-09T00:00:00.000Z' });
  await store.connect(); // must resolve and dedupe
  assert.equal(await store.getJob('job-late'), null, 'later duplicate job deleted');
  assert.ok(await store.getJob('job-early'), 'earliest job kept');
  const content = await store.getContent('dupe-user', 't1');
  assert.equal(content?.id, 'c-new', 'latest content kept');
});

// ------------------------------------------------------------------- H5/L3

test('H5: Memory XP compensation — failed balance apply removes the activity + releases dedupe', async () => {
  const store: any = createStore();
  const userId = `xp-comp-${randomUUID().slice(0, 6)}`;
  await store.upsertUser({
    id: userId, name: 'XP', skillLevel: 'beginner', dailyMinutes: 60, avatar: {}, goals: [],
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  });
  assert.equal(await store.adjustUserXp(userId, 10, { dedupeKey: 'xp-ok', kind: 'test' }), 10);
  // Fault injection: the balance-apply step throws after the activity insert.
  (store as any).applyXpDelta = () => { throw new Error('simulated inc failure'); };
  const origError = console.error;
  const logged: any[] = [];
  console.error = (...args: any[]) => { logged.push(args[0]); };
  try {
    await assert.rejects(store.adjustUserXp(userId, 7, { dedupeKey: 'xp-boom', kind: 'test' }), /simulated inc failure/);
  } finally {
    console.error = origError;
    delete (store as any).applyXpDelta;
  }
  assert.equal(await store.getUserXpBalance(userId), 10, 'balance unchanged after failed award');
  const acts = await store.listActivities(userId, 50);
  assert.ok(!acts.some((a: any) => a.id === 'xp-boom'), 'compensated activity row removed');
  assert.ok(logged.some((l) => l?.kind === 'xp_adjust_failed' && l?.compensated === true), 'structured compensation log');
  // Dedupe key was released: the same award now succeeds for real.
  assert.equal(await store.adjustUserXp(userId, 7, { dedupeKey: 'xp-boom', kind: 'test' }), 17);
});

test('L3: Memory wipeOwnerData clears xp dedupe keys (parity with Mongo wipe)', async () => {
  const store: any = createStore();
  const userId = `xp-wipe-${randomUUID().slice(0, 6)}`;
  await store.upsertUser({
    id: userId, name: 'XP', skillLevel: 'beginner', dailyMinutes: 60, avatar: {}, goals: [],
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  });
  assert.equal(await store.adjustUserXp(userId, 5, { dedupeKey: 'xp-repeat', kind: 'test' }), 5);
  assert.equal(await store.adjustUserXp(userId, 5, { dedupeKey: 'xp-repeat', kind: 'test' }), 5, 'replay deduped pre-wipe');
  await store.wipeOwnerData(userId);
  assert.equal(await store.adjustUserXp(userId, 5, { dedupeKey: 'xp-repeat', kind: 'test' }), 10, 'same key awards again after wipe (dedupe ledger cleared)');
});

test('H5: Memory XP backfill + stored balance clamp at 0', async () => {
  const store: any = createStore();
  const userId = `xp-clamp-${randomUUID().slice(0, 6)}`;
  await store.upsertUser({
    id: userId, name: 'XP', skillLevel: 'beginner', dailyMinutes: 60, avatar: {}, goals: [],
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  });
  // Legacy negative-sum activity history backfills to 0, never negative.
  (store as any).activities.push({ id: 'neg-1', ownerId: userId, kind: 'xp', date: '2026-01-01', createdAt: '2026-01-01T00:00:00.000Z', xp: -50 });
  assert.equal(await store.getUserXpBalance(userId), 0, 'negative backfill sum clamps to 0');
  assert.equal((store as any).users.get(userId).xpBalance, 0, 'stored balance clamped');
  // A directly-seeded negative stored balance is clamped on read too.
  (store as any).users.get(userId).xpBalance = -25;
  assert.equal(await store.getUserXpBalance(userId), 0, 'negative stored balance clamps to 0');
});

// ------------------------------------------------------------------- H8/M8 store

test('H8: turn lease renew extends only for the holder while unexpired', async () => {
  const store: any = createStore();
  const now = new Date().toISOString();
  await store.saveChatSession({
    id: 'lease-sess', ownerId: 'lease-user', title: 't', mode: 'coach', topicId: null, messages: [],
    createdAt: now, updatedAt: now,
  });
  assert.equal(await store.tryAcquireTurn('lease-user', 'lease-sess', 'holder-A'), true);
  assert.equal(await store.tryAcquireTurn('lease-user', 'lease-sess', 'holder-B'), false, 'second holder blocked');
  const stored: any = (store as any).chatSessions.get('lease-user:lease-sess');
  assert.ok(new Date(stored.turnLock.expiresAt).getTime() > Date.now() + 100_000, 'acquire grants ~180s');
  // Force the lease near expiry, then renew: expiry must move out ~180s.
  const before = new Date(Date.now() + 5_000).toISOString();
  stored.turnLock.expiresAt = before;
  assert.equal(await store.renewTurnLease('lease-user', 'lease-sess', 'holder-B'), false, 'non-holder cannot renew');
  assert.equal(await store.renewTurnLease('lease-user', 'lease-sess', 'holder-A'), true);
  const after = new Date((store as any).chatSessions.get('lease-user:lease-sess').turnLock.expiresAt).getTime();
  assert.ok(after > Date.now() + 100_000, 'renewal extends to a fresh TTL window');
  assert.ok(new Date(after).toISOString() !== before);
  // Expired lease: renew fails (lost) even for the original holder.
  (store as any).chatSessions.get('lease-user:lease-sess').turnLock.expiresAt = new Date(Date.now() - 1_000).toISOString();
  assert.equal(await store.renewTurnLease('lease-user', 'lease-sess', 'holder-A'), false, 'expired lease is lost');
  await store.releaseTurn('lease-user', 'lease-sess', 'holder-A');
});

test('M8: deleteChatSession deletes attachment rows referenced by its messages', async () => {
  const store: any = createStore();
  const now = new Date().toISOString();
  await store.saveChatAttachment({
    id: 'att-keep-ref', ownerId: 'del-user', name: 'a.txt', kind: 'text', mime: 'text/plain', size: 3,
    extractedText: 'abc', createdAt: now, expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString(), consumedAt: now,
  });
  await store.saveChatSession({
    id: 'del-sess', ownerId: 'del-user', title: 't', mode: 'coach', topicId: null, createdAt: now, updatedAt: now,
    messages: [{
      id: 'm1', role: 'user', content: 'hi', createdAt: now,
      attachments: [{ attachmentId: 'att-keep-ref', name: 'a.txt', kind: 'text', mime: 'text/plain', size: 3, extractedChars: 3 }],
    }],
  } as any);
  await store.deleteChatSession('del-user', 'del-sess');
  assert.equal(await store.getChatSession('del-user', 'del-sess'), null);
  assert.equal(await store.getChatAttachment('del-user', 'att-keep-ref'), null, 'referenced attachment row deleted with the session');
});

// ------------------------------------------------------------------- L1/L2

test('L1: answer matching trims + collapses whitespace, stays case-sensitive', () => {
  assert.equal(normalizeAnswerText('  O(log   n) '), 'O(log n)');
  assert.equal(answersMatch('  O(log n)  ', 'O(log n)'), true);
  assert.equal(answersMatch('O(log  n)', 'O(log n)'), true);
  assert.equal(answersMatch('o(log n)', 'O(log n)'), false, 'no case folding');
  assert.equal(answersMatch('O(1)', 'O(log n)'), false);
});

test('L2: canonicalJson rejects non-finite numbers and Dates', () => {
  assert.throws(() => canonicalJson({ x: Number.NaN }), /non-finite/);
  assert.throws(() => canonicalJson({ x: Number.POSITIVE_INFINITY }), /non-finite/);
  assert.throws(() => canonicalHash([new Date()]), /Date/);
  assert.equal(canonicalJson({ b: 1, a: [true, null, 'x'] }), '{"a":[true,null,"x"],"b":1}');
});

// ------------------------------------------------------------------- L8

test('L8: discovery listCandidates deterministic {updatedAt:-1, id:-1} tiebreak (Memory)', async () => {
  const repo = new MemoryDiscoveryRepository();
  const mk = (id: string, updatedAt: string) => ({
    id, provider: 'rss', providerItemId: id, canonicalKey: `k:${id}`, canonicalUrl: `https://example.com/${id}`,
    title: `T ${id}`, description: 'd', contentType: 'article', publishedAt: updatedAt, updatedAt,
    firstSeenAt: updatedAt, trustTier: 'medium', topics: [], modules: [], goal: 'gate-cs', availability: 'verified', externalIds: {},
  } as any);
  await repo.upsertCandidate(mk('cand-a', '2026-01-01T00:00:00.000Z'));
  await repo.upsertCandidate(mk('cand-c', '2026-01-01T00:00:00.000Z'));
  await repo.upsertCandidate(mk('cand-b', '2026-01-02T00:00:00.000Z'));
  const rows = await repo.listCandidates({ limit: 10 });
  assert.deepEqual(rows.map((r) => r.id), ['cand-b', 'cand-c', 'cand-a']);
});

// ------------------------------------------------------------------- H6/M2

test('H6: resolveClientIp always returns req.ip (Express trust-proxy semantics)', () => {
  const saved = process.env.TRUST_PROXY;
  process.env.TRUST_PROXY = '1';
  try {
    const fakeReq: any = { headers: { 'x-forwarded-for': '1.2.3.4, 5.6.7.8' }, ip: '5.6.7.8' };
    assert.equal(resolveClientIp(fakeReq), '5.6.7.8', 'last untrusted hop wins — spoofed first XFF entry ignored');
  } finally {
    if (saved === undefined) delete process.env.TRUST_PROXY; else process.env.TRUST_PROXY = saved;
  }
  delete process.env.TRUST_PROXY;
  assert.equal(resolveClientIp({ headers: { 'x-forwarded-for': '9.9.9.9' }, ip: '127.0.0.1' } as any), '127.0.0.1');
});

test('M2: goalFor validates stored goals and falls through invalid values', () => {
  const mk = (over: any) => ({ id: 'u', goals: [], ...over } as any);
  assert.equal(goalFor(mk({ activeGoal: 'bogus', goals: [{ type: 'ai-ml' }] })), 'ai-ml', 'invalid activeGoal falls to goals[0]');
  assert.equal(goalFor(mk({ activeGoal: 'bogus', goals: [{ type: 'nope' }, { type: 'web-dev' }] })), 'web-dev', 'invalid goals[0] falls to next valid');
  assert.equal(goalFor(mk({ activeGoal: 'bogus', goals: [{ type: 'nope' }] })), 'gate-cs', 'all invalid → legacy last resort');
  assert.equal(goalFor(mk({ activeGoal: 'ai-ml' }), 'bogus'), 'ai-ml', 'invalid explicit falls to stored');
});

// ------------------------------------------------------------------- H1 unit

test('H1: stripPackQuizAnswers strips nested quiz/exam answers, clones, leaves source intact', () => {
  const pack: any = {
    quiz: [{ id: 'q1', question: 'Q?', options: ['a', 'b'], answer: 1, explanation: 'SECRET-EXP', correctIndex: 1, correctAnswer: 'b', solution: { why: 'SECRET-SOL' } }],
    nested: { quiz: [{ id: 'q2', question: 'Q2?', options: ['x', 'y'], answer: 0, explanation: 'SECRET2' }] },
    examSection: [{ question: 'E?', answer: 'SECRET-ANS', solution: 'SECRET-SOL2' }],
    notes: {
      sections: [
        { heading: 'Foundations', body: 'keep me' },
        { heading: 'Exam practice with full solutions', body: '### Question 1\n\nWhat is 2+2?\n\n**Full solution.** SECRET-FULL\n\n### Question 2\n\nNext?\n\n**Full solution.** SECRET-FULL-2' },
      ],
    },
    flashcards: [{ question: 'F?', answer: 'flashcard answers stay' }],
  };
  const stripped = stripPackQuizAnswers(pack);
  const raw = JSON.stringify(stripped);
  assert.ok(!raw.includes('SECRET'), `no secret may ship: ${raw}`);
  assert.equal(stripped.quiz[0].question, 'Q?');
  assert.equal(stripped.quiz[0].answer, undefined);
  assert.equal(stripped.nested.quiz[0].explanation, undefined);
  assert.equal(stripped.examSection[0].answer, undefined);
  assert.ok(stripped.notes.sections[1].body.includes('What is 2+2?'), 'exam question kept');
  assert.ok(!stripped.notes.sections[1].body.includes('Full solution'), 'solution text stripped');
  assert.equal(stripped.flashcards[0].answer, 'flashcard answers stay');
  assert.equal(pack.quiz[0].answer, 1, 'stored pack untouched');
  assert.ok(pack.notes.sections[1].body.includes('SECRET-FULL'), 'stored notes untouched');

  const job: any = { id: 'j1', status: 'completed', package: pack };
  const strippedJob = stripJobAnswers(job);
  assert.ok(!JSON.stringify(strippedJob).includes('SECRET'));
  assert.equal(stripJobAnswers({ id: 'x', package: null }).package, null);
});

// ------------------------------------------------------------------- M6 validator

test('M6: validator rejects an optional final step', () => {
  const goal = 'gate-cs';
  const topics = getCatalog(goal);
  const ctx = { knownTopicIds: new Set(topics.map((t) => t.id)), ownedSourceIds: new Set<string>(), weeklyMinutes: 300 };
  const step = (stepId: string, kind: string, prerequisites: string[], extra: any = {}) => ({
    stepId, kind, title: `Step ${stepId}`, outcome: `Outcome for ${stepId} clearly`,
    conceptIds: [topics[0].id], prerequisites, sourceRefs: [],
    expectedOutputs: { accepts: ['text'], minChars: 10 },
    validation: { type: 'manual_ack' },
    effort: { minMinutes: 30, maxMinutes: 60, confidence: 0.7 },
    ...extra,
  });
  const bad: any = {
    outcome: 'A sufficiently long mission outcome text',
    successCriteria: ['Criterion one is met.'],
    steps: [
      step('s1', 'learn', []),
      step('s2', 'learn', ['s1']),
      step('final', 'assess', ['s2'], { optional: true }),
    ],
  };
  const issues = validatePlan(bad, ctx);
  assert.ok(hasErrors(issues));
  assert.ok(issues.some((i) => i.code === 'FINAL_STEP_OPTIONAL'), JSON.stringify(issues));
  const good = JSON.parse(JSON.stringify(bad));
  delete good.steps[2].optional;
  assert.ok(!validatePlan(good, ctx).some((i) => i.code === 'FINAL_STEP_OPTIONAL'));
});

// ------------------------------------------------------------------- M7

test('M7: pickQuizQuestions draws varied selections per seed from the full pool', () => {
  const topic = getCatalog('gate-cs')[0].id;
  const a = pickQuizQuestions({ conceptIds: [topic], questionCount: 3, seedKey: 'seed-A' }).map((q) => q.id).sort();
  const b = pickQuizQuestions({ conceptIds: [topic], questionCount: 3, seedKey: 'seed-B' }).map((q) => q.id).sort();
  assert.equal(a.length, 3);
  assert.equal(b.length, 3);
  assert.notDeepEqual(a, b, 'different per-attempt seeds draw different sets (not the same top-N)');
  const a2 = pickQuizQuestions({ conceptIds: [topic], questionCount: 3, seedKey: 'seed-A' }).map((q) => q.id).sort();
  assert.deepEqual(a, a2, 'same seed is deterministic');
});

// ------------------------------------------------------------------- H3 repo-level

test('H3: Memory plan versions — superseded hash never blocks a new draft; draft+same-job winner returns', async () => {
  const repo = new MemoryMissionsRepository();
  const base: any = { missionId: 'm1', workflowVersion: 'missions-v1', source: 'llm', createdBy: 'u1', createdAt: '2026-01-01T00:00:00.000Z' };
  const v1 = { ...base, id: 'pv1', version: 1, payloadHash: 'hashX', status: 'superseded', plan: { outcome: 'x', successCriteria: [], steps: [] } };
  await repo.createPlanVersion(v1 as any);
  const revert = { ...base, id: 'pv3', version: 3, payloadHash: 'hashX', status: 'draft', plan: { outcome: 'x', successCriteria: [], steps: [] } };
  const created = await repo.createPlanVersion(revert as any);
  assert.equal(created.id, 'pv3', 'identical content to superseded v1 creates a NEW draft version');
  assert.equal((await repo.listPlanVersions('m1')).length, 2);
  // Draft hash collision in the same job context → winner-return.
  await repo.createPlanVersion({ ...base, id: 'pv4', version: 4, payloadHash: 'hashY', status: 'draft', createdByJobId: 'job-9', plan: { outcome: 'y', successCriteria: [], steps: [] } } as any);
  const again = await repo.createPlanVersion({ ...base, id: 'pv5', version: 5, payloadHash: 'hashY', status: 'draft', createdByJobId: 'job-9', plan: { outcome: 'y', successCriteria: [], steps: [] } } as any);
  assert.equal(again.id, 'pv4', 'same-job draft collision returns the winner');
});

// ------------------------------------------------------------------- C1 unit

test('C1: runtime 401 warn fires once per process with the pairing hint', () => {
  const saved = process.env.AGENT_RUNTIME_SECRET;
  process.env.AGENT_RUNTIME_SECRET = 'test-secret-value';
  const logged: any[] = [];
  const origError = console.error;
  console.error = (...args: any[]) => { logged.push(args[0]); };
  try {
    warnRuntimeSecretMismatchOnce(401);
    warnRuntimeSecretMismatchOnce(401);
    warnRuntimeSecretMismatchOnce(500);
  } finally {
    console.error = origError;
    if (saved === undefined) delete process.env.AGENT_RUNTIME_SECRET; else process.env.AGENT_RUNTIME_SECRET = saved;
  }
  assert.equal(logged.filter((l) => l?.kind === 'runtime_secret_mismatch').length, 1, 'exactly one warn');
  assert.match(String(logged[0].hint), /SAME random value/);
});
