import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatInterval,
  fsrsIntervalDays,
  fsrsPreviewIntervalDays,
  fsrsRetrievability,
  qualityToFsrsGrade,
} from './fsrs';

test('web FSRS-6 mirror is the exact inverse of its own forgetting curve', () => {
  const days = fsrsIntervalDays(7, 0.9);
  assert.ok(Math.abs(fsrsRetrievability(days, 7) - 0.9) < 1e-9);
  assert.ok(fsrsRetrievability(2, 7) < fsrsRetrievability(1, 7), 'recall decays with time');
  assert.ok(fsrsRetrievability(1, 14) > fsrsRetrievability(1, 7), 'stronger memory decays slower');
});

test('web FSRS-6 preview keeps Again at 10 minutes and grows with grade', () => {
  assert.equal(formatInterval(fsrsPreviewIntervalDays({}, 1)), '10m');
  const card = { stability: 5, difficulty: 5, state: 'review', lastReviewAt: new Date(Date.now() - 86_400_000).toISOString() };
  const hard = fsrsPreviewIntervalDays(card, 3);
  const good = fsrsPreviewIntervalDays(card, 4);
  const easy = fsrsPreviewIntervalDays(card, 5);
  assert.ok(hard <= good && good < easy, `expected hard<=good<easy, got ${hard}/${good}/${easy}`);
  assert.equal(qualityToFsrsGrade(1), 1);
  assert.equal(qualityToFsrsGrade(5), 4);
});

test('formatInterval speaks minutes, hours and days', () => {
  assert.equal(formatInterval(10 / 1440), '10m');
  assert.equal(formatInterval(0.5), '12h');
  assert.equal(formatInterval(3), '3 days');
  assert.equal(formatInterval(1), '1 day');
});
