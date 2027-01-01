/**
 * Phase 3 — Sparks economy, streak state machine, activity qualification and
 * profile stats. All reward decisions are server-authoritative: callers send
 * observable facts (answers, elapsedMs, tzOffsetMinutes) and this module maps
 * them to capped payouts, streaks and unlock events.
 */
import { randomUUID } from 'node:crypto';
import {
  COSMETIC_BY_ID,
  DEFAULT_EQUIPPED,
  DROP_BY_ID,
  MEDAL_BY_ID,
  MEDALS,
  STAMP_ITEMS,
  STARTER_UNLOCK_IDS,
  VIBE_PRESETS,
  COSMETIC_ITEMS,
  COVER_FRAME_ITEMS,
  FRAME_ITEMS,
  COVER_ITEMS,
  TITLE_ITEMS,
  evaluateRule,
  earnedIdsFor,
  getItemCost,
  medalStatesFor,
  emptyProfileStats,
  sanitizeVibeText,
  type EquippedCosmetics,
  type ProfileStats,
  type StatMetric,
  type StreakTotemId,
} from './cosmeticsCatalog.js';
import type {
  SparkAwardInput,
  SparkAwardResult,
  SparkTransaction,
  Store,
  StoredUser,
  UserEquippedCosmetics,
} from './store.js';

export type { EquippedCosmetics, ProfileStats, StatMetric };
export { COSMETIC_ITEMS, COSMETIC_BY_ID, FRAME_ITEMS, COVER_ITEMS, COVER_FRAME_ITEMS, TITLE_ITEMS, STAMP_ITEMS, MEDALS, DROP_BY_ID, emptyProfileStats };

export const DEFAULT_TZ_OFFSET_MINUTES = 330;
export const STREAK_FREEZE_COST = 250;
export const STREAK_FREEZE_MAX = 2;
export const NIGHT_START_HOUR = 0;
export const NIGHT_END_HOUR = 5;
export const DUEL_WIN_ITEMS = ['frame_duel_ticket', 'title_duel_challenger'] as const;
export const DUEL_COMPLETE_ITEMS = ['title_duel_challenger'] as const;

/* ----------------------------------------------------------- time helpers */

export function resolveTzOffsetMinutes(raw: unknown): number {
  if (raw === undefined || raw === null || raw === '') return DEFAULT_TZ_OFFSET_MINUTES;
  const value = Number(raw);
  if (!Number.isFinite(value)) return DEFAULT_TZ_OFFSET_MINUTES;
  return Math.max(-720, Math.min(840, Math.round(value)));
}

export function istDayKey(nowMs: number, tzOffsetMinutes = DEFAULT_TZ_OFFSET_MINUTES): string {
  const offset = resolveTzOffsetMinutes(tzOffsetMinutes);
  const d = new Date(nowMs + offset * 60_000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

export function localHourFor(nowMs: number, tzOffsetMinutes = DEFAULT_TZ_OFFSET_MINUTES): number {
  const offset = resolveTzOffsetMinutes(tzOffsetMinutes);
  return new Date(nowMs + offset * 60_000).getUTCHours();
}

export function isNightHour(localHour: number): boolean {
  return localHour >= NIGHT_START_HOUR && localHour < NIGHT_END_HOUR;
}

export type ActivityTime = {
  tzOffsetMinutes: number;
  localHour: number;
  localMinute: number;
  istDayKey: string;
  isNight: boolean;
};

export function classifyActivityTime(nowMs: number, tzOffsetMinutes?: unknown): ActivityTime {
  const offset = resolveTzOffsetMinutes(tzOffsetMinutes);
  const shifted = new Date(nowMs + offset * 60_000);
  const localHour = shifted.getUTCHours();
  return {
    tzOffsetMinutes: offset,
    localHour,
    localMinute: shifted.getUTCMinutes(),
    istDayKey: istDayKey(nowMs, offset),
    isNight: isNightHour(localHour),
  };
}

function dayNumber(day: string): number {
  if (!/^\d{8}$/.test(String(day || ''))) return 0;
  return Math.floor(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(4, 6)) - 1, Number(day.slice(6, 8))) / 86_400_000);
}

function weekBucket(day: string): number {
  return Math.floor(dayNumber(day) / 7);
}

function isoNow(nowMs: number): string {
  return new Date(nowMs).toISOString();
}

async function logEconActivity(
  store: Store,
  userId: string,
  kind: string,
  data: Record<string, unknown>,
  nowMs: number,
): Promise<void> {
  try {
    const createdAt = isoNow(nowMs);
    await store.logActivity({
      id: randomUUID(),
      ownerId: userId,
      kind,
      date: createdAt.slice(0, 10),
      createdAt,
      ...data,
    });
  } catch (error) {
    console.error({ kind: 'econ_activity_log_failed', userId, activityKind: kind, error: String((error as Error)?.message || error).slice(0, 240) });
  }
}

/* ------------------------------------------------------------- spark math */

export type AwardSparksOptions = {
  src: string;
  ref: string;
  requested?: number;
  amount?: number;
  dayKey?: string;
  tzOffsetMinutes?: number;
  mode?: string;
  modeCap?: number;
  diminishing?: { fullRuns: number; halfRuns: number };
  maxRunsPerDay?: number;
  countsTowardCap?: boolean;
  meta?: Record<string, unknown>;
  nowMs?: number;
};

export type AwardSparksOutcome = {
  duplicate: boolean;
  applied: number;
  granted: number;
  sparks: number;
  capTotal: number;
  tx: SparkTransaction | null;
  dayKey: string;
  localHour: number;
  isNight: boolean;
};

/**
 * Idempotent Spark award entrypoint. Duplicate (src, ref) pairs never pay
 * twice; daily caps, diminishing returns and 0.25× post-120 drip are applied
 * atomically inside Store.applySparkAward for both Memory and Mongo.
 */
export async function awardSparks(
  store: Store,
  userId: string,
  input: AwardSparksOptions,
): Promise<AwardSparksOutcome> {
  const nowMs = input.nowMs ?? Date.now();
  const time = classifyActivityTime(nowMs, input.tzOffsetMinutes);
  const dayKey = input.dayKey || time.istDayKey;
  const requested = Math.max(0, Math.round(Number(input.requested ?? input.amount ?? 0) || 0));
  const awardInput: SparkAwardInput = {
    src: input.src,
    ref: input.ref,
    dayKey,
    mode: input.mode || input.src,
    requested,
    ...(input.modeCap !== undefined ? { modeCap: input.modeCap } : {}),
    ...(input.diminishing ? { diminishing: input.diminishing } : {}),
    ...(input.maxRunsPerDay !== undefined ? { maxRunsPerDay: input.maxRunsPerDay } : {}),
    ...(input.countsTowardCap !== undefined ? { countsTowardCap: input.countsTowardCap } : {}),
    ...(input.meta ? { meta: input.meta } : {}),
  } as SparkAwardInput;
  const result: SparkAwardResult = await store.applySparkAward(userId, awardInput);
  return {
    duplicate: result.duplicate,
    applied: result.applied,
    granted: result.applied,
    sparks: result.sparks,
    capTotal: result.capTotal,
    tx: result.tx,
    dayKey,
    localHour: time.localHour,
    isNight: time.isNight,
  };
}

/* ------------------------------------------------------ streak automation */

export type StreakOutcome = {
  user: StoredUser | null;
  changed: boolean;
  freezeConsumed: boolean;
  gapDays: number;
  streakCount: number;
  peakStreak: number;
  streakBonus: number;
  bonusDuplicate: boolean;
};

