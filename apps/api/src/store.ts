import { randomUUID } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { createClient, RedisClientType } from 'redis';

export type StoredUser = {
  id: string; provider?: string; providerSubject?: string; email?: string; name: string;
  /** Public @handle and short bio for the social-style profile. */
  handle?: string; bio?: string; private?: boolean;
  skillLevel: string; dailyMinutes: number; targetDate?: string | null; avatar: Record<string, string>;
  /** Profile cover: `art:<preset>` or `photo:<data URL>` (client-compressed). */
  profileCover?: string | null;
  goals: Array<Record<string, unknown>>; activeGoal?: string; createdAt: string; updatedAt: string;
  /** Bearer revocation epoch (audit M3): bearer tokens carry `tv`; logout increments this. Absent on legacy rows = 0. */
  tokenVersion?: number;
  /** Arena contest opt-in (Phase 2B): device-local for guests, persisted here when signed in. */
  contestNotify?: boolean;
  /** Persistent XP balance (item 1): authoritative once set. Lazily
   *  backfilled from historical XP activities (+ legacy discussion fold)
   *  on first read/adjust so a retention-windowed activity list can never
   *  shrink a learner's balance. */
  xpBalance?: number;
};
export type StoredJob = Record<string, any> & { id: string };
export type StoredContent = Record<string, any> & { id: string; ownerId: string; topicId: string };
export type StoredNote = { id: string; ownerId: string; topicId: string; text: string; updatedAt: string };
/**
 * One immutable version of a topic's chapter (audit P1/P4). The authored
 * curriculum is version 1 (`authored_baseline`); every AI or local
 * regeneration appends a new version instead of overwriting the previous
 * one. Which version the learner reads is a separate pointer, so rollback
 * is just re-activating an older edition.
 */
export type StoredEdition = {
  id: string; ownerId: string; topicId: string; version: number;
  kind: 'authored_baseline' | 'ai' | 'local';
  parentEditionId?: string | null;
  generationMode?: string; readingLevel?: string;
  model?: string; promptVersion?: string;
  quality?: Record<string, unknown>;
  package: Record<string, any>;
  createdAt: string;
  createdBy?: string;
};
export type StoredEditionPointer = {
  ownerId: string; topicId: string; editionId: string; updatedAt: string;
};
export type StoredProgress = Record<string, any> & { id: string; ownerId: string; topicId: string };
export type StoredMistake = Record<string, any> & { id: string; ownerId: string; questionId: string };
export type StoredReview = {
  id: string; ownerId: string; cardKey: string; topicId: string; question: string; answer: string;
  /** Legacy SM-2 mirrors (kept so older rows/clients keep working). */
  efactor: number; intervalDays: number; repetitions: number; nextDueAt: string; lastQuality: number; updatedAt: string;
  /** FSRS-5 state (Sprint 2). Absent on pre-Sprint-2 rows — migrated on first FSRS review. */
  difficulty?: number; stability?: number;
  state?: 'new' | 'learning' | 'review' | 'relearning';
  lastReviewAt?: string | null; elapsedDays?: number;
  /** FSRS-6 upgrade (Phase 2B): additive so pre-2B rows stay valid. */
  lapses?: number;
  fsrsVersion?: 6;
};
/**
 * A completed Friendly Duel run (Phase 2B). Compact by design: parallel
 * integer arrays instead of verbose subdocuments, so MongoDB M0 stays small.
 * `expiresAt` is swept by a 30-day TTL index in MongoRedisStore and lazily
 * checked in MemoryStore.
 */
export type StoredDuelRun = {
  id: string;
  seed: string;
  w: 'gate-cs' | 'web-dev' | 'ai-ml';
  f: 'mixed' | 'flaw' | 'trace' | 'concept';
  p: 'chill' | 'blitz';
  name: string;
  score: number;
  ms: number;
  /** Cumulative ms per round (5 ints). */
  t: number[];
  /** 1 or 0 per round (5 ints). */
  ok: number[];
  createdAt: string;
  expiresAt: Date;
};
export type StoredMisconception = {
  id: string; topicId: string; concept: string; misconception: string;
  occurrences: number; status: 'active' | 'improving' | 'repaired';
  source?: string; firstSeenAt: string; lastSeenAt: string;
};
export type StoredPlanOverride = {
  date: string; blocks: Array<Record<string, any>>; totalMinutes?: number;
  dailyMinutes?: number; focusTopicIds?: string[]; source: string; confirmedAt: string;
};
/** Centralized learner state (Sprint 2): one profile per owner + universe. */
export type StoredLearnerProfile = {
  ownerId: string; goal: string; version: 1;
  weakPrerequisites: Array<Record<string, any>>;
  activeMisconceptions: StoredMisconception[];
  planOverride?: StoredPlanOverride | null;
  episodicDigests: Array<{ sessionId: string; at: string; messageCount: number; bullets: string[] }>;
  createdAt: string; updatedAt: string;
};
/** A Dean write proposal awaiting the learner's explicit confirmation (Sprint 2). */
export type StoredPendingChatAction = {
  id: string; ownerId: string; sessionId: string;
  kind: 'flashcards' | 'plan_update';
  payload: Record<string, any>;
  createdAt: string; expiresAt: string; consumedAt?: string | null;
};
export type StoredReaderCacheEntry = {
  key: string; url: string; article: Record<string, any>;
  fetchedAt: string; expiresAt: string;
};
export type StoredReadingHighlight = { id: string; text: string; note?: string; createdAt: string };
export type StoredReadingState = {
  ownerId: string; url: string; scrollPct: number;
  highlights: StoredReadingHighlight[]; saved: boolean; updatedAt: string;
};

// ------------------------------------------------------------- The Agora (Sprint 3)

export type StoredFlawDiagnosis = {
  id: string; label: string; correct: boolean; reason: string;
};
export type StoredFlawFixSpec = {
  language: 'javascript' | 'python' | 'sql';
  files: Record<string, string>;
  testCode: string;
};
export type StoredAgoraFlaw = {
  id: string; authorId: string; authorName: string;
  goal: string; title: string; lines: string[]; buggyLine: number;
  explanation: string; topicId: string;
  kind: 'seed' | 'user'; createdAt: string;
  /** Phase 2B Bug Autopsy: four root-cause failure modes. Before an attempt only
   *  { id, label } may be projected; `correct` and `reason` stay server-side. */
  diagnoses?: StoredFlawDiagnosis[];
  /** Optional runnable repair (edited in the sandbox to flip red → green). */
  fixSpec?: StoredFlawFixSpec;
};
export type StoredFlawAttempt = {
  id: string; flawId: string; userId: string; pickedLine: number; correct: boolean; createdAt: string;
  diagnosisId?: string | null; diagnosisCorrect?: boolean | null;
};
export type StoredBlitz = {
  id: string; ownerId: string; goal: string; date: string;
  score: number; maxMarks: number; pct: number;
  answers: Record<string, number | null>; paceSec: number[]; durationSec: number;
  createdAt: string;
};
export type StoredAnnotation = {
  id: string; ownerId: string; authorName: string;
  anchorType: 'lesson' | 'blog'; anchorId: string;
  passage: string; body: string; topicId?: string;
  createdAt: string;
};
export type StoredDuelTest = {
  id: string; duelId: string; userId: string; input: string;
  status: 'completed' | 'error' | 'timeout';
  observedOutput: string; expectedOutput?: string | null;
  breaks: boolean; createdAt: string;
};
export type StoredDuel = {
  id: string; ownerId: string; authorName: string;
  title: string; language: string; code: string; problem: string;
  topicId?: string; goal?: string; verifiedCount: number; createdAt: string;
};
export type StoredSharedKit = {
  id: string; slug: string; ownerId: string; authorName: string;
  title: string; topicId: string; goal: string;
  cards: Array<{ question: string; answer: string }>;
  forkCount: number; createdAt: string;
};
export type StoredAgoraComment = {
  id: string; postId: string; authorId: string; authorName: string; body: string; createdAt: string;
};
export type StoredFlawComment = {
  id: string; flawId: string; authorId: string; authorName: string; body: string; createdAt: string;
};
export type StoredAgoraPost = {
  id: string; ownerId: string; authorName: string;
  title: string; body: string; topicId?: string; goal: string;
  bountyXp: number; comments: StoredAgoraComment[];
  bestCommentId?: string | null; createdAt: string; updatedAt: string;
};
export type StoredMock = Record<string, any> & { id: string; ownerId: string; status: string };
type LegacyDiscussion = Record<string, any> & {
  id: string; authorId: string; upvoterIds?: string[]; seededVotes?: number;
  comments?: Array<{ authorId: string }>;
};
export type StoredActivity = {
  id: string; ownerId: string; kind: string; date: string; createdAt: string; xp?: number;
} & Record<string, any>;
export type StoredChatAttachmentKind = 'text' | 'code' | 'json' | 'image';
export type StoredChatAttachment = {
  id: string; ownerId: string; name: string; kind: StoredChatAttachmentKind;
  mime: string; size: number;
  extractedText?: string; extractedChars?: number;
  imageDataUrl?: string; width?: number; height?: number;
  createdAt: string; expiresAt: string;
  /** Set on consume (item 6): the row becomes the long-lived payload store
   *  for message refs and no longer counts against the staged cap. */
  consumedAt?: string | null;
};
export type StoredChatMessageAttachment = {
  /** Legacy rows carry the full payload under `id`; new rows store only a
   *  ref (`attachmentId`) plus display metadata — never extractedText or
   *  imageDataUrl bytes (item 6, session-bloat fix). */
  id?: string;
  attachmentId?: string;
  name: string; kind: StoredChatAttachmentKind; mime: string; size: number;
  extractedChars: number; extractedText?: string;
  imageDataUrl?: string; width?: number; height?: number;
};
/** Inert demo payload relayed from the runtime (html is already sanitised there). */
export type StoredSandboxDemo = {
  id: string;
  kind?: string;
  title?: string;
  language?: string;
  html?: string;
  sanitized?: boolean;
  bytes?: number;
};
export type StoredChatMessage = {
  id: string; role: 'user' | 'assistant'; content: string; mode?: string;
  widgets?: any[]; createdAt: string;
  /** File refs copied from staging on consume (extracted text persisted for previews). */
  attachments?: StoredChatMessageAttachment[];
  /** Tutorial refs only — excerpts are rebuilt per turn, never stored. */
  tutorials?: Array<{ topicId: string; title: string }>;
  /** True when the learner stopped generation mid-answer (partial text kept). */
  stopped?: boolean;
  /** Sanitised Craft/workspace context the learner sent with this turn. */
  workspaceContext?: Record<string, unknown>;
  /** Inert, server-sanitised sandbox demos the runtime returned for this answer. */
  sandboxDemos?: StoredSandboxDemo[];
};
export type StoredChatSession = {
  id: string; ownerId: string; title: string; mode: string; topicId?: string | null;
  pinned?: boolean; messages: StoredChatMessage[];
  /** Rolling working-memory summary (Sprint 2, refreshed every 8 turns). */
  summary?: string; summaryThrough?: number;
  /** Item 6: set when the transcript passes 250 messages; cleared once the
   *  summary is confirmed and the transcript is trimmed to the last 100. */
  needsSummary?: boolean;
  /** List-view denormalizations (Mongo list projection computes these without shipping messages). */
  messageCount?: number; preview?: string;
  createdAt: string; updatedAt: string;
  /** DB-backed turn lease (item 5): holder + expiry so concurrent turns
   *  on one session serialize across instances, not just in-process. */
  turnLock?: { holder: string; expiresAt: string } | null;
}
type Session = { id: string; userId: string; expiresAt: Date };

/** Mongo TTL indexes only honour BSON Dates (item 6/N5): convert the
 *  ISO-string `expiresAt` field to a Date at the Mongo write layer.
 *  Memory keeps strings; readers normalize both back to ISO. */
export function toBsonTtlDoc<T extends Record<string, any>>(doc: T): Record<string, any> {
  const out: Record<string, any> = { ...doc };
  if (typeof out.expiresAt === 'string') {
    const t = Date.parse(out.expiresAt);
    if (Number.isFinite(t)) out.expiresAt = new Date(t);
  }
  return out;
}

/** Normalize a possibly-BSON-Date field back to the ISO-string shape the
 *  rest of the codebase (and MemoryStore) already speaks. */
export function isoField(value: unknown): string | undefined {
  if (value instanceof Date) return value.toISOString();
  return typeof value === 'string' ? value : undefined;
}

/** Tolerant index creation (audit C2): a dirty pre-existing collection (or
 *  a conflicting pre-existing index) must never brick boot. Logs a structured
 *  `index_failed` line and lets startup CONTINUE — callers keep working
 *  (just unindexed) until an operator cleans the data and reboots. */
export async function safeCreateIndex(collection: any, keys: Record<string, unknown>, options?: Record<string, unknown>, collectionName?: string): Promise<boolean> {
  try {
    await collection.createIndex(keys, options);
    return true;
  } catch (error) {
    console.error({
      kind: 'index_failed',
      collection: collectionName || collection?.collectionName || 'unknown',
      index: keys,
      error: String((error as Error)?.message || error).slice(0, 300),
    });
    return false;
  }
}

/** C2 pre-dedupe (jobs): rows sharing (ownerId, idempotencyKey) — keep the
 *  EARLIEST createdAt, return the `_id`s of the rest to delete. */
