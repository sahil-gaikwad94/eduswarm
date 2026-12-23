import test from 'node:test';
import assert from 'node:assert/strict';
import {
  examDayForecast,
  masteryForTopic,
  fsrsIntervalDays,
  fsrsRetrievability,
  fsrsSchedule,
  fsrsTargetRetention,
  gradeToFsrs,
  mockAutopsy,
  repairCardForMistake,
  FSRS6_DEFAULTS,
} from './intelligence.js';

// ------------------------------------------------------------- FSRS-6 basics

test('FSRS forgetting curve decays with elapsed time and grows with stability', () => {
  assert.equal(fsrsRetrievability(0, 10), 1);
  assert.ok(fsrsRetrievability(10, 10) < fsrsRetrievability(5, 10));
  assert.ok(fsrsRetrievability(10, 20) > fsrsRetrievability(10, 10));
  // The interval formula is the exact inverse of the forgetting curve, whatever
  // the pinned parameter set: scheduling at retention r lands back on r.
  const days = fsrsIntervalDays(7, 0.9);
  assert.ok(Math.abs(fsrsRetrievability(days, 7) - 0.9) < 1e-9);
});

test('FSRS grade mapping preserves the web quality grades', () => {
  assert.equal(gradeToFsrs(1), 1);
  assert.equal(gradeToFsrs(3), 2);
  assert.equal(gradeToFsrs(4), 3);
  assert.equal(gradeToFsrs(5), 4);
});

test('FSRS first review: Easy keeps cards longer than Good, Hard, Again', () => {
  const again = fsrsSchedule(1, {}, { now: new Date('2026-01-01T00:00:00Z') });
  const hard = fsrsSchedule(2, {}, { now: new Date('2026-01-01T00:00:00Z') });
  const good = fsrsSchedule(3, {}, { now: new Date('2026-01-01T00:00:00Z') });
  const easy = fsrsSchedule(4, {}, { now: new Date('2026-01-01T00:00:00Z') });
  assert.ok(again.intervalDays < hard.intervalDays);
  assert.ok(hard.intervalDays < good.intervalDays || good.intervalDays <= easy.intervalDays);
  assert.ok(good.intervalDays < easy.intervalDays);
  assert.equal(again.state, 'learning');
  assert.equal(good.state, 'review');
  for (const s of [again, hard, good, easy]) {
    assert.ok(new Date(s.nextDueAt).getTime() > new Date('2026-01-01T00:00:00Z').getTime(), 'every first grade schedules in the future');
    assert.ok(s.difficulty >= 1 && s.difficulty <= 10);
    assert.ok(s.stability > 0);
  }
});

test('FSRS successful recalls grow stability; lapses shrink it', () => {
  const now = new Date('2026-01-01T00:00:00Z');
  const first = fsrsSchedule(3, {}, { now });
  const later = new Date(now.getTime() + first.intervalDays * 86_400_000 + 3_600_000);
  const good2 = fsrsSchedule(3, first, { now: later });
  assert.ok(good2.stability > first.stability, 'Good recall strengthens the trace');
  assert.ok(good2.intervalDays > first.intervalDays);

  const lapsed = fsrsSchedule(1, good2, { now: new Date(later.getTime() + good2.intervalDays * 86_400_000) });
  assert.ok(lapsed.stability < good2.stability, 'post-lapse stability drops');
  assert.equal(lapsed.state, 'relearning');
  assert.ok(lapsed.difficulty > good2.difficulty, 'lapsing raises difficulty');
});

test('FSRS difficulty stays clamped and easy recall lowers it', () => {
  let state: any = fsrsSchedule(3, {}, { now: new Date('2026-01-01T00:00:00Z') });
  for (let i = 0; i < 6; i += 1) {
    state = fsrsSchedule(4, state, { now: new Date(new Date(state.nextDueAt).getTime() + 3600_000) });
    assert.ok(state.difficulty >= 1 && state.difficulty <= 10);
    assert.ok(state.stability > 0);
  }
});

test('FSRS migrates a legacy SM-2 row instead of resetting it', () => {
  const migrated = fsrsSchedule(3, { efactor: 2.5, intervalDays: 6, repetitions: 2, updatedAt: '2026-01-01T00:00:00Z' } as any, {
    now: new Date('2026-01-07T00:00:00Z'),
  });
  // Seeded stability from the old 6-day interval → next interval stays multi-day, not sub-day.
  assert.ok(migrated.intervalDays >= 1);
  assert.equal(migrated.repetitions, 3);
});