/**
 * Server streak machine: consecutive day increments, gapDays === 2 auto
 * consumes one Streak Freeze (logging a 0-amount `freeze_consumed` tx and
 * flagging the frozen visual state), larger gaps reset streakCount to 1 while
 * preserving peakStreak. Also credits the once-per-IST-day streak bonus on a
 * newly activated day (milestones 7/14/30 pay 25/40/100, otherwise +5).
 */
export async function updateStreakOnActivity(
  store: Store,
  userId: string,
  currentIstDay: string,
  opts: { nowMs?: number; awardBonus?: boolean } = {},
): Promise<StreakOutcome> {
  const base = await store.updateStreakActivity(userId, currentIstDay);
  if (!base.changed) {
    return {
      ...base,
      streakBonus: 0,
      bonusDuplicate: false,
    };
  }
  let streakBonus = 0;
  let bonusDuplicate = false;
  if (opts.awardBonus !== false) {
    const count = base.streakCount;
    const bonus = count === 7 ? 25 : count === 14 ? 40 : count === 30 ? 100 : 5;
    const award = await awardSparks(store, userId, {
      src: 'daily_streak',
      ref: currentIstDay,
      mode: 'daily_streak',
      requested: bonus,
      countsTowardCap: false,
      dayKey: currentIstDay,
      nowMs: opts.nowMs,
    });
    bonusDuplicate = award.duplicate;
    streakBonus = award.duplicate ? 0 : award.applied;
  }
  const latest = await store.getUser(userId);
  return {
    ...base,
    user: latest || base.user,
    streakBonus,
    bonusDuplicate,
  };
}

/* ------------------------------------------------------- unlock sync/stats */

export type UnlockEvent = {
  id: string;
  kind: string;
  name: string;
  description: string;
  silhouette?: string;
  rarity?: string;
  accent?: string;
  source: string;
  message: string;
};

function eventForItemId(id: string, source: string): UnlockEvent | null {
  const item = COSMETIC_BY_ID.get(id);
  if (!item) return null;
  return {
    id: item.id,
    kind: item.kind,
    name: item.name,
    description: item.description,
    ...(item.silhouette ? { silhouette: item.silhouette } : {}),
    ...(item.rarity ? { rarity: item.rarity } : {}),
    ...(item.accent ? { accent: item.accent } : {}),
    source,
    message: `Unlocked: ${item.name}`,
  };
}

/**
 * Aggregate every server-observable signal into the handful of metrics the
 * unlock rules, medal tiers, profile grid and public view need.
 */
export async function computeProfileStats(store: Store, user: StoredUser): Promise<ProfileStats> {
  const stats = emptyProfileStats();
  const [aggregate, xp] = await Promise.all([
    store.getProfileAggregate(user.id),
    store.getUserXpBalance(user.id).catch(() => Number(user.xpBalance || 0)),
  ]);
  const readItems = new Set<string>();
  const attemptsByQuestion = new Map<string, Record<string, any>>();
  for (const row of aggregate.progress) {
    if (row.completed) stats.chapters_lit += 1;
    for (const attempt of row.attempts || []) {
      if (!attempt || typeof attempt !== 'object') continue;
      if (attempt.verified === false) continue;
      const key = String(attempt?.id || attempt?.questionId || `${row.topicId}:${attempt?.answeredAt || ''}`);
      attemptsByQuestion.set(key, attempt);
    }
  }
  for (const attempt of attemptsByQuestion.values()) {
    stats.total_attempts += 1;
    if (attempt.correct === true) stats.total_correct += 1;
  }
  stats.accuracy = stats.total_attempts > 0
    ? Math.round((stats.total_correct / stats.total_attempts) * 100)
    : 0;
  stats.attempts = stats.total_attempts;

  const seenActivity = new Set<string>();
  for (const raw of aggregate.activities as Array<Record<string, any>>) {
    if (!raw || typeof raw !== 'object') continue;
    const kind = String(raw.kind || '');
    if (raw.ref && (kind === 'practice_session' || kind === 'surge_run' || kind === 'build_commit' || kind === 'bug_autopsy' || kind === 'trace_run' || kind === 'duel_claim')) {
      const dedupe = `${kind}:${raw.ref}`;
      if (seenActivity.has(dedupe)) continue;
      seenActivity.add(dedupe);
    }
    const answered = Math.max(0, Math.floor(Number(raw.answered ?? raw.total ?? 0) || 0));
    const correct = Math.max(0, Math.min(answered || Number(raw.correct || 0), Math.floor(Number(raw.correct ?? 0) || 0)));
    const accuracy = raw.accuracy !== undefined ? Number(raw.accuracy) || 0 : (answered > 0 ? (correct / answered) * 100 : 0);
    const night = raw.night === true || (raw.localHour !== undefined && isNightHour(Number(raw.localHour)));
    const qualifiesNight = kind === 'practice_session' || kind === 'concept_check' || kind === 'bug_autopsy'
      || kind === 'trace_run' || kind === 'surge_run' || kind === 'build_commit';
    if (qualifiesNight && night) stats.night_sessions += 1;
    if (kind === 'practice_session') {
      stats.practice_sessions += 1;
      if (answered >= 5 && accuracy >= 90) stats.practice_high_scores += 1;
      if (answered >= 4 && (raw.offByOne === true || correct === answered - 1)) stats.off_by_one_runs += 1;
    } else if (kind === 'surge_run') {
      stats.surge_best = Math.max(stats.surge_best, Math.round(accuracy));
      if (answered >= 4 && accuracy >= 90) stats.practice_high_scores += 1;
      if (answered >= 8 && accuracy >= 85) stats.surge_high_runs += 1;
    } else if (kind === 'build_commit') {
      stats.commits_shipped += 1;
      if (raw.cleanFirstPush === true) stats.clean_first_pushes += 1;
      if (raw.cleanFirstPush === true && raw.checksPassed === true) stats.build_commits_clean += 1;
      if (Number(raw.viewportWidth) > 0 && Number(raw.viewportWidth) < 768) stats.phone_commits += 1;
    } else if (kind === 'bug_autopsy') {
      stats.bugs_runs += 1;
      if (raw.correct === true && raw.diagnosisCorrect !== false) stats.bugs_caught += 1;
      if (raw.correct === true && raw.diagnosisCorrect !== false && Number(raw.hintsUsed || 0) === 0) stats.bugs_no_hints += 1;
    } else if (kind === 'trace_run') {
      if (raw.correct === true && Number(raw.attemptOrdinal || 1) === 1) stats.trace_first_try += 1;
    } else if (kind === 'concept_check') {
      stats.concept_checks += 1;
    } else if (kind === 'duel_claim') {
      if (Number(raw.total || 5) >= 4 && raw.offByOne === true) stats.off_by_one_runs += 1;
    } else if (kind === 'craft_read') {
      const id = String(raw.itemId || raw.ref || '');
      if (id) readItems.add(id);
    }
  }
  stats.articles_read = readItems.size;
  stats.duel_claims = aggregate.duelClaims.length;
  stats.duels_won = aggregate.duelClaims.filter((claim) => claim.won === true).length;
  stats.sparks_lifetime = aggregate.sparkTransactions
    .reduce((sum, tx) => sum + Math.max(0, Math.round(Number(tx.amount ?? tx.d ?? 0) || 0)), 0);
  stats.total_xp = Math.max(0, Math.round(Number(xp) || 0));
  stats.peak_streak = Math.max(0, Number(user.peakStreak || 0), Number(user.streakCount || 0));
  stats.respect_count = Math.max(0, Number(user.respectCount || 0));
  return stats;
}

