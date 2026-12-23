import test from 'node:test';
import assert from 'node:assert/strict';
import { generateDuelSeed, hashSeed, mulberry32, seededPick } from './prng';
import { dealRounds, duelRoundLabel, type DuelPools, type DuelRound } from './duelDeal';

const concept = (id: string): DuelRound => ({ type: 'concept', id, question: `Q ${id}`, options: ['a', 'b'], kind: 'mcq', subject: 'S', topic: 'T' });
const flaw = (id: string): DuelRound => ({ type: 'flaw', id, title: id, lines: ['x'], topicId: 't', diagnoses: [] });
const trace = (id: string): DuelRound => ({ type: 'trace', id, title: id, language: 'python', code: 'x', breakpointLine: 1, options: ['a', 'b'] });

function pools(): DuelPools {
  return {
    concept: Array.from({ length: 12 }, (_, i) => concept(`c-${String(i).padStart(2, '0')}`)),
    flaw: Array.from({ length: 12 }, (_, i) => flaw(`f-${String(i).padStart(2, '0')}`)),
    trace: Array.from({ length: 12 }, (_, i) => trace(`t-${String(i).padStart(2, '0')}`)),
  };
}

test('mulberry32 is deterministic per seed and diverges across seeds', () => {
  const a = mulberry32(hashSeed('K9M2', 'web-dev', 'mixed'));
  const b = mulberry32(hashSeed('K9M2', 'web-dev', 'mixed'));
  const c = mulberry32(hashSeed('K9M3', 'web-dev', 'mixed'));
  const seqA = Array.from({ length: 6 }, () => a());
  const seqB = Array.from({ length: 6 }, () => b());
  const seqC = Array.from({ length: 6 }, () => c());
  assert.deepEqual(seqA, seqB);
  assert.notDeepEqual(seqA, seqC);
  assert.equal(seqA.every((value) => value >= 0 && value < 1), true);
});

test('hashSeed is stable and order-sensitive', () => {
  assert.equal(hashSeed('a', 'b'), hashSeed('a', 'b'));
  assert.notEqual(hashSeed('a', 'b'), hashSeed('b', 'a'));
  assert.notEqual(hashSeed('a', 'b'), hashSeed('a', 'b', 'c'));
});

test('seededPick never depends on Math.random', () => {
  const items = Array.from({ length: 20 }, (_, i) => i);
  assert.deepEqual(seededPick(items, 5, 'seed', 1), seededPick(items, 5, 'seed', 1));
  assert.equal(seededPick(items, 5, 'seed', 1).length, 5);
});

test('generateDuelSeed is 4 unambiguous characters', () => {
  for (let i = 0; i < 40; i += 1) {
    const seed = generateDuelSeed();
    assert.equal(seed.length, 4);
    assert.match(seed, /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$/);
  }
});

test('dealRounds is identical for both players and independent of pool order', () => {
  const link = { seed: 'K9M2', w: 'web-dev' as const, f: 'mixed' as const };
  const first = dealRounds(pools(), link);
  const reversed = pools();
  reversed.concept.reverse();
  reversed.flaw.reverse();
  reversed.trace.reverse();
  const second = dealRounds(reversed, link);
  assert.deepEqual(first.map((round) => `${round.type}:${round.id}`), second.map((round) => `${round.type}:${round.id}`));
  assert.equal(first.length, 5);
  assert.equal(new Set(first.map((round) => round.id)).size, 5, 'no repeated round');
  assert.deepEqual(first.map((round) => round.type), ['concept', 'flaw', 'trace', 'concept', 'trace']);
});

test('a different seed deals a different sequence', () => {
  const a = dealRounds(pools(), { seed: 'AAAA', w: 'ai-ml', f: 'mixed' });
  const b = dealRounds(pools(), { seed: 'BBBB', w: 'ai-ml', f: 'mixed' });
  assert.notDeepEqual(a.map((round) => round.id), b.map((round) => round.id));
});

test('single-format duels deal five of that kind', () => {
  const rounds = dealRounds(pools(), { seed: 'K9M2', w: 'gate-cs', f: 'flaw' });
  assert.equal(rounds.every((round) => round.type === 'flaw'), true);
  assert.equal(duelRoundLabel(rounds[0]), 'Bug Autopsy');
});

test('a short pool fails loudly instead of dealing different rounds', () => {
  const short = pools();
  short.trace = short.trace.slice(0, 1);
  assert.throws(() => dealRounds(short, { seed: 'K9M2', w: 'gate-cs', f: 'mixed' }), /needs 2 trace rounds/);
});