export function duplicateJobIds(rows: Array<Record<string, any>>): unknown[] {
  const groups = new Map<string, Array<Record<string, any>>>();
  for (const row of rows) {
    if (!row.idempotencyKey || !row.ownerId) continue;
    const k = `${row.ownerId}:${row.idempotencyKey}`;
    const g = groups.get(k) || [];
    g.push(row);
    groups.set(k, g);
  }
  const dup: unknown[] = [];
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    const sorted = [...g].sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')) || String(a.id || '').localeCompare(String(b.id || '')));
    for (const extra of sorted.slice(1)) dup.push(extra._id ?? extra.id);
  }
  return dup;
}

/** C2 pre-dedupe (contents): rows sharing (ownerId, topicId) — keep the
 *  LATEST updatedAt, return the `_id`s of the rest to delete. */
export function duplicateContentIds(rows: Array<Record<string, any>>): unknown[] {
  const groups = new Map<string, Array<Record<string, any>>>();
  for (const row of rows) {
    if (!row.ownerId || !row.topicId) continue;
    const k = `${row.ownerId}:${row.topicId}`;
    const g = groups.get(k) || [];
    g.push(row);
    groups.set(k, g);
  }
  const dup: unknown[] = [];
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    const sorted = [...g].sort((a, b) => String(b.updatedAt || b.savedAt || '').localeCompare(String(a.updatedAt || a.savedAt || '')) || String(b.id || '').localeCompare(String(a.id || '')));
    for (const extra of sorted.slice(1)) dup.push(extra._id ?? extra.id);
  }
  return dup;
}

const cloneStamp = <T,>(value: T): T =>
  (value === null || value === undefined ? value : structuredClone(value));

export interface Store {
  connect(): Promise<void>;
  close(): Promise<void>;
  /** Underlying Mongo Db when backed by Mongo (null in-memory). Discovery uses it for its own collections. */
  getDatabase?(): unknown;
  /** Raw key/value Redis client for transition-only LLM breaker state (absent in-memory). */
  breakerPersistenceClient?(): { get(key: string): Promise<string | null>; set(key: string, value: string): Promise<unknown> } | null;
  getUser(id: string): Promise<StoredUser | null>;
  /** Bounded user list for background workers (field notes, digests). */
  listUsers(limit?: number): Promise<StoredUser[]>;
  upsertUser(user: StoredUser): Promise<StoredUser>;
  getUserByProvider(provider: string, subject: string): Promise<StoredUser | null>;
  getJob(id: string): Promise<StoredJob | null>;
  saveJob(job: StoredJob): Promise<StoredJob>;
  updateJob(id: string, patch: Partial<StoredJob>, expected?: { status?: string; dispatchAttempts?: number }): Promise<StoredJob | null>;
  createSession(session: Session): Promise<void>;
  getSession(id: string): Promise<Session | null>;
  /** Atomically remove and return a session (refresh rotation: exactly one caller wins). */
  consumeSession(id: string): Promise<Session | null>;
  deleteSession(id: string): Promise<void>;
  saveContent(content: StoredContent): Promise<StoredContent>;
  getContent(ownerId: string, topicId: string): Promise<StoredContent | null>;
  listContent(ownerId: string): Promise<StoredContent[]>;
  // Versioned chapter editions (audit P1/P4): immutable history + active pointer.
  /** Append an edition. Existing ids/versions are never overwritten: a replay returns the stored row. */
  saveEdition(edition: StoredEdition): Promise<StoredEdition>;
  getEdition(ownerId: string, id: string): Promise<StoredEdition | null>;
  /** Newest version first. */
  listEditions(ownerId: string, topicId: string): Promise<StoredEdition[]>;
  getActiveEdition(ownerId: string, topicId: string): Promise<StoredEdition | null>;
  /** Point the learner at an existing edition (rollback/forward); null when it is not theirs. */
  activateEdition(ownerId: string, topicId: string, editionId: string): Promise<StoredEdition | null>;
  /** Item 9: id/topic/timestamps only — no package bodies (dashboard/XP paths). */
  listContentSummaries(ownerId: string): Promise<Array<{ id?: string; ownerId: string; topicId: string; updatedAt?: string; savedAt?: string }>>;
  saveNote(note: StoredNote): Promise<StoredNote>;
  getNote(ownerId: string, topicId: string): Promise<StoredNote | null>;
  saveProgress(progress: StoredProgress): Promise<StoredProgress>;
  getProgress(ownerId: string, topicId: string): Promise<StoredProgress | null>;
  listProgress(ownerId: string): Promise<StoredProgress[]>;
  saveMistake(mistake: StoredMistake): Promise<StoredMistake>;
  deleteMistake(ownerId: string, id: string): Promise<void>;
  listMistakes(ownerId: string): Promise<StoredMistake[]>;
  saveReview(review: StoredReview): Promise<StoredReview>;
  listReviews(ownerId: string): Promise<StoredReview[]>;
  saveMock(mock: StoredMock): Promise<StoredMock>;
  getMock(id: string): Promise<StoredMock | null>;
  listMocks(ownerId: string): Promise<StoredMock[]>;
  logActivity(activity: StoredActivity): Promise<void>;
  listActivities(ownerId: string, limit?: number): Promise<StoredActivity[]>;
  /** Item 1: persistent XP balance. Lazily backfills from the FULL
   *  historical activity sum (+ legacy discussion fold) on first use,
   *  then applies `delta` atomically ($inc / synchronous Memory). When
   *  `dedupeKey` is given, the award is recorded as an activity with that
   *  id and replays are no-ops returning the current balance. */
  adjustUserXp(userId: string, delta: number, opts?: { dedupeKey?: string; kind?: string; extra?: Record<string, unknown> }): Promise<number>;
  /** Current balance, backfilling+persisting on first read (item 1). */
  getUserXpBalance(userId: string): Promise<number>;
  setUserXpBalance(userId: string, balance: number): Promise<void>;
  /** Uncapped sum of every XP-bearing activity ever logged for the owner. */
  sumXpActivities(ownerId: string): Promise<number>;
  /** Item 4: conditional queued->dispatching claim; only the winner may
   *  dispatch. With `staleBeforeIso`, dispatching/running rows older than
   *  the cutoff are claimable again (sweeper recovery). */
  claimJob(id: string, staleBeforeIso?: string): Promise<StoredJob | null>;
  findJobByIdempotency(ownerId: string, key: string): Promise<StoredJob | null>;
  /** Active legacy jobs untouched since `cutoffIso`, oldest first (sweeper). */
  listStaleJobs(cutoffIso: string, limit?: number): Promise<StoredJob[]>;
  /** Item 1: atomic blitz claim (findOneAndUpdate $setOnInsert pattern). */
  recordBlitz(blitz: StoredBlitz): Promise<{ blitz: StoredBlitz; created: boolean }>;
  /** Item 5: atomic chat append ($push+$slice) instead of whole-doc replace. */
  appendChatMessage(sessionId: string, ownerId: string, message: StoredChatMessage, meta?: { title?: string; mode?: string; updatedAt?: string }): Promise<StoredChatSession | null>;
  /** Item 5: field-level chat session patch ($set), never whole-doc. */
  patchChatSession(ownerId: string, id: string, patch: Partial<StoredChatSession>): Promise<StoredChatSession | null>;
  /** Item 5: DB-backed turn lease (180s TTL). False when a live lock is held. */
  tryAcquireTurn(ownerId: string, sessionId: string, holderId: string): Promise<boolean>;
  releaseTurn(ownerId: string, sessionId: string, holderId: string): Promise<void>;
  /** Renew a held turn lease (180s TTL, H8): true only while this holder still owns it. */
  renewTurnLease(ownerId: string, sessionId: string, holderId: string): Promise<boolean>;
  saveChatSession(session: StoredChatSession): Promise<StoredChatSession>;
  getChatSession(ownerId: string, id: string): Promise<StoredChatSession | null>;
  listChatSessions(ownerId: string, limit?: number): Promise<StoredChatSession[]>;
  deleteChatSession(ownerId: string, id: string): Promise<void>;
  saveChatAttachment(attachment: StoredChatAttachment): Promise<StoredChatAttachment>;
  getChatAttachment(ownerId: string, id: string): Promise<StoredChatAttachment | null>;
  deleteChatAttachment(ownerId: string, id: string): Promise<void>;
  /** Lazily deletes expired staged attachments; resolves to the live count left for the owner. */
  pruneChatAttachments(ownerId: string, now?: string | Date | number): Promise<number>;
  getLearnerProfile(ownerId: string, goal: string): Promise<StoredLearnerProfile | null>;
  saveLearnerProfile(profile: StoredLearnerProfile): Promise<StoredLearnerProfile>;
  savePendingChatAction(action: StoredPendingChatAction): Promise<StoredPendingChatAction>;
  getPendingChatAction(ownerId: string, id: string): Promise<StoredPendingChatAction | null>;
  /** Atomically claim a pending action exactly once; null when missing/owned elsewhere/already consumed. */
  consumePendingChatAction(ownerId: string, id: string, at: string): Promise<StoredPendingChatAction | null>;
  getReaderCache(key: string): Promise<StoredReaderCacheEntry | null>;
  saveReaderCache(entry: StoredReaderCacheEntry): Promise<StoredReaderCacheEntry>;
  getReadingState(ownerId: string, url: string): Promise<StoredReadingState | null>;
  saveReadingState(state: StoredReadingState): Promise<StoredReadingState>;
  // The Agora (Sprint 3)
  saveAgoraFlaw(flaw: StoredAgoraFlaw): Promise<StoredAgoraFlaw>;
  getAgoraFlaw(id: string): Promise<StoredAgoraFlaw | null>;
  listAgoraFlaws(goal?: string, limit?: number): Promise<StoredAgoraFlaw[]>;
  recordFlawAttempt(attempt: StoredFlawAttempt): Promise<{ attempt: StoredFlawAttempt; created: boolean }>;
  getFlawAttempt(flawId: string, userId: string): Promise<StoredFlawAttempt | null>;
  flawStats(flawId: string): Promise<{ attempts: number; correct: number }>;
  /** Item 9: one-query batch stats for a list of flaws. */
  flawStatsBatch(flawIds: string[]): Promise<Map<string, { attempts: number; correct: number }>>;
  saveBlitz(blitz: StoredBlitz): Promise<StoredBlitz>;
  getBlitz(ownerId: string, goal: string, date: string): Promise<StoredBlitz | null>;
  listBlitzes(goal: string, date: string): Promise<StoredBlitz[]>;
  saveAnnotation(annotation: StoredAnnotation): Promise<StoredAnnotation>;
  listAnnotations(anchorType: string, anchorId: string, prefix?: boolean): Promise<StoredAnnotation[]>;
  deleteAnnotation(ownerId: string, id: string): Promise<void>;
  saveDuelRun(run: StoredDuelRun): Promise<StoredDuelRun>;
  getDuelRun(id: string): Promise<StoredDuelRun | null>;
  saveDuel(duel: StoredDuel): Promise<StoredDuel>;
  getDuel(id: string): Promise<StoredDuel | null>;
  listDuels(limit?: number): Promise<StoredDuel[]>;
  saveDuelTest(test: StoredDuelTest): Promise<StoredDuelTest>;
  duelTestByUser(duelId: string, userId: string): Promise<StoredDuelTest | null>;
  bumpDuelVerified(id: string): Promise<void>;
  saveSharedKit(kit: StoredSharedKit): Promise<StoredSharedKit>;
  getSharedKitBySlug(slug: string): Promise<StoredSharedKit | null>;
  listSharedKits(limit?: number): Promise<StoredSharedKit[]>;
  bumpKitForks(id: string): Promise<void>;
  saveAgoraPost(post: StoredAgoraPost): Promise<StoredAgoraPost>;
  getAgoraPost(id: string): Promise<StoredAgoraPost | null>;
  listAgoraPosts(goal?: string, limit?: number): Promise<StoredAgoraPost[]>;
  addAgoraComment(postId: string, comment: StoredAgoraComment): Promise<StoredAgoraPost | null>;
  setAgoraBestReply(postId: string, commentId: string): Promise<StoredAgoraPost | null>;
  saveFlawComment(comment: StoredFlawComment): Promise<StoredFlawComment>;
  listFlawComments(flawId: string): Promise<StoredFlawComment[]>;
  publish(jobId: string, event: unknown): Promise<void>;
  subscribe(jobId: string, handler: (event: any) => void): Promise<() => Promise<void>>;
  // Privacy lifecycle (audit M5): bulk wipe + account deletion + export lists.
  /** Delete every owner-keyed legacy/Agora/chat row (incl. all login sessions). Keeps the users row; callers bump tokenVersion to revoke bearers. Returns per-collection deleted counts. */
  wipeOwnerData(ownerId: string): Promise<Record<string, number>>;
  /** Delete the users row itself (full account deletion; call after wipeOwnerData). */
  deleteUser(id: string): Promise<boolean>;
  listNotes(ownerId: string): Promise<StoredNote[]>;
  listReadingStates(ownerId: string): Promise<StoredReadingState[]>;
  listLearnerProfiles(ownerId: string): Promise<StoredLearnerProfile[]>;
}

function channel(jobId: string) { return `eduswarm:job:${jobId}`; }