export async function ensureCosmeticsInitialized(
  store: Store,
  userId: string,
  opts: { nowMs?: number } = {},
): Promise<StoredUser | null> {
  const user = await store.getUser(userId);
  if (!user) return null;
  if (user.cosmeticsInitialized) return user;
  const stats = await computeProfileStats(store, user);
  const earned = earnedIdsFor(stats, user);
  const unlockedIds = [...new Set([...STARTER_UNLOCK_IDS, ...earned])];
  const sparksBonus = Math.min(500, Math.floor(Number(stats.total_xp || 0) / 5));
  const init = await store.initializeCosmetics(userId, {
    equipped: { ...DEFAULT_EQUIPPED },
    streakTotem: 'bonsai',
    unlockedIds,
    sparksBonus,
  });
  return init.user || await store.getUser(userId);
}

async function grantEligibleUnlocksWithStats(
  store: Store,
  userId: string,
  stats?: ProfileStats,
  source = 'earned',
): Promise<{ stats: ProfileStats; newIds: string[]; events: UnlockEvent[] } | null> {
  const user = await store.getUser(userId);
  if (!user) return null;
  const resolvedStats = stats || await computeProfileStats(store, user);
  const earned = earnedIdsFor(resolvedStats, user);
  const owned = new Set(user.unlockedIds || []);
  const newIds = earned.filter((id) => !owned.has(id));
  if (newIds.length) await store.addUnlockedIds(userId, newIds);
  const events = newIds
    .map((id) => eventForItemId(id, source))
    .filter((event): event is UnlockEvent => Boolean(event));
  return { stats: resolvedStats, newIds, events };
}

export async function grantEligibleUnlocks(
  store: Store,
  userId: string,
  source = 'earned',
): Promise<{ stats: ProfileStats; newIds: string[]; events: UnlockEvent[] } | null> {
  return grantEligibleUnlocksWithStats(store, userId, undefined, source);
}

/* --------------------------------------------------------- shared finalize */

type CompleteResult = {
  qualified: boolean;
  duplicate: boolean;
  sparksAwarded: number;
  mainSparks: number;
  requestSparks: number;
  streakBonus: number;
  totalSparksAdded: number;
  sparksBalance: number;
  capTotal: number;
  dayKey: string;
  localHour: number;
  isNight: boolean;
  streak: {
    changed: boolean;
    freezeConsumed: boolean;
    gapDays: number;
    count: number;
    peak: number;
    frozen: boolean;
  };
  unlocks: UnlockEvent[];
  newUnlockedIds: string[];
  stats: ProfileStats | null;
};

async function finishActivity(
  store: Store,
  userId: string,
  input: {
    qualified: boolean;
    src: string;
    ref: string;
    requested: number;
    modeCap?: number;
    diminishing?: { fullRuns: number; halfRuns: number };
    maxRunsPerDay?: number;
    time: ActivityTime;
    nowMs: number;
    meta?: Record<string, unknown>;
  },
): Promise<CompleteResult> {
  let streakOutcome: StreakOutcome | null = null;
  if (input.qualified) {
    streakOutcome = await updateStreakOnActivity(store, userId, input.time.istDayKey, { nowMs: input.nowMs });
  }
  let award: AwardSparksOutcome | null = null;
  if (input.qualified) {
    award = await awardSparks(store, userId, {
      src: input.src,
      ref: input.ref,
      requested: input.requested,
      dayKey: input.time.istDayKey,
      tzOffsetMinutes: input.time.tzOffsetMinutes,
      mode: input.src,
      modeCap: input.modeCap,
      diminishing: input.diminishing,
      maxRunsPerDay: input.maxRunsPerDay,
      meta: input.meta,
      nowMs: input.nowMs,
    });
  }
  const synced = await grantEligibleUnlocksWithStats(store, userId, undefined, 'earned');
  const fresh = await store.getUser(userId);
  const mainSparks = award?.duplicate ? 0 : (award?.applied ?? 0);
  const streakBonus = streakOutcome?.streakBonus ?? 0;
  return {
    qualified: input.qualified,
    duplicate: Boolean(award?.duplicate),
    sparksAwarded: mainSparks,
    mainSparks,
    requestSparks: input.requested,
    streakBonus,
    totalSparksAdded: mainSparks + streakBonus,
    sparksBalance: Number(fresh?.sparks || 0),
    capTotal: award?.capTotal ?? 0,
    dayKey: input.time.istDayKey,
    localHour: input.time.localHour,
    isNight: input.time.isNight,
    streak: {
      changed: Boolean(streakOutcome?.changed),
      freezeConsumed: Boolean(streakOutcome?.freezeConsumed),
      gapDays: streakOutcome?.gapDays ?? 0,
      count: Number(streakOutcome?.streakCount ?? fresh?.streakCount ?? 0),
      peak: Number(streakOutcome?.peakStreak ?? fresh?.peakStreak ?? 0),
      frozen: Boolean(fresh?.streakFreezeActive),
    },
    unlocks: synced?.events || [],
    newUnlockedIds: synced?.newIds || [],
    stats: synced?.stats || null,
  };
}

function makeRef(explicit: unknown, prefix: string): string {
  const value = typeof explicit === 'string' ? explicit.trim() : '';
  return value ? value.slice(0, 120) : `${prefix}:${randomUUID()}`;
}

/* ------------------------------------------------------- activity recorders */

export type PracticeSessionInput = {
  ref?: string;
  sessionId?: string;
  answered?: number;
  total?: number;
  correct?: number;
  score?: number;
  elapsedMs?: number;
  medianMs?: number;
  offByOne?: boolean;
  answers?: Array<{ correct?: boolean; ms?: number; elapsedMs?: number }>;
  tzOffsetMinutes?: number;
  nowMs?: number;
};

export async function recordPracticeSession(
  store: Store,
  userId: string,
  input: PracticeSessionInput,
): Promise<CompleteResult> {
  const nowMs = input.nowMs ?? Date.now();
  const time = classifyActivityTime(nowMs, input.tzOffsetMinutes);
  const answers = Array.isArray(input.answers) ? input.answers : [];
  const answeredRaw = Number(input.answered ?? input.total ?? input.score ?? answers.length);
  const answered = Math.max(0, Math.min(500, Math.round(Number.isFinite(answeredRaw) ? answeredRaw : 0)));
  const correctRaw = input.correct !== undefined
    ? Number(input.correct)
    : answers.length
      ? answers.filter((a) => a?.correct === true).length
      : 0;
  const correct = Math.max(0, Math.min(answered, Math.round(Number.isFinite(correctRaw) ? correctRaw : 0)));
  const accuracy = answered > 0 ? (correct / answered) * 100 : 0;
  const elapsedRaw = Number(input.elapsedMs ?? 0);
  const elapsedMs = Number.isFinite(elapsedRaw) ? Math.max(0, elapsedRaw) : 0;
  const durations = answers
    .map((a) => Number(a?.ms ?? a?.elapsedMs))
    .filter((value) => Number.isFinite(value) && value >= 0);
  let medianMs = Number(input.medianMs);
  if (!Number.isFinite(medianMs) && durations.length) {
    const sorted = [...durations].sort((a, b) => a - b);
    medianMs = sorted[Math.floor(sorted.length / 2)];
  }
  const paceFromElapsed = elapsedMs >= answered * 2200;
  const paceFromMedian = Number.isFinite(medianMs) ? medianMs >= 2200 : true;
  const paceOk = answered > 0 && paceFromElapsed && paceFromMedian;
  const accuracyOk = accuracy >= 60;
  const qualified = answered >= 5 && accuracyOk && paceOk;
  const requested = !qualified
    ? 0
    : accuracy >= 90
      ? 9
      : accuracy >= 80
        ? 8
        : 6;
  const offByOne = input.offByOne !== undefined
    ? Boolean(input.offByOne)
    : (answered >= 4 && correct === answered - 1);
  const ref = makeRef(input.ref ?? input.sessionId, 'practice');
  await logEconActivity(store, userId, 'practice_session', {
    ref,
    answered,
    correct,
    accuracy: Math.round(accuracy * 10) / 10,
    elapsedMs,
    ...(Number.isFinite(medianMs) ? { medianMs } : {}),
    offByOne,
    highScore: answered >= 5 && accuracy >= 90,
    paceOk,
    qualified,
    night: time.isNight,
    localHour: time.localHour,
    tzOffsetMinutes: time.tzOffsetMinutes,
  }, nowMs);
  return finishActivity(store, userId, {
    qualified,
    src: 'practice',
    ref,
    requested,
    modeCap: 36,
    diminishing: { fullRuns: 3, halfRuns: 3 },
    time,
    nowMs,
    meta: { answered, correct, accuracy: Math.round(accuracy), elapsedMs },
  });
}

