/**
 * EduSwarm Learning-Intelligence Engine
 * -------------------------------------
 * Pure, provider-independent functions that turn raw learning activity into
 * mastery scores, spaced-repetition schedules, XP/levels, streaks, study
 * plans, mock grades, achievements, and ranked next actions.
 *
 * Everything here is deterministic and testable without a database or LLM,
 * so the platform stays intelligent even when the agent runtime is offline.
 */
import { FSRS6Model, FSRS6_DEFAULT_WEIGHTS, computeDecayFactor } from 'ts-fsrs/models/fsrs-6';

export type AttemptLike = {
  questionId?: string;
  id?: string;
  correct?: boolean;
  answeredAt?: string;
  subject?: string;
  topic?: string;
  /** Bank-verified attempts only earn mastery/XP (item 1). `verified:false`
   *  and explicit kit attempts are excluded; rows predating the flag
   *  (undefined) keep counting. */
  verified?: boolean;
  /** Explicit kit attempts (source:'kit') never count toward mastery. */
  source?: string;
};

/** True when an attempt may feed mastery/XP/streak inputs. */
export function isVerifiedAttempt(a: AttemptLike): boolean {
  return a?.verified !== false && a?.source !== 'kit';
}

export function verifiedAttemptsOf(progress?: ProgressLike | null): AttemptLike[] {
  return (progress?.attempts || []).filter(isVerifiedAttempt);
}

export type ProgressLike = {
  topicId: string;
  completed?: boolean;
  solvedQuestions?: number;
  reviewedFlashcards?: number;
  attempts?: AttemptLike[];
  updatedAt?: string;
};

export type MasteryBand = 'nascent' | 'developing' | 'strong' | 'mastered';

export type TopicMastery = {
  topicId: string;
  score: number;
  band: MasteryBand;
  attempts: number;
  accuracy: number;
  completed: boolean;
};

export function bandFor(score: number): MasteryBand {
  if (score >= 80) return 'mastered';
  if (score >= 55) return 'strong';
  if (score >= 25) return 'developing';
  return 'nascent';
}

/** Topic mastery: recent accuracy dominates, completion + recall add signal. */
export function masteryForTopic(progress?: ProgressLike | null): TopicMastery {
  const topicId = progress?.topicId || '';
  // Mastery inputs are verified bank attempts only (item 1): kit/unverified
  // rows stay in the progress doc for history but must not inflate accuracy,
  // volume, or the attempt-count gates downstream.
  const attempts = verifiedAttemptsOf(progress);
  if (!progress || (attempts.length === 0 && !progress.completed)) {
    return { topicId, score: 0, band: 'nascent', attempts: 0, accuracy: 0, completed: false };
  }
  const recent = attempts.slice(-10);
  const accuracy = recent.length ? recent.filter((a) => a.correct).length / recent.length : 0;
  const completed = Boolean(progress.completed);
  const recallBonus = Math.min(progress.reviewedFlashcards || 0, 10);
  const volumeBonus = Math.min(attempts.length, 10);
  let score = Math.max(
    0,
    Math.min(100, Math.round(accuracy * 72 + (completed ? 14 : 0) + recallBonus + volumeBonus * 0.4)),
  );
  // Mastery floor (item 8b): 'mastered' (>=80) requires >=3 DISTINCT verified
  // attempts. Capping at 79 keeps bandFor thresholds untouched while making
  // a 1-2 attempt topic unable to claim mastery on accuracy + completion.
  const distinct = new Set(attempts.map((a) => a.questionId || a.id || '')).size;
  if (distinct < 3) score = Math.min(score, 79);
  return {
    topicId,
    score,
    band: bandFor(score),
    attempts: attempts.length,
    accuracy: Math.round(accuracy * 100),
    completed,
  };
}

// ------------------------------------------------------------------ XP/level

const LEVEL_THRESHOLDS = [0, 100, 250, 500, 900, 1400, 2100, 3000, 4200, 6000, 8500];

export function xpForAttempt(correct: boolean, difficulty: string): number {
  if (!correct) return 3; // effort still counts
  if (difficulty === 'hard') return 25;
  if (difficulty === 'medium') return 15;
  return 10;
}

export function levelForXp(xp: number): { level: number; into: number; needed: number; progress: number } {
  let level = 1;
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i += 1) {
    if (xp >= LEVEL_THRESHOLDS[i]) level = i + 1;
  }
  const floor = LEVEL_THRESHOLDS[level - 1] || 0;
  const ceiling = LEVEL_THRESHOLDS[level] || floor + 2500;
  const into = Math.max(0, xp - floor);
  const needed = Math.max(1, ceiling - floor);
  return { level, into, needed, progress: Math.min(1, into / needed) };
}

// ------------------------------------------------------- Spaced repetition

export type Sm2State = { efactor: number; intervalDays: number; repetitions: number };

// ------------------------------------------------------------- FSRS-6 (Phase 2B)
//
// Pinned explicitly to FSRS-6 (21 parameters) through ts-fsrs's FSRS-6 model.
// FSRS-6 generalizes the forgetting curve to R(t,S) = (1 + factor·t/S)^decay
// where decay = −w20 and factor = 0.9^(1/decay) − 1. The default weights are
// FSRS6_DEFAULT_WEIGHTS from ts-fsrs/models/fsrs-6 — never FSRS-7's defaults.
// `fsrsSchedule` stays a pure synchronous function so the whole memory model
// remains unit-testable offline.

export type FsrsGrade = 1 | 2 | 3 | 4;
export type FsrsCardState = 'new' | 'learning' | 'review' | 'relearning';
export type FsrsState = {
  difficulty: number;
  stability: number;
  state: FsrsCardState;
  repetitions: number;
  lastReviewAt?: string | null;
};

/** @deprecated FSRS-5 weights kept for old callers/tests; the live scheduler
 *  uses FSRS6_DEFAULT_WEIGHTS. */
export const FSRS5_DEFAULTS: readonly number[] = [
  0.4072, 0.9427, 0.8773, 1.0014, 1.8722, 0.1666, 1.5866, 0.2565, 1.679, 0.2386,
  1.7208, 0.3136, 2.3065, 0.5623, 0.4874, 1.5607, 0.7218, 2.3405, 1.2279,
];

/** FSRS-6 default parameters (21 weights, w20 is the decay). */
export const FSRS6_DEFAULTS: readonly number[] = FSRS6_DEFAULT_WEIGHTS;