class MemoryStore implements Store {
  private users = new Map<string, StoredUser>();
  private jobs = new Map<string, StoredJob>();
  private sessions = new Map<string, Session>();
  private contents = new Map<string, StoredContent>();
  private editions = new Map<string, StoredEdition>();
  private editionPointers = new Map<string, string>(); // `${ownerId}:${topicId}` -> edition id
  private notes = new Map<string, StoredNote>();
  private progress = new Map<string, StoredProgress>();
  private discussions = new Map<string, LegacyDiscussion>(); // legacy rows only: XP fold + privacy wipe (write path deleted, item 14)
  private mistakes = new Map<string, StoredMistake>();

  private reviews = new Map<string, StoredReview>();
  private mocks = new Map<string, StoredMock>();
  private activities: StoredActivity[] = [];
  private chatSessions = new Map<string, StoredChatSession>();
  private chatAttachments = new Map<string, StoredChatAttachment>();
  private learnerProfiles = new Map<string, StoredLearnerProfile>();
  private pendingActions = new Map<string, StoredPendingChatAction>();
  private readerCache = new Map<string, StoredReaderCacheEntry>();
  private readingStates = new Map<string, StoredReadingState>();
  private agoraFlaws = new Map<string, StoredAgoraFlaw>();
  private flawAttempts = new Map<string, StoredFlawAttempt>();
  private blitzes = new Map<string, StoredBlitz>();
  private annotations = new Map<string, StoredAnnotation>();
  private duels = new Map<string, StoredDuel>();
  private duelTests = new Map<string, StoredDuelTest>();
  private duelRuns = new Map<string, StoredDuelRun>();
  private sharedKits = new Map<string, StoredSharedKit>();
  private agoraPosts = new Map<string, StoredAgoraPost>();
  private flawComments = new Map<string, StoredFlawComment>();
  private listeners = new Map<string, Set<(event: any) => void>>();

