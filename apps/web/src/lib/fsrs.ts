/**
 * Client mirror of the server's FSRS-6 scheduler (apps/api/src/intelligence.ts).
 * Used only to preview "when will this card return" on the grade buttons and
 * card stack depth labels — the server remains the authority that schedules.
 *
 * Pinned explicitly to ts-fsrs's FSRS-6 model (21 params, w20 = decay) so the
 * preview can never drift onto FSRS-7's 34-param defaults.
 */
import { FSRS6Model, FSRS6_DEFAULT_WEIGHTS, computeDecayFactor } from 'ts-fsrs/models/fsrs-6';

export type FsrsPreviewState = {
  difficulty?: number;
  stability?: number;
  state?: string;
  repetitions?: number;
  efactor?: number;
  intervalDays?: number;
  lastReviewAt?: string | null;
  updatedAt?: string;
};

const model = FSRS6Model.create({
  config: { weights: [...FSRS6_DEFAULT_WEIGHTS], enableShortTerm: false, numRelearningSteps: 0 },
});
const decay = computeDecayFactor(FSRS6_DEFAULT_WEIGHTS);

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Web grade qualities (Again 1 · Hard 3 · Good 4 · Easy 5) → FSRS grade 1–4. */
export function qualityToFsrsGrade(quality: number): number {
  if (quality <= 2) return 1;
  if (quality === 3) return 2;
  if (quality === 5) return 4;
  return 3;
}

/** Current recall probability at `elapsedDays` for a given stability. */
export function fsrsRetrievability(elapsedDays: number, stability: number): number {
  const s = Math.max(0.01, Number(stability) || 0.01);
  const t = Math.max(0, Number(elapsedDays) || 0);
  return model.forgettingCurve({ stability: s, difficulty: 5 }, t);
}

/** Interval (days) at a target retention — exact inverse of the FSRS-6 curve
 *  above the 0.05-day floor (below it the floor wins). */
export function fsrsIntervalDays(stability: number, targetRetention = 0.9): number {
  const s = Number.isFinite(Number(stability)) ? Math.max(0.01, Number(stability)) : 0.01;
  const r = Number.isFinite(Number(targetRetention)) ? clamp(Number(targetRetention), 0.5, 0.99) : 0.9;
  const days = (s / decay.factor) * (Math.pow(r, 1 / decay.decay) - 1);
  return Math.max(0.05, days);
}

/** Preview the next interval (days) if this card is graded `quality` right now. */
export function fsrsPreviewIntervalDays(card: FsrsPreviewState, quality: number, targetRetention = 0.9): number {
  const grade = qualityToFsrsGrade(quality);
  const hasStability = Number(card.stability) > 0;
  const stability = hasStability ? Math.max(0.01, Number(card.stability)) : Math.max(0.5, Number(card.intervalDays) || 1);
  const difficulty = Number(card.difficulty) > 0 ? clamp(Number(card.difficulty), 1, 10) : 5;
  const repetitions = (Number(card.repetitions) || 0) + 1;
  const last = card.lastReviewAt || card.updatedAt;
  const elapsed = last ? Math.max(0, (Date.now() - new Date(last).getTime()) / 86_400_000) : 0;
  const retrievability = fsrsRetrievability(elapsed, stability);
  const priorState = card.state || (hasStability || repetitions > 1 ? 'review' : 'new');
  // Legacy SM-2 rows migrate with the seeded stability/difficulty rather than
  // resetting to new (mirrors the server exactly).
  const memoryState = !hasStability && priorState === 'new' ? null : { stability, difficulty };
  const next = model.step({ memoryState, rating: grade as 1 | 2 | 3 | 4, elapsedDays: elapsed, retrievability });
  // Mirror the server: Again is a 10-minute relearning step, never a
  // multi-hour wait (PLATFORM.md; the grade bar reads 10m · 2d · 6d · 14d).
  const scheduled = fsrsIntervalDays(Math.max(0.01, next.stability), targetRetention);
  return grade === 1 ? Math.min(scheduled, 10 / 1440) : scheduled;
}

/** Human label for an interval in days ("in 40 minutes", "in 3 days"). */
export function formatInterval(days: number): string {
  if (days < 1) {
    const minutes = Math.round(days * 24 * 60);
    if (minutes < 60) return `${Math.max(5, minutes)}m`;
    return `${Math.round(minutes / 60)}h`;
  }
  const rounded = Math.round(days);
  return `${rounded} day${rounded === 1 ? '' : 's'}`;
}