export type ConceptCheckInput = {
  ref?: string;
  sessionId?: string;
  conceptId?: string;
  answered?: number;
  total?: number;
  correct?: number;
  score?: number;
  firstTryClean?: boolean;
  cleanSweep?: boolean;
  elapsedMs?: number;
  tzOffsetMinutes?: number;
  nowMs?: number;
};

export async function recordConceptCheck(
  store: Store,
  userId: string,
  input: ConceptCheckInput,
): Promise<CompleteResult> {
  const nowMs = input.nowMs ?? Date.now();
  const time = classifyActivityTime(nowMs, input.tzOffsetMinutes);
  const total = Math.max(0, Math.round(Number(input.answered ?? input.total ?? input.score ?? 0) || 0));
  const correct = Math.max(0, Math.min(total, Math.round(Number(input.correct ?? 0) || 0)));
  const conceptId = String(input.conceptId || '').trim().slice(0, 120);
  const qualified = Boolean(conceptId) && total >= 1 && correct >= 1;
  const clean = input.firstTryClean !== undefined ? Boolean(input.firstTryClean) : Boolean(input.cleanSweep);
  const requested = qualified ? (clean ? 8 : 5) : 0;
  const ref = typeof input.ref === 'string' && input.ref.trim()
    ? input.ref.trim().slice(0, 120)
    : `${conceptId || 'concept'}:w${weekBucket(time.istDayKey)}`;
  await logEconActivity(store, userId, 'concept_check', {
    ref,
    conceptId,
    total,
    answered: total,
    correct,
    accuracy: total > 0 ? Math.round((correct / total) * 1000) / 10 : 0,
    firstTryClean: clean,
    qualified,
    night: time.isNight,
    localHour: time.localHour,
    tzOffsetMinutes: time.tzOffsetMinutes,
  }, nowMs);
  return finishActivity(store, userId, {
    qualified,
    src: 'concept_check',
    ref,
    requested,
    modeCap: 20,
    time,
    nowMs,
    meta: { conceptId, total, correct, firstTryClean: clean },
  });
}

export type BugAutopsyInput = {
  ref?: string;
  flawId?: string;
  correct?: boolean;
  diagnosisCorrect?: boolean | null;
  fixPassed?: boolean;
  hintsUsed?: number;
  elapsedMs?: number;
  tzOffsetMinutes?: number;
  nowMs?: number;
};

export async function recordBugAutopsy(
  store: Store,
  userId: string,
  input: BugAutopsyInput,
): Promise<CompleteResult> {
  const nowMs = input.nowMs ?? Date.now();
  const time = classifyActivityTime(nowMs, input.tzOffsetMinutes);
  const correct = input.correct === true;
  const diagnosisOk = input.diagnosisCorrect !== false;
  const fixOk = input.fixPassed !== false;
  const hintsUsed = Math.max(0, Math.min(50, Math.round(Number(input.hintsUsed ?? 0) || 0)));
  const elapsedRaw = Number(input.elapsedMs ?? 0);
  const elapsedMs = Number.isFinite(elapsedRaw) ? Math.max(0, elapsedRaw) : 0;
  const qualified = correct && diagnosisOk && fixOk && elapsedMs >= 6000;
  const requested = !qualified ? 0 : hintsUsed === 0 ? 14 : hintsUsed === 1 ? 10 : 6;
  const flawId = String(input.flawId || '').trim().slice(0, 120);
  const ref = typeof input.ref === 'string' && input.ref.trim()
    ? input.ref.trim().slice(0, 120)
    : flawId ? `flaw:${flawId}` : `flaw:${randomUUID()}`;
  await logEconActivity(store, userId, 'bug_autopsy', {
    ref,
    flawId,
    correct,
    diagnosisCorrect: input.diagnosisCorrect ?? null,
    fixPassed: fixOk,
    hintsUsed,
    elapsedMs,
    qualified,
    night: time.isNight,
    localHour: time.localHour,
    tzOffsetMinutes: time.tzOffsetMinutes,
  }, nowMs);
  return finishActivity(store, userId, {
    qualified,
    src: 'bug_autopsy',
    ref,
    requested,
    modeCap: 34,
    diminishing: { fullRuns: 2, halfRuns: 2 },
    time,
    nowMs,
    meta: { flawId, hintsUsed, elapsedMs },
  });
}

export type TraceRunInput = {
  ref?: string;
  traceId?: string;
  correct?: boolean;
  attemptOrdinal?: number;
  elapsedMs?: number;
  tzOffsetMinutes?: number;
  nowMs?: number;
};

export async function recordTraceRun(
  store: Store,
  userId: string,
  input: TraceRunInput,
): Promise<CompleteResult> {
  const nowMs = input.nowMs ?? Date.now();
  const time = classifyActivityTime(nowMs, input.tzOffsetMinutes);
  const correct = input.correct === true;
  const attemptOrdinal = Math.max(1, Math.min(10, Math.round(Number(input.attemptOrdinal ?? 1) || 1)));
  const traceId = String(input.traceId || '').trim().slice(0, 120);
  const qualified = correct;
  const requested = !qualified ? 0 : attemptOrdinal === 1 ? 10 : attemptOrdinal === 2 ? 5 : 0;
  const ref = typeof input.ref === 'string' && input.ref.trim()
    ? input.ref.trim().slice(0, 120)
    : traceId ? `trace:${traceId}:${attemptOrdinal}` : `trace:${randomUUID()}`;
  const elapsedRaw = Number(input.elapsedMs ?? 0);
  const elapsedMs = Number.isFinite(elapsedRaw) ? Math.max(0, elapsedRaw) : 0;
  await logEconActivity(store, userId, 'trace_run', {
    ref,
    traceId,
    correct,
    attemptOrdinal,
    elapsedMs,
    qualified,
    night: time.isNight,
    localHour: time.localHour,
    tzOffsetMinutes: time.tzOffsetMinutes,
  }, nowMs);
  return finishActivity(store, userId, {
    qualified,
    src: 'trace_predict',
    ref,
    requested,
    modeCap: 32,
    diminishing: { fullRuns: 3, halfRuns: 2 },
    time,
    nowMs,
    meta: { traceId, attemptOrdinal, elapsedMs },
  });
}

