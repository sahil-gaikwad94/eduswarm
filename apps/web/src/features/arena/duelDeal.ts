/**
 * Pure Friendly Duel round dealing (no network imports, unit-testable).
 *
 * Both players fetch the SAME public pools, sort them by id, and drive one
 * `mulberry32` stream from `hash(seed, world, format)`; `dealRounds` enforces
 * the sort itself so determinism never depends on caller order.
 */
import type { DuelFormat, DuelParams } from './duelParams';
import { hashSeed, mulberry32 } from './prng';

export type DuelRoundType = 'concept' | 'flaw' | 'trace';

export type DuelConceptRound = {
  type: 'concept';
  id: string;
  question: string;
  options: string[];
  kind: 'mcq' | 'msq';
  subject: string;
  topic: string;
};
export type DuelFlawRound = {
  type: 'flaw';
  id: string;
  title: string;
  lines: string[];
  topicId: string;
  diagnoses: Array<{ id: string; label: string }>;
};
export type DuelTraceRound = {
  type: 'trace';
  id: string;
  title: string;
  language: string;
  code: string;
  breakpointLine: number;
  options: string[];
};
export type DuelRound = DuelConceptRound | DuelFlawRound | DuelTraceRound;

export type DuelPools = Record<DuelRoundType, DuelRound[]>;

/** Fixed mixed pattern: 2 concept, 1 flaw, 2 trace in a deterministic order. */
const MIXED_PATTERN: DuelRoundType[] = ['concept', 'flaw', 'trace', 'concept', 'trace'];

export function duelRoundPattern(format: DuelFormat): DuelRoundType[] {
  if (format === 'mixed') return [...MIXED_PATTERN];
  return [format, format, format, format, format];
}

/** Short human label for a dealt round (studio preview + duel header). */
export function duelRoundLabel(round: DuelRound): string {
  if (round.type === 'concept') return round.kind === 'msq' ? 'Concept · MSQ' : 'Concept · MCQ';
  if (round.type === 'flaw') return 'Bug Autopsy';
  return 'Trace & Predict';
}

/**
 * Deterministic deal for (seed, world, format).
 * Throws a readable error when a pool is too small (never silently reshuffles
 * into different rounds on one side only).
 */
export function dealRounds(pools: DuelPools, link: Pick<DuelParams, 'seed' | 'w' | 'f'>): DuelRound[] {
  const pattern = duelRoundPattern(link.f);
  const needed: Record<DuelRoundType, number> = { concept: 0, flaw: 0, trace: 0 };
  for (const type of pattern) needed[type] += 1;
  const sorted: DuelPools = {
    concept: [...pools.concept].sort((a, b) => a.id.localeCompare(b.id)),
    flaw: [...pools.flaw].sort((a, b) => a.id.localeCompare(b.id)),
    trace: [...pools.trace].sort((a, b) => a.id.localeCompare(b.id)),
  };
  for (const type of ['concept', 'flaw', 'trace'] as const) {
    if (sorted[type].length < needed[type]) {
      throw new Error(`This duel needs ${needed[type]} ${type} rounds but only ${sorted[type].length} are available in this world.`);
    }
  }
  const random = mulberry32(hashSeed(link.seed, link.w, link.f));
  const used: Record<DuelRoundType, Set<string>> = { concept: new Set(), flaw: new Set(), trace: new Set() };
  const rounds: DuelRound[] = [];
  for (const type of pattern) {
    const open = sorted[type].filter((item) => !used[type].has(item.id));
    const pick = open[Math.floor(random() * open.length)];
    used[type].add(pick.id);
    rounds.push(pick);
  }
  return rounds;
}
