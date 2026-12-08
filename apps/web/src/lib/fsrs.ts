/**
 * Client mirror of the server's FSRS-5 scheduler (apps/api/src/intelligence.ts).
 * Used only to preview "when will this card return" on the grade buttons —
 * the server remains the authority that schedules for real.
 */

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

const W = [
  0.4072, 0.9427, 0.8773, 1.0014, 1.8722, 0.1666, 1.5866, 0.2565, 1.679, 0.2386,
  1.7208, 0.3136, 2.3065, 0.5623, 0.4874, 1.5607, 0.7218, 2.3405, 1.2279,
];

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Web grade qualities (Again 1 · Hard 3 · Good 4 · Easy 5) → FSRS grade 1–4. */
export function qualityToFsrsGrade(quality: number): number {
  if (quality <= 2) return 1;
  if (quality === 3) return 2;
  if (quality === 5) return 4;
  return 3;
}

export function fsrsIntervalDays(stability: number, targetRetention = 0.9): number {
  return Math.max(0.05, 9 * Math.max(0.01, stability) * (1 / clamp(targetRetention, 0.5, 0.99) - 1));
}

function initialDifficulty(grade: number): number {
  return clamp(W[4] - Math.exp(W[5] * (grade - 3)) + 1, 1, 10);
}

/** Preview the next interval (days) if this card is graded `quality` right now. */
export function fsrsPreviewIntervalDays(card: FsrsPreviewState, quality: number, targetRetention = 0.9): number {
  const grade = qualityToFsrsGrade(quality);
  const hasStability = Number(card.stability) > 0;
  const stability = hasStability ? Math.max(0.01, Number(card.stability)) : Math.max(0.5, Number(card.intervalDays) || 1);
  const difficulty = Number(card.difficulty) > 0 ? clamp(Number(card.difficulty), 1, 10) : 5;
  if (!hasStability && !card.state) {
    return fsrsIntervalDays(Math.max(0.01, W[grade - 1]), targetRetention);
  }
  if (!hasStability && card.state === 'new') {
    return fsrsIntervalDays(Math.max(0.01, W[grade - 1]), targetRetention);
  }
  const last = card.lastReviewAt || card.updatedAt;
  const elapsed = last ? Math.max(0, (Date.now() - new Date(last).getTime()) / 86_400_000) : 0;
  const retrievability = Math.pow(1 + elapsed / (9 * stability), -1);
  let nextStability: number;
  if (elapsed < 1 && (card.state === 'learning' || card.state === 'new')) {
    nextStability = Math.max(0.01, stability * Math.exp((grade === 1 ? W[18] : W[17]) * (grade - 3)));
  } else if (grade === 1) {
    nextStability = Math.max(0.01, W[11] * Math.pow(difficulty, -W[12]) * (Math.pow(stability + 1, W[13]) - 1) * Math.exp(W[14] * (1 - retrievability)));
  } else {
    const hardPenalty = grade === 2 ? W[15] : 1;
    const easyBonus = grade === 4 ? W[16] : 1;
    nextStability = Math.max(0.01, stability * (Math.exp(W[8]) * (11 - difficulty) * Math.pow(stability, -W[9]) * (Math.exp(W[10] * (1 - retrievability)) - 1) * hardPenalty * easyBonus + 1));
  }
  void initialDifficulty;
  return fsrsIntervalDays(nextStability, targetRetention);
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
