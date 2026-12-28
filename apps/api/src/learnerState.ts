/**
 * Centralized Learner State (Sprint 2) — the single-writer reducer.
 *
 * Every surface (Swarm Chat snapshot, dashboard, study plan, exam autopsy)
 * reads the same derived profile: mastery per topic, weak-baseline
 * prerequisites traced up the curriculum DAG, the misconception ledger, and
 * the FSRS-5 memory summary. Writes happen only here (and in the routes that
 * call these reducers), so the profile is auditable and never diverges
 * between the chat, the plan, and the dashboard.
 *
 * The profile is *derived* from progress/mistakes/reviews on every refresh
 * and then persisted to `learner_profiles`; derivations are pure functions
 * so they can be unit-tested without a database.
 */
import { randomUUID } from 'node:crypto';
import { getCatalog } from './curriculum.js';
import {
  averageRetrievability,
  examDayForecast,
  fsrsTargetRetention,
  masteryForTopic,
  type ProgressLike,
  type TopicMastery,
} from './intelligence.js';
import type {
  Store, StoredAgentMemory, StoredLearnerProfile, StoredMisconception, StoredUser,
} from './store.js';

export type LearnerInputs = {
  user: StoredUser;
  goal: string;
  progress: ProgressLike[];
  mistakes: Array<Record<string, any>>;
  reviews: Array<Record<string, any>>;
  mocks?: Array<Record<string, any>>;
  existing?: StoredLearnerProfile | null;
  now?: string;
};

const normalizeKey = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function masteryMapFor(goal: string, progress: ProgressLike[]): Map<string, TopicMastery> {
  const topics = getCatalog(goal);
  const byId = new Map(progress.map((row) => [row.topicId, row]));
  return new Map(topics.map((topic) => [topic.id, masteryForTopic(byId.get(topic.id))]));
}

/**
 * Downstream <45% accuracy (4+ attempts) traces *upstream*: every ancestor
 * in the prerequisite DAG is flagged, ranked by how many failing topics it
 * blocks. This finds root causes a flat topic score hides.
 */
export function traceWeakPrerequisites(
  goal: string,
  mastery: Map<string, TopicMastery>,
): Array<{ topicId: string; title: string; mastery: number; blockedBy: string; blockedAccuracy: number; depth: number; blocksCount: number }> {
  const topics = getCatalog(goal);
  const byId = new Map(topics.map((topic) => [topic.id, topic]));
  const failing = topics.filter((topic) => {
    const m = mastery.get(topic.id);
    return m && m.attempts >= 4 && m.accuracy < 45;
  });
  const flagged = new Map<string, { topicId: string; title: string; mastery: number; blockedBy: string; blockedAccuracy: number; depth: number; blocksCount: number }>();
  for (const topic of failing) {
    const current = mastery.get(topic.id);
    if (!current) continue;
    // BFS up the prerequisite DAG with a depth assignment (cycle-safe).
    const seen = new Set<string>([topic.id]);
    const queue: Array<{ id: string; depth: number }> = (topic.prerequisites || []).map((id) => ({ id, depth: 1 }));
    while (queue.length) {
      const { id, depth } = queue.shift() as { id: string; depth: number };
      if (seen.has(id)) continue;
      seen.add(id);
      const prereq = byId.get(id);
      if (!prereq) continue;
      // A prerequisite the learner has demonstrably mastered is not "weak" —
      // flagging it would send the Dean (and the learner) to re-study solid ground.
      const prereqMastery = mastery.get(id);
      if (prereqMastery && prereqMastery.attempts >= 4 && (prereqMastery.score >= 80 || prereqMastery.accuracy >= 80)) continue;
      const existing = flagged.get(id);
      if (existing) {
        existing.blocksCount += 1;
        existing.depth = Math.min(existing.depth, depth);
      } else {
        flagged.set(id, {
          topicId: id, title: prereq.title,
          mastery: mastery.get(id)?.score ?? 0,
          blockedBy: topic.title, blockedAccuracy: current.accuracy,
          depth, blocksCount: 1,
        });
      }
      for (const parent of prereq.prerequisites || []) queue.push({ id: parent, depth: depth + 1 });
    }
  }
  return [...flagged.values()].sort((a, b) =>
    b.blocksCount - a.blocksCount || a.mastery - b.mastery || a.depth - b.depth);
}