const fsrs6Model = FSRS6Model.create({
  config: { weights: [...FSRS6_DEFAULT_WEIGHTS], enableShortTerm: false, numRelearningSteps: 0 },
});
const fsrsDecayFactor = computeDecayFactor(FSRS6_DEFAULT_WEIGHTS);

const clamp = (value: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, value));
const round2 = (value: number) => Math.round(value * 100) / 100;
/** Clamp that never propagates NaN: a non-finite input takes the fallback. */
const clampFinite = (value: unknown, lo: number, hi: number, fallback: number) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback;
};

/** Map the web's historical SM-2 quality (Again 1 · Hard 3 · Good 4 · Easy 5) to an FSRS grade. */
export function gradeToFsrs(quality: number): FsrsGrade {
  const q = Number(quality);
  if (q <= 2) return 1;
  if (q === 3) return 2;
  if (q === 5) return 4;
  return 3;
}

/** FSRS-6 forgetting curve for an arbitrary decay (one source of truth). */
function forgettingCurveAt(elapsedDays: number, stability: number, decay: { factor: number; decay: number }): number {
  const s = Math.max(0.01, Number(stability) || 0.01);
  const t = Math.max(0, Number(elapsedDays) || 0);
  return Math.pow(1 + (decay.factor * t) / s, decay.decay);
}

/** Interval (days) that lands on `retention` for an arbitrary decay. */
function intervalDaysAt(stability: number, targetRetention: number, decay: { factor: number; decay: number }): number {
  const s = Math.max(0.01, Number(stability) || 0.01);
  const retention = clampFinite(targetRetention, 0.5, 0.99, 0.9);
  return Math.max(0.05, (s / decay.factor) * (Math.pow(retention, 1 / decay.decay) - 1));
}

/** FSRS-6 forgetting curve, using the pinned FSRS-6 decay. */
export function fsrsRetrievability(elapsedDays: number, stability: number): number {
  return forgettingCurveAt(elapsedDays, stability, fsrsDecayFactor);
}

/**
 * Target retention tightens inside the final month before the exam:
 * 0.90 normally, 0.93 within 30 days of the target date.
 */
export function fsrsTargetRetention(targetExamDate?: string | null, nowMs: number = Date.now()): number {
  if (!targetExamDate) return 0.9;
  const exam = new Date(targetExamDate).getTime();
  if (!Number.isFinite(exam)) return 0.9;
  const days = Math.ceil((exam - nowMs) / 86_400_000);
  return days >= 0 && days <= 30 ? 0.93 : 0.9;
}

export type FsrsScheduleResult = FsrsState & {
  intervalDays: number;
  scheduledDays: number;
  nextDueAt: string;
  retrievability: number;
  elapsedDays: number;
  lapses?: number;
};

/**
 * One FSRS-6 scheduling step (ts-fsrs FSRS-6 model).
 *
 * `prev` may be a legacy SM-2 row (efactor/intervalDays/repetitions): it is
 * migrated once — stability seeds from the old interval, difficulty from 5 —
 * so existing decks keep their spacing instead of resetting to new.
 */
export function fsrsSchedule(
  gradeInput: number,
  prev: Partial<FsrsState> & Partial<Sm2State> & { updatedAt?: string; lapses?: number } = {},
  options: { now?: Date; elapsedDays?: number; targetRetention?: number; weights?: readonly number[] } = {},
): FsrsScheduleResult {
  // A NaN grade or retention must never poison the interval into
  // `new Date(NaN).toISOString()` (a RangeError crash): fall back instead.
  const grade = clampFinite(Math.round(Number(gradeInput)), 1, 4, 1) as FsrsGrade;
  const now = options.now || new Date();
  // Caller-supplied FSRS-6 weights are honoured when they are a complete,
  // finite 21-parameter set; otherwise the pinned defaults apply.
  const customWeights = Array.isArray(options.weights)
    && options.weights.length >= 21
    && options.weights.every((weight) => Number.isFinite(Number(weight)))
    ? options.weights.map(Number)
    : null;
  const model = customWeights
    ? FSRS6Model.create({ config: { weights: customWeights, enableShortTerm: false, numRelearningSteps: 0 } })
    : fsrs6Model;
  const decay = customWeights ? computeDecayFactor(customWeights) : fsrsDecayFactor;
  const hasStability = Number.isFinite(Number(prev.stability)) && Number(prev.stability) > 0;
  const stability = hasStability ? Math.max(0.01, Number(prev.stability)) : Math.max(0.5, Number(prev.intervalDays) || 1);
  const difficulty = Number.isFinite(Number(prev.difficulty)) && Number(prev.difficulty) > 0
    ? clamp(Number(prev.difficulty), 1, 10)
    : 5;
  const repetitions = (Number(prev.repetitions) || 0) + 1;

  let elapsed = options.elapsedDays;
  if (elapsed === undefined || !Number.isFinite(elapsed)) {
    const last = prev.lastReviewAt || prev.updatedAt;
    elapsed = last ? Math.max(0, (now.getTime() - new Date(last).getTime()) / 86_400_000) : 0;
  }
  elapsed = Math.max(0, Number(elapsed) || 0);
  const retrievability = forgettingCurveAt(elapsed, stability, decay);

  const priorState: FsrsCardState = prev.state || (hasStability || repetitions > 1 ? 'review' : 'new');
  // A brand-new card has no memory state; legacy SM-2 rows migrate with the
  // seeded stability/difficulty above rather than resetting to zero.
  const memoryState = !hasStability && priorState === 'new' ? null : { stability, difficulty };
  const next = model.step({ memoryState, rating: grade, elapsedDays: elapsed, retrievability });
  const nextDifficulty = clamp(next.difficulty, 1, 10);
  const nextStability = Math.max(0.01, next.stability);

  let state: FsrsCardState;
  if (grade === 1) state = memoryState ? 'relearning' : 'learning';
  else state = 'review';

  const targetRetention = clampFinite(options.targetRetention, 0.5, 0.99, 0.9);
  // Again is a relearning step, not a multi-hour wait: repair loops must stay
  // tight (PLATFORM.md: "Again resurfaces within the hour"; the Arena grade
  // bar shows 10m). The FSRS-6 memory state above is still the model's; only
  // the due interval is capped.
  const RELEARN_MINUTES = 10;
  const scheduledInterval = intervalDaysAt(nextStability, targetRetention, decay);
  const intervalDays = grade === 1 ? Math.min(scheduledInterval, RELEARN_MINUTES / 1440) : scheduledInterval;
  // One representation for all three fields: intervalDays, scheduledDays and
  // nextDueAt must describe the same interval (minute precision).
  const preciseDays = Math.max(1 / 1440, Math.round(intervalDays * 1440) / 1440);
  const nextDueAt = new Date(now.getTime() + preciseDays * 86_400_000).toISOString();
  const lapses = Math.max(0, Number(prev.lapses) || 0) + (grade === 1 && memoryState ? 1 : 0);
  return {
    difficulty: round2(nextDifficulty),
    stability: round2(nextStability),
    state,
    repetitions,
    lastReviewAt: now.toISOString(),
    intervalDays: preciseDays,
    scheduledDays: preciseDays,
    nextDueAt,
    retrievability: round2(retrievability),
    elapsedDays: round2(elapsed),
    lapses,
  };
}