  async connect() {
    // C2 pre-dedupe (Memory parity with the Mongo connect path): pre-seeded
    // duplicate rows collapse BEFORE any unique-index semantics apply.
    {
      const byKey = new Map<string, StoredJob>();
      for (const job of [...this.jobs.values()]) {
        if (!job.idempotencyKey || !job.ownerId) continue;
        const k = `${job.ownerId}:${job.idempotencyKey}`;
        const cur = byKey.get(k);
        if (!cur || String(job.createdAt || '') < String(cur.createdAt || '')) byKey.set(k, job);
      }
      const keepIds = new Set([...byKey.values()].map((j) => j.id));
      for (const [id, job] of [...this.jobs.entries()]) {
        if (job.idempotencyKey && job.ownerId && !keepIds.has(id)) this.jobs.delete(id);
      }
    }
    {
      const byKey = new Map<string, StoredContent>();
      for (const row of [...this.contents.values()]) {
        const k = `${row.ownerId}:${row.topicId}`;
        const cur = byKey.get(k);
        if (!cur || String(row.updatedAt || row.savedAt || '') > String(cur.updatedAt || cur.savedAt || '')) byKey.set(k, row);
      }
      this.contents = new Map([...byKey.values()].map((row) => [`${row.ownerId}:${row.topicId}`, row]));
    }
  }
  async close() {}
  getDatabase() { return null; }
  breakerPersistenceClient() { return null; }
  async getUser(id: string) { return this.users.get(id) || null; }
  async listUsers(limit = 1000) { return [...this.users.values()].slice(0, Math.max(1, Math.min(limit, 5000))); }
  async upsertUser(user: StoredUser) { this.users.set(user.id, user); return user; }
  async getUserByProvider(provider: string, subject: string) {
    return [...this.users.values()].find((u) => u.provider === provider && u.providerSubject === subject) || null;
  }
  async getJob(id: string) { return this.jobs.get(id) || null; }
  async saveJob(job: StoredJob) {
    if (job.idempotencyKey && job.ownerId) {
      const clash = [...this.jobs.values()].find((j) => j.id !== job.id && j.ownerId === job.ownerId && j.idempotencyKey === job.idempotencyKey);
      if (clash) {
        const err: any = new Error('duplicate idempotencyKey');
        err.code = 11000;
        throw err;
      }
    }
    this.jobs.set(job.id, job); return job;
  }
  async updateJob(id: string, patch: Partial<StoredJob>, expected?: { status?: string; dispatchAttempts?: number }) {
    const current = this.jobs.get(id);
    if (!current) return null;
    if (expected?.status !== undefined && current.status !== expected.status) return null;
    if (expected?.dispatchAttempts !== undefined && Number(current.dispatchAttempts || 0) !== expected.dispatchAttempts) return null;
    const next = { ...current, ...patch };
    this.jobs.set(id, next);
    return next;
  }
  async createSession(s: Session) { this.sessions.set(s.id, s); }
  async getSession(id: string) {
    const s = this.sessions.get(id);
    if (!s || s.expiresAt <= new Date()) { this.sessions.delete(id); return null; }
    return s;
  }
  async consumeSession(id: string) {
    const session = this.sessions.get(id) || null;
    this.sessions.delete(id);
    return session;
  }
  async deleteSession(id: string) { this.sessions.delete(id); }
  async saveContent(c: StoredContent) { this.contents.set(`${c.ownerId}:${c.topicId}`, c); return c; }
  async getContent(o: string, t: string) { return this.contents.get(`${o}:${t}`) || null; }
  async listContent(o: string) { return [...this.contents.values()].filter((c) => c.ownerId === o); }
  async listContentSummaries(o: string) {
    return [...this.contents.values()].filter((c) => c.ownerId === o)
      .map((c) => ({ id: c.id, ownerId: c.ownerId, topicId: c.topicId, updatedAt: c.updatedAt, savedAt: c.savedAt }));
  }
  async saveEdition(e: StoredEdition) {
    // Immutable append, owner-scoped (the authored baseline id is the same
    // string for every learner, so the map key must carry the owner).
    const key = `${e.ownerId}:${e.id}`;
    const existing = this.editions.get(key);
    if (existing) return cloneStamp(existing);
    const sameVersion = [...this.editions.values()].find((row) => row.ownerId === e.ownerId && row.topicId === e.topicId && row.version === e.version);
    if (sameVersion) return cloneStamp(sameVersion);
    this.editions.set(key, cloneStamp(e));
    return cloneStamp(e);
  }
  async getEdition(o: string, id: string) {
    const row = this.editions.get(`${o}:${id}`);
    return row ? cloneStamp(row) : null;
  }
  async listEditions(o: string, t: string) {
    return [...this.editions.values()]
      .filter((e) => e.ownerId === o && e.topicId === t)
      .sort((a, b) => b.version - a.version)
      .map((e) => cloneStamp(e));
  }
  async getActiveEdition(o: string, t: string) {
    const id = this.editionPointers.get(`${o}:${t}`);
    return id ? this.getEdition(o, id) : null;
  }
  async activateEdition(o: string, t: string, id: string) {
    const target = this.editions.get(`${o}:${id}`);
    if (!target || target.topicId !== t) return null;
    this.editionPointers.set(`${o}:${t}`, id);
    return cloneStamp(target);
  }
  async saveNote(n: StoredNote) { this.notes.set(`${n.ownerId}:${n.topicId}`, n); return n; }
  async getNote(o: string, t: string) { return this.notes.get(`${o}:${t}`) || null; }
  async saveProgress(p: StoredProgress) {
    // Clone on write+read (item 5/D1): callers must not mutate stored rows
    // by live reference — chat sessions and progress docs only, scoped so
    // identity-dependent legacy code elsewhere is unaffected.
    this.progress.set(`${p.ownerId}:${p.topicId}`, cloneStamp(p)); return cloneStamp(p);
  }
  async getProgress(o: string, t: string) { const row = this.progress.get(`${o}:${t}`); return row ? cloneStamp(row) : null; }
  async listProgress(o: string) { return [...this.progress.values()].filter((p) => p.ownerId === o).map((row) => cloneStamp(row)); }
  async saveMistake(m: StoredMistake) { this.mistakes.set(`${m.ownerId}:${m.id}`, m); return m; }
  async deleteMistake(o: string, id: string) { this.mistakes.delete(`${o}:${id}`); }
  async listMistakes(o: string) {
    return [...this.mistakes.values()].filter((m) => m.ownerId === o)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }
  async saveReview(r: StoredReview) { this.reviews.set(`${r.ownerId}:${r.cardKey}`, r); return r; }
  async listReviews(o: string) { return [...this.reviews.values()].filter((r) => r.ownerId === o); }
  async saveMock(m: StoredMock) { this.mocks.set(m.id, m); return m; }
  async getMock(id: string) { return this.mocks.get(id) || null; }
  async listMocks(o: string) {
    return [...this.mocks.values()].filter((m) => m.ownerId === o).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }
  async logActivity(a: StoredActivity) {
    this.activities.push(a);
    this.boundActivities(a.ownerId);
  }
  /** Retention bound (item 1): at most 5000 activities per owner in Memory;
   *  XP balance lives on the user row, so trimming history never shrinks it. */
  private boundActivities(ownerId: string, cap = 5000) {
    let owned = 0;
    for (const a of this.activities) if (a.ownerId === ownerId) owned += 1;
    let excess = owned - cap;
    if (excess <= 0) return;
    this.activities = this.activities.filter((a) => {
      if (a.ownerId !== ownerId) return true;
      if (excess > 0) { excess -= 1; return false; }
      return true;
    });
  }
  async listActivities(o: string, limit = 500) {
    // Newest-first (Mongo parity, item 6): sort copy, tie-break by insertion.
    return this.activities
      .map((a, i) => ({ a, i }))
      .filter(({ a }) => a.ownerId === o)
      .sort((x, y) => String(y.a.createdAt).localeCompare(String(x.a.createdAt)) || y.i - x.i)
      .slice(0, limit)
      .map(({ a }) => a);
  }
  private legacyDiscussionXp(userId: string): number {
    let votes = 0;
    for (const post of this.discussions.values()) {
      if (post.authorId !== userId) continue;
      votes += (post.upvoterIds?.length || 0) + (post.seededVotes || 0);
    }
    return votes * 2;
  }
  private xpBackfill(userId: string): number {
    let base = this.legacyDiscussionXp(userId);
    for (const a of this.activities) {
      if (a.ownerId === userId && Number.isFinite(Number(a.xp))) base += Number(a.xp);
    }
    // H5: the stored balance is clamped ≥0 also on the backfill path.
    return Math.max(0, Math.round(base));
  }
  private xpDedupeKeys = new Map<string, Set<string>>();
  /** Balance application step (H5 fault-injection seam): activity row is
   *  already inserted when this runs, so a throw here triggers compensation. */
  private applyXpDelta(user: StoredUser, amount: number): number {
    return Math.max(0, Math.round(Number(user.xpBalance || 0) + amount));
  }
  async adjustUserXp(userId: string, delta: number, opts: { dedupeKey?: string; kind?: string; extra?: Record<string, unknown> } = {}): Promise<number> {
    const user = this.users.get(userId);
    if (!user) return 0;
    if (user.xpBalance === undefined) user.xpBalance = this.xpBackfill(userId);
    // Dedupe keys live OUTSIDE the activity list (item 1): retention trims
    // old activity rows, and a replay must still be a no-op afterwards.
    const seen = this.xpDedupeKeys.get(userId);
    if (opts.dedupeKey && (seen?.has(opts.dedupeKey) || this.activities.some((a) => a.ownerId === userId && a.id === opts.dedupeKey))) {
      return user.xpBalance;
    }
    if (opts.dedupeKey) {
      const set = seen || new Set<string>();
      set.add(opts.dedupeKey);
      this.xpDedupeKeys.set(userId, set);
    }
    const activity: StoredActivity = {
      id: opts.dedupeKey || randomUUID(), ownerId: userId, kind: opts.kind || 'xp',
      date: new Date().toISOString().slice(0, 10), createdAt: new Date().toISOString(),
      xp: Math.round(Number(delta) || 0), ...(opts.extra || {}),
    };
    this.activities.push(activity);
    try {
      user.xpBalance = this.applyXpDelta(user, Math.round(Number(delta) || 0));
    } catch (error) {
      // H5 compensation (Memory mirror of the Mongo path): the balance did
      // not move, so the activity row must not survive either — otherwise
      // sumXpActivities/backfill would resurrect the phantom award. The
      // dedupe key is released so a retry can award for real.
      this.activities = this.activities.filter((a) => a !== activity);
      if (opts.dedupeKey) this.xpDedupeKeys.get(userId)?.delete(opts.dedupeKey);
      console.error({ kind: 'xp_adjust_failed', ownerId: userId, delta: Math.round(Number(delta) || 0), dedupeKey: opts.dedupeKey || null, compensated: true, error: String((error as Error)?.message || error).slice(0, 300) });
      throw error;
    }
    this.boundActivities(userId);
    return user.xpBalance;
  }
  async getUserXpBalance(userId: string): Promise<number> {
    const user = this.users.get(userId);
    if (!user) return 0;
    if (user.xpBalance === undefined) user.xpBalance = this.xpBackfill(userId);
    // H5: clamp a legacy negative stored balance in place (both impls).
    if (user.xpBalance < 0) user.xpBalance = 0;
    return user.xpBalance;
  }
  async setUserXpBalance(userId: string, balance: number): Promise<void> {
    const user = this.users.get(userId);
    if (user) user.xpBalance = Math.max(0, Math.round(Number(balance) || 0));
  }
  async sumXpActivities(ownerId: string): Promise<number> {
    let total = 0;
    for (const a of this.activities) if (a.ownerId === ownerId && Number.isFinite(Number(a.xp))) total += Number(a.xp);
    return total;
  }
  async claimJob(id: string, staleBeforeIso?: string) {
    const job = this.jobs.get(id);
    if (!job) return Promise.resolve(null);
    const stale = staleBeforeIso !== undefined && String(job.updatedAt || '') < staleBeforeIso;
    const claimable = job.status === 'queued'
      || ((job.status === 'dispatching' || job.status === 'running') && stale);
    if (!claimable) return Promise.resolve(null);
    const next = {
      ...job, status: 'dispatching', dispatchAttempts: (Number(job.dispatchAttempts) || 0) + 1,
      claimedAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    this.jobs.set(id, next);
    return next;
  }
  async findJobByIdempotency(ownerId: string, key: string) {
    return [...this.jobs.values()].find((j) => j.ownerId === ownerId && j.idempotencyKey === key) || null;
  }
  async listStaleJobs(cutoffIso: string, limit = 10) {
    return [...this.jobs.values()]
      .filter((j) => ['queued', 'running', 'dispatching'].includes(String(j.status)) && String(j.updatedAt || j.createdAt || '') <= cutoffIso)
      .sort((a, b) => String(a.updatedAt).localeCompare(String(b.updatedAt)))
      .slice(0, limit);
  }
  async recordBlitz(b: StoredBlitz) {
    const key = `${b.ownerId}:${b.goal}:${b.date}`;
    const existing = this.blitzes.get(key);
    if (existing) return { blitz: existing, created: false };
    this.blitzes.set(key, b);
    return { blitz: b, created: true };
  }
  async saveChatSession(session: StoredChatSession) {
    // Clone at both boundaries (item 5/D1): the live-reference bug let a
    // caller mutate the stored doc without saving (or lose a concurrent
    // writer's append). Turns now persist via appendChatMessage/patch.
    const stored = cloneStamp(session);
    this.chatSessions.set(`${session.ownerId}:${session.id}`, stored);
    return cloneStamp(stored);
  }
  async getChatSession(ownerId: string, id: string) {
    const found = this.chatSessions.get(`${ownerId}:${id}`);
    return found ? cloneStamp(found) : null;
  }
  async appendChatMessage(sessionId: string, ownerId: string, message: StoredChatMessage, meta: { title?: string; mode?: string; updatedAt?: string } = {}) {
    const key = `${ownerId}:${sessionId}`;
    const session = this.chatSessions.get(key);
    if (!session) return null;
    const next: StoredChatSession = {
      ...session,
      messages: [...(session.messages || []), cloneStamp(message)].slice(-300),
      ...(meta.title !== undefined ? { title: meta.title } : {}),
      ...(meta.mode !== undefined ? { mode: meta.mode } : {}),
      updatedAt: meta.updatedAt || new Date().toISOString(),
    };
    this.chatSessions.set(key, next);
    return cloneStamp(next);
  }
  async patchChatSession(ownerId: string, id: string, patch: Partial<StoredChatSession>) {
    const key = `${ownerId}:${id}`;
    const session = this.chatSessions.get(key);
    if (!session) return null;
    const next: StoredChatSession = { ...session, ...cloneStamp(patch), id: session.id, ownerId: session.ownerId, updatedAt: patch.updatedAt || new Date().toISOString() };
    this.chatSessions.set(key, next);
    return cloneStamp(next);
  }
  async tryAcquireTurn(ownerId: string, sessionId: string, holderId: string): Promise<boolean> {
    const session = this.chatSessions.get(`${ownerId}:${sessionId}`);
    if (!session) return false;
    const lock = session.turnLock;
    if (lock && new Date(lock.expiresAt).getTime() > Date.now()) return false;
    session.turnLock = { holder: holderId, expiresAt: new Date(Date.now() + 180_000).toISOString() };
    return true;
  }
  async releaseTurn(ownerId: string, sessionId: string, holderId: string): Promise<void> {
    const session = this.chatSessions.get(`${ownerId}:${sessionId}`);
    if (session?.turnLock?.holder === holderId) session.turnLock = null;
  }
  async renewTurnLease(ownerId: string, sessionId: string, holderId: string): Promise<boolean> {
    const session = this.chatSessions.get(`${ownerId}:${sessionId}`);
    if (!session?.turnLock || session.turnLock.holder !== holderId) return false;
    if (!(new Date(session.turnLock.expiresAt).getTime() > Date.now())) return false;
    session.turnLock = { holder: holderId, expiresAt: new Date(Date.now() + 180_000).toISOString() };
    return true;
  }
  async listChatSessions(ownerId: string, limit = 30) {
    // Match the Mongo contract: list rows carry messageCount/preview, never messages.
    return [...this.chatSessions.values()].map((session) => cloneStamp(session))
      .filter((session) => session.ownerId === ownerId)
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || String(b.updatedAt).localeCompare(String(a.updatedAt)))
      .slice(0, limit)
      .map((session) => {
        const last = session.messages.at(-1);
        return {
          ...session,
          messages: [] as StoredChatMessage[],
          messageCount: session.messages.length,
          preview: last ? String(last.content).replace(/\s+/g, ' ').slice(0, 140) : '',
        };
      });
  }
  async deleteChatSession(ownerId: string, id: string) {
    const session = this.chatSessions.get(`${ownerId}:${id}`);
    this.chatSessions.delete(`${ownerId}:${id}`);
    if (!session) return;
    // M8: attachment rows referenced by this session's messages die with it
    // (consumed refs would otherwise linger until their 30d TTL).
    for (const message of session.messages || []) {
      for (const att of message.attachments || []) {
        const refId = (att as any).attachmentId || (att as any).id;
        if (refId) this.chatAttachments.delete(`${ownerId}:${refId}`);
      }
    }
  }
  async saveChatAttachment(attachment: StoredChatAttachment) {
    this.chatAttachments.set(`${attachment.ownerId}:${attachment.id}`, attachment);
    return attachment;
  }
  async getChatAttachment(ownerId: string, id: string) {
    return this.chatAttachments.get(`${ownerId}:${id}`) || null;
  }
  async deleteChatAttachment(ownerId: string, id: string) {
    this.chatAttachments.delete(`${ownerId}:${id}`);
  }
  async pruneChatAttachments(ownerId: string, now: string | Date | number = new Date()) {
    const cutoff = now instanceof Date ? now.getTime() : typeof now === 'number' ? now : new Date(now).getTime();
    let live = 0;
    for (const [key, attachment] of this.chatAttachments) {
      if (attachment.ownerId !== ownerId) continue;
      // Consumed rows (item 6) are the payload store behind message refs:
      // never pruned by the staging sweep and never counted as staged.
      if (attachment.consumedAt) continue;
      const expires = new Date(attachment.expiresAt).getTime();
      if (Number.isFinite(expires) && expires <= cutoff) this.chatAttachments.delete(key);
      else live += 1;
    }
    return live;
  }
  async getLearnerProfile(ownerId: string, goal: string) { return this.learnerProfiles.get(`${ownerId}:${goal}`) || null; }
  async saveLearnerProfile(p: StoredLearnerProfile) { this.learnerProfiles.set(`${p.ownerId}:${p.goal}`, p); return p; }
  async savePendingChatAction(a: StoredPendingChatAction) {
    // Bound memory: expired proposals are dead weight (confirm already 410s them).
    const cutoff = Date.now();
    for (const [key, entry] of this.pendingActions) {
      if (new Date(entry.expiresAt).getTime() <= cutoff) this.pendingActions.delete(key);
    }
    this.pendingActions.set(`${a.ownerId}:${a.id}`, a); return a;
  }
  async getPendingChatAction(ownerId: string, id: string) { return this.pendingActions.get(`${ownerId}:${id}`) || null; }
  async consumePendingChatAction(ownerId: string, id: string, at: string) {
    const key = `${ownerId}:${id}`;
    const action = this.pendingActions.get(key);
    if (!action || action.consumedAt) return null;
    const consumed = { ...action, consumedAt: at };
    this.pendingActions.set(key, consumed);
    return consumed;
  }
  async getReaderCache(key: string) {
    const entry = this.readerCache.get(key);
    if (!entry) return null;
    if (new Date(entry.expiresAt).getTime() <= Date.now()) { this.readerCache.delete(key); return null; }
    return entry;
  }
  async saveReaderCache(entry: StoredReaderCacheEntry) {
    const cutoff = Date.now();
    for (const [key, existing] of this.readerCache) {
      if (new Date(existing.expiresAt).getTime() <= cutoff) this.readerCache.delete(key);
    }
    this.readerCache.set(entry.key, entry); return entry;
  }
  async getReadingState(ownerId: string, url: string) { return this.readingStates.get(`${ownerId}:${url}`) || null; }
  async saveReadingState(s: StoredReadingState) { this.readingStates.set(`${s.ownerId}:${s.url}`, s); return s; }
  async saveAgoraFlaw(f: StoredAgoraFlaw) { this.agoraFlaws.set(f.id, f); return f; }
  async getAgoraFlaw(id: string) { return this.agoraFlaws.get(id) || null; }
  async listAgoraFlaws(goal?: string, limit = 30) {
    return [...this.agoraFlaws.values()]
      .filter((f) => !goal || f.goal === goal)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .slice(0, Math.min(Math.max(limit, 1), 100));
  }
  async recordFlawAttempt(a: StoredFlawAttempt) {
    const key = `${a.flawId}:${a.userId}`;
    const existing = this.flawAttempts.get(key);
    if (existing) return { attempt: existing, created: false };
    this.flawAttempts.set(key, a);
    return { attempt: a, created: true };
  }
  async getFlawAttempt(flawId: string, userId: string) { return this.flawAttempts.get(`${flawId}:${userId}`) || null; }
  async flawStats(flawId: string) {
    const rows = [...this.flawAttempts.values()].filter((a) => a.flawId === flawId);
    return { attempts: rows.length, correct: rows.filter((a) => a.correct).length };
  }
  async flawStatsBatch(flawIds: string[]) {
    const out = new Map<string, { attempts: number; correct: number }>();
    for (const id of flawIds) out.set(id, { attempts: 0, correct: 0 });
    for (const a of this.flawAttempts.values()) {
      const row = out.get(a.flawId);
      if (!row) continue;
      row.attempts += 1;
      if (a.correct) row.correct += 1;
    }
    return out;
  }
  async saveBlitz(b: StoredBlitz) { this.blitzes.set(`${b.ownerId}:${b.goal}:${b.date}`, b); return b; }
  async getBlitz(ownerId: string, goal: string, date: string) { return this.blitzes.get(`${ownerId}:${goal}:${date}`) || null; }
  async listBlitzes(goal: string, date: string) {
    return [...this.blitzes.values()].filter((b) => b.goal === goal && b.date === date);
  }
  async saveAnnotation(a: StoredAnnotation) { this.annotations.set(a.id, a); return a; }
  async listAnnotations(anchorType: string, anchorId: string, prefix = false) {
    return [...this.annotations.values()]
      .filter((a) => a.anchorType === anchorType && (prefix ? a.anchorId === anchorId || a.anchorId.startsWith(`${anchorId}#`) : a.anchorId === anchorId))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }
  async deleteAnnotation(ownerId: string, id: string) {
    const found = this.annotations.get(id);
    if (found?.ownerId === ownerId) this.annotations.delete(id);
  }
  async saveDuelRun(r: StoredDuelRun) {
    // Lazy sweep keeps MemoryStore parity with Mongo's TTL monitor without
    // a background timer in tests.
    const nowMs = Date.now();
    for (const [key, entry] of this.duelRuns) {
      if (new Date(entry.expiresAt).getTime() <= nowMs) this.duelRuns.delete(key);
    }
    this.duelRuns.set(r.id, r);
    return r;
  }
  async getDuelRun(id: string) {
    const row = this.duelRuns.get(id);
    if (!row) return null;
    if (new Date(row.expiresAt).getTime() <= Date.now()) { this.duelRuns.delete(id); return null; }
    return row;
  }
  async saveDuel(d: StoredDuel) { this.duels.set(d.id, d); return d; }
  async getDuel(id: string) { return this.duels.get(id) || null; }
  async listDuels(limit = 30) {
    return [...this.duels.values()]
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .slice(0, Math.min(Math.max(limit, 1), 100));
  }
  async saveDuelTest(t: StoredDuelTest) { this.duelTests.set(t.id, t); return t; }
  async duelTestByUser(duelId: string, userId: string) {
    return [...this.duelTests.values()].find((t) => t.duelId === duelId && t.userId === userId && t.breaks) || null;
  }
  async bumpDuelVerified(id: string) {
    const duel = this.duels.get(id);
    if (duel) this.duels.set(id, { ...duel, verifiedCount: (duel.verifiedCount || 0) + 1 });
  }
  async saveSharedKit(k: StoredSharedKit) { this.sharedKits.set(k.slug, k); return k; }
  async getSharedKitBySlug(slug: string) { return this.sharedKits.get(slug) || null; }
  async listSharedKits(limit = 30) {
    return [...this.sharedKits.values()]
      .sort((a, b) => (b.forkCount || 0) - (a.forkCount || 0) || String(b.createdAt).localeCompare(String(a.createdAt)))
      .slice(0, Math.min(Math.max(limit, 1), 100));
  }
  async bumpKitForks(id: string) {
    // Kits are keyed by slug; callers pass the kit id (item 6 slug-key bug).
    const kit = this.sharedKits.get(id)
      || [...this.sharedKits.values()].find((k) => k.id === id);
    if (kit) this.sharedKits.set(kit.slug, { ...kit, forkCount: (kit.forkCount || 0) + 1 });
  }
  async saveAgoraPost(p: StoredAgoraPost) { this.agoraPosts.set(p.id, p); return p; }
  async getAgoraPost(id: string) { return this.agoraPosts.get(id) || null; }
  async listAgoraPosts(goal?: string, limit = 30) {
    return [...this.agoraPosts.values()]
      .filter((p) => !goal || p.goal === goal)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .slice(0, Math.min(Math.max(limit, 1), 100));
  }
  async addAgoraComment(postId: string, comment: StoredAgoraComment) {
    const post = this.agoraPosts.get(postId);
    if (!post) return null;
    const next = { ...post, comments: [...(post.comments || []), comment], updatedAt: new Date().toISOString() };
    this.agoraPosts.set(postId, next);
    return next;
  }
  async setAgoraBestReply(postId: string, commentId: string) {
    const post = this.agoraPosts.get(postId);
    if (!post || !(post.comments || []).some((c) => c.id === commentId)) return null;
    const next = { ...post, bestCommentId: commentId, updatedAt: new Date().toISOString() };
    this.agoraPosts.set(postId, next);
    return next;
  }
  async saveFlawComment(c: StoredFlawComment) { this.flawComments.set(c.id, c); return c; }
  async listFlawComments(flawId: string) {
    return [...this.flawComments.values()]
      .filter((c) => c.flawId === flawId)
      .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  }
  async publish(id: string, event: unknown) { this.listeners.get(id)?.forEach((h) => h(event)); }
  async subscribe(id: string, h: (event: any) => void) {
    const set = this.listeners.get(id) || new Set();
    set.add(h);
    this.listeners.set(id, set);
    return async () => { set.delete(h); };
  }
  async listNotes(o: string) { return [...this.notes.values()].filter((n) => n.ownerId === o); }
  async listReadingStates(o: string) { return [...this.readingStates.values()].filter((s) => s.ownerId === o); }
  async listLearnerProfiles(o: string) { return [...this.learnerProfiles.values()].filter((p) => p.ownerId === o); }
  async deleteUser(id: string) {
    this.xpDedupeKeys.delete(id);
    return this.users.delete(id);
  }
  async wipeOwnerData(ownerId: string) {
    const counts: Record<string, number> = {};
    const sweep = (key: string, map: Map<string, any>, matches: (value: any) => boolean) => {
      let removed = 0;
      for (const [mapKey, value] of [...map.entries()]) {
        if (matches(value)) { map.delete(mapKey); removed += 1; }
      }
      counts[key] = removed;
    };
    sweep('contents', this.contents, (c) => c.ownerId === ownerId);
    sweep('editions', this.editions, (e) => e.ownerId === ownerId);
    let pointersRemoved = 0;
    for (const key of [...this.editionPointers.keys()]) {
      if (key.startsWith(`${ownerId}:`)) { this.editionPointers.delete(key); pointersRemoved += 1; }
    }
    counts.editionPointers = pointersRemoved;
    sweep('notes', this.notes, (n) => n.ownerId === ownerId);
    sweep('progress', this.progress, (p) => p.ownerId === ownerId);
    sweep('mistakes', this.mistakes, (m) => m.ownerId === ownerId);
    sweep('reviews', this.reviews, (r) => r.ownerId === ownerId);
    sweep('mocks', this.mocks, (m) => m.ownerId === ownerId);
    const activityCount = this.activities.length;
    this.activities = this.activities.filter((a) => a.ownerId !== ownerId);
    counts.activities = activityCount - this.activities.length;
    sweep('learnerProfiles', this.learnerProfiles, (p) => p.ownerId === ownerId);
    sweep('readingStates', this.readingStates, (s) => s.ownerId === ownerId);
    sweep('chatSessions', this.chatSessions, (s) => s.ownerId === ownerId);
    sweep('chatAttachments', this.chatAttachments, (a) => a.ownerId === ownerId);
    sweep('pendingChatActions', this.pendingActions, (a) => a.ownerId === ownerId);
    sweep('sessions', this.sessions, (s) => s.userId === ownerId);
    sweep('jobs', this.jobs, (j) => j.ownerId === ownerId);
    // Discussions: authored rows go; authored comments on others' rows are stripped.
    let discussionComments = 0;
    for (const [id, post] of [...this.discussions.entries()]) {
      if (post.authorId === ownerId) { this.discussions.delete(id); counts.discussions = (counts.discussions || 0) + 1; continue; }
      const kept = (post.comments || []).filter((c) => c.authorId !== ownerId);
      discussionComments += (post.comments?.length || 0) - kept.length;
      if (kept.length !== (post.comments?.length || 0)) this.discussions.set(id, { ...post, comments: kept });
    }
    counts.discussionComments = discussionComments;
    // Agora: authored flaws/duels cascade their attempts/tests/comments.
    const ownedFlawIds = new Set([...this.agoraFlaws.values()].filter((f) => f.authorId === ownerId).map((f) => f.id));
    sweep('agoraFlaws', this.agoraFlaws, (f) => f.authorId === ownerId);
    sweep('flawAttempts', this.flawAttempts, (a) => a.userId === ownerId || ownedFlawIds.has(a.flawId));
    sweep('flawComments', this.flawComments, (c) => c.authorId === ownerId || ownedFlawIds.has(c.flawId));
    sweep('annotations', this.annotations, (a) => a.ownerId === ownerId);
    const ownedDuelIds = new Set([...this.duels.values()].filter((d) => d.ownerId === ownerId).map((d) => d.id));
    sweep('duels', this.duels, (d) => d.ownerId === ownerId);
    sweep('duelTests', this.duelTests, (t) => t.userId === ownerId || ownedDuelIds.has(t.duelId));
    sweep('blitzes', this.blitzes, (b) => b.ownerId === ownerId);
    sweep('sharedKits', this.sharedKits, (k) => k.ownerId === ownerId);
    let agoraPostComments = 0;
    for (const [id, post] of [...this.agoraPosts.entries()]) {
      if (post.ownerId === ownerId) { this.agoraPosts.delete(id); counts.agoraPosts = (counts.agoraPosts || 0) + 1; continue; }
      const kept = (post.comments || []).filter((c) => c.authorId !== ownerId);
      agoraPostComments += (post.comments?.length || 0) - kept.length;
      if (kept.length !== (post.comments?.length || 0)) {
        const next = { ...post, comments: kept };
        if (post.bestCommentId && !kept.some((c) => c.id === post.bestCommentId)) next.bestCommentId = null;
        this.agoraPosts.set(id, next);
      }
    }
    counts.agoraPostComments = agoraPostComments;
    this.xpDedupeKeys.delete(ownerId);
    return counts;
  }
}