/** Status is a pure function of current mastery: repaired needs real evidence, and loses it when accuracy falls. */
export function reconcileMisconceptions(
  list: StoredMisconception[],
  mastery: Map<string, TopicMastery>,
): StoredMisconception[] {
  return list.map((entry) => {
    const m = mastery.get(entry.topicId);
    if (!m) return entry;
    if (m.attempts >= 4 && m.accuracy >= 80) return entry.status === 'repaired' ? entry : { ...entry, status: 'repaired' as const };
    if (m.attempts >= 3 && m.accuracy >= 60) return entry.status === 'improving' ? entry : { ...entry, status: 'improving' as const };
    // Evidence no longer supports "repaired"/"improving" — reactivate honestly.
    return entry.status === 'active' ? entry : { ...entry, status: 'active' as const };
  });
}

export function upsertMisconception(
  list: StoredMisconception[],
  entry: { topicId: string; concept: string; misconception: string; source?: string },
  nowIso: string,
): StoredMisconception[] {
  const concept = String(entry.concept || '').trim().slice(0, 160);
  const misconception = String(entry.misconception || '').trim().slice(0, 300);
  if (!entry.topicId || !misconception) return list;
  const key = `${entry.topicId}:${normalizeKey(concept || misconception)}`;
  const found = list.findIndex((item) => `${item.topicId}:${normalizeKey(item.concept || item.misconception)}` === key);
  if (found < 0) {
    return [...list, {
      id: `misc_${entry.topicId}_${Math.abs([...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 0)).toString(36)}`,
      topicId: entry.topicId, concept: concept || misconception,
      misconception, occurrences: 1, status: 'active',
      source: entry.source, firstSeenAt: nowIso, lastSeenAt: nowIso,
    }];
  }
  const next = [...list];
  next[found] = {
    ...next[found],
    occurrences: next[found].occurrences + 1,
    status: next[found].status === 'repaired' ? 'active' : next[found].status,
    lastSeenAt: nowIso,
  };
  return next;
}

/**
 * Build the ledger from the mistake notebook, preserving ledger-only
 * history. Idempotent: occurrences are *recomputed* from the notebook rows
 * (grouped by topic + concept), never incremented, so refreshing the
 * profile twice yields the same ledger.
 */
export function buildMisconceptions(
  mistakes: Array<Record<string, any>>,
  existing: StoredMisconception[] = [],
): StoredMisconception[] {
  const groups = new Map<string, { count: number; firstAt: string; lastAt: string; sample: Record<string, any> }>();
  for (const mistake of mistakes) {
    const topicId = String(mistake.topicId || '');
    if (!topicId) continue;
    const key = `${topicId}:${normalizeKey(String(mistake.topic || mistake.misconception || ''))}`;
    const at = String(mistake.createdAt || new Date().toISOString());
    const group = groups.get(key);
    if (!group) groups.set(key, { count: 1, firstAt: at, lastAt: at, sample: mistake });
    else {
      group.count += 1;
      if (at < group.firstAt) group.firstAt = at;
      if (at >= group.lastAt) { group.lastAt = at; group.sample = mistake; }
    }
  }
  const byKey = new Map(existing.map((item) => [`${item.topicId}:${normalizeKey(item.concept || item.misconception)}`, item]));
  const merged: StoredMisconception[] = [];
  for (const [key, group] of groups) {
    const prior = byKey.get(key);
    const sample = group.sample;
    merged.push({
      id: prior?.id || `misc_${key.replace(/[^a-z0-9]+/gi, '_').slice(0, 60)}`,
      topicId: String(sample.topicId || ''),
      concept: String(sample.topic || prior?.concept || ''),
      misconception: String(sample.misconception || sample.explanation || prior?.misconception || ''),
      occurrences: group.count,
      // A fresh mistake after the ledger last snapshot this entry reactivates it,
      // even if it had been reconciled to "repaired" in the meantime.
      status: prior && prior.status === 'repaired' && group.lastAt > prior.lastSeenAt ? 'active' : (prior?.status || 'active'),
      source: String(sample.source || prior?.source || 'practice'),
      firstSeenAt: prior ? [prior.firstSeenAt, group.firstAt].sort()[0] : group.firstAt,
      lastSeenAt: [prior?.lastSeenAt || '', group.lastAt].sort().at(-1) as string,
    });
    byKey.delete(key);
  }
  // Ledger-only entries (e.g. filed from chat) survive untouched.
  for (const leftover of byKey.values()) merged.push(leftover);
  return merged;
}

