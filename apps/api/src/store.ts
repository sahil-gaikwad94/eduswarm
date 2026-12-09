import { MongoClient } from 'mongodb';
import { createClient, RedisClientType } from 'redis';

export type StoredUser = {
  id: string; provider?: string; providerSubject?: string; email?: string; name: string;
  /** Public @handle and short bio for the social-style profile. */
  handle?: string; bio?: string; private?: boolean;
  skillLevel: string; dailyMinutes: number; targetDate?: string | null; avatar: Record<string, string>;
  goals: Array<Record<string, unknown>>; activeGoal?: string; createdAt: string; updatedAt: string;
  /** Bearer revocation epoch (audit M3): bearer tokens carry `tv`; logout increments this. Absent on legacy rows = 0. */
  tokenVersion?: number;
};
export type StoredJob = Record<string, any> & { id: string };
export type StoredContent = Record<string, any> & { id: string; ownerId: string; topicId: string };
export type StoredNote = { id: string; ownerId: string; topicId: string; text: string; updatedAt: string };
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

export type StoredAgoraFlaw = {
  id: string; authorId: string; authorName: string;
  goal: string; title: string; lines: string[]; buggyLine: number;
  explanation: string; topicId: string;
  kind: 'seed' | 'user'; createdAt: string;
};
export type StoredFlawAttempt = {
  id: string; flawId: string; userId: string; pickedLine: number; correct: boolean; createdAt: string;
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
export type StoredDiscussionComment = {
  id: string; postId: string; authorId: string; authorName: string; body: string; createdAt: string;
};
export type StoredDiscussion = Record<string, any> & {
  id: string; kind: 'doubt' | 'thought' | 'shared-kit';
  authorId: string; authorName: string; authorStreak?: number;
  title: string; body: string; topicId?: string; topicTitle?: string; questionId?: string;
  upvoterIds: string[]; comments: StoredDiscussionComment[];
  isResolved: boolean; seeded?: boolean; seededVotes?: number; createdAt: string; updatedAt: string;
};
export type DiscussionsFilter = {
  kind?: string; topicId?: string; questionId?: string; search?: string; authorId?: string; limit?: number;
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
};
export type StoredChatMessageAttachment = {
  id: string; name: string; kind: StoredChatAttachmentKind; mime: string; size: number;
  extractedChars: number; extractedText?: string;
  imageDataUrl?: string; width?: number; height?: number;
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
};
export type StoredChatSession = {
  id: string; ownerId: string; title: string; mode: string; topicId?: string | null;
  pinned?: boolean; messages: StoredChatMessage[];
  /** Rolling working-memory summary (Sprint 2, refreshed every 8 turns). */
  summary?: string; summaryThrough?: number;
  /** List-view denormalizations (Mongo list projection computes these without shipping messages). */
  messageCount?: number; preview?: string;
  createdAt: string; updatedAt: string;
};
type Session = { id: string; userId: string; expiresAt: Date };

export interface Store {
  connect(): Promise<void>;
  close(): Promise<void>;
  /** Underlying Mongo Db when backed by Mongo (null in-memory). Discovery uses it for its own collections. */
  getDatabase?(): unknown;
  getUser(id: string): Promise<StoredUser | null>;
  upsertUser(user: StoredUser): Promise<StoredUser>;
  getUserByProvider(provider: string, subject: string): Promise<StoredUser | null>;
  getJob(id: string): Promise<StoredJob | null>;
  saveJob(job: StoredJob): Promise<StoredJob>;
  updateJob(id: string, patch: Partial<StoredJob>): Promise<StoredJob | null>;
  createSession(session: Session): Promise<void>;
  getSession(id: string): Promise<Session | null>;
  deleteSession(id: string): Promise<void>;
  saveContent(content: StoredContent): Promise<StoredContent>;
  getContent(ownerId: string, topicId: string): Promise<StoredContent | null>;
  listContent(ownerId: string): Promise<StoredContent[]>;
  saveNote(note: StoredNote): Promise<StoredNote>;
  getNote(ownerId: string, topicId: string): Promise<StoredNote | null>;
  saveProgress(progress: StoredProgress): Promise<StoredProgress>;
  getProgress(ownerId: string, topicId: string): Promise<StoredProgress | null>;
  listProgress(ownerId: string): Promise<StoredProgress[]>;
  saveMistake(mistake: StoredMistake): Promise<StoredMistake>;
  deleteMistake(ownerId: string, id: string): Promise<void>;
  listMistakes(ownerId: string): Promise<StoredMistake[]>;
  saveDiscussion(post: StoredDiscussion): Promise<StoredDiscussion>;
  getDiscussion(id: string): Promise<StoredDiscussion | null>;
  listDiscussions(filter?: DiscussionsFilter): Promise<StoredDiscussion[]>;
  toggleDiscussionUpvote(id: string, userId: string): Promise<{ post: StoredDiscussion; upvoted: boolean } | null>;
  addDiscussionComment(id: string, comment: StoredDiscussionComment): Promise<StoredDiscussion | null>;
  setDiscussionResolved(id: string, resolved: boolean): Promise<StoredDiscussion | null>;
  seedDiscussions(posts: StoredDiscussion[]): Promise<number>;
  saveReview(review: StoredReview): Promise<StoredReview>;
  listReviews(ownerId: string): Promise<StoredReview[]>;
  saveMock(mock: StoredMock): Promise<StoredMock>;
  getMock(id: string): Promise<StoredMock | null>;
  listMocks(ownerId: string): Promise<StoredMock[]>;
  logActivity(activity: StoredActivity): Promise<void>;
  listActivities(ownerId: string, limit?: number): Promise<StoredActivity[]>;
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
  saveBlitz(blitz: StoredBlitz): Promise<StoredBlitz>;
  getBlitz(ownerId: string, goal: string, date: string): Promise<StoredBlitz | null>;
  listBlitzes(goal: string, date: string): Promise<StoredBlitz[]>;
  saveAnnotation(annotation: StoredAnnotation): Promise<StoredAnnotation>;
  listAnnotations(anchorType: string, anchorId: string, prefix?: boolean): Promise<StoredAnnotation[]>;
  deleteAnnotation(ownerId: string, id: string): Promise<void>;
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

function matchesDiscussionsFilter(post: StoredDiscussion, filter?: DiscussionsFilter): boolean {
  if (!filter) return true;
  if (filter.kind && post.kind !== filter.kind) return false;
  if (filter.topicId && post.topicId !== filter.topicId) return false;
  if (filter.questionId && post.questionId !== filter.questionId) return false;
  if (filter.authorId && post.authorId !== filter.authorId) return false;
  if (filter.search) {
    const haystack = `${post.title} ${post.body} ${post.authorName} ${post.topicTitle || ''} ${post.topicId || ''}`.toLowerCase();
    if (!filter.search.toLowerCase().split(/\s+/).filter(Boolean).every((token) => haystack.includes(token))) return false;
  }
  return true;
}

class MemoryStore implements Store {
  private users = new Map<string, StoredUser>();
  private jobs = new Map<string, StoredJob>();
  private sessions = new Map<string, Session>();
  private contents = new Map<string, StoredContent>();
  private notes = new Map<string, StoredNote>();
  private progress = new Map<string, StoredProgress>();
  private discussions = new Map<string, StoredDiscussion>();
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
  private sharedKits = new Map<string, StoredSharedKit>();
  private agoraPosts = new Map<string, StoredAgoraPost>();
  private flawComments = new Map<string, StoredFlawComment>();
  private listeners = new Map<string, Set<(event: any) => void>>();

  async connect() {}
  async close() {}
  getDatabase() { return null; }
  async getUser(id: string) { return this.users.get(id) || null; }
  async upsertUser(user: StoredUser) { this.users.set(user.id, user); return user; }
  async getUserByProvider(provider: string, subject: string) {
    return [...this.users.values()].find((u) => u.provider === provider && u.providerSubject === subject) || null;
  }
  async getJob(id: string) { return this.jobs.get(id) || null; }
  async saveJob(job: StoredJob) { this.jobs.set(job.id, job); return job; }
  async updateJob(id: string, patch: Partial<StoredJob>) {
    const current = this.jobs.get(id);
    if (!current) return null;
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
  async deleteSession(id: string) { this.sessions.delete(id); }
  async saveContent(c: StoredContent) { this.contents.set(`${c.ownerId}:${c.topicId}`, c); return c; }
  async getContent(o: string, t: string) { return this.contents.get(`${o}:${t}`) || null; }
  async listContent(o: string) { return [...this.contents.values()].filter((c) => c.ownerId === o); }
  async saveNote(n: StoredNote) { this.notes.set(`${n.ownerId}:${n.topicId}`, n); return n; }
  async getNote(o: string, t: string) { return this.notes.get(`${o}:${t}`) || null; }
  async saveProgress(p: StoredProgress) { this.progress.set(`${p.ownerId}:${p.topicId}`, p); return p; }
  async getProgress(o: string, t: string) { return this.progress.get(`${o}:${t}`) || null; }
  async listProgress(o: string) { return [...this.progress.values()].filter((p) => p.ownerId === o); }
  async saveDiscussion(post: StoredDiscussion) { this.discussions.set(post.id, post); return post; }
  async getDiscussion(id: string) { return this.discussions.get(id) || null; }
  async listDiscussions(filter: DiscussionsFilter = {}) {
    const limit = Math.min(Math.max(Number(filter.limit) || 30, 1), 100);
    return [...this.discussions.values()]
      .filter((post) => matchesDiscussionsFilter(post, filter))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .slice(0, limit);
  }
  async toggleDiscussionUpvote(id: string, userId: string) {
    const post = this.discussions.get(id);
    if (!post) return null;
    const upvoterIds = new Set(post.upvoterIds || []);
    const upvoted = !upvoterIds.has(userId);
    if (upvoted) upvoterIds.add(userId); else upvoterIds.delete(userId);
    const next = { ...post, upvoterIds: [...upvoterIds], updatedAt: new Date().toISOString() };
    this.discussions.set(id, next);
    return { post: next, upvoted };
  }
  async addDiscussionComment(id: string, comment: StoredDiscussionComment) {
    const post = this.discussions.get(id);
    if (!post) return null;
    const next = { ...post, comments: [...(post.comments || []), comment], updatedAt: new Date().toISOString() };
    this.discussions.set(id, next);
    return next;
  }
  async setDiscussionResolved(id: string, resolved: boolean) {
    const post = this.discussions.get(id);
    if (!post) return null;
    const next = { ...post, isResolved: resolved, updatedAt: new Date().toISOString() };
    this.discussions.set(id, next);
    return next;
  }
  async seedDiscussions(posts: StoredDiscussion[]) {
    let inserted = 0;
    for (const post of posts) {
      if (!this.discussions.has(post.id)) { this.discussions.set(post.id, post); inserted += 1; }
    }
    return inserted;
  }
  async saveMistake(m: StoredMistake) { this.mistakes.set(`${m.ownerId}:${m.id}`, m); return m; }
  async deleteMistake(o: string, id: string) { this.mistakes.delete(`${o}:${id}`); }
  async listMistakes(o: string) { return [...this.mistakes.values()].filter((m) => m.ownerId === o); }
  async saveReview(r: StoredReview) { this.reviews.set(`${r.ownerId}:${r.cardKey}`, r); return r; }
  async listReviews(o: string) { return [...this.reviews.values()].filter((r) => r.ownerId === o); }
  async saveMock(m: StoredMock) { this.mocks.set(m.id, m); return m; }
  async getMock(id: string) { return this.mocks.get(id) || null; }
  async listMocks(o: string) {
    return [...this.mocks.values()].filter((m) => m.ownerId === o).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }
  async logActivity(a: StoredActivity) { this.activities.push(a); }
  async listActivities(o: string, limit = 500) {
    return this.activities.filter((a) => a.ownerId === o).slice(-limit);
  }
  async saveChatSession(session: StoredChatSession) {
    this.chatSessions.set(`${session.ownerId}:${session.id}`, session);
    return session;
  }
  async getChatSession(ownerId: string, id: string) {
    return this.chatSessions.get(`${ownerId}:${id}`) || null;
  }
  async listChatSessions(ownerId: string, limit = 30) {
    // Match the Mongo contract: list rows carry messageCount/preview, never messages.
    return [...this.chatSessions.values()]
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
    this.chatSessions.delete(`${ownerId}:${id}`);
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
    const kit = this.sharedKits.get(id);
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
  async deleteUser(id: string) { return this.users.delete(id); }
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
    return counts;
  }
}

class MongoRedisStore implements Store {
  private mongo: MongoClient;
  private database!: ReturnType<MongoClient['db']>;
  private publisher!: RedisClientType;
  constructor(private mongoUrl: string, private redisUrl: string) { this.mongo = new MongoClient(mongoUrl); }

  async connect() {
    await this.mongo.connect();
    this.database = this.mongo.db();
    await this.database.collection('sessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    await this.database.collection('users').createIndex({ provider: 1, providerSubject: 1 }, { unique: true, sparse: true });
    await this.database.collection('contents').createIndex({ ownerId: 1, topicId: 1 }, { unique: true });
    await this.database.collection('notes').createIndex({ ownerId: 1, topicId: 1 }, { unique: true });
    await this.database.collection('progress').createIndex({ ownerId: 1, topicId: 1 }, { unique: true });
    await this.database.collection('mistakes').createIndex({ ownerId: 1, createdAt: -1 });
    await this.database.collection('reviews').createIndex({ ownerId: 1, cardKey: 1 }, { unique: true });
    await this.database.collection('reviews').createIndex({ ownerId: 1, nextDueAt: 1 });
    await this.database.collection('mocks').createIndex({ ownerId: 1, createdAt: -1 });
    await this.database.collection('activities').createIndex({ ownerId: 1, createdAt: -1 });
    await this.database.collection('activities').createIndex({ ownerId: 1, date: 1 });
    await this.database.collection('discussions').createIndex({ createdAt: -1 });
    await this.database.collection('discussions').createIndex({ topicId: 1, createdAt: -1 });
    await this.database.collection('discussions').createIndex({ kind: 1, createdAt: -1 });
    await this.database.collection('discussions').createIndex({ authorId: 1, createdAt: -1 });
    await this.database.collection('chat_sessions').createIndex({ ownerId: 1, updatedAt: -1 });
    await this.database.collection('chat_attachments').createIndex({ ownerId: 1, expiresAt: 1 });
    // Retention (audit M5): staged attachments carry expiresAt; the TTL monitor
    // sweeps them even when no prune-on-read runs. Note expiresAt is stored as
    // an ISO string today, which MongoDB's TTL monitor ignores (Date-typed
    // values only) — pruneChatAttachments remains the operative sweep until
    // the field is written as a BSON Date.
    await this.database.collection('chat_attachments').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    await this.database.collection('learner_profiles').createIndex({ ownerId: 1, goal: 1 }, { unique: true });
    await this.database.collection('pending_chat_actions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    await this.database.collection('pending_chat_actions').createIndex({ ownerId: 1, id: 1 }, { unique: true });
    await this.database.collection('reader_cache').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    await this.database.collection('reader_cache').createIndex({ key: 1 }, { unique: true });
    await this.database.collection('reading_state').createIndex({ ownerId: 1, url: 1 }, { unique: true });
    await this.database.collection('agora_flaws').createIndex({ goal: 1, createdAt: -1 });
    await this.database.collection('agora_flaws').createIndex({ id: 1 }, { unique: true });
    await this.database.collection('agora_flaw_attempts').createIndex({ flawId: 1, userId: 1 }, { unique: true });
    await this.database.collection('daily_blitzes').createIndex({ ownerId: 1, goal: 1, date: 1 }, { unique: true });
    await this.database.collection('daily_blitzes').createIndex({ goal: 1, date: 1 });
    await this.database.collection('annotations').createIndex({ anchorType: 1, anchorId: 1, createdAt: -1 });
    await this.database.collection('code_duels').createIndex({ createdAt: -1 });
    await this.database.collection('duel_tests').createIndex({ duelId: 1, userId: 1 });
    await this.database.collection('shared_kits').createIndex({ slug: 1 }, { unique: true });
    await this.database.collection('agora_posts').createIndex({ createdAt: -1 });
    await this.database.collection('agora_flaw_comments').createIndex({ flawId: 1, createdAt: 1 });
    this.publisher = createClient({ url: this.redisUrl });
    await this.publisher.connect();
  }
  async close() { await this.publisher?.quit(); await this.mongo.close(); }
  getDatabase() { return this.database as unknown; }
  async getUser(id: string) { return await this.database.collection<StoredUser>('users').findOne({ id }, { projection: { _id: 0 } }); }
  async upsertUser(u: StoredUser) { await this.database.collection<StoredUser>('users').replaceOne({ id: u.id }, u, { upsert: true }); return u; }
  async getUserByProvider(provider: string, providerSubject: string) {
    return await this.database.collection<StoredUser>('users').findOne({ provider, providerSubject }, { projection: { _id: 0 } });
  }
  async getJob(id: string) { return await this.database.collection<StoredJob>('jobs').findOne({ id }, { projection: { _id: 0 } }); }
  async saveJob(j: StoredJob) { await this.database.collection<StoredJob>('jobs').replaceOne({ id: j.id }, j, { upsert: true }); return j; }
  async updateJob(id: string, patch: Partial<StoredJob>) {
    return await this.database.collection<StoredJob>('jobs').findOneAndUpdate({ id }, { $set: patch }, { returnDocument: 'after', projection: { _id: 0 } }) || null;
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
  async deleteSession(id: string) { await this.database.collection<Session>('sessions').deleteOne({ id }); }
  async saveContent(c: StoredContent) { await this.database.collection<StoredContent>('contents').replaceOne({ ownerId: c.ownerId, topicId: c.topicId }, c, { upsert: true }); return c; }
  async getContent(o: string, t: string) { return await this.database.collection<StoredContent>('contents').findOne({ ownerId: o, topicId: t }, { projection: { _id: 0 } }); }
  async listContent(o: string) { return await this.database.collection<StoredContent>('contents').find({ ownerId: o }, { projection: { _id: 0 } }).toArray(); }
  async saveNote(n: StoredNote) { await this.database.collection<StoredNote>('notes').replaceOne({ ownerId: n.ownerId, topicId: n.topicId }, n, { upsert: true }); return n; }
  async getNote(o: string, t: string) { return await this.database.collection<StoredNote>('notes').findOne({ ownerId: o, topicId: t }, { projection: { _id: 0 } }); }
  async saveProgress(p: StoredProgress) { await this.database.collection<StoredProgress>('progress').replaceOne({ ownerId: p.ownerId, topicId: p.topicId }, p, { upsert: true }); return p; }
  async getProgress(o: string, t: string) { return await this.database.collection<StoredProgress>('progress').findOne({ ownerId: o, topicId: t }, { projection: { _id: 0 } }); }
  async listProgress(o: string) { return await this.database.collection<StoredProgress>('progress').find({ ownerId: o }, { projection: { _id: 0 } }).toArray(); }
  async saveDiscussion(post: StoredDiscussion) { await this.database.collection<StoredDiscussion>('discussions').replaceOne({ id: post.id }, post, { upsert: true }); return post; }
  async getDiscussion(id: string) { return await this.database.collection<StoredDiscussion>('discussions').findOne({ id }, { projection: { _id: 0 } }); }
  async listDiscussions(filter: DiscussionsFilter = {}) {
    const limit = Math.min(Math.max(Number(filter.limit) || 30, 1), 100);
    const query: Record<string, unknown> = {};
    if (filter.kind) query.kind = filter.kind;
    if (filter.topicId) query.topicId = filter.topicId;
    if (filter.questionId) query.questionId = filter.questionId;
    if (filter.authorId) query.authorId = filter.authorId;
    const docs = await this.database.collection<StoredDiscussion>('discussions').find(query, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(filter.search ? 500 : limit).toArray();
    return docs.filter((post) => matchesDiscussionsFilter(post, filter)).slice(0, limit);
  }
  async toggleDiscussionUpvote(id: string, userId: string) {
    const post = await this.database.collection<StoredDiscussion>('discussions').findOne({ id }, { projection: { _id: 0 } });
    if (!post) return null;
    const upvoterIds = new Set(post.upvoterIds || []);
    const upvoted = !upvoterIds.has(userId);
    if (upvoted) upvoterIds.add(userId); else upvoterIds.delete(userId);
    const next: StoredDiscussion = { ...post, upvoterIds: [...upvoterIds], updatedAt: new Date().toISOString() };
    await this.database.collection<StoredDiscussion>('discussions').replaceOne({ id }, next);
    return { post: next, upvoted };
  }
  async addDiscussionComment(id: string, comment: StoredDiscussionComment) {
    const post = await this.database.collection<StoredDiscussion>('discussions').findOne({ id }, { projection: { _id: 0 } });
    if (!post) return null;
    const next: StoredDiscussion = { ...post, comments: [...(post.comments || []), comment], updatedAt: new Date().toISOString() };
    await this.database.collection<StoredDiscussion>('discussions').replaceOne({ id }, next);
    return next;
  }
  async setDiscussionResolved(id: string, resolved: boolean) {
    return await this.database.collection<StoredDiscussion>('discussions').findOneAndUpdate(
      { id },
      { $set: { isResolved: resolved, updatedAt: new Date().toISOString() } },
      { returnDocument: 'after', projection: { _id: 0 } },
    );
  }
  async seedDiscussions(posts: StoredDiscussion[]) {
    let inserted = 0;
    for (const post of posts) {
      const result = await this.database.collection<StoredDiscussion>('discussions').updateOne({ id: post.id }, { $setOnInsert: post }, { upsert: true });
      if (result.upsertedCount) inserted += 1;
    }
    return inserted;
  }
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
  async saveChatSession(session: StoredChatSession) {
    await this.database.collection<StoredChatSession>('chat_sessions').replaceOne({ ownerId: session.ownerId, id: session.id }, session, { upsert: true });
    return session;
  }
  async getChatSession(ownerId: string, id: string) {
    return await this.database.collection<StoredChatSession>('chat_sessions').findOne({ ownerId, id }, { projection: { _id: 0 } });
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
    await this.database.collection<StoredChatSession>('chat_sessions').deleteOne({ ownerId, id });
  }
  async saveChatAttachment(attachment: StoredChatAttachment) {
    await this.database.collection<StoredChatAttachment>('chat_attachments').replaceOne({ ownerId: attachment.ownerId, id: attachment.id }, attachment, { upsert: true });
    return attachment;
  }
  async getChatAttachment(ownerId: string, id: string) {
    return await this.database.collection<StoredChatAttachment>('chat_attachments').findOne({ ownerId, id }, { projection: { _id: 0 } });
  }
  async deleteChatAttachment(ownerId: string, id: string) {
    await this.database.collection<StoredChatAttachment>('chat_attachments').deleteOne({ ownerId, id });
  }
  async pruneChatAttachments(ownerId: string, now: string | Date | number = new Date()) {
    const cutoff = now instanceof Date ? now.toISOString() : typeof now === 'number' ? new Date(now).toISOString() : now;
    await this.database.collection<StoredChatAttachment>('chat_attachments').deleteMany({ ownerId, expiresAt: { $lte: cutoff } });
    return await this.database.collection<StoredChatAttachment>('chat_attachments').countDocuments({ ownerId });
  }
  async getLearnerProfile(ownerId: string, goal: string) {
    return await this.database.collection<StoredLearnerProfile>('learner_profiles').findOne({ ownerId, goal }, { projection: { _id: 0 } });
  }
  async saveLearnerProfile(p: StoredLearnerProfile) {
    await this.database.collection<StoredLearnerProfile>('learner_profiles').replaceOne({ ownerId: p.ownerId, goal: p.goal }, p, { upsert: true });
    return p;
  }
  async savePendingChatAction(a: StoredPendingChatAction) {
    await this.database.collection<StoredPendingChatAction>('pending_chat_actions').replaceOne({ ownerId: a.ownerId, id: a.id }, a, { upsert: true });
    return a;
  }
  async getPendingChatAction(ownerId: string, id: string) {
    return await this.database.collection<StoredPendingChatAction>('pending_chat_actions').findOne({ ownerId, id }, { projection: { _id: 0 } });
  }
  async consumePendingChatAction(ownerId: string, id: string, at: string) {
    return await this.database.collection<StoredPendingChatAction>('pending_chat_actions').findOneAndUpdate(
      { ownerId, id, consumedAt: null },
      { $set: { consumedAt: at } },
      { returnDocument: 'after', projection: { _id: 0 } },
    );
  }
  async getReaderCache(key: string) {
    return await this.database.collection<StoredReaderCacheEntry>('reader_cache').findOne({ key }, { projection: { _id: 0 } });
  }
  async saveReaderCache(entry: StoredReaderCacheEntry) {
    await this.database.collection<StoredReaderCacheEntry>('reader_cache').replaceOne({ key: entry.key }, entry, { upsert: true });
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
  async saveBlitz(b: StoredBlitz) { await this.database.collection<StoredBlitz>('daily_blitzes').replaceOne({ ownerId: b.ownerId, goal: b.goal, date: b.date }, b, { upsert: true }); return b; }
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
  async bumpKitForks(id: string) { await this.database.collection<StoredSharedKit>('shared_kits').updateOne({ id }, { $inc: { forkCount: 1 } }); }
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
  async publish(id: string, event: unknown) { await this.publisher.publish(channel(id), JSON.stringify(event)); }
  async subscribe(id: string, h: (event: any) => void) {
    const sub = this.publisher.duplicate();
    await sub.connect();
    await sub.subscribe(channel(id), (p) => h(JSON.parse(p)));
    return async () => { await sub.unsubscribe(channel(id)); await sub.quit(); };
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
      const candidates = await db.collection<StoredDiscussion>('discussions').find({ 'comments.authorId': ownerId }, { projection: { _id: 0, id: 1, comments: 1 } }).toArray();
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