export type SurgeRunInput = {
  ref?: string;
  sessionId?: string;
  answered?: number;
  total?: number;
  correct?: number;
  elapsedMs?: number;
  speedBonus?: boolean;
  tzOffsetMinutes?: number;
  nowMs?: number;
};

export async function recordSurgeRun(
  store: Store,
  userId: string,
  input: SurgeRunInput,
): Promise<CompleteResult> {
  const nowMs = input.nowMs ?? Date.now();
  const time = classifyActivityTime(nowMs, input.tzOffsetMinutes);
  const answered = Math.max(0, Math.min(500, Math.round(Number(input.answered ?? input.total ?? 0) || 0)));
  const correct = Math.max(0, Math.min(answered, Math.round(Number(input.correct ?? 0) || 0)));
  const accuracy = answered > 0 ? (correct / answered) * 100 : 0;
  const elapsedRaw = Number(input.elapsedMs ?? 0);
  const elapsedMs = Number.isFinite(elapsedRaw) ? Math.max(0, elapsedRaw) : 0;
  const fastEnough = input.speedBonus !== undefined
    ? Boolean(input.speedBonus)
    : (answered >= 4 && elapsedMs > 0 && elapsedMs / answered <= 7000);
  const qualified = answered >= 4 && accuracy >= 60;
  const requested = !qualified ? 0 : 8 + (accuracy >= 85 ? 4 : 0) + (fastEnough ? 3 : 0);
  const ref = makeRef(input.ref ?? input.sessionId, 'surge');
  await logEconActivity(store, userId, 'surge_run', {
    ref,
    answered,
    correct,
    accuracy: Math.round(accuracy * 10) / 10,
    elapsedMs,
    speedBonus: fastEnough,
    qualified,
    night: time.isNight,
    localHour: time.localHour,
    tzOffsetMinutes: time.tzOffsetMinutes,
  }, nowMs);
  return finishActivity(store, userId, {
    qualified,
    src: 'surge',
    ref,
    requested,
    modeCap: 30,
    diminishing: { fullRuns: 2, halfRuns: 2 },
    time,
    nowMs,
    meta: { answered, correct, accuracy: Math.round(accuracy), elapsedMs },
  });
}

export type BuildCommitInput = {
  ref?: string;
  sessionId?: string;
  commitId?: string;
  cleanFirstPush?: boolean;
  viewportWidth?: number;
  diffNonEmpty?: boolean;
  checksPassed?: boolean;
  tzOffsetMinutes?: number;
  nowMs?: number;
};

export async function recordBuildCommit(
  store: Store,
  userId: string,
  input: BuildCommitInput,
): Promise<CompleteResult> {
  const nowMs = input.nowMs ?? Date.now();
  const time = classifyActivityTime(nowMs, input.tzOffsetMinutes);
  // Strict: omitted evidence is NOT passing evidence. Callers must produce
  // an actual run record before a commit can qualify for economy credit.
  const diffNonEmpty = input.diffNonEmpty === true;
  const checksPassed = input.checksPassed === true;
  const cleanFirstPush = input.cleanFirstPush === true;
  const viewportWidth = Math.max(0, Math.round(Number(input.viewportWidth ?? 0) || 0));
  const qualified = diffNonEmpty && checksPassed;
  const requested = !qualified ? 0 : cleanFirstPush ? 20 : 15;
  const ref = makeRef(input.ref ?? input.commitId ?? input.sessionId, 'build_commit');
  const sessionId = String(input.sessionId || '').trim().slice(0, 120);
  await logEconActivity(store, userId, 'build_commit', {
    ref,
    sessionId,
    cleanFirstPush,
    viewportWidth,
    diffNonEmpty,
    checksPassed,
    qualified,
    night: time.isNight,
    localHour: time.localHour,
    tzOffsetMinutes: time.tzOffsetMinutes,
  }, nowMs);
  return finishActivity(store, userId, {
    qualified,
    src: 'build_commit',
    ref,
    requested,
    modeCap: 35,
    diminishing: { fullRuns: 2, halfRuns: 0 },
    time,
    nowMs,
    meta: { sessionId, cleanFirstPush, viewportWidth },
  });
}

export async function recordArticleRead(
  store: Store,
  userId: string,
  input: { itemId?: string; title?: string; tzOffsetMinutes?: number; nowMs?: number },
): Promise<{ logged: boolean }> {
  const nowMs = input.nowMs ?? Date.now();
  const time = classifyActivityTime(nowMs, input.tzOffsetMinutes);
  const itemId = String(input.itemId || '').trim().slice(0, 160);
  if (!itemId) return { logged: false };
  await logEconActivity(store, userId, 'craft_read', {
    ref: itemId,
    itemId,
    title: String(input.title || '').slice(0, 200),
    night: time.isNight,
    localHour: time.localHour,
    tzOffsetMinutes: time.tzOffsetMinutes,
  }, nowMs);
  return { logged: true };
}

export type DuelClaimFollowupInput = {
  seed: string;
  won?: boolean;
  tie?: boolean;
  score?: number;
  total?: number;
  elapsedMs?: number;
  tzOffsetMinutes?: number;
  nowMs?: number;
  mainSparksAdded?: number;
};

export type DuelClaimFollowupOutcome = {
  streakBonus: number;
  totalSparksAdded: number;
  streak: CompleteResult['streak'];
  unlocks: UnlockEvent[];
  newUnlockedIds: string[];
  dayKey: string;
  localHour: number;
  isNight: boolean;
};

/**
 * Companion to Store.claimDuelReward: updates the streak, credits the daily
 * streak bonus, logs the duel activity for stats/unlock rules, and returns
 * any newly qualified unlocks.
 */
export async function recordDuelClaimFollowup(
  store: Store,
  userId: string,
  input: DuelClaimFollowupInput,
): Promise<DuelClaimFollowupOutcome> {
  const nowMs = input.nowMs ?? Date.now();
  const time = classifyActivityTime(nowMs, input.tzOffsetMinutes);
  const seed = String(input.seed || '').trim().toUpperCase().slice(0, 12);
  const total = Math.max(4, Math.round(Number(input.total ?? 5) || 5));
  const score = Math.max(0, Math.min(total, Math.round(Number(input.score ?? 0) || 0)));
  const won = input.won === true;
  const tie = input.tie === true;
  const streakOutcome = await updateStreakOnActivity(store, userId, time.istDayKey, { nowMs });
  await logEconActivity(store, userId, 'duel_claim', {
    ref: seed,
    seed,
    won,
    tie,
    score,
    total,
    elapsedMs: Math.max(0, Number(input.elapsedMs ?? 0) || 0),
    offByOne: total >= 4 && score === total - 1,
    night: time.isNight,
    localHour: time.localHour,
    tzOffsetMinutes: time.tzOffsetMinutes,
  }, nowMs);
  const synced = await grantEligibleUnlocksWithStats(store, userId, undefined, 'earned');
  const fresh = await store.getUser(userId);
  const streakBonus = streakOutcome.streakBonus;
  return {
    streakBonus,
    totalSparksAdded: Math.max(0, Number(input.mainSparksAdded || 0)) + streakBonus,
    streak: {
      changed: streakOutcome.changed,
      freezeConsumed: streakOutcome.freezeConsumed,
      gapDays: streakOutcome.gapDays,
      count: Number(fresh?.streakCount ?? streakOutcome.streakCount ?? 0),
      peak: Number(fresh?.peakStreak ?? streakOutcome.peakStreak ?? 0),
      frozen: Boolean(fresh?.streakFreezeActive),
    },
    unlocks: synced?.events || [],
    newUnlockedIds: synced?.newIds || [],
    dayKey: time.istDayKey,
    localHour: time.localHour,
    isNight: time.isNight,
  };
}