export function fsrsSummaryFor(
  reviews: Array<Record<string, any>>,
  targetExamDate: string | null | undefined,
  nowMs: number = Date.now(),
) {
  const dueToday = reviews.filter((r) => new Date(r.nextDueAt).getTime() <= nowMs).length;
  const avg = averageRetrievability(reviews, nowMs);
  const forecast = examDayForecast(reviews, { targetExamDate, nowMs });
  return {
    dueToday,
    averageRetrievability: Math.round(avg * 100),
    targetRetention: fsrsTargetRetention(targetExamDate, nowMs),
    projectedExamRetention: forecast.projectedRetention,
    projectedIfDueCleared: forecast.projectedIfDueCleared,
    examDate: forecast.examDate,
    horizonDays: forecast.horizonDays,
    examForecast: forecast,
  };
}

/**
 * Derive (and reconcile) the full profile from raw learner rows. Never
 * throws on missing collections — a brand-new learner gets an honest empty
 * profile, not an error.
 */
export function buildLearnerProfile(input: LearnerInputs): StoredLearnerProfile {
  const nowIso = input.now || new Date().toISOString();
  const existing = input.existing || null;
  const mastery = masteryMapFor(input.goal, input.progress);
  const weakPrerequisites = traceWeakPrerequisites(input.goal, mastery);
  const ledger = reconcileMisconceptions(
    buildMisconceptions(input.mistakes, existing?.activeMisconceptions || []),
    mastery,
  );
  // Active first for the Dean; repaired history stays (bounded) for audit.
  const activeMisconceptions = [...ledger].sort((a, b) =>
    String(b.lastSeenAt).localeCompare(String(a.lastSeenAt))).slice(0, 50);
  return {
    ownerId: input.user.id,
    goal: input.goal,
    version: 1,
    weakPrerequisites: weakPrerequisites.slice(0, 10) as unknown as Array<Record<string, any>>,
    activeMisconceptions,
    planOverride: existing?.planOverride || null,
    episodicDigests: existing?.episodicDigests || [],
    createdAt: existing?.createdAt || nowIso,
    updatedAt: nowIso,
  };
}

/** Load → derive → persist the profile. Returns the fresh profile.
 *  Item 9: callers that already loaded reviews (chat learnerForTurn) pass
 *  them via `preloaded` so listReviews runs once per turn, not twice. */
export async function refreshLearnerProfile(
  store: Store,
  user: StoredUser,
  goal: string,
  preloaded?: { reviews?: Awaited<ReturnType<Store['listReviews']>> },
): Promise<StoredLearnerProfile> {
  const [progress, mistakes, reviews, existing] = await Promise.all([
    store.listProgress(user.id),
    store.listMistakes(user.id),
    preloaded?.reviews ?? store.listReviews(user.id),
    store.getLearnerProfile(user.id, goal).catch(() => null),
  ]);
  const profile = buildLearnerProfile({ user, goal, progress: progress as ProgressLike[], mistakes, reviews, existing });
  // Every chat turn refreshes the profile; rewriting an unchanged document
  // (and bumping updatedAt) on each turn is pure write amplification.
  if (existing) {
    const { updatedAt: _newStamp, ...nextCore } = profile;
    const { updatedAt: _oldStamp, ...prevCore } = existing;
    if (JSON.stringify(nextCore) === JSON.stringify(prevCore)) {
      void syncMemoriesFromProfile(store, profile).catch(() => undefined);
      return profile;
    }
  }
  const saved = await store.saveLearnerProfile(profile);
  // Phase 1: the same derivation feeds visible `agent_memories` so every
  // surface (chat awareness strip, Memory Inspector, local mirror) agrees.
  void syncMemoriesFromProfile(store, saved).catch((error) => {
    console.error({ kind: 'agent_memory_sync_failed', ownerId: user.id, error: String((error as Error)?.message || error).slice(0, 300) });
  });
  return saved;
}