test('FSRS interval inverts the forgetting curve at the target retention', () => {
  for (const s of [0.5, 2, 17]) {
    const days = fsrsIntervalDays(s, 0.9);
    assert.ok(Math.abs(fsrsRetrievability(days, s) - 0.9) < 1e-9);
  }
});

test('target retention tightens to 0.93 within 30 days of the exam', () => {
  const now = Date.parse('2026-06-01T00:00:00Z');
  assert.equal(fsrsTargetRetention('2026-08-15', now), 0.9);
  assert.equal(fsrsTargetRetention('2026-06-30', now), 0.93);
  assert.equal(fsrsTargetRetention('2026-05-01', now), 0.9);
  assert.equal(fsrsTargetRetention(null, now), 0.9);
});

// ------------------------------------------------------------- exam forecast

test('exam forecast: clearing due cards today beats doing nothing', () => {
  const now = new Date('2026-06-01T00:00:00Z');
  const reviews = [
    { stability: 20, difficulty: 5, nextDueAt: '2026-05-30T00:00:00Z', lastReviewAt: '2026-05-20T00:00:00Z' },
    { stability: 3, difficulty: 6, nextDueAt: '2026-06-05T00:00:00Z', lastReviewAt: '2026-05-28T00:00:00Z' },
    { stability: 8, difficulty: 5, nextDueAt: '2026-06-10T00:00:00Z', lastReviewAt: '2026-05-25T00:00:00Z' },
  ];
  const forecast = examDayForecast(reviews, { targetExamDate: '2026-07-01', nowMs: now.getTime() });
  assert.equal(forecast.horizonDays, 30);
  assert.equal(forecast.targetRetention, 0.93);
  assert.equal(forecast.dueToday, 1);
  assert.ok((forecast.projectedIfDueCleared as number) >= (forecast.projectedRetention as number));
  assert.ok((forecast.projectedRetention as number) > 0 && (forecast.projectedRetention as number) <= 100);
  assert.match(forecast.message, /Projected recall/);
});

test('exam forecast is honest with an empty deck', () => {
  // Item 8b: no deck = no signal. The old enshrined 100% promised perfect
  // recall for a learner with zero cards; projections are now null.
  const forecast = examDayForecast([], { targetExamDate: '2026-07-01', nowMs: Date.parse('2026-06-01T00:00:00Z') });
  assert.equal(forecast.projectedRetention, null);
  assert.equal(forecast.projectedIfDueCleared, null);
  assert.equal(forecast.averageRetrievability, null);
  assert.equal(forecast.dueToday, 0);
});

// ------------------------------------------------------------- exam autopsy

test('autopsy sorts pace quadrants and quantifies negative leakage', () => {
  const questions = [
    { id: 'q1', subject: 'OS', topic: 'Scheduling', marks: 2, isCorrect: true, skipped: false },
    { id: 'q2', subject: 'OS', topic: 'Paging', marks: 1, isCorrect: false, skipped: false },
    { id: 'q3', subject: 'DB', topic: 'Normalization', marks: 1, isCorrect: false, skipped: false },
    { id: 'q4', subject: 'DB', topic: 'Transactions', marks: 2, isCorrect: true, skipped: false },
    { id: 'q5', subject: 'CN', topic: 'TCP', marks: 1, isCorrect: false, skipped: true },
  ];
  // Median attempted pace = median(5, 6, 400, 300) = 153s.
  const autopsy = mockAutopsy(questions, { q1: 5, q2: 6, q3: 400, q4: 300, q5: 10 }, { minutes: 10 }, 1.33);
  assert.equal(autopsy.paceAvailable, true);
  assert.equal(autopsy.medianAttemptedSec, 153);
  assert.equal(autopsy.quadrants['fast-correct'], 1);
  assert.equal(autopsy.quadrants['fast-wrong'], 1);
  assert.equal(autopsy.quadrants['slow-wrong'], 1);
  assert.equal(autopsy.quadrants['slow-correct'], 1);
  assert.equal(autopsy.quadrants.skipped, 1);
  // Leakage: q2 (1 mark → 1/3) + q3 (1 mark → 1/3).
  assert.ok(Math.abs(autopsy.negativeLeakage - 2 / 3) < 0.01);
  assert.ok(Math.abs((autopsy.scoreIfWrongSkipped as number) - (1.33 + 2 / 3)) < 0.01);
  assert.deepEqual(autopsy.repairTopics, ['Normalization']);
  assert.ok(autopsy.rebalanceBlocks.some((b) => b.title.includes('Normalization')));
  assert.ok(autopsy.recommendations.some((r) => /careless/i.test(r) || /concept gap/i.test(r)));
});