class MongoRedisStore implements Store {
  private mongo: MongoClient;
  private database!: ReturnType<MongoClient['db']>;
  private publisher!: RedisClientType;
  // Item 7/P3: ONE shared subscriber with in-process fan-out per channel,
  // replacing a duplicate() client per viewer (each SSE stream previously
  // held its own Redis connection).
  private subscriber: RedisClientType | null = null;
  private subscriberPromise: Promise<RedisClientType> | null = null;
  private channelHandlers = new Map<string, Set<(event: any) => void>>();
  constructor(private mongoUrl: string, private redisUrl: string) { this.mongo = new MongoClient(mongoUrl); }

  async connect() {
    await this.mongo.connect();
    this.database = this.mongo.db();
    // C2 pre-dedupe BEFORE unique indexes: dirty duplicate rows would make
    // createIndex throw and brick boot. Scan is capped; extras are deleted.
    try {
      const jobRows = await this.database.collection<StoredJob>('jobs')
        .find({ idempotencyKey: { $exists: true, $ne: null } }, { projection: { _id: 1, id: 1, ownerId: 1, idempotencyKey: 1, createdAt: 1 } })
        .sort({ createdAt: 1 }).limit(5000).toArray();
      const dupJobs = duplicateJobIds(jobRows as Array<Record<string, any>>);
      if (dupJobs.length) {
        await this.database.collection('jobs').deleteMany({ _id: { $in: dupJobs as any[] } });
        console.error({ kind: 'boot_dedupe', collection: 'jobs', removed: dupJobs.length });
      }
    } catch (error) {
      console.error({ kind: 'boot_dedupe_failed', collection: 'jobs', error: String((error as Error)?.message || error).slice(0, 300) });
    }
    try {
      const contentRows = await this.database.collection<StoredContent>('contents')
        .find({}, { projection: { _id: 1, id: 1, ownerId: 1, topicId: 1, updatedAt: 1, savedAt: 1 } })
        .sort({ updatedAt: -1 }).limit(5000).toArray();
      const dupContents = duplicateContentIds(contentRows as Array<Record<string, any>>);
      if (dupContents.length) {
        await this.database.collection('contents').deleteMany({ _id: { $in: dupContents as any[] } });
        console.error({ kind: 'boot_dedupe', collection: 'contents', removed: dupContents.length });
      }
    } catch (error) {
      console.error({ kind: 'boot_dedupe_failed', collection: 'contents', error: String((error as Error)?.message || error).slice(0, 300) });
    }
    await this.safeIdx('sessions', { expiresAt: 1 }, { expireAfterSeconds: 0 });
    await this.safeIdx('sessions', { id: 1 }, { unique: true });
    await this.safeIdx('users', { id: 1 }, { unique: true });
    await this.safeIdx('jobs', { id: 1 }, { unique: true });
    await this.safeIdx('jobs', { ownerId: 1, idempotencyKey: 1 }, { unique: true, sparse: true });
    await this.safeIdx('jobs', { status: 1, updatedAt: 1 });
    // H5: XP dedupe index is owner-scoped (was global {id:1} — one user's
    // key blocked another's identical key). Drop the legacy global index
    // first (guarded: it may not exist, or may be the scoped one on re-boot
    // under a different name — the scoped name differs, so this is safe).
    await this.database.collection('activities').dropIndex('id_1').catch(() => undefined);
    await this.safeIdx('activities', { ownerId: 1, id: 1 }, { unique: true, sparse: true });
    await this.safeIdx('users', { provider: 1, providerSubject: 1 }, { unique: true, sparse: true });
    await this.safeIdx('contents', { ownerId: 1, topicId: 1 }, { unique: true });
    // Immutable chapter editions + the active pointer (audit P1/P4).
    await this.safeIdx('editions', { ownerId: 1, id: 1 }, { unique: true });
    await this.safeIdx('editions', { ownerId: 1, topicId: 1, version: 1 }, { unique: true });
    await this.safeIdx('edition_pointers', { ownerId: 1, topicId: 1 }, { unique: true });
    await this.safeIdx('notes', { ownerId: 1, topicId: 1 }, { unique: true });
    await this.safeIdx('progress', { ownerId: 1, topicId: 1 }, { unique: true });
    await this.safeIdx('mistakes', { ownerId: 1, createdAt: -1 });
    await this.safeIdx('reviews', { ownerId: 1, cardKey: 1 }, { unique: true });
    await this.safeIdx('reviews', { ownerId: 1, nextDueAt: 1 });
    await this.safeIdx('mocks', { ownerId: 1, createdAt: -1 });
    await this.safeIdx('activities', { ownerId: 1, createdAt: -1 });
    await this.safeIdx('activities', { ownerId: 1, date: 1 });
    // Legacy discussions rows keep NO new indexes (write path deleted, item 14);
    // remaining rows are read only by the XP-balance backfill + privacy wipe.
    await this.safeIdx('chat_sessions', { ownerId: 1, updatedAt: -1 });
    await this.safeIdx('chat_sessions', { ownerId: 1, id: 1 }, { unique: true });
    await this.safeIdx('chat_attachments', { ownerId: 1, expiresAt: 1 });
    // Retention (audit M5/item 6): expiresAt is now written as a BSON Date
    // (toBsonTtlDoc at the Mongo write layer), so the TTL monitor sweeps
    // staged attachments even when no prune-on-read runs; pruneChatAttachments
    // also deletes legacy ISO-string rows.
    await this.safeIdx('chat_attachments', { expiresAt: 1 }, { expireAfterSeconds: 0 });
    await this.safeIdx('learner_profiles', { ownerId: 1, goal: 1 }, { unique: true });
    await this.safeIdx('pending_chat_actions', { expiresAt: 1 }, { expireAfterSeconds: 0 });
    await this.safeIdx('pending_chat_actions', { ownerId: 1, id: 1 }, { unique: true });
    await this.safeIdx('reader_cache', { expiresAt: 1 }, { expireAfterSeconds: 0 });
    await this.safeIdx('reader_cache', { key: 1 }, { unique: true });
    await this.safeIdx('reading_state', { ownerId: 1, url: 1 }, { unique: true });
    await this.safeIdx('agora_flaws', { goal: 1, createdAt: -1 });
    await this.safeIdx('agora_flaws', { id: 1 }, { unique: true });
    await this.safeIdx('agora_flaw_attempts', { flawId: 1, userId: 1 }, { unique: true });
    await this.safeIdx('daily_blitzes', { ownerId: 1, goal: 1, date: 1 }, { unique: true });
    await this.safeIdx('daily_blitzes', { goal: 1, date: 1 });
    await this.safeIdx('annotations', { anchorType: 1, anchorId: 1, createdAt: -1 });
    await this.safeIdx('code_duels', { createdAt: -1 });
    await this.safeIdx('duel_tests', { duelId: 1, userId: 1 });
    // Friendly Duel benchmarks (Phase 2B): 30-day TTL keeps M0 tiny.
    await this.safeIdx('duel_runs', { id: 1 }, { unique: true });
    await this.safeIdx('duel_runs', { expiresAt: 1 }, { expireAfterSeconds: 0 });
    await this.safeIdx('shared_kits', { slug: 1 }, { unique: true });
    await this.safeIdx('agora_posts', { createdAt: -1 });
    await this.safeIdx('agora_posts', { goal: 1, createdAt: -1 });
    await this.safeIdx('agora_flaw_comments', { flawId: 1, createdAt: 1 });
    const redisSocket = {
      reconnectStrategy: (retries: number) => Math.min(retries * 200, 5000),
    };
    const logRedisError = (error: unknown) => {
      console.error({ kind: 'redis_error', error: String((error as Error)?.message || error).slice(0, 300) });
    };
    this.publisher = createClient({ url: this.redisUrl, socket: redisSocket });
    this.publisher.on('error', logRedisError);
    await this.publisher.connect();
    this.subscriber = createClient({ url: this.redisUrl, socket: redisSocket });
    this.subscriber.on('error', logRedisError);
    await this.subscriber.connect();
  }
  async close() {
    try { await this.subscriber?.quit(); } catch { /* already closed */ }
    try { await this.publisher?.quit(); } catch { /* already closed */ }
    await this.mongo.close();
  }
  private async ensureSubscriber(): Promise<RedisClientType> {
    if (this.subscriber && this.subscriber.isReady) return this.subscriber;
    if (!this.subscriberPromise) {
      const client = this.subscriber;
      this.subscriberPromise = (async () => {
        const target = client ?? createClient({
          url: this.redisUrl,
          socket: { reconnectStrategy: (retries: number) => Math.min(retries * 200, 5000) },
        });
        if (!client) target.on('error', (error: unknown) => {
          console.error({ kind: 'redis_error', error: String((error as Error)?.message || error).slice(0, 300) });
        });
        this.subscriber = target as RedisClientType;
        if (!target.isReady && !(target as any).isOpen) await target.connect();
        return this.subscriber;
      })();
    }
    try {
      return await this.subscriberPromise;
    } catch (error) {
      this.subscriberPromise = null;
      throw error;
    }
  }
  getDatabase() { return this.database as unknown; }
  breakerPersistenceClient() {
    if (!this.publisher || !this.publisher.isReady) return null;
    return {
      get: async (key: string) => {
        try { return await this.publisher.get(key); } catch { return null; }
      },
      set: async (key: string, value: string) => {
        try { return await this.publisher.set(key, value); } catch { return null; }
      },
    };
  }
  /** C2: tolerant createIndex — failure logs `index_failed` and boot continues. */
  private async safeIdx(name: string, keys: Record<string, unknown>, options?: Record<string, unknown>): Promise<void> {
    await safeCreateIndex(this.database.collection(name), keys, options, name);
  }
  async getUser(id: string) { return await this.database.collection<StoredUser>('users').findOne({ id }, { projection: { _id: 0 } }); }
  async listUsers(limit = 1000) { return await this.database.collection<StoredUser>('users').find({}, { projection: { _id: 0 } }).limit(Math.max(1, Math.min(limit, 5000))).toArray(); }
  async upsertUser(u: StoredUser) { await this.database.collection<StoredUser>('users').replaceOne({ id: u.id }, u, { upsert: true }); return u; }
  async getUserByProvider(provider: string, providerSubject: string) {
    return await this.database.collection<StoredUser>('users').findOne({ provider, providerSubject }, { projection: { _id: 0 } });
  }
  async getJob(id: string) { return await this.database.collection<StoredJob>('jobs').findOne({ id }, { projection: { _id: 0 } }); }
  async saveJob(j: StoredJob) { await this.database.collection<StoredJob>('jobs').replaceOne({ id: j.id }, j, { upsert: true }); return j; }
  async updateJob(id: string, patch: Partial<StoredJob>, expected?: { status?: string; dispatchAttempts?: number }) {
    const filter: Record<string, unknown> = { id };
    if (expected?.status !== undefined) filter.status = expected.status;
    if (expected?.dispatchAttempts !== undefined) filter.dispatchAttempts = expected.dispatchAttempts;
    return await this.database.collection<StoredJob>('jobs').findOneAndUpdate(filter, { $set: patch }, { returnDocument: 'after', projection: { _id: 0 } }) || null;
  }
  async createSession(s: Session) { await this.database.collection<Session>('sessions').insertOne(s); }
  async getSession(id: string) {
    // Expiry parity with MemoryStore (audit M7-part): an expired session is
    // dead even if the TTL-monitor has not swept it yet; delete lazily.
    const session = await this.database.collection<Session>('sessions').findOne({ id }, { projection: { _id: 0 } });
    if (!session) return null;
    const expiresAt = session.expiresAt ? new Date(session.expiresAt as unknown as string).getTime() : NaN;
    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
      await this.database.collection<Session>('sessions').deleteOne({ id });
      return null;
    }
    return session;
  }
  async consumeSession(id: string) {
    const row = await this.database.collection<Session>('sessions').findOneAndDelete({ id });
    if (!row) return null;
    const { _id, ...session } = row as any;
    return session as Session;
  }
  async deleteSession(id: string) { await this.database.collection<Session>('sessions').deleteOne({ id }); }
  async saveContent(c: StoredContent) { await this.database.collection<StoredContent>('contents').replaceOne({ ownerId: c.ownerId, topicId: c.topicId }, c, { upsert: true }); return c; }
  async getContent(o: string, t: string) { return await this.database.collection<StoredContent>('contents').findOne({ ownerId: o, topicId: t }, { projection: { _id: 0 } }); }
  async listContent(o: string) { return await this.database.collection<StoredContent>('contents').find({ ownerId: o }, { projection: { _id: 0 } }).toArray(); }
  async listContentSummaries(o: string) {
    return await this.database.collection<StoredContent>('contents')
      .find({ ownerId: o }, { projection: { _id: 0, id: 1, ownerId: 1, topicId: 1, updatedAt: 1, savedAt: 1 } }).toArray();
  }
  async saveEdition(e: StoredEdition) {
    try {
      await this.database.collection<StoredEdition>('editions').insertOne(e);
      return e;
    } catch (error: any) {
      // Immutable append: a duplicate id/version means a retry or a peer won
      // the race. Return the stored row, never the attempted overwrite.
      if (error?.code === 11000) {
        const existing = await this.database.collection<StoredEdition>('editions')
          .findOne({ ownerId: e.ownerId, topicId: e.topicId, version: e.version }, { projection: { _id: 0 } });
        if (existing) return existing;
        const byId = await this.getEdition(e.ownerId, e.id);
        if (byId) return byId;
      }
      throw error;
    }
  }
  async getEdition(o: string, id: string) {
    return await this.database.collection<StoredEdition>('editions').findOne({ ownerId: o, id }, { projection: { _id: 0 } });
  }
  async listEditions(o: string, t: string) {
    return await this.database.collection<StoredEdition>('editions')
      .find({ ownerId: o, topicId: t }, { projection: { _id: 0 } }).sort({ version: -1 }).toArray();
  }
  async getActiveEdition(o: string, t: string) {
    const pointer = await this.database.collection<StoredEditionPointer>('edition_pointers')
      .findOne({ ownerId: o, topicId: t }, { projection: { _id: 0 } });
    return pointer ? this.getEdition(o, pointer.editionId) : null;
  }
  async activateEdition(o: string, t: string, id: string) {
    const target = await this.getEdition(o, id);
    if (!target || target.topicId !== t) return null;
    await this.database.collection<StoredEditionPointer>('edition_pointers').updateOne(
      { ownerId: o, topicId: t },
      { $set: { ownerId: o, topicId: t, editionId: id, updatedAt: new Date().toISOString() } },
      { upsert: true },
    );
    return target;
  }
  async saveNote(n: StoredNote) { await this.database.collection<StoredNote>('notes').replaceOne({ ownerId: n.ownerId, topicId: n.topicId }, n, { upsert: true }); return n; }
  async getNote(o: string, t: string) { return await this.database.collection<StoredNote>('notes').findOne({ ownerId: o, topicId: t }, { projection: { _id: 0 } }); }
  async saveProgress(p: StoredProgress) { await this.database.collection<StoredProgress>('progress').replaceOne({ ownerId: p.ownerId, topicId: p.topicId }, p, { upsert: true }); return p; }
  async getProgress(o: string, t: string) { return await this.database.collection<StoredProgress>('progress').findOne({ ownerId: o, topicId: t }, { projection: { _id: 0 } }); }
  async listProgress(o: string) { return await this.database.collection<StoredProgress>('progress').find({ ownerId: o }, { projection: { _id: 0 } }).toArray(); }
  async saveMistake(m: StoredMistake) { await this.database.collection<StoredMistake>('mistakes').replaceOne({ ownerId: m.ownerId, id: m.id }, m, { upsert: true }); return m; }
  async deleteMistake(o: string, id: string) { await this.database.collection<StoredMistake>('mistakes').deleteOne({ ownerId: o, id }); }
  async listMistakes(o: string) { return await this.database.collection<StoredMistake>('mistakes').find({ ownerId: o }, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray(); }
  async saveReview(r: StoredReview) { await this.database.collection<StoredReview>('reviews').replaceOne({ ownerId: r.ownerId, cardKey: r.cardKey }, r, { upsert: true }); return r; }
  async listReviews(o: string) { return await this.database.collection<StoredReview>('reviews').find({ ownerId: o }, { projection: { _id: 0 } }).sort({ nextDueAt: 1 }).toArray(); }
  async saveMock(m: StoredMock) { await this.database.collection<StoredMock>('mocks').replaceOne({ id: m.id }, m, { upsert: true }); return m; }
  async getMock(id: string) { return await this.database.collection<StoredMock>('mocks').findOne({ id }, { projection: { _id: 0 } }); }
  async listMocks(o: string) { return await this.database.collection<StoredMock>('mocks').find({ ownerId: o }, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray(); }
  async logActivity(a: StoredActivity) { await this.database.collection<StoredActivity>('activities').insertOne(a); }
  async listActivities(o: string, limit = 500) {
    return await this.database.collection<StoredActivity>('activities').find({ ownerId: o }, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(limit).toArray();
  }
  async sumXpActivities(ownerId: string): Promise<number> {
    const rows = await this.database.collection<StoredActivity>('activities').aggregate([
      { $match: { ownerId } },
      { $group: { _id: null, total: { $sum: { $convert: { input: '$xp', to: 'double', onError: 0, onNull: 0 } } } } },
    ]).toArray();
    return Number(rows[0]?.total || 0);
  }
  private async xpBackfillBase(userId: string): Promise<number> {
    let base = await this.sumXpActivities(userId);
    // Legacy discussion fold (item 14): rows predate the deletion; their
    // upvote XP was counted by the old snapshot aggregate (votes * 2).
    const legacy = await this.database.collection<LegacyDiscussion>('discussions')
      .find({ authorId: userId }, { projection: { _id: 0, upvoterIds: 1, seededVotes: 1 } }).toArray();
    for (const post of legacy) base += ((post.upvoterIds?.length || 0) + (post.seededVotes || 0)) * 2;
    return base;
  }
  private async ensureXpBalance(userId: string): Promise<number> {
    const user = await this.getUser(userId);
    if (!user) return 0;
    if (user.xpBalance !== undefined) {
      // H5: clamp a legacy negative stored balance (persisted), both impls.
      const clamped = Math.max(0, Math.round(Number(user.xpBalance) || 0));
      if (clamped !== user.xpBalance) {
        await this.database.collection<StoredUser>('users').updateOne({ id: userId }, { $set: { xpBalance: clamped } });
      }
      return clamped;
    }
    const base = Math.max(0, Math.round(await this.xpBackfillBase(userId)));
    await this.database.collection<StoredUser>('users').updateOne(
      { id: userId, xpBalance: { $exists: false } }, { $set: { xpBalance: base } });
    const fresh = await this.getUser(userId);
    return fresh?.xpBalance ?? base;
  }
  async adjustUserXp(userId: string, delta: number, opts: { dedupeKey?: string; kind?: string; extra?: Record<string, unknown> } = {}): Promise<number> {
    const balance = await this.ensureXpBalance(userId);
    const amount = Math.round(Number(delta) || 0);
    if (opts.dedupeKey) {
      const dup = await this.database.collection<StoredActivity>('activities').findOne({ id: opts.dedupeKey, ownerId: userId });
      if (dup) return balance;
    }
    const stamp = new Date().toISOString();
    const activityId = opts.dedupeKey || randomUUID();
    try {
      await this.database.collection<StoredActivity>('activities').insertOne({
        id: activityId, ownerId: userId, kind: opts.kind || 'xp',
        date: stamp.slice(0, 10), createdAt: stamp, xp: amount, ...(opts.extra || {}),
      } as StoredActivity);
    } catch (error: any) {
      // Unique-id race: another writer already recorded this award.
      if (error?.code === 11000) {
        const fresh = await this.getUser(userId);
        return fresh?.xpBalance ?? balance;
      }
      throw error;
    }
    // H5: the balance carries the negative clamp IN the pipeline ($max) so
    // the stored balance can never go negative, even under concurrent
    // writers. If the increment fails, DELETE the activity row just
    // inserted (compensation) so backfill sums cannot resurrect a phantom
    // award the balance never received, then surface the failure.
    try {
      const updated = await this.database.collection<StoredUser>('users').findOneAndUpdate(
        { id: userId },
        [{ $set: { xpBalance: { $max: [0, { $add: [{ $ifNull: ['$xpBalance', 0] }, amount] }] } } }] as any,
        { returnDocument: 'after', projection: { _id: 0, xpBalance: 1 } });
      if (!updated) throw new Error('xp balance update matched no user row');
      return Math.max(0, Number(updated.xpBalance ?? balance + amount));
    } catch (error) {
      await this.database.collection<StoredActivity>('activities')
        .deleteOne({ id: activityId, ownerId: userId }).catch(() => undefined);
      console.error({ kind: 'xp_adjust_failed', ownerId: userId, delta: amount, dedupeKey: opts.dedupeKey || null, compensated: true, error: String((error as Error)?.message || error).slice(0, 300) });
      throw error;
    }
  }
  async getUserXpBalance(userId: string): Promise<number> { return this.ensureXpBalance(userId); }
  async setUserXpBalance(userId: string, balance: number): Promise<void> {
    await this.database.collection<StoredUser>('users').updateOne({ id: userId }, { $set: { xpBalance: Math.max(0, Math.round(Number(balance) || 0)) } });
  }
  async claimJob(id: string, staleBeforeIso?: string) {
    const nowIso = new Date().toISOString();
    const or: Record<string, unknown>[] = [{ status: 'queued' }];
    if (staleBeforeIso) or.push({ status: { $in: ['dispatching', 'running'] }, updatedAt: { $lt: staleBeforeIso } });
    return await this.database.collection<StoredJob>('jobs').findOneAndUpdate(
      { id, $or: or },
      { $set: { status: 'dispatching', claimedAt: nowIso, updatedAt: nowIso }, $inc: { dispatchAttempts: 1 } },
      { returnDocument: 'after', projection: { _id: 0 } });
  }
  async findJobByIdempotency(ownerId: string, key: string) {
    return await this.database.collection<StoredJob>('jobs').findOne({ ownerId, idempotencyKey: key }, { projection: { _id: 0 } });
  }
  async listStaleJobs(cutoffIso: string, limit = 10) {
    return await this.database.collection<StoredJob>('jobs')
      .find({ status: { $in: ['queued', 'running', 'dispatching'] }, updatedAt: { $lte: cutoffIso } }, { projection: { _id: 0 } })
      .sort({ updatedAt: 1 }).limit(limit).toArray();
  }
  async saveChatSession(session: StoredChatSession) {
    await this.database.collection<StoredChatSession>('chat_sessions').replaceOne({ ownerId: session.ownerId, id: session.id }, session, { upsert: true });
    return session;
  }
  async getChatSession(ownerId: string, id: string) {
    return await this.database.collection<StoredChatSession>('chat_sessions').findOne({ ownerId, id }, { projection: { _id: 0 } });
  }
  async appendChatMessage(sessionId: string, ownerId: string, message: StoredChatMessage, meta: { title?: string; mode?: string; updatedAt?: string } = {}) {
    const set: Record<string, unknown> = { updatedAt: meta.updatedAt || new Date().toISOString() };
    if (meta.title !== undefined) set.title = meta.title;
    if (meta.mode !== undefined) set.mode = meta.mode;
    return await this.database.collection<StoredChatSession>('chat_sessions').findOneAndUpdate(
      { ownerId, id: sessionId },
      { $push: { messages: { $each: [message], $slice: -300 } }, $set: set },
      { returnDocument: 'after', projection: { _id: 0 } });
  }
  async patchChatSession(ownerId: string, id: string, patch: Partial<StoredChatSession>) {
    const { id: _pid, ownerId: _poid, ...fields } = patch as Record<string, unknown>;
    const set: Record<string, unknown> = { ...fields, updatedAt: (patch.updatedAt as string) || new Date().toISOString() };
    return await this.database.collection<StoredChatSession>('chat_sessions').findOneAndUpdate(
      { ownerId, id }, { $set: set },
      { returnDocument: 'after', projection: { _id: 0 } });
  }
  async tryAcquireTurn(ownerId: string, sessionId: string, holderId: string): Promise<boolean> {
    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 180_000).toISOString();
    const doc = await this.database.collection<StoredChatSession>('chat_sessions').findOneAndUpdate(
      {
        ownerId, id: sessionId,
        $or: [
          { turnLock: { $exists: false } },
          { turnLock: null },
          { 'turnLock.expiresAt': { $lt: nowIso } },
        ],
      },
      { $set: { turnLock: { holder: holderId, expiresAt } } },
      { returnDocument: 'after', projection: { _id: 0, id: 1 } });
    return Boolean(doc);
  }
  async releaseTurn(ownerId: string, sessionId: string, holderId: string): Promise<void> {
    await this.database.collection<StoredChatSession>('chat_sessions').updateOne(
      { ownerId, id: sessionId, 'turnLock.holder': holderId }, { $set: { turnLock: null } });
  }
  async renewTurnLease(ownerId: string, sessionId: string, holderId: string): Promise<boolean> {
    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 180_000).toISOString();
    const doc = await this.database.collection<StoredChatSession>('chat_sessions').findOneAndUpdate(
      { ownerId, id: sessionId, 'turnLock.holder': holderId, 'turnLock.expiresAt': { $gt: nowIso } },
      { $set: { 'turnLock.expiresAt': expiresAt } },
      { returnDocument: 'after', projection: { _id: 0, id: 1 } });
    return Boolean(doc);
  }
  async listChatSessions(ownerId: string, limit = 30) {
    // Never project messages out with find(): callers read messageCount/preview,
    // which the aggregation derives server-side. (Projecting messages away and
    // letting callers dereference .length was a production 500.)
    return await this.database.collection<StoredChatSession>('chat_sessions').aggregate([
      { $match: { ownerId } },
      {
        $addFields: {
          messageCount: { $size: { $ifNull: ['$messages', []] } },
          _lastMsg: { $arrayElemAt: [{ $ifNull: ['$messages', []] }, -1] },
        },
      },
      { $addFields: { preview: { $substrCP: [{ $ifNull: ['$_lastMsg.content', ''] }, 0, 140] } } },
      { $project: { _id: 0, messages: 0, _lastMsg: 0 } },
      { $sort: { pinned: -1, updatedAt: -1 } },
      { $limit: limit },
    ]).toArray() as StoredChatSession[];
  }
  async deleteChatSession(ownerId: string, id: string) {
    const session = await this.database.collection<StoredChatSession>('chat_sessions')
      .findOne({ ownerId, id }, { projection: { _id: 0, messages: 1 } });
    await this.database.collection<StoredChatSession>('chat_sessions').deleteOne({ ownerId, id });
    if (!session) return;
    const refIds = [...new Set((session.messages || [])
      .flatMap((m: any) => (m.attachments || []).map((a: any) => a.attachmentId || a.id))
      .filter(Boolean))];
    if (refIds.length) {
      await this.database.collection('chat_attachments').deleteMany({ ownerId, id: { $in: refIds } });
    }
  }
  async saveChatAttachment(attachment: StoredChatAttachment) {
    await this.database.collection('chat_attachments').replaceOne({ ownerId: attachment.ownerId, id: attachment.id }, toBsonTtlDoc(attachment), { upsert: true });
    return attachment;
  }
  async getChatAttachment(ownerId: string, id: string) {
    const row = await this.database.collection<StoredChatAttachment>('chat_attachments').findOne({ ownerId, id }, { projection: { _id: 0 } });
    if (!row) return null;
    const expiresAt = isoField(row.expiresAt as unknown);
    const consumedAt = (row as any).consumedAt === null || (row as any).consumedAt === undefined
      ? ((row as any).consumedAt ?? null) : (isoField((row as any).consumedAt as unknown) || (row as any).consumedAt);
    return { ...row, ...(expiresAt ? { expiresAt } : {}), consumedAt };
  }
  async deleteChatAttachment(ownerId: string, id: string) {
    await this.database.collection<StoredChatAttachment>('chat_attachments').deleteOne({ ownerId, id });
  }
  async pruneChatAttachments(ownerId: string, now: string | Date | number = new Date()) {
    const cutoffIso = now instanceof Date ? now.toISOString() : typeof now === 'number' ? new Date(now).toISOString() : now;
    // BSON-Date rows (new) and legacy ISO-string rows both expire here.
    // Consumed rows (item 6) are message-ref payloads: exempt from the
    // staging sweep (their far-future expiresAt also keeps the TTL index
    // off them) and excluded from the staged live count.
    const unconsumed = { $or: [{ consumedAt: { $exists: false } }, { consumedAt: null }] };
    await this.database.collection('chat_attachments').deleteMany({
      ownerId, $and: [unconsumed, { $or: [{ expiresAt: { $lte: new Date(cutoffIso) } }, { expiresAt: { $lte: cutoffIso } }] }],
    });
    return await this.database.collection<StoredChatAttachment>('chat_attachments').countDocuments({ ownerId, $or: [{ consumedAt: { $exists: false } }, { consumedAt: null }] });
  }
  async getLearnerProfile(ownerId: string, goal: string) {
    return await this.database.collection<StoredLearnerProfile>('learner_profiles').findOne({ ownerId, goal }, { projection: { _id: 0 } });
  }
  async saveLearnerProfile(p: StoredLearnerProfile) {
    await this.database.collection<StoredLearnerProfile>('learner_profiles').replaceOne({ ownerId: p.ownerId, goal: p.goal }, p, { upsert: true });
    return p;
  }
  async savePendingChatAction(a: StoredPendingChatAction) {
    await this.database.collection('pending_chat_actions').replaceOne({ ownerId: a.ownerId, id: a.id }, toBsonTtlDoc(a), { upsert: true });
    return a;
  }
  async getPendingChatAction(ownerId: string, id: string) {
    const row = await this.database.collection<StoredPendingChatAction>('pending_chat_actions').findOne({ ownerId, id }, { projection: { _id: 0 } });
    if (!row) return null;
    const expiresAt = isoField(row.expiresAt as unknown) || row.expiresAt;
    const consumedAt = (row.consumedAt === null || row.consumedAt === undefined)
      ? (row.consumedAt ?? null) : (isoField(row.consumedAt as unknown) || row.consumedAt);
    return { ...row, expiresAt, consumedAt };
  }
  async consumePendingChatAction(ownerId: string, id: string, at: string) {
    const row = await this.database.collection<StoredPendingChatAction>('pending_chat_actions').findOneAndUpdate(
      { ownerId, id, consumedAt: null },
      { $set: { consumedAt: at } },
      { returnDocument: 'after', projection: { _id: 0 } },
    );
    if (!row) return null;
    const expiresAt = isoField(row.expiresAt as unknown) || row.expiresAt;
    const consumedAt = (row.consumedAt === null || row.consumedAt === undefined)
      ? (row.consumedAt ?? null) : (isoField(row.consumedAt as unknown) || row.consumedAt);
    return { ...row, expiresAt, consumedAt };
  }
  async getReaderCache(key: string) {
    // Expiry contract parity (item 6): expired entries read as null and are
    // deleted on read (both impls), instead of leaking stale articles.
    const row = await this.database.collection<StoredReaderCacheEntry>('reader_cache').findOne({ key }, { projection: { _id: 0 } });
    if (!row) return null;
    const expiresAt = isoField(row.expiresAt as unknown);
    if (!expiresAt || new Date(expiresAt).getTime() <= Date.now()) {
      await this.database.collection('reader_cache').deleteOne({ key });
      return null;
    }
    return { ...row, expiresAt };
  }
  async saveReaderCache(entry: StoredReaderCacheEntry) {
    await this.database.collection('reader_cache').replaceOne({ key: entry.key }, toBsonTtlDoc(entry), { upsert: true });
    return entry;
  }
  async getReadingState(ownerId: string, url: string) {
    return await this.database.collection<StoredReadingState>('reading_state').findOne({ ownerId, url }, { projection: { _id: 0 } });
  }
  async saveReadingState(s: StoredReadingState) {
    await this.database.collection<StoredReadingState>('reading_state').replaceOne({ ownerId: s.ownerId, url: s.url }, s, { upsert: true });
    return s;
  }
  async saveAgoraFlaw(f: StoredAgoraFlaw) { await this.database.collection<StoredAgoraFlaw>('agora_flaws').replaceOne({ id: f.id }, f, { upsert: true }); return f; }
  async getAgoraFlaw(id: string) { return await this.database.collection<StoredAgoraFlaw>('agora_flaws').findOne({ id }, { projection: { _id: 0 } }); }
  async listAgoraFlaws(goal?: string, limit = 30) {
    const query: Record<string, unknown> = goal ? { goal } : {};
    return await this.database.collection<StoredAgoraFlaw>('agora_flaws').find(query, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(Math.min(Math.max(limit, 1), 100)).toArray();
  }
  async recordFlawAttempt(a: StoredFlawAttempt) {
    const attempt = await this.database.collection<StoredFlawAttempt>('agora_flaw_attempts').findOneAndUpdate(
      { flawId: a.flawId, userId: a.userId },
      { $setOnInsert: a },
      { upsert: true, returnDocument: 'after', projection: { _id: 0 } },
    );
    const doc = (attempt ?? a) as StoredFlawAttempt;
    return { attempt: doc, created: doc.createdAt === a.createdAt && doc.pickedLine === a.pickedLine };
  }
  async getFlawAttempt(flawId: string, userId: string) {
    return await this.database.collection<StoredFlawAttempt>('agora_flaw_attempts').findOne({ flawId, userId }, { projection: { _id: 0 } });
  }
  async flawStats(flawId: string) {
    const rows = await this.database.collection<StoredFlawAttempt>('agora_flaw_attempts').find({ flawId }).toArray();
    return { attempts: rows.length, correct: rows.filter((r) => r.correct).length };
  }
  async flawStatsBatch(flawIds: string[]) {
    const out = new Map<string, { attempts: number; correct: number }>();
    for (const id of flawIds) out.set(id, { attempts: 0, correct: 0 });
    if (!flawIds.length) return out;
    const rows = await this.database.collection<StoredFlawAttempt>('agora_flaw_attempts').aggregate([
      { $match: { flawId: { $in: flawIds } } },
      { $group: { _id: '$flawId', attempts: { $sum: 1 }, correct: { $sum: { $cond: ['$correct', 1, 0] } } } },
    ]).toArray();
    for (const row of rows as Array<{ _id: string; attempts: number; correct: number }>) {
      out.set(String(row._id), { attempts: Number(row.attempts || 0), correct: Number(row.correct || 0) });
    }
    return out;
  }
  async saveBlitz(b: StoredBlitz) { await this.database.collection<StoredBlitz>('daily_blitzes').replaceOne({ ownerId: b.ownerId, goal: b.goal, date: b.date }, b, { upsert: true }); return b; }
  async recordBlitz(b: StoredBlitz) {
    const doc = await this.database.collection<StoredBlitz>('daily_blitzes').findOneAndUpdate(
      { ownerId: b.ownerId, goal: b.goal, date: b.date },
      { $setOnInsert: b },
      { upsert: true, returnDocument: 'after', projection: { _id: 0 } });
    const winner = (doc || b) as StoredBlitz;
    return { blitz: winner, created: winner.id === b.id };
  }
  async getBlitz(ownerId: string, goal: string, date: string) {
    return await this.database.collection<StoredBlitz>('daily_blitzes').findOne({ ownerId, goal, date }, { projection: { _id: 0 } });
  }
  async listBlitzes(goal: string, date: string) {
    return await this.database.collection<StoredBlitz>('daily_blitzes').find({ goal, date }, { projection: { _id: 0 } }).toArray();
  }
  async saveAnnotation(a: StoredAnnotation) { await this.database.collection<StoredAnnotation>('annotations').replaceOne({ id: a.id }, a, { upsert: true }); return a; }
  async listAnnotations(anchorType: string, anchorId: string, prefix = false) {
    const query: Record<string, unknown> = prefix
      ? { anchorType, $or: [{ anchorId }, { anchorId: { $regex: `^${anchorId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}#` } }] }
      : { anchorType, anchorId };
    return await this.database.collection<StoredAnnotation>('annotations').find(query, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray();
  }
  async deleteAnnotation(ownerId: string, id: string) { await this.database.collection<StoredAnnotation>('annotations').deleteOne({ ownerId, id }); }
  async saveDuelRun(r: StoredDuelRun) { await this.database.collection<StoredDuelRun>('duel_runs').replaceOne({ id: r.id }, r, { upsert: true }); return r; }
  async getDuelRun(id: string) { return await this.database.collection<StoredDuelRun>('duel_runs').findOne({ id }, { projection: { _id: 0 } }); }
  async saveDuel(d: StoredDuel) { await this.database.collection<StoredDuel>('code_duels').replaceOne({ id: d.id }, d, { upsert: true }); return d; }
  async getDuel(id: string) { return await this.database.collection<StoredDuel>('code_duels').findOne({ id }, { projection: { _id: 0 } }); }
  async listDuels(limit = 30) {
    return await this.database.collection<StoredDuel>('code_duels').find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(Math.min(Math.max(limit, 1), 100)).toArray();
  }
  async saveDuelTest(t: StoredDuelTest) { await this.database.collection<StoredDuelTest>('duel_tests').replaceOne({ id: t.id }, t, { upsert: true }); return t; }
  async duelTestByUser(duelId: string, userId: string) {
    return await this.database.collection<StoredDuelTest>('duel_tests').findOne({ duelId, userId, breaks: true }, { projection: { _id: 0 } });
  }
  async bumpDuelVerified(id: string) { await this.database.collection<StoredDuel>('code_duels').updateOne({ id }, { $inc: { verifiedCount: 1 } }); }
  async saveSharedKit(k: StoredSharedKit) { await this.database.collection<StoredSharedKit>('shared_kits').replaceOne({ slug: k.slug }, k, { upsert: true }); return k; }
  async getSharedKitBySlug(slug: string) { return await this.database.collection<StoredSharedKit>('shared_kits').findOne({ slug }, { projection: { _id: 0 } }); }
  async listSharedKits(limit = 30) {
    return await this.database.collection<StoredSharedKit>('shared_kits').find({}, { projection: { _id: 0 } }).sort({ forkCount: -1, createdAt: -1 }).limit(Math.min(Math.max(limit, 1), 100)).toArray();
  }
  async bumpKitForks(id: string) { await this.database.collection<StoredSharedKit>('shared_kits').updateOne({ $or: [{ id }, { slug: id }] }, { $inc: { forkCount: 1 } }); } // slug-key bug fix (item 6)
  async saveAgoraPost(p: StoredAgoraPost) { await this.database.collection<StoredAgoraPost>('agora_posts').replaceOne({ id: p.id }, p, { upsert: true }); return p; }
  async getAgoraPost(id: string) { return await this.database.collection<StoredAgoraPost>('agora_posts').findOne({ id }, { projection: { _id: 0 } }); }
  async listAgoraPosts(goal?: string, limit = 30) {
    const query: Record<string, unknown> = goal ? { goal } : {};
    return await this.database.collection<StoredAgoraPost>('agora_posts').find(query, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(Math.min(Math.max(limit, 1), 100)).toArray();
  }
  async addAgoraComment(postId: string, comment: StoredAgoraComment) {
    return await this.database.collection<StoredAgoraPost>('agora_posts').findOneAndUpdate(
      { id: postId }, { $push: { comments: comment }, $set: { updatedAt: new Date().toISOString() } },
      { returnDocument: 'after', projection: { _id: 0 } },
    );
  }
  async setAgoraBestReply(postId: string, commentId: string) {
    return await this.database.collection<StoredAgoraPost>('agora_posts').findOneAndUpdate(
      { id: postId, 'comments.id': commentId },
      { $set: { bestCommentId: commentId, updatedAt: new Date().toISOString() } },
      { returnDocument: 'after', projection: { _id: 0 } },
    );
  }
  async saveFlawComment(c: StoredFlawComment) { await this.database.collection<StoredFlawComment>('agora_flaw_comments').replaceOne({ id: c.id }, c, { upsert: true }); return c; }
  async listFlawComments(flawId: string) {
    return await this.database.collection<StoredFlawComment>('agora_flaw_comments').find({ flawId }, { projection: { _id: 0 } }).sort({ createdAt: 1 }).toArray();
  }
  async publish(id: string, event: unknown) {
    try {
      await this.publisher.publish(channel(id), JSON.stringify(event));
    } catch (error) {
      console.error({ kind: 'redis_publish_failed', jobId: id, error: String((error as Error)?.message || error).slice(0, 300) });
    }
  }
  async subscribe(id: string, h: (event: any) => void) {
    const name = channel(id);
    const sub = await this.ensureSubscriber();
    let handlers = this.channelHandlers.get(name);
    if (!handlers) {
      handlers = new Set();
      this.channelHandlers.set(name, handlers);
      await sub.subscribe(name, (message: string) => {
        let parsed: any;
        try { parsed = JSON.parse(message); } catch { return; }
        for (const handler of [...(this.channelHandlers.get(name) || [])]) {
          try { handler(parsed); } catch { /* one viewer must not break fan-out */ }
        }
      });
    }
    handlers.add(h);
    return async () => {
      const current = this.channelHandlers.get(name);
      if (!current) return;
      current.delete(h);
      if (current.size === 0) {
        this.channelHandlers.delete(name);
        await sub.unsubscribe(name).catch(() => undefined);
      }
    };
  }
  async listNotes(o: string) { return await this.database.collection<StoredNote>('notes').find({ ownerId: o }, { projection: { _id: 0 } }).toArray(); }
  async listReadingStates(o: string) { return await this.database.collection<StoredReadingState>('reading_state').find({ ownerId: o }, { projection: { _id: 0 } }).toArray(); }
  async listLearnerProfiles(o: string) { return await this.database.collection<StoredLearnerProfile>('learner_profiles').find({ ownerId: o }, { projection: { _id: 0 } }).toArray(); }
  async deleteUser(id: string) {
    const result = await this.database.collection<StoredUser>('users').deleteOne({ id });
    return result.deletedCount > 0;
  }
  async wipeOwnerData(ownerId: string) {
    const db = this.database;
    const counts: Record<string, number> = {};
    const sweepMany = async (key: string, collection: string, filter: Record<string, unknown>) => {
      const result = await db.collection(collection).deleteMany(filter);
      counts[key] = result.deletedCount;
    };
    await sweepMany('contents', 'contents', { ownerId });
    await sweepMany('editions', 'editions', { ownerId });
    await sweepMany('editionPointers', 'edition_pointers', { ownerId });
    await sweepMany('notes', 'notes', { ownerId });
    await sweepMany('progress', 'progress', { ownerId });
    await sweepMany('mistakes', 'mistakes', { ownerId });
    await sweepMany('reviews', 'reviews', { ownerId });
    await sweepMany('mocks', 'mocks', { ownerId });
    await sweepMany('activities', 'activities', { ownerId });
    await sweepMany('learnerProfiles', 'learner_profiles', { ownerId });
    await sweepMany('readingStates', 'reading_state', { ownerId });
    await sweepMany('chatSessions', 'chat_sessions', { ownerId });
    await sweepMany('chatAttachments', 'chat_attachments', { ownerId });
    await sweepMany('pendingChatActions', 'pending_chat_actions', { ownerId });
    await sweepMany('sessions', 'sessions', { userId: ownerId });
    await sweepMany('jobs', 'jobs', { ownerId });
    await sweepMany('discussions', 'discussions', { authorId: ownerId });
    // Strip this author's comments from other people's discussions (ids first,
    // so a resolved marker pointing at a removed comment can be cleared).
    {
      const candidates = await db.collection<LegacyDiscussion>('discussions').find({ 'comments.authorId': ownerId }, { projection: { _id: 0, id: 1, comments: 1 } }).toArray();
      let removed = 0;
      for (const post of candidates) {
        const kept = (post.comments || []).filter((c) => c.authorId !== ownerId);
        removed += (post.comments?.length || 0) - kept.length;
        if (kept.length !== (post.comments?.length || 0)) {
          await db.collection('discussions').updateOne({ id: post.id }, { $set: { comments: kept } });
        }
      }
      counts.discussionComments = removed;
    }
    const ownedFlawIds = (await db.collection<StoredAgoraFlaw>('agora_flaws').find({ authorId: ownerId }, { projection: { _id: 0, id: 1 } }).toArray()).map((f) => f.id);
    await sweepMany('agoraFlaws', 'agora_flaws', { authorId: ownerId });
    await sweepMany('flawAttempts', 'agora_flaw_attempts', { $or: [{ userId: ownerId }, { flawId: { $in: ownedFlawIds } }] });
    await sweepMany('flawComments', 'agora_flaw_comments', { $or: [{ authorId: ownerId }, { flawId: { $in: ownedFlawIds } }] });
    await sweepMany('annotations', 'annotations', { ownerId });
    const ownedDuelIds = (await db.collection<StoredDuel>('code_duels').find({ ownerId }, { projection: { _id: 0, id: 1 } }).toArray()).map((d) => d.id);
    await sweepMany('duels', 'code_duels', { ownerId });
    await sweepMany('duelTests', 'duel_tests', { $or: [{ userId: ownerId }, { duelId: { $in: ownedDuelIds } }] });
    await sweepMany('blitzes', 'daily_blitzes', { ownerId });
    await sweepMany('sharedKits', 'shared_kits', { ownerId });
    await sweepMany('agoraPosts', 'agora_posts', { ownerId });
    {
      const candidates = await db.collection<StoredAgoraPost>('agora_posts').find({ 'comments.authorId': ownerId }, { projection: { _id: 0, id: 1, comments: 1, bestCommentId: 1 } }).toArray();
      let removed = 0;
      for (const post of candidates) {
        const kept = (post.comments || []).filter((c) => c.authorId !== ownerId);
        removed += (post.comments?.length || 0) - kept.length;
        if (kept.length !== (post.comments?.length || 0)) {
          const patch: Record<string, unknown> = { comments: kept };
          if (post.bestCommentId && !kept.some((c) => c.id === post.bestCommentId)) patch.bestCommentId = null;
          await db.collection('agora_posts').updateOne({ id: post.id }, { $set: patch });
        }
      }
      counts.agoraPostComments = removed;
    }
    return counts;
  }
}

export function createStore() {
  const mongoUrl = process.env.MONGODB_URI;
  const redisUrl = process.env.REDIS_URL;
  if (mongoUrl && redisUrl) return new MongoRedisStore(mongoUrl, redisUrl);
  if (process.env.NODE_ENV === 'production') throw new Error('MONGODB_URI and REDIS_URL are required in production');
  return new MemoryStore();
}
