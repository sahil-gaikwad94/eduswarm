import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLearnerProfile,
  buildMisconceptions,
  masteryMapFor,
  reconcileMisconceptions,
  refreshLearnerProfile,
  traceWeakPrerequisites,
} from './learnerState.js';
import { getCatalog } from './curriculum.js';

// Build a failing downstream topic with a two-hop prerequisite chain from the
// real catalog, so the trace test exercises the actual DAG.
function chainFixture() {
  const topics = getCatalog('gate-cs');
  // Find A -> B -> C (A requires B, B requires C) with all three distinct.
  for (const a of topics) {
    for (const bId of a.prerequisites || []) {
      const b = topics.find((t) => t.id === bId);
      if (!b) continue;
      for (const cId of b.prerequisites || []) {
        if (cId !== a.id && cId !== b.id) return { a, b, cId };
      }
    }
  }
  throw new Error('no 2-hop chain in catalog');
}

const attempts = (correct: number, wrong: number) =>
  Array.from({ length: correct + wrong }, (_, i) => ({ correct: i < correct, answeredAt: '2026-01-01T00:00:00Z' }));

test('weak prerequisites trace transitively upstream, not just one hop', () => {
  const { a, b, cId } = chainFixture();
  const progress = [
    { topicId: a.id, attempts: attempts(1, 4) }, // 20% < 45% over 5 attempts → failing
    { topicId: b.id, attempts: attempts(2, 2) },
    { topicId: cId, attempts: [] },
  ];
  const mastery = masteryMapFor('gate-cs', progress as any);
  const traced = traceWeakPrerequisites('gate-cs', mastery);
  const ids = traced.map((t) => t.topicId);
  assert.ok(ids.includes(b.id), 'direct prerequisite flagged');
  assert.ok(ids.includes(cId), 'grand-prerequisite flagged transitively');
  assert.equal(traced.find((t) => t.topicId === cId)?.depth, 2);
});

test('a mastered prerequisite is not flagged weak', () => {
  const { a, b } = chainFixture();
  const progress = [
    { topicId: a.id, attempts: attempts(1, 4) },
    { topicId: b.id, attempts: attempts(9, 1) }, // 90% → mastered
  ];
  const mastery = masteryMapFor('gate-cs', progress as any);
  const traced = traceWeakPrerequisites('gate-cs', mastery);
  assert.ok(!traced.some((t) => t.topicId === b.id));
});

test('misconception ledger derivation is idempotent', () => {
  const mistakes = [
    { topicId: 'algo-complexity', topic: 'Complexity', misconception: 'assumes sorted', createdAt: '2026-01-01T00:00:00Z' },
    { topicId: 'algo-complexity', topic: 'Complexity', misconception: 'assumes sorted', createdAt: '2026-01-02T00:00:00Z' },
  ];
  const once = buildMisconceptions(mistakes, []);
  const twice = buildMisconceptions(mistakes, once);
  assert.equal(once[0].occurrences, 2);
  assert.equal(twice[0].occurrences, 2, 'refreshing must not inflate occurrences');
});

test('a repaired misconception reactivates on a fresh mistake, and reconcile downgrades lost evidence', () => {
  const existing = [{
    id: 'm1', topicId: 'algo-complexity', concept: 'Complexity', misconception: 'assumes sorted',
    occurrences: 1, status: 'repaired' as const,
    firstSeenAt: '2026-01-01T00:00:00Z', lastSeenAt: '2026-01-02T00:00:00Z',
  }];
  const mistakes = [
    { topicId: 'algo-complexity', topic: 'Complexity', misconception: 'assumes sorted', createdAt: '2026-01-01T00:00:00Z' },
    { topicId: 'algo-complexity', topic: 'Complexity', misconception: 'assumes sorted', createdAt: '2026-02-01T00:00:00Z' },
  ];
  const rebuilt = buildMisconceptions(mistakes, existing);
  assert.equal(rebuilt[0].status, 'active', 'new mistake after repair reactivates');

  const mastery = new Map([['algo-complexity', { topicId: 'algo-complexity', score: 40, band: 'developing' as const, attempts: 5, accuracy: 40, completed: false }]]);
  const reconciled = reconcileMisconceptions(
    [{ ...rebuilt[0], status: 'repaired' }],
    mastery as any,
  );
  assert.equal(reconciled[0].status, 'active', 'repaired status cannot survive accuracy collapse');
});

test('profile refresh skips the write when nothing changed', async () => {
  let saves = 0;
  const store: any = {
    listProgress: async () => [],
    listMistakes: async () => [],
    listReviews: async () => [],
    getLearnerProfile: async () => store._saved || null,
    saveLearnerProfile: async (profile: any) => { saves += 1; store._saved = profile; return profile; },
  };
  const user: any = { id: 'u1', skillLevel: 'beginner', dailyMinutes: 60, targetDate: null };
  await refreshLearnerProfile(store, user, 'gate-cs');
  assert.equal(saves, 1);
  await refreshLearnerProfile(store, user, 'gate-cs');
  assert.equal(saves, 1, 'second identical refresh must not rewrite the document');
  const profile = buildLearnerProfile({ user, goal: 'gate-cs', progress: [], mistakes: [], reviews: [] });
  assert.equal(profile.version, 1);
});