/** Interval (days) a card with this stability would be scheduled at a target retention.
 *  Exact inverse of the FSRS-6 forgetting curve above the 0.05-day floor; below it the
 *  floor wins, so `R(interval(s, r), s) === r` only holds for intervals ≥ 0.05 days. */
export function fsrsIntervalDays(stability: number, targetRetention = 0.9): number {
  return intervalDaysAt(stability, targetRetention, fsrsDecayFactor);
}

export type FsrsLikeReview = {
  stability?: number;
  difficulty?: number;
  intervalDays?: number;
  nextDueAt?: string;
  lastReviewAt?: string | null;
  updatedAt?: string;
};

/** Mean current retrievability across a deck (legacy SM-2 rows seed S from their interval). */
export function averageRetrievability(reviews: FsrsLikeReview[], nowMs: number = Date.now()): number {
  if (!reviews.length) return 1;
  const total = reviews.reduce((sum, review) => {
    const last = review.lastReviewAt || review.updatedAt;
    const elapsed = last ? Math.max(0, (nowMs - new Date(last).getTime()) / 86_400_000) : 0;
    const stability = Number(review.stability) > 0 ? Number(review.stability) : Math.max(0.5, Number(review.intervalDays) || 1);
    return sum + fsrsRetrievability(elapsed, stability);
  }, 0);
  return total / reviews.length;
}

export type ExamForecast = {
  examDate: string | null;
  horizonDays: number;
  targetRetention: number;
  dueToday: number;
  averageRetrievability: number | null;
  /** Projected mean recall on exam day if nothing else is reviewed.
   *  Null (not 100) on an empty deck — there is nothing to project. */
  projectedRetention: number | null;
  /** Projected exam-day recall if today's due cards are cleared now (simulated Good grades). */
  projectedIfDueCleared: number | null;
  message: string;
};

/**
 * Exam-Day Recall Forecast: where recall lands on the target date, and what
 * clearing today's due queue today would buy. Without an exam date the
 * horizon is 30 days and the projection is labelled as such.
 */
export function examDayForecast(
  reviews: FsrsLikeReview[],
  options: { targetExamDate?: string | null; nowMs?: number } = {},
): ExamForecast {
  const nowMs = options.nowMs ?? Date.now();
  const examMs = options.targetExamDate ? new Date(options.targetExamDate).getTime() : NaN;
  const horizonDays = Number.isFinite(examMs) ? Math.max(0, Math.ceil((examMs - nowMs) / 86_400_000)) : 30;
  const examDate = Number.isFinite(examMs) ? String(options.targetExamDate) : null;
  const targetRetention = fsrsTargetRetention(options.targetExamDate, nowMs);
  const dueToday = reviews.filter((r) => r.nextDueAt && new Date(r.nextDueAt).getTime() <= nowMs).length;
  const avgNow = averageRetrievability(reviews, nowMs);

  if (!reviews.length) {
    return {
      examDate, horizonDays, targetRetention, dueToday: 0,
      // Empty deck = no signal, not perfect recall (item 8b): null
      // projections let UIs hide the forecast instead of promising 100%.
      averageRetrievability: null, projectedRetention: null, projectedIfDueCleared: null,
      message: 'No cards are scheduled yet — review a lesson’s cards to start the memory forecast.',
    };
  }

  const projectedAt = (review: FsrsLikeReview, extraDays: number, stabilityOverride?: number) => {
    const last = review.lastReviewAt || review.updatedAt;
    const elapsed = last ? Math.max(0, (nowMs - new Date(last).getTime()) / 86_400_000) : 0;
    const stability = stabilityOverride ?? (Number(review.stability) > 0 ? Number(review.stability) : Math.max(0.5, Number(review.intervalDays) || 1));
    return fsrsRetrievability(elapsed + extraDays, stability);
  };

  const projectedRetention = Math.round((reviews.reduce((s, r) => s + projectedAt(r, horizonDays), 0) / reviews.length) * 100);
  const projectedIfDueCleared = Math.round((reviews.reduce((sum, review) => {
    const isDue = review.nextDueAt && new Date(review.nextDueAt).getTime() <= nowMs;
    if (!isDue) return sum + projectedAt(review, horizonDays);
    const scheduled = fsrsSchedule(3, review as FsrsState, { now: new Date(nowMs), targetRetention });
    return sum + fsrsRetrievability(horizonDays, scheduled.stability);
  }, 0) / reviews.length) * 100);

  const when = examDate ? 'on exam day' : `in ${horizonDays} days`;
  const message = dueToday > 0
    ? `Projected recall ${when}: ${projectedRetention}% → ${projectedIfDueCleared}% if you finish today’s ${dueToday} due card${dueToday === 1 ? '' : 's'}.`
    : `Projected recall ${when}: ${projectedRetention}%. Nothing is due today — keep it that way.`;
  return {
    examDate, horizonDays, targetRetention, dueToday,
    averageRetrievability: Math.round(avgNow * 100),
    projectedRetention: clamp(projectedRetention, 0, 100),
    projectedIfDueCleared: clamp(Math.max(projectedIfDueCleared, projectedRetention), 0, 100),
    message,
  };
}