/* --------------------------------------------------------------- cosmetics */

export function normalizeEquipped(equipped: Partial<UserEquippedCosmetics> | undefined): EquippedCosmetics {
  const merged = { ...DEFAULT_EQUIPPED, ...(equipped || {}) } as EquippedCosmetics;
  merged.titlePlaque = merged.titlePlaque || null;
  merged.cornerStamp = merged.cornerStamp || null;
  merged.vibeText = sanitizeVibeText(merged.vibeText);
  return merged;
}

export type CosmeticsPayload = {
  user: {
    id: string; name: string; handle: string | null; bio: string; avatar: Record<string, string>;
    createdAt: string; profileCover?: string | null;
  };
  sparks: number;
  equipped: EquippedCosmetics;
  unlockedIds: string[];
  streakTotem: StreakTotemId;
  dropNotify: boolean;
  pinnedMedals: string[];
  statGrid: string[];
  streak: {
    count: number;
    peakStreak: number;
    freezesHeld: number;
    maxFreezes: number;
    frozen: boolean;
    freezeActive: boolean;
    lastActiveIstDay: string | null;
    freezeCost: number;
  };
  streakFreezesHeld: number;
  medals: ReturnType<typeof medalStatesFor>;
  stats: ProfileStats;
  claimedDrops: string[];
  respectCount: number;
  sparksLast7Days: Array<{ day: string; amount: number }>;
  catalogVersion: string;
};

export async function buildCosmeticsPayload(
  store: Store,
  userId: string,
  opts: { nowMs?: number } = {},
): Promise<CosmeticsPayload | null> {
  const initialized = await ensureCosmeticsInitialized(store, userId, opts);
  if (!initialized) return null;
  const synced = await grantEligibleUnlocksWithStats(store, userId, undefined, 'earned');
  const user = await store.getUser(userId);
  if (!user) return null;
  const stats = synced?.stats || await computeProfileStats(store, user);
  const unlockedIds = [...new Set([...(user.unlockedIds || [])])];
  const aggregate = await store.getProfileAggregate(user.id).catch(() => null);
  const byDay = new Map<string, number>();
  if (aggregate) {
    for (const tx of aggregate.sparkTransactions) {
      const day = String(tx.dayKey || (tx.createdAt ? tx.createdAt.slice(0, 10).replace(/-/g, '') : ''));
      if (!day) continue;
      byDay.set(day, (byDay.get(day) || 0) + Math.max(0, Number(tx.amount ?? tx.d ?? 0) || 0));
    }
  }
  const today = istDayKey(opts.nowMs ?? Date.now());
  const last7: Array<{ day: string; amount: number }> = [];
  const baseNum = dayNumber(today);
  if (baseNum) {
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date((baseNum - i) * 86_400_000);
      const key = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
      last7.push({ day: key, amount: byDay.get(key) || 0 });
    }
  }
  return {
    user: {
      id: user.id,
      name: user.name,
      handle: user.handle || null,
      bio: user.bio || '',
      avatar: user.avatar || {},
      createdAt: user.createdAt,
      ...(user.profileCover !== undefined ? { profileCover: user.profileCover } : {}),
    },
    sparks: Math.max(0, Number(user.sparks || 0)),
    equipped: normalizeEquipped(user.equipped),
    unlockedIds,
    streakTotem: (user.streakTotem === 'alchemy' || user.streakTotem === 'orrery' || user.streakTotem === 'bonsai') ? user.streakTotem : 'bonsai',
    dropNotify: Boolean(user.dropNotify),
    pinnedMedals: Array.isArray(user.pinnedMedals) ? user.pinnedMedals.slice(0, 3) : [],
    statGrid: Array.isArray(user.statGrid) && user.statGrid.length === 4
      ? user.statGrid
      : ['chapters_lit', 'attempts', 'accuracy', 'total_xp'],
    streak: {
      count: Math.max(0, Number(user.streakCount || 0)),
      peakStreak: Math.max(0, Number(user.peakStreak || 0), Number(user.streakCount || 0)),
      freezesHeld: Math.max(0, Number(user.streakFreezesHeld || 0)),
      maxFreezes: STREAK_FREEZE_MAX,
      frozen: Boolean(user.streakFreezeActive),
      freezeActive: Boolean(user.streakFreezeActive),
      lastActiveIstDay: user.lastActiveIstDay || null,
      freezeCost: STREAK_FREEZE_COST,
    },
    streakFreezesHeld: Math.max(0, Number(user.streakFreezesHeld || 0)),
    medals: medalStatesFor(stats),
    stats,
    claimedDrops: Array.isArray(user.claimedDrops) ? [...user.claimedDrops] : [],
    respectCount: Math.max(0, Number(user.respectCount || 0)),
    sparksLast7Days: last7,
    catalogVersion: '2026.3',
  };
}

export type CatalogItemView = {
  id: string;
  kind: string;
  name: string;
  description: string;
  silhouette?: string;
  rarity?: string;
  accent?: string;
  cost: number | null;
  unlock: unknown;
  eligible: boolean;
  owned: boolean;
  equipped: boolean;
  requirement: { eligible: boolean; current: number; target: number; label: string };
};

export function buildAtelierCatalog(
  stats: ProfileStats,
  user: StoredUser | null,
  opts: { nowMs?: number } = {},
): { items: CatalogItemView[]; drops: unknown[]; streakFreeze: unknown } {
  const ownedSet = new Set(user?.unlockedIds || []);
  const equipped = normalizeEquipped(user?.equipped);
  const equippedIds = new Set<string>([
    equipped.pfpFrame, equipped.cover, equipped.coverFrame,
    ...(equipped.titlePlaque ? [equipped.titlePlaque] : []),
    ...(equipped.cornerStamp ? [equipped.cornerStamp] : []),
  ]);
  const items: CatalogItemView[] = COSMETIC_ITEMS.map((item) => {
    const requirement = evaluateRule(item, stats, user);
    return {
      id: item.id,
      kind: item.kind,
      name: item.name,
      description: item.description,
      ...(item.silhouette ? { silhouette: item.silhouette } : {}),
      ...(item.rarity ? { rarity: item.rarity } : {}),
      ...(item.accent ? { accent: item.accent } : {}),
      cost: getItemCost(item),
      unlock: item.unlock,
      eligible: requirement.eligible,
      owned: ownedSet.has(item.id) || item.unlock.track === 'free',
      equipped: equippedIds.has(item.id),
      requirement,
    };
  });
  const claimed = new Set(user?.claimedDrops || []);
  const drops = Array.from(DROP_BY_ID.values()).map((drop) => {
    const isClaimed = claimed.has(drop.id);
    const progress = Math.max(0, Math.min(1, Number(user?.sparks || 0) / Math.max(1, drop.costSparks)));
    return {
      ...drop,
      owned: isClaimed,
      progress: isClaimed ? 1 : progress,
      progressPct: Math.round((isClaimed ? 1 : progress) * 100),
      dropNotify: Boolean(user?.dropNotify),
    };
  });
  return {
    items,
    drops,
    streakFreeze: {
      itemId: 'streak_freeze',
      cost: STREAK_FREEZE_COST,
      held: Math.max(0, Number(user?.streakFreezesHeld || 0)),
      max: STREAK_FREEZE_MAX,
      frozen: Boolean(user?.streakFreezeActive),
    },
  };
}