test('autopsy without per-question times falls back to fair pace honestly', () => {
  const autopsy = mockAutopsy(
    [{ id: 'q1', subject: 'OS', topic: 'X', marks: 1, isCorrect: true, skipped: false }],
    {},
    { minutes: 10 },
  );
  assert.equal(autopsy.paceAvailable, false);
  assert.equal(autopsy.expectedPaceSec, 600);
  assert.ok(autopsy.recommendations.some((r) => /timing was not recorded/i.test(r)));
});

// ------------------------------------------------------------- repair cards

test('repair card targets the missed question with its trap attached', () => {
  const card = repairCardForMistake({
    topicId: 'algo-complexity',
    question: 'Worst-case binary search?',
    correctAnswer: 'O(log n)',
    misconception: 'assuming unsorted input is fine',
  });
  assert.equal(card.cardKey, 'algo-complexity:Worst-case binary search?');
  assert.match(card.answer, /O\(log n\)/);
  assert.match(card.answer, /trap:/i);
});

// ------------------------------------------------- mastery floor / verified (items 1, 8b)

test('mastery floor: fewer than 3 distinct verified attempts cannot be mastered', () => {
  const two = masteryForTopic({
    topicId: 't', completed: true,
    attempts: [
      { questionId: 'q1', correct: true, verified: true },
      { questionId: 'q2', correct: true, verified: true },
    ],
  });
  assert.ok(two.score <= 79, `score must cap below mastered, got ${two.score}`);
  assert.notEqual(two.band, 'mastered');
  const three = masteryForTopic({
    topicId: 't', completed: true,
    attempts: [
      { questionId: 'q1', correct: true, verified: true },
      { questionId: 'q2', correct: true, verified: true },
      { questionId: 'q3', correct: true, verified: true },
    ],
  });
  assert.equal(three.band, 'mastered');
});

test('mastery inputs exclude unverified and kit attempts', () => {
  const m = masteryForTopic({
    topicId: 't', completed: false,
    attempts: [
      { questionId: 'k1', correct: true, verified: false },
      { questionId: 'k2', correct: true, source: 'kit' },
      { questionId: 'k3', correct: true, verified: false },
    ],
  });
  assert.equal(m.attempts, 0);
  assert.equal(m.score, 0);
  assert.equal(m.band, 'nascent');
});

test('FSRS-6 keeps the Again repair loop inside the hour', () => {
  const now = new Date('2026-01-01T00:00:00Z');
  const later = new Date(now.getTime() + 3 * 86_400_000);
  const first = fsrsSchedule(3, {}, { now });
  const againNew = fsrsSchedule(1, {}, { now });
  const againLapsed = fsrsSchedule(1, first, { now: later });
  for (const [result, at] of [[againNew, now], [againLapsed, later]] as const) {
    assert.ok(result.intervalDays > 0 && result.intervalDays <= 1 / 24, `Again waits at most an hour, got ${result.intervalDays}d`);
    assert.ok(result.scheduledDays <= 1 / 24);
    assert.ok(new Date(result.nextDueAt).getTime() - at.getTime() <= 3_600_000 + 1000);
  }
  assert.ok(againLapsed.stability < first.stability, 'a lapse still shrinks stability');
  assert.equal(againLapsed.lapses, 1);
});

test('FSRS-6 survives NaN inputs and honours caller weights', () => {
  const now = new Date('2026-01-01T00:00:00Z');
  const prev = { stability: 5, difficulty: 5 };
  const opts = { now, elapsedDays: 3 };
  const base = fsrsSchedule(3, prev, opts);
  const nanGrade = fsrsSchedule(NaN, prev, opts);
  const nanRetention = fsrsSchedule(3, prev, { ...opts, targetRetention: NaN });
  for (const result of [nanGrade, nanRetention, fsrsSchedule(3, {}, { now, targetRetention: 1.5 })]) {
    assert.ok(Number.isFinite(result.intervalDays) && result.intervalDays > 0, 'interval stays finite');
    assert.ok(Number.isFinite(new Date(result.nextDueAt).getTime()), 'due date stays valid');
    assert.equal(result.intervalDays, result.scheduledDays, 'both interval fields agree');
  }
  assert.equal(nanRetention.intervalDays, base.intervalDays, 'NaN retention falls back to 0.9');
  assert.ok(Number.isFinite(fsrsIntervalDays(NaN, NaN)));
  // The weights option must actually reach the model, not be silently ignored.
  const custom = [...FSRS6_DEFAULTS];
  custom[8] = Number(custom[8]) * 1.2;
  const weighted = fsrsSchedule(3, prev, { ...opts, weights: custom });
  assert.notEqual(weighted.intervalDays, base.intervalDays);
});