/** One-click minimal repair card minted from a missed question (never saved until accepted). */
export function repairCardForMistake(input: {
  topicId: string;
  topic?: string;
  question: string;
  correctAnswer: string;
  misconception?: string;
}): { cardKey: string; topicId: string; question: string; answer: string } {
  const question = String(input.question || '').trim().slice(0, 400);
  const answer = String(input.correctAnswer || '').trim().slice(0, 400);
  return {
    cardKey: `${input.topicId}:${question}`,
    topicId: input.topicId,
    question: question ? `Recall cold: ${question}` : 'Recall the governing rule',
    answer: input.misconception ? `${answer} — trap: ${input.misconception}`.slice(0, 500) : answer,
  };
}

/**
 * SM-2 scheduling. Quality 0..5 (Again=0..2, Hard=3, Good=4, Easy=5).
 * `Again` returns the card within the hour so repair loops stay tight.
 */
export function sm2Schedule(
  quality: number,
  prev: Partial<Sm2State> = {},
  from: Date = new Date(),
): Sm2State & { nextDueAt: string } {
  const q = Math.max(0, Math.min(5, Math.round(quality)));
  let efactor = prev.efactor ?? 2.5;
  let repetitions = prev.repetitions ?? 0;
  let intervalDays = prev.intervalDays ?? 0;

  efactor = Math.max(1.3, efactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  if (q < 3) {
    repetitions = 0;
    intervalDays = q === 0 ? 1 / 144 : 1 / 24; // 10 min / 1 hr re-repair
  } else {
    repetitions += 1;
    if (repetitions === 1) intervalDays = 1;
    else if (repetitions === 2) intervalDays = 6;
    else intervalDays = Math.round((prev.intervalDays || 6) * efactor * (q === 5 ? 1.3 : 1));
  }
  const nextDueAt = new Date(from.getTime() + intervalDays * 86_400_000).toISOString();
  return { efactor: Math.round(efactor * 100) / 100, intervalDays, repetitions, nextDueAt };
}

// -------------------------------------------------------------------- streak

export function dateKey(iso: string | Date = new Date()): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}

export function streakInfo(dateKeys: string[], today = dateKey()): { current: number; longest: number; activeToday: boolean; activeDays: number } {
  const days = [...new Set(dateKeys.filter(Boolean))].sort();
  const set = new Set(days);
  let longest = 0;
  let run = 0;
  let prev = '';
  for (const day of days) {
    const expected = prev ? new Date(new Date(prev).getTime() + 86_400_000).toISOString().slice(0, 10) : day;
    run = day === expected || !prev ? run + 1 : 1;
    prev = day;
    longest = Math.max(longest, run);
  }
  let current = 0;
  let cursor = today;
  if (!set.has(cursor)) cursor = new Date(new Date(cursor).getTime() - 86_400_000).toISOString().slice(0, 10);
  while (set.has(cursor)) {
    current += 1;
    cursor = new Date(new Date(cursor).getTime() - 86_400_000).toISOString().slice(0, 10);
  }
  return { current, longest, activeToday: set.has(today), activeDays: days.length };
}

// ------------------------------------------------------------- mock grading

export type GradeInput = { id: string; answer: number; answers?: number[]; marks?: number; kind?: 'mcq' | 'msq' };
export type MockGrade = {
  score: number;
  maxMarks: number;
  correct: number;
  wrong: number;
  skipped: number;
  accuracy: number;
  perQuestion: Array<{
    id: string; selected: number | number[] | null; correctAnswer: number;
    correctAnswers?: number[]; isCorrect: boolean; skipped: boolean; marks: number; delta: number;
  }>;
};

/**
 * GATE scheme: +marks on correct, −marks/3 on a wrong MCQ, 0 on skip.
 * MSQ (Phase 2B): exact set match earns full marks, a wrong set earns 0
 * negative marking (GATE MSQ has no partial or negative credit).
 */
export function gradeMock(questions: GradeInput[], answers: Record<string, number | number[] | null>): MockGrade {
  let score = 0;
  let maxMarks = 0;
  let correct = 0;
  let wrong = 0;
  let skipped = 0;
  const perQuestion = questions.map((q) => {
    const marks = q.marks || 1;
    maxMarks += marks;
    const isMsq = q.kind === 'msq' && Array.isArray(q.answers) && q.answers.length > 0;
    const key = isMsq ? [...new Set(q.answers!)].sort((a, b) => a - b) : [q.answer];
    const raw = answers[q.id];
    const selected = raw === undefined ? null : raw;
    if (selected === null || (Array.isArray(selected) && selected.length === 0)) {
      skipped += 1;
      return { id: q.id, selected: null, correctAnswer: q.answer, ...(isMsq ? { correctAnswers: key } : {}), isCorrect: false, skipped: true, marks, delta: 0 };
    }
    const mine = Array.isArray(selected) ? [...new Set(selected)].sort((a, b) => a - b) : [selected];
    const matches = mine.length === key.length && mine.every((v, i) => v === key[i]);
    if (matches) {
      correct += 1;
      score += marks;
      return { id: q.id, selected, correctAnswer: q.answer, ...(isMsq ? { correctAnswers: key } : {}), isCorrect: true, skipped: false, marks, delta: marks };
    }
    wrong += 1;
    const delta = isMsq ? 0 : -(marks / 3);
    score += delta;
    return { id: q.id, selected, correctAnswer: q.answer, ...(isMsq ? { correctAnswers: key } : {}), isCorrect: false, skipped: false, marks, delta: Math.round(delta * 100) / 100 };
  });
  const attempted = correct + wrong;
  return {
    score: Math.round(score * 100) / 100,
    maxMarks,
    correct,
    wrong,
    skipped,
    accuracy: attempted ? Math.round((correct / attempted) * 100) : 0,
    perQuestion,
  };
}

// ------------------------------------------------------------ seeded shuffle