export function allVibePresets(): string[] {
  return [...VIBE_PRESETS];
}

/* ------------------------------------------------------------ atomic buys */

export type BuyOutcome = {
  ok: boolean;
  status: number;
  code?: string;
  error?: string;
  itemId?: string;
  sparks?: number;
  unlockedIds?: string[];
  streakFreezesHeld?: number;
  user?: StoredUser | null;
};

export async function buyCosmeticOrFreeze(
  store: Store,
  userId: string,
  itemIdRaw: unknown,
): Promise<BuyOutcome> {
  const itemId = String(itemIdRaw || '').trim();
  if (!itemId) return { ok: false, status: 400, code: 'ITEM_REQUIRED', error: 'Choose an item to unlock.' };
  await ensureCosmeticsInitialized(store, userId);
  if (itemId === 'streak_freeze') {
    const res = await store.buyStreakFreeze(userId, STREAK_FREEZE_COST, STREAK_FREEZE_MAX);
    if (!res.ok) {
      if (res.reason === 'not_found') return { ok: false, status: 401, code: 'NOT_FOUND', error: 'Account not found.' };
      if (res.reason === 'max') {
        return { ok: false, status: 409, code: 'STREAK_FREEZE_MAX', error: 'You already hold the maximum of 2 Streak Freezes.' };
      }
      return { ok: false, status: 403, code: 'INSUFFICIENT_SPARKS', error: 'Not enough Sparks for a Streak Freeze.' };
    }
    return {
      ok: true, status: 200, itemId,
      sparks: Number(res.user?.sparks || 0),
      unlockedIds: res.user?.unlockedIds || [],
      streakFreezesHeld: Number(res.user?.streakFreezesHeld || 0),
      user: res.user,
    };
  }
  const item = COSMETIC_BY_ID.get(itemId);
  if (!item) return { ok: false, status: 400, code: 'UNKNOWN_ITEM', error: 'That atelier item does not exist.' };
  if (item.unlock.track !== 'shop') {
    return { ok: false, status: 403, code: 'NOT_FOR_SALE', error: 'That item is earned, not purchased.' };
  }
  const cost = item.unlock.cost;
  const res = await store.buyCosmetic(userId, item.id, cost);
  if (!res.ok) {
    if (res.reason === 'not_found') return { ok: false, status: 401, code: 'NOT_FOUND', error: 'Account not found.' };
    if (res.reason === 'owned') return { ok: false, status: 409, code: 'ALREADY_OWNED', error: 'You already own that item.' };
    return { ok: false, status: 403, code: 'INSUFFICIENT_SPARKS', error: 'Not enough Sparks for that item.' };
  }
  return {
    ok: true, status: 200, itemId: item.id,
    sparks: Number(res.user?.sparks || 0),
    unlockedIds: res.user?.unlockedIds || [],
    streakFreezesHeld: Number(res.user?.streakFreezesHeld || 0),
    user: res.user,
  };
}

export type RedeemOutcome = {
  ok: boolean;
  status: number;
  code?: string;
  error?: string;
  dropId?: string;
  dropCode?: string;
  sparksRemaining?: number;
};

export async function redeemPartnerDrop(
  store: Store,
  userId: string,
  dropIdRaw: unknown,
  nowMs = Date.now(),
): Promise<RedeemOutcome> {
  const dropId = String(dropIdRaw || '').trim();
  const drop = DROP_BY_ID.get(dropId);
  if (!drop) return { ok: false, status: 400, code: 'UNKNOWN_DROP', error: 'That partner drop does not exist.' };
  const res = await store.redeemDrop(userId, drop.id, drop.costSparks, nowMs);
  if (res.ok && res.code) {
    return { ok: true, status: 200, dropId: drop.id, dropCode: res.code, sparksRemaining: res.sparksRemaining ?? 0 };
  }
  switch (res.reason) {
    case 'already_claimed':
      return { ok: false, status: 409, code: 'ALREADY_CLAIMED', error: 'You have already claimed this drop.', sparksRemaining: res.sparksRemaining };
    case 'sold_out':
      return { ok: false, status: 409, code: 'SOLD_OUT', error: 'This drop sold out — your Sparks were refunded.', sparksRemaining: res.sparksRemaining };
    case 'insufficient':
      return { ok: false, status: 403, code: 'INSUFFICIENT_SPARKS', error: 'Not enough Sparks for this drop.', sparksRemaining: res.sparksRemaining };
    case 'locked':
      return { ok: false, status: 429, code: 'REDEEM_LOCKED', error: 'A redemption is already in progress.' };
    default:
      return { ok: false, status: 404, code: 'NOT_FOUND', error: 'Account not found.' };
  }
}

/* --------------------------------------------------------- public profile */

export const STAT_GRID_ALLOWED = ['chapters_lit', 'attempts', 'commits_shipped', 'duels_won', 'bugs_caught', 'accuracy', 'total_xp', 'peak_streak', 'night_sessions', 'surge_best'] as const;

export async function buildPublicProfile(store: Store, handleRaw: string, opts: { nowMs?: number; shippedBuilds?: unknown[] } = {}) {
  const handle = String(handleRaw || '').replace(/^@/, '').trim().toLowerCase();
  if (!handle) return null;
  let user = await store.getUserByHandle(handle);
  if (!user) return null;
  user = await ensureCosmeticsInitialized(store, user.id, opts) || user;
  const stats = await computeProfileStats(store, user);
  const equipped = normalizeEquipped(user.equipped);
  const title = equipped.titlePlaque ? COSMETIC_BY_ID.get(equipped.titlePlaque) : null;
  const frame = equipped.pfpFrame === 'streak_totem'
    ? { id: 'streak_totem', kind: 'frame', name: 'Live Streak Totem', description: 'Evolving streak totem', silhouette: undefined, rarity: 'starter', accent: '#1E5C5E' }
    : COSMETIC_BY_ID.get(equipped.pfpFrame);
  const cover = COSMETIC_BY_ID.get(equipped.cover);
  const coverFrame = COSMETIC_BY_ID.get(equipped.coverFrame);
  const medalStates = medalStatesFor(stats);
  const pinned = new Set(Array.isArray(user.pinnedMedals) ? user.pinnedMedals : []);
  // Explicitly safe stat projection: no wallet fields, no email, no raw _id.
  const publicMetrics: Record<string, number> = {
    chapters_lit: stats.chapters_lit,
    attempts: stats.attempts,
    commits_shipped: stats.commits_shipped,
    duels_won: stats.duels_won,
    bugs_caught: stats.bugs_caught,
    accuracy: stats.accuracy,
    total_xp: stats.total_xp,
    peak_streak: stats.peak_streak,
    night_sessions: stats.night_sessions,
    surge_best: stats.surge_best,
  };
  const statGrid = (Array.isArray(user.statGrid) && user.statGrid.length === 4 ? user.statGrid : ['chapters_lit', 'attempts', 'accuracy', 'total_xp'])
    .filter((key) => key in publicMetrics);
  // strip volatile items: if grid included unsupported metrics, fill from defaults
  const defaults = ['chapters_lit', 'attempts', 'accuracy', 'total_xp'];
  for (const fallback of defaults) {
    if (statGrid.length >= 4) break;
    if (!statGrid.includes(fallback)) statGrid.push(fallback);
  }
  return {
    handle: user.handle || handle,
    name: user.name,
    bio: user.bio || '',
    avatar: user.avatar || {},
    createdAt: user.createdAt,
    equipped: {
      pfpFrame: equipped.pfpFrame,
      cover: equipped.cover,
      coverFrame: equipped.coverFrame,
      titlePlaque: equipped.titlePlaque,
      cornerStamp: equipped.cornerStamp,
      vibeText: equipped.vibeText,
    },
    title: title ? { id: title.id, label: title.name, silhouette: title.silhouette || 'sil_specimen', ornament: title.id } : null,
    frame: frame ? { id: frame.id, name: frame.name, accent: frame.accent || '#8A6414' } : null,
    cover: cover ? { id: cover.id, name: cover.name } : null,
    coverFrame: coverFrame ? { id: coverFrame.id, name: coverFrame.name } : null,
    streakTotem: user.streakTotem === 'alchemy' || user.streakTotem === 'orrery' ? user.streakTotem : 'bonsai',
    streak: {
      count: Math.max(0, Number(user.streakCount || 0)),
      peakStreak: Math.max(0, Number(user.peakStreak || 0), Number(user.streakCount || 0)),
      freezeActive: Boolean(user.streakFreezeActive),
      frozen: Boolean(user.streakFreezeActive),
      freezesHeld: Math.max(0, Number(user.streakFreezesHeld || 0)),
    },
    stats: {
      ...publicMetrics,
      total_attempts: stats.total_attempts,
      total_correct: stats.total_correct,
      practice_sessions: stats.practice_sessions,
    },
    statGrid,
    medals: medalStates.map((medal) => ({
      id: medal.id, name: medal.name, tier: medal.tier, tierName: medal.tierName,
      value: medal.value, nextThreshold: medal.nextThreshold, thresholds: medal.thresholds,
      tierNames: medal.tierNames, progress: medal.progress, pinned: pinned.has(medal.id),
    })),
    pinnedMedals: Array.isArray(user.pinnedMedals) ? user.pinnedMedals.slice(0, 3) : [],
    respectCount: Math.max(0, Number(user.respectCount || 0)),
    shippedBuilds: Array.isArray(opts.shippedBuilds) ? opts.shippedBuilds.slice(0, 12) : [],
  };
}