export function appendEpisodicDigest(
  profile: StoredLearnerProfile,
  digest: { sessionId: string; messageCount: number; bullets: string[] },
  nowIso: string,
): StoredLearnerProfile {
  const exists = profile.episodicDigests.some(
    (item) => item.sessionId === digest.sessionId && item.messageCount === digest.messageCount,
  );
  if (exists) return profile;
  const episodicDigests = [
    ...profile.episodicDigests,
    { sessionId: digest.sessionId, messageCount: digest.messageCount, bullets: digest.bullets.slice(0, 3), at: nowIso },
  ].slice(-20);
  return { ...profile, episodicDigests, updatedAt: nowIso };
}

export type MintedCard = { cardKey: string; topicId: string; question: string; answer: string };

/**
 * Create an FSRS "new" card (due immediately, first grade initializes
 * difficulty/stability). Idempotent by cardKey: re-minting never duplicates
 * or resets a card the learner has already scheduled.
 */
export async function mintFlashcard(
  store: Store,
  ownerId: string,
  card: MintedCard,
  nowIso: string = new Date().toISOString(),
): Promise<{ review: Awaited<ReturnType<Store['saveReview']>>; created: boolean }> {
  const existing = (await store.listReviews(ownerId)).find((r) => r.cardKey === card.cardKey);
  if (existing) return { review: existing, created: false };
  const review = await store.saveReview({
    id: randomUUID(), ownerId,
    cardKey: card.cardKey, topicId: card.topicId,
    question: card.question.slice(0, 400), answer: card.answer.slice(0, 500),
    efactor: 2.5, intervalDays: 0, repetitions: 0,
    difficulty: 5, stability: 0, state: 'new',
    nextDueAt: nowIso, lastQuality: 0, lastReviewAt: null,
    updatedAt: nowIso,
  });
  return { review, created: true };
}

/** Compact (~300-token) learner snapshot handed to the Dean each turn. */
export function compactSnapshot(args: {
  user: StoredUser;
  goal: string;
  profile: StoredLearnerProfile;
  reviews: Array<Record<string, any>>;
  mocks: Array<Record<string, any>>;
  rollingSummary?: string;
}) {
  const submitted = (args.mocks || []).filter((mock) => mock.status === 'submitted');
  // The Dean needs the numbers, not the prose forecast object (kept on the
  // dashboard/learner-state surfaces) — duplicating it here blew the
  // ~300-token snapshot budget past its truncation point.
  const { examForecast: _forecast, ...fsrsSummary } = fsrsSummaryFor(args.reviews, args.user.targetDate);
  return {
    goal: args.goal,
    skillLevel: args.user.skillLevel,
    dailyMinutes: args.user.dailyMinutes,
    targetExamDate: args.user.targetDate || null,
    weakPrerequisites: args.profile.weakPrerequisites.slice(0, 5),
    activeMisconceptions: args.profile.activeMisconceptions
      .filter((item) => item.status !== 'repaired').slice(0, 8),
    fsrsSummary,
    mockSummary: {
      submitted: submitted.length,
      bestPct: submitted.reduce((best, mock) => Math.max(best, Number(mock.result?.pct || 0)), 0),
    },
    planOverride: args.profile.planOverride || null,
    rollingSummary: (args.rollingSummary || '').slice(0, 400) || null,
    episodicDigests: args.profile.episodicDigests.slice(-2).map((d) => d.bullets),
  };
}