export function hashSeed(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Answer-text comparison normalization (L1): trim + collapse internal
 * whitespace. Deliberately NOT case-folded — MCQ option text is case-carrying
 * prose, and folding would mark a differently-cased answer correct. Shared
 * by server grading (quiz/grade + practice attempts); missions attempt
 * grading compares option indexes, so it needs no text normalization.
 */
export function normalizeAnswerText(value: unknown): string {
  return String(value ?? '').trim().replace(/\s+/g, ' ');
}

export function answersMatch(a: unknown, b: unknown): boolean {
  return normalizeAnswerText(a) === normalizeAnswerText(b);
}

export function seededShuffle<T>(items: T[], seed: string): T[] {
  const output = [...items];
  let state = hashSeed(seed) || 1;
  const rand = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
  for (let i = output.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [output[i], output[j]] = [output[j], output[i]];
  }
  return output;
}

// ------------------------------------------------------------------- search

export function searchScore(query: string, text: string): number {
  const q = query.toLowerCase().trim();
  const t = text.toLowerCase();
  if (!q || !t) return 0;
  if (t === q) return 100;
  if (t.startsWith(q)) return 70;
  const words = q.split(/\s+/);
  let score = 0;
  for (const word of words) {
    if (word.length < 2) continue;
    if (t.includes(word)) score += t.split(word).length * 6 + (t.startsWith(word) ? 8 : 0);
  }
  return score;
}

// ------------------------------------------------------------- achievements

export type AchievementInput = {
  completedTopics: number;
  totalAttempts: number;
  accuracy: number;
  reviews: number;
  mocksSubmitted: number;
  bestMockPct: number;
  helpfulUpvotes: number;
  comebacks: number;
  streak: number;
  level: number;
  pyqAttempts: number;
};

export type Achievement = { id: string; title: string; desc: string; unlocked: boolean; current: number; target: number };

export function achievementsFor(input: AchievementInput): Achievement[] {
  const defs: Array<[string, string, string, number, number]> = [
    ['first-steps', 'First Steps', 'Complete your first study kit', input.completedTopics, 1],
    ['scholar-5', 'Rising Scholar', 'Complete 5 study kits', input.completedTopics, 5],
    ['scholar-15', 'Deep Scholar', 'Complete 15 study kits', input.completedTopics, 15],
    ['scholar-30', 'Grand Scholar', 'Complete 30 study kits', input.completedTopics, 30],
    ['sharpshooter', 'Sharpshooter', 'Hold 80%+ accuracy over 10+ attempts', input.totalAttempts >= 10 ? input.accuracy : 0, 80],
    ['streak-3', 'Warming Up', 'Learn 3 days in a row', input.streak, 3],
    ['streak-7', 'Unstoppable', 'Learn 7 days in a row', input.streak, 7],
    ['streak-14', 'Iron Will', 'Learn 14 days in a row', input.streak, 14],
    ['reviewer-20', 'Memory Athlete', 'Review 20 flashcards with SRS', input.reviews, 20],
    ['reviewer-50', 'Eternal Memory', 'Review 50 flashcards with SRS', input.reviews, 50],
    ['mock-debut', 'Exam Temperament', 'Submit your first mock exam', input.mocksSubmitted, 1],
    ['mock-70', 'Rank Material', 'Score 70%+ in a mock exam', input.bestMockPct, 70],
    ['mock-90', 'Full Marks', 'Score 90%+ in a mock exam', input.bestMockPct, 90],
    ['helper-1', 'Community Voice', 'Earn 5 upvotes on your Discussions posts & replies', input.helpfulUpvotes, 5],
    ['helper-5', 'Knowledge Beacon', 'Earn 25 upvotes across Discussions', input.helpfulUpvotes, 25],
    ['pyq-25', 'PYQ Hunter', 'Solve 25 GATE PYQs', input.pyqAttempts, 25],
    ['practice-100', 'Seasoned', 'Attempt 100 questions across the bank', input.totalAttempts, 100],
    ['level-5', 'Scholar-Statesperson', 'Reach Level 5', input.level, 5],
    ['comeback-kid', 'Comeback Kid', 'Fix a mistake by answering it right later', input.comebacks, 1],
  ];
  return defs.map(([id, title, desc, current, target]) => ({
    id,
    title,
    desc,
    current: Math.min(current, target),
    target,
    unlocked: current >= target,
  }));
}

// ------------------------------------------------------------ adaptive rank

export type Rankable = { id: string; difficulty?: string };

/** IRT-lite: repeated misses first, then unseen, then oldest — tuned by level. */
export function adaptiveRank<T extends Rankable>(
  candidates: T[],
  stats: Map<string, { wrong: number; seen: number; recent: number }>,
  skillLevel = 'beginner',
): T[] {
  const difficultyWeight = (difficulty?: string) => {
    if (skillLevel === 'advanced') return difficulty === 'hard' ? 3 : difficulty === 'medium' ? 2 : 0;
    if (skillLevel === 'intermediate') return difficulty === 'medium' ? 3 : difficulty === 'hard' ? 2 : 1;
    return difficulty === 'easy' ? 3 : difficulty === 'medium' ? 2 : 0;
  };
  return [...candidates].sort((a, b) => {
    const sa = stats.get(a.id) || { wrong: 0, seen: 0, recent: 0 };
    const sb = stats.get(b.id) || { wrong: 0, seen: 0, recent: 0 };
    if (sb.wrong !== sa.wrong) return sb.wrong - sa.wrong;
    if (sa.seen !== sb.seen) return sa.seen - sb.seen;
    const dw = difficultyWeight(b.difficulty) - difficultyWeight(a.difficulty);
    if (dw !== 0) return dw;
    return sa.recent - sb.recent;
  });
}

// --------------------------------------------------------------- study plan

export type PlanTopic = { id: string; title: string; module: string; minutes: number };
export type PlanBlock = { kind: string; title: string; detail: string; minutes: number; topicId?: string; page?: string };

export function generateStudyPlan(input: {
  topics: PlanTopic[];
  mastery: Map<string, TopicMastery>;
  completedIds: Set<string>;
  mistakeTopics: string[];
  dailyMinutes: number;
  dueReviews: number;
  targetDate?: string | null;
  /** Dean-confirmed focus topics (chat plan update / exam autopsy rebalance) jump the queue. */
  focusTopicIds?: string[];
}): { totalMinutes: number; intensity: string; blocks: PlanBlock[] } {
  const budget = Math.max(15, Math.min(240, input.dailyMinutes || 60));
  const blocks: PlanBlock[] = [];
  let remaining = budget;

  const take = (minutes: number) => {
    const granted = Math.max(5, Math.min(remaining, minutes));
    remaining -= granted;
    return granted;
  };

  if (input.dueReviews > 0 && remaining >= 10) {
    blocks.push({
      kind: 'review',
      title: `Review run · ${input.dueReviews} item${input.dueReviews === 1 ? '' : 's'} due`,
      detail: 'Recall before you re-read. Grade each recall honestly so the scheduler adapts.',
      minutes: take(Math.min(20, 5 + input.dueReviews * 2)),
      page: 'flashcards',
    });
  }
  if (input.mistakeTopics.length > 0 && remaining >= 10) {
    blocks.push({
      kind: 'repair',
      title: `Rematch · ${input.mistakeTopics[0]}`,
      detail: 'Re-solve one missed pattern with a smaller example first.',
      minutes: take(12),
      page: 'mistakes',
    });
  }
  const focus = new Set(input.focusTopicIds || []);
  const nextNew = input.topics.find((t) => focus.has(t.id) && !input.completedIds.has(t.id))
    || input.topics.find((t) => !input.completedIds.has(t.id));
  if (nextNew && remaining >= 20) {
    blocks.push({
      kind: 'learn',
      title: `New place · ${nextNew.title}`,
      detail: `${nextNew.module} — read the chapter, then attempt its quiz.`,
      minutes: take(Math.min(nextNew.minutes, remaining >= 45 ? 40 : remaining)),
      topicId: nextNew.id,
      page: 'lesson',
    });
  }
  const weak = [...input.mastery.values()]
    .filter((m) => m.attempts > 0 && m.band !== 'mastered')
    .sort((a, b) => (focus.has(b.topicId) ? 1 : 0) - (focus.has(a.topicId) ? 1 : 0) || a.score - b.score)[0];
  if (weak && remaining >= 10) {
    blocks.push({
      kind: 'drill',
      title: 'Skirmish · weakest place first',
      detail: 'Timed questions biased to your repeated misses.',
      minutes: take(Math.min(20, remaining)),
      topicId: weak.topicId,
      page: 'practice',
    });
  }
  if (remaining >= 10 && input.completedIds.size >= 3) {
    blocks.push({
      kind: 'mock',
      title: 'Boss fight · exam temperament',
      detail: 'Mixed questions with negative marking and a countdown.',
      minutes: take(remaining),
      page: 'practice',
    });
  } else if (remaining >= 5 && nextNew) {
    blocks.push({
      kind: 'recall',
      title: 'Recite from memory',
      detail: 'Explain today’s key idea from memory in two sentences.',
      minutes: take(remaining),
      topicId: nextNew.id,
      page: 'lesson',
    });
  }

  let intensity = 'steady';
  if (input.targetDate) {
    const days = Math.ceil((new Date(input.targetDate).getTime() - Date.now()) / 86_400_000);
    if (days <= 30) intensity = 'sprint';
    else if (days <= 90) intensity = 'focused';
  }
  return { totalMinutes: blocks.reduce((n, b) => n + b.minutes, 0), intensity, blocks };
}

// ------------------------------------------------------------- exam autopsy
//
// Timed mocks capture per-question time. The autopsy sorts every question
// into Fast/Slow × Right/Wrong, quantifies negative-mark leakage, names the
// topics behind slow-wrong answers, and proposes a rebalanced week.

export type AutopsyQuadrant = 'fast-correct' | 'slow-correct' | 'fast-wrong' | 'slow-wrong' | 'skipped';

export type AutopsyQuestionInput = {
  id: string;
  subject?: string;
  topic?: string;
  marks?: number;
  /** MSQ misses carry no negative marking (GATE), so they never leak marks. */
  kind?: 'mcq' | 'msq';
  isCorrect: boolean;
  skipped: boolean;
};

export type MockAutopsy = {
  perQuestion: Array<{
    id: string; subject: string; topic: string; marks: number;
    timeSpentSec: number | null; isCorrect: boolean; skipped: boolean;
    quadrant: AutopsyQuadrant; marksLost: number;
  }>;
  quadrants: Record<AutopsyQuadrant, number>;
  medianAttemptedSec: number | null;
  expectedPaceSec: number;
  paceAvailable: boolean;
  negativeLeakage: number;
  scoreIfWrongSkipped: number | null;
  repairTopics: string[];
  recommendations: string[];
  rebalanceBlocks: PlanBlock[];
};

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function mockAutopsy(
  questions: AutopsyQuestionInput[],
  timeSpentSec: Record<string, number> = {},
  config: { minutes?: number } = {},
  score: number | null = null,
): MockAutopsy {
  const totalSeconds = Math.max(60, (config.minutes || 20) * 60);
  const expectedPaceSec = questions.length ? Math.round(totalSeconds / questions.length) : 60;
  const times = questions
    .filter((q) => !q.skipped)
    .map((q) => Number(timeSpentSec[q.id]))
    .filter((value) => Number.isFinite(value) && value > 0);
  const med = median(times);
  const paceAvailable = med !== null;
  // Slow = slower than your own median attempted pace (or 1.5× the paper's
  // fair pace when per-question times are missing).
  const threshold = paceAvailable ? med : expectedPaceSec * 1.5;

  const quadrants: Record<AutopsyQuadrant, number> = {
    'fast-correct': 0, 'slow-correct': 0, 'fast-wrong': 0, 'slow-wrong': 0, skipped: 0,
  };
  let negativeLeakage = 0;
  const slowWrongTopics = new Map<string, number>();
  const perQuestion = questions.map((q) => {
    const marks = Math.max(0.25, Number(q.marks) || 1);
    const raw = Number(timeSpentSec[q.id]);
    const time = Number.isFinite(raw) && raw >= 0 ? Math.round(raw) : null;
    let quadrant: AutopsyQuadrant;
    if (q.skipped) quadrant = 'skipped';
    else {
      const slow = time !== null ? time > threshold : false;
      quadrant = q.isCorrect ? (slow ? 'slow-correct' : 'fast-correct') : slow ? 'slow-wrong' : 'fast-wrong';
    }
    quadrants[quadrant] += 1;
    const marksLost = !q.isCorrect && !q.skipped && q.kind !== 'msq' ? marks / 3 : 0;
    negativeLeakage += marksLost;
    if (quadrant === 'slow-wrong') {
      const key = q.topic || q.subject || 'General';
      slowWrongTopics.set(key, (slowWrongTopics.get(key) || 0) + 1);
    }
    return {
      id: q.id, subject: String(q.subject || 'General'), topic: String(q.topic || q.subject || 'General'),
      marks, timeSpentSec: time, isCorrect: Boolean(q.isCorrect), skipped: Boolean(q.skipped),
      quadrant, marksLost: Math.round(marksLost * 100) / 100,
    };
  });

  const recommendations: string[] = [];
  if (quadrants['fast-wrong'] >= 2) {
    recommendations.push(`${quadrants['fast-wrong']} fast wrong answers look careless rather than conceptual — read the stem twice on your first pass; skipping a guess beats −⅓.`);
  }
  if (quadrants['slow-wrong'] >= 1) {
    recommendations.push(`${quadrants['slow-wrong']} slow wrong answer${quadrants['slow-wrong'] === 1 ? '' : 's'} point at a real concept gap — repair those topics before the next paper.`);
  }
  if (quadrants['slow-correct'] >= 2) {
    recommendations.push(`${quadrants['slow-correct']} slow correct answers are marks rented at high time cost — drill the underlying pattern until it is automatic.`);
  }
  if (quadrants.skipped >= Math.max(2, Math.ceil(questions.length / 4))) {
    recommendations.push(`${quadrants.skipped} questions were skipped — triage harder: one pass for sure marks, then return with the clock in mind.`);
  }
  if (!recommendations.length) {
    recommendations.push('No dominant leak in this paper — keep the same temperament and raise the difficulty.');
  }
  if (!paceAvailable) {
    recommendations.push('Per-question timing was not recorded for this paper, so pace quadrants use the paper’s fair pace.');
  }

  const repairTopics = [...slowWrongTopics.entries()].sort((a, b) => b[1] - a[1]).map(([topic]) => topic);
  const rebalanceBlocks: PlanBlock[] = [];
  for (const topic of repairTopics.slice(0, 2)) {
    rebalanceBlocks.push({
      kind: 'repair', title: `Rematch · ${topic}`,
      detail: 'Slow-wrong in the autopsy — rebuild the concept with a smaller example, then re-solve.',
      minutes: 15, page: 'mistakes',
    });
  }
  if (quadrants['fast-wrong'] >= 2) {
    rebalanceBlocks.push({
      kind: 'drill', title: 'Tempo check · careful first pass',
      detail: 'Timed questions with a forced re-read of the stem before answering.',
      minutes: 10, page: 'practice',
    });
  }
  if (quadrants['slow-correct'] >= 2) {
    rebalanceBlocks.push({
      kind: 'drill', title: 'Speed ladder · automate the slow wins',
      detail: 'Repeat the patterns you got right slowly until they are fast.',
      minutes: 10, page: 'practice',
    });
  }
  if (!rebalanceBlocks.length) {
    rebalanceBlocks.push({
      kind: 'mock', title: 'Boss fight · temperament check',
      detail: 'Another timed paper at higher difficulty.',
      minutes: 20, page: 'practice',
    });
  }

  return {
    perQuestion,
    quadrants,
    medianAttemptedSec: med !== null ? Math.round(med) : null,
    expectedPaceSec,
    paceAvailable,
    negativeLeakage: Math.round(negativeLeakage * 100) / 100,
    scoreIfWrongSkipped: score !== null ? Math.round((score + negativeLeakage) * 100) / 100 : null,
    repairTopics,
    recommendations,
    rebalanceBlocks,
  };
}

// ------------------------------------------------- Phase 1 companion ideas
//
// `GET /api/agent/ideas` synthesis: pure + deterministic (zero LLM). Inputs
// are snapshots the API already loads for a turn/dashboard — FSRS decay,
// repeated-mistake clusters, weak prerequisites, and bookmarked reads.

export type AgentIdeaInput = {
  reviews?: Array<{ nextDueAt?: string; stability?: number; topicId?: string }>;
  mistakes?: Array<Record<string, any>>;
  weakPrerequisites?: Array<{ topicId: string; title: string; mastery: number }>;
  savedReads?: Array<{ title?: string; url?: string; topicId?: string }>;
  buildBlockers?: Array<{ title: string; detail?: string; projectId?: string }>;
  nowMs?: number;
  limit?: number;
};

export type AgentIdea = {
  id: string;
  kind: 'review' | 'repair' | 'read' | 'build' | 'memory' | 'topic';
  title: string;
  detail: string;
  prompt?: string;
  topicId?: string;
  page?: string;
  score: number;
};

export function buildAgentIdeas(input: AgentIdeaInput): AgentIdea[] {
  const nowMs = input.nowMs ?? Date.now();
  const limit = Math.max(1, Math.min(12, input.limit || 8));
  const ideas: AgentIdea[] = [];

  // FSRS decay: a big overdue cliff is the loudest signal on the board.
  const reviews = input.reviews || [];
  const overdue = reviews.filter((r) => r.nextDueAt && new Date(r.nextDueAt).getTime() <= nowMs);
  if (overdue.length > 0) {
    ideas.push({
      id: 'idea-fsrs-due',
      kind: 'review',
      title: overdue.length >= 20 ? `Recall cliff: ${overdue.length} cards are overdue` : `${overdue.length} review card${overdue.length === 1 ? '' : 's'} due`,
      detail: overdue.length >= 20
        ? 'These concepts are decaying fastest right now — a short review burst protects the most exam retention.'
        : 'Clear these while they are still cheap to remember.',
      prompt: 'Quiz me on the concepts my reviews say I am about to forget.',
      page: 'practice',
      score: 60 + Math.min(30, overdue.length),
    });
  }

  // Repeated-mistake clusters: same topic missed 2+ times = a live misconception.
  const clusters = new Map<string, { count: number; topicId: string; title: string; invariant?: string }>();
  for (const mistake of input.mistakes || []) {
    const topicId = String(mistake.topicId || '');
    const title = String(mistake.topic || mistake.concept || topicId || 'this topic');
    const key = `${topicId}:${title.toLowerCase()}`;
    const entry = clusters.get(key) || { count: 0, topicId, title, invariant: String(mistake.misconception || mistake.explanation || '') || undefined };
    entry.count += 1;
    if (!entry.invariant && mistake.misconception) entry.invariant = String(mistake.misconception);
    clusters.set(key, entry);
  }
  for (const entry of [...clusters.values()].filter((c) => c.count >= 2).sort((a, b) => b.count - a.count).slice(0, 3)) {
    ideas.push({
      id: `idea-repair-${entry.topicId || entry.title}`,
      kind: 'repair',
      title: `You keep missing ${entry.title}`,
      detail: entry.invariant
        ? `Same broken invariant ${entry.count} times: ${entry.invariant.slice(0, 140)}`
        : `Missed it ${entry.count} times — time to break the pattern, not just re-read it.`,
      prompt: `I keep getting ${entry.title} wrong. Show me the smallest counterexample that exposes my wrong assumption, then drill me on it.`,
      ...(entry.topicId ? { topicId: entry.topicId } : {}),
      page: 'mistakes',
      score: 55 + entry.count * 5,
    });
  }

  // Weak prerequisites silently blocking stronger topics.
  for (const weak of (input.weakPrerequisites || []).slice(0, 2)) {
    ideas.push({
      id: `idea-weak-${weak.topicId}`,
      kind: 'topic',
      title: `${weak.title} is holding other topics back`,
      detail: `Mastery is ${Math.round(weak.mastery)}% — shoring it up unlocks everything built on it.`,
      prompt: `Teach me ${weak.title} from the invariant up, beginner-first, with one worked example.`,
      topicId: weak.topicId,
      page: 'lesson',
      score: 45,
    });
  }

  // Bookmarked reads waiting to become builds (Phase 1: launch into Ask).
  for (const saved of (input.savedReads || []).slice(0, 2)) {
    const title = String(saved.title || 'a saved article').slice(0, 120);
    ideas.push({
      id: `idea-read-${String(saved.url || title).slice(0, 60)}`,
      kind: 'read',
      title: `Build from “${title}”`,
      detail: 'You saved this reading — turn its architecture into a first project sketch together.',
      prompt: `I saved an article${saved.title ? ` called "${title}"` : ''}. Help me turn its core architecture into a concrete build plan, milestone by milestone.`,
      ...(saved.topicId ? { topicId: saved.topicId } : {}),
      page: 'discover',
      score: 35,
    });
  }

  // Active build blockers (Phase 2 populates these; empty in Phase 1).
  for (const blocker of (input.buildBlockers || []).slice(0, 2)) {
    ideas.push({
      id: `idea-build-${String(blocker.projectId || blocker.title).slice(0, 60)}`,
      kind: 'build',
      title: `Unstuck: ${blocker.title}`,
      detail: String(blocker.detail || 'A build step has been blocked — trace it with your companion.').slice(0, 200),
      prompt: `I'm blocked on ${blocker.title}. Trace my last failing checks and tell me the smallest fix.`,
      page: 'discover',
      score: 50,
    });
  }

  return ideas.sort((a, b) => b.score - a.score).slice(0, limit);
}

// ------------------------------------------------- Phase 1 intent heuristic
//
// Deterministic mirror of the runtime's `route_intent` fallback, used by the
// API's direct-model path (runtime asleep) so pedagogy never depends on a
// manual mode knob. Conservative by design: it only claims verification when
// runnable code or an explicit compute request is present.

export type LocalIntentRoute = {
  intent: 'explain' | 'debug' | 'socratic_hint' | 'drill' | 'verify_math' | 'build_space' | 'workspace_action';
  needsVerification: boolean;
  hintDepth: 1 | 2 | 3 | 4;
  likelyMisconception?: string;
  verification?: { language: 'python' | 'javascript' | 'sql'; code: string; checks?: number };
};

export function extractVerificationSpecLocal(text: string): { language: 'python' | 'javascript' | 'sql'; code: string; checks: number } | null {
  const source = String(text || '');
  const fence = source.match(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/);
  if (fence) {
    const rawLang = (fence[1] || '').toLowerCase();
    const code = fence[2].trim().slice(0, 8000);
    if (code) {
      const language = rawLang === 'sql' ? 'sql' : rawLang === 'js' || rawLang === 'javascript' ? 'javascript' : 'python';
      const checks = Math.max(1, (code.match(/^\s*(assert\b|test\s*\()/gm) || []).length || (language === 'sql' ? 1 : 1));
      return { language, code, checks };
    }
  }
  // Bare arithmetic like "what is 17 * 24 + 3?" — sanitized to digits/ops only.
  const expr = source.match(/(-?\d+(?:\.\d+)?(?:\s*[-+*/%x×]\s*-?\d+(?:\.\d+)?){1,6})/);
  if (expr && /\b(compute|calculate|evaluate|what is|solve)\b/i.test(source)) {
    const clean = expr[1].replace(/[x×]/gi, '*').replace(/[^0-9+\-*/%.()\s]/g, '').trim();
    if (clean && /\d/.test(clean) && (clean.match(/[-+*/%]/g) || []).length >= 1) {
      return { language: 'python', code: `result = ${clean}\nprint(result)`, checks: 1 };
    }
  }
  return null;
}

export function routeIntentLocal(text: string, opts?: { hasWeakPrerequisite?: boolean; attachmentKinds?: string[] }): LocalIntentRoute {
  const source = String(text || '');
  const lower = source.toLowerCase();
  if (/\b(quiz me|test me|drill me|ask me a question|give me a pyq|exam trap question)\b/.test(lower)) {
    return { intent: 'drill', needsVerification: false, hintDepth: 2 };
  }
  if (/\b(build me|make me|create a|simulate|visuali[sz]e|interactive (demo|space|simulator))\b/.test(lower) && /\b(app|project|space|demo|simulator|simulation|system)\b/.test(lower)) {
    return { intent: 'build_space', needsVerification: false, hintDepth: 2 };
  }
  if (/\b(debug|fix this|what('s| is) wrong|traceback|exception|error:|bug in|broken)\b/.test(lower) || /```/.test(source)) {
    const verification = extractVerificationSpecLocal(source);
    return {
      intent: 'debug',
      needsVerification: Boolean(verification),
      hintDepth: 2,
      ...(verification ? { verification } : {}),
    };
  }
  if (/\b(compute|calculate|evaluate|verify|solve for)\b/.test(lower)) {
    const verification = extractVerificationSpecLocal(source);
    if (verification) return { intent: 'verify_math', needsVerification: true, hintDepth: 3, verification };
  }
  if (/\b(just give|full solution|full derivation|give me the answer|show me the (full|complete) (solution|answer))\b/.test(lower)) {
    return { intent: 'explain', needsVerification: false, hintDepth: 4 };
  }
  if (opts?.hasWeakPrerequisite || /^\s*(why|how come|i keep|i always|i never)\b/.test(lower)) {
    return { intent: 'socratic_hint', needsVerification: false, hintDepth: 2 };
  }
  return { intent: 'explain', needsVerification: false, hintDepth: 2 };
}