export function validateEquippedPatch(
  patch: unknown,
  user: StoredUser,
): { ok: true; value: Partial<EquippedCosmetics> } | { ok: false; status: number; code: string; error: string } {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    return { ok: false, status: 400, code: 'BAD_EQUIPPED', error: 'equipped must be an object.' };
  }
  const input = patch as Record<string, unknown>;
  const owned = new Set(user.unlockedIds || []);
  for (const item of COSMETIC_ITEMS) if (item.unlock.track === 'free') owned.add(item.id);
  const out: Partial<EquippedCosmetics> = {};
  const checkOwned = (id: string): boolean => {
    if (id === 'streak_totem') return true;
    return owned.has(id) || Boolean(evaluateRule(COSMETIC_BY_ID.get(id) as any, emptyProfileStats(), user).eligible && COSMETIC_BY_ID.get(id));
  };
  const idFields: Array<['pfpFrame' | 'cover' | 'coverFrame', CosmeticKindExpected]> = [
    ['pfpFrame', 'frame'], ['cover', 'cover'], ['coverFrame', 'cover_frame'],
  ];
  for (const [key, kind] of idFields) {
    if (input[key] === undefined) continue;
    if (typeof input[key] !== 'string' || !input[key]) {
      return { ok: false, status: 400, code: 'BAD_EQUIPPED', error: `${key} must be an item id.` };
    }
    const id = input[key] as string;
    const item = id === 'streak_totem' ? { kind: 'frame' } : COSMETIC_BY_ID.get(id);
    if (!item || item.kind !== kind) {
      return { ok: false, status: 400, code: 'BAD_EQUIPPED', error: `${key} is not a ${kind} item.` };
    }
    if (!checkOwned(id)) return { ok: false, status: 403, code: 'NOT_OWNED', error: `You do not own ${id}.` };
    out[key] = id;
  }
  for (const key of ['titlePlaque', 'cornerStamp'] as const) {
    if (input[key] === undefined) continue;
    if (input[key] === null || input[key] === '') {
      out[key] = null;
      continue;
    }
    if (typeof input[key] !== 'string') {
      return { ok: false, status: 400, code: 'BAD_EQUIPPED', error: `${key} must be an item id or null.` };
    }
    const id = input[key] as string;
    const item = COSMETIC_BY_ID.get(id);
    const expectedKind = key === 'titlePlaque' ? 'title' : 'stamp';
    if (!item || item.kind !== expectedKind) {
      return { ok: false, status: 400, code: 'BAD_EQUIPPED', error: `${key} is not a ${expectedKind} item.` };
    }
    if (!checkOwned(id)) return { ok: false, status: 403, code: 'NOT_OWNED', error: `You do not own ${id}.` };
    out[key] = id;
  }
  if (input.vibeText !== undefined) {
    if (typeof input.vibeText !== 'string') {
      return { ok: false, status: 400, code: 'BAD_EQUIPPED', error: 'vibeText must be a string.' };
    }
    out.vibeText = sanitizeVibeText(input.vibeText);
  }
  return { ok: true, value: out };
}

type CosmeticKindExpected = 'frame' | 'cover' | 'cover_frame';

type EqUser = Pick<StoredUser, 'id'>;

// Unused helper type anchors kept for downstream imports.
export type { EqUser };

export function validateStatGridPatch(value: unknown): { ok: true; value: string[] } | { ok: false; error: string } {
  if (!Array.isArray(value) || value.length !== 4) {
    return { ok: false, error: 'statGrid must have exactly 4 metrics.' };
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of value) {
    const metric = String(raw || '');
    if (!(STAT_GRID_ALLOWED as readonly string[]).includes(metric)) {
      return { ok: false, error: `Unknown stat metric: ${metric}` };
    }
    if (seen.has(metric)) return { ok: false, error: 'statGrid cannot contain duplicates.' };
    seen.add(metric);
    out.push(metric);
  }
  return { ok: true, value: out };
}

export function validatePinnedMedalsPatch(value: unknown): { ok: true; value: string[] } | { ok: false; error: string } {
  if (!Array.isArray(value) || value.length > 3) {
    return { ok: false, error: 'pinnedMedals must contain at most 3 medal ids.' };
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of value) {
    const id = String(raw || '');
    if (!MEDAL_BY_ID.has(id)) return { ok: false, error: `Unknown medal: ${id}` };
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return { ok: true, value: out };
}

export function validateStreakTotemPatch(value: unknown): value is StreakTotemId {
  return value === 'bonsai' || value === 'alchemy' || value === 'orrery';
}

export async function syncEquippedDefaults(store: Store, userId: string): Promise<StoredUser | null> {
  const user = await store.getUser(userId);
  if (!user) return null;
  const needed: Partial<UserEquippedCosmetics> = {};
  const current = normalizeEquipped(user.equipped);
  for (const key of Object.keys(DEFAULT_EQUIPPED) as Array<keyof EquippedCosmetics>) {
    if ((user.equipped as any)?.[key] === undefined) (needed as any)[key] = (DEFAULT_EQUIPPED as any)[key];
  }
  if (!Object.keys(needed).length) return { ...user, equipped: current };
  const updated = await store.patchCosmetics(userId, { equipped: needed });
  return updated ? { ...updated, equipped: normalizeEquipped(updated.equipped) } : null;
}