// ------------------------------------------------- Phase 1 agent memories
//
// Deterministic distillation of the derived profile into `agent_memories`:
// misconceptions become inspectable rows, weak prerequisites become their
// causal parents (the Misconception DAG), and episodic digests become
// project memories. Ids are stable per (owner, kind, key) so re-syncing a
// profile upserts instead of duplicating, and learner edits/pins survive.

function hash36(value: string): string {
  let hash = 5381;
  for (let i = 0; i < value.length; i += 1) hash = ((hash * 33) ^ value.charCodeAt(i)) >>> 0;
  return hash.toString(36);
}

export function stableMemoryId(ownerId: string, kind: string, key: string): string {
  return `mem_${kind.slice(0, 4)}_${hash36(`${ownerId}:${kind}:${normalizeKey(key)}`)}`;
}

export function memoriesFromProfile(profile: StoredLearnerProfile, nowIso: string): StoredAgentMemory[] {
  const drafts: StoredAgentMemory[] = [];
  const weakIds = new Map<string, string>();
  for (const weak of profile.weakPrerequisites || []) {
    const topicId = String((weak as any).topicId || '');
    const title = String((weak as any).title || topicId);
    if (!topicId) continue;
    const id = stableMemoryId(profile.ownerId, 'misconception', `weak:${topicId}`);
    weakIds.set(topicId, id);
    drafts.push({
      id, ownerId: profile.ownerId, kind: 'misconception',
      summary: `Weak prerequisite: ${title} (${Math.round(Number((weak as any).mastery) || 0)}% mastery) — it blocks downstream topics.`,
      relatedTopics: [topicId], causedByIds: [],
      confidence: 0.6, occurrences: 1, pinned: false,
      createdAt: nowIso, updatedAt: nowIso,
    });
  }
  for (const entry of profile.activeMisconceptions || []) {
    if (entry.status === 'repaired') continue;
    const causedByIds = weakIds.has(entry.topicId) ? [weakIds.get(entry.topicId) as string] : [];
    drafts.push({
      id: stableMemoryId(profile.ownerId, 'misconception', `${entry.topicId}:${entry.concept || entry.misconception}`),
      ownerId: profile.ownerId, kind: 'misconception',
      summary: `${entry.concept}: ${entry.misconception}`.slice(0, 320),
      invariantBroken: entry.misconception.slice(0, 300),
      relatedTopics: entry.topicId ? [entry.topicId] : [],
      causedByIds,
      confidence: Math.min(0.95, 0.45 + entry.occurrences * 0.1),
      occurrences: entry.occurrences,
      pinned: false,
      createdAt: entry.firstSeenAt || nowIso, updatedAt: entry.lastSeenAt || nowIso,
    });
  }
  for (const digest of profile.episodicDigests.slice(-3)) {
    const summary = (digest.bullets || []).join(' · ').slice(0, 320);
    if (!summary) continue;
    drafts.push({
      id: stableMemoryId(profile.ownerId, 'project', `${digest.sessionId}:${digest.messageCount}`),
      ownerId: profile.ownerId, kind: 'project',
      summary,
      relatedTopics: [], causedByIds: [],
      confidence: 0.5, occurrences: 1, pinned: false,
      createdAt: digest.at, updatedAt: digest.at,
    });
  }
  return drafts;
}

/** Memories distilled from one Feynman teach-back (analogies + gaps). */
export function memoriesFromFeynman(input: {
  ownerId: string; topicId: string; topicTitle: string; text: string;
  misconceptions: string[]; scoreTotal: number; nowIso: string;
}): StoredAgentMemory[] {
  const drafts: StoredAgentMemory[] = [];
  const sentences = String(input.text || '').split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
  const analogy = sentences.find((s) => /\b(like|as if|imagine|think of|picture)\b/i.test(s));
  if (analogy) {
    drafts.push({
      id: stableMemoryId(input.ownerId, 'analogy', `${input.topicId}:${analogy.slice(0, 80)}`),
      ownerId: input.ownerId, kind: 'analogy',
      summary: analogy.slice(0, 320),
      relatedTopics: [input.topicId], causedByIds: [],
      confidence: input.scoreTotal >= 60 ? 0.75 : 0.5, occurrences: 1, pinned: false,
      createdAt: input.nowIso, updatedAt: input.nowIso,
    });
  }
  for (const misconception of input.misconceptions.slice(0, 3)) {
    drafts.push({
      id: stableMemoryId(input.ownerId, 'misconception', `${input.topicId}:${misconception}`),
      ownerId: input.ownerId, kind: 'misconception',
      summary: `${input.topicTitle}: ${misconception}`.slice(0, 320),
      invariantBroken: misconception.slice(0, 300),
      relatedTopics: [input.topicId], causedByIds: [],
      confidence: 0.6, occurrences: 1, pinned: false,
      createdAt: input.nowIso, updatedAt: input.nowIso,
    });
  }
  return drafts;
}

export async function syncMemoriesFromProfile(
  store: Store, profile: StoredLearnerProfile, nowIso: string = new Date().toISOString(),
): Promise<StoredAgentMemory[]> {
  const drafts = memoriesFromProfile(profile, nowIso);
  if (!drafts.length) return [];
  const existing = await store.listAgentMemories(profile.ownerId, { limit: 200 }).catch(() => [] as StoredAgentMemory[]);
  const byId = new Map(existing.map((m) => [m.id, m]));
  const synced: StoredAgentMemory[] = [];
  for (const draft of drafts) {
    const prior = byId.get(draft.id);
    // A learner-pinned or hand-edited row is theirs: never overwrite its text.
    if (prior?.pinned) { synced.push(prior); continue; }
    const next: StoredAgentMemory = prior
      ? { ...prior, summary: draft.summary, invariantBroken: draft.invariantBroken, relatedTopics: draft.relatedTopics, causedByIds: draft.causedByIds, confidence: draft.confidence, occurrences: draft.occurrences, updatedAt: nowIso }
      : draft;
    synced.push(await store.saveAgentMemory(next));
  }
  return synced;
}

/** Server-side retrieval for the awareness packet: topic + keyword + 1-hop DAG. */
export function retrieveMemoriesForPacket(
  memories: StoredAgentMemory[],
  opts: { query?: string; topicId?: string; limit?: number },
): Array<{ id: string; kind: StoredAgentMemory['kind']; summary: string; invariantBroken?: string }> {
  const limit = Math.max(1, Math.min(12, opts.limit || 6));
  const query = String(opts.query || '').toLowerCase();
  const words = query.split(/\s+/).filter((w) => w.length >= 3);
  const scored = memories.map((memory) => {
    let score = memory.pinned ? 8 : 0;
    if (opts.topicId && memory.relatedTopics.includes(opts.topicId)) score += 40;
    const haystack = `${memory.summary} ${memory.invariantBroken || ''} ${memory.kind}`.toLowerCase();
    for (const word of words) if (haystack.includes(word)) score += 4;
    score += Math.round((memory.confidence || 0) * 3);
    return { memory, score };
  }).filter((entry) => entry.score > 0 || !opts.query);
  scored.sort((a, b) => b.score - a.score);
  const picked = new Map<string, StoredAgentMemory>();
  for (const entry of scored.slice(0, limit)) picked.set(entry.memory.id, entry.memory);
  // 1-hop Causal DAG expansion: parents (causedBy) and children of picked rows.
  const byId = new Map(memories.map((m) => [m.id, m]));
  for (const memory of [...picked.values()]) {
    for (const parentId of memory.causedByIds || []) {
      const parent = byId.get(parentId);
      if (parent && picked.size < limit + 3) picked.set(parent.id, parent);
    }
    for (const candidate of memories) {
      if ((candidate.causedByIds || []).includes(memory.id) && picked.size < limit + 3) picked.set(candidate.id, candidate);
    }
  }
  return [...picked.values()].slice(0, limit + 3).map((memory) => ({
    id: memory.id, kind: memory.kind, summary: memory.summary.slice(0, 320),
    ...(memory.invariantBroken ? { invariantBroken: memory.invariantBroken.slice(0, 300) } : {}),
  }));
}
