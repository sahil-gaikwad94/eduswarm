import { MongoClient } from 'mongodb';
import { createClient, RedisClientType } from 'redis';

export type StoredUser = {
  id: string; provider?: string; providerSubject?: string; email?: string; name: string;
  /** Public @handle and short bio for the social-style profile. */
  handle?: string; bio?: string; private?: boolean;
  skillLevel: string; dailyMinutes: number; targetDate?: string | null; avatar: Record<string, string>;
  goals: Array<Record<string, unknown>>; activeGoal?: string; createdAt: string; updatedAt: string;
};
export type StoredJob = Record<string, any> & { id: string };
export type StoredContent = Record<string, any> & { id: string; ownerId: string; topicId: string };
export type StoredNote = { id: string; ownerId: string; topicId: string; text: string; updatedAt: string };
export type StoredProgress = Record<string, any> & { id: string; ownerId: string; topicId: string };
export type StoredMistake = Record<string, any> & { id: string; ownerId: string; questionId: string };
export type StoredReview = {
  id: string; ownerId: string; cardKey: string; topicId: string; question: string; answer: string;
  efactor: number; intervalDays: number; repetitions: number; nextDueAt: string; lastQuality: number; updatedAt: string;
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
  pinned?: boolean; messages: StoredChatMessage[]; summary?: string;
  createdAt: string; updatedAt: string;
};
type Session = { id: string; userId: string; expiresAt: Date };

export interface Store {
  connect(): Promise<void>;
  close(): Promise<void>;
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
  publish(jobId: string, event: unknown): Promise<void>;
  subscribe(jobId: string, handler: (event: any) => void): Promise<() => Promise<void>>;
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
  private listeners = new Map<string, Set<(event: any) => void>>();

  async connect() {}
  async close() {}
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
    return [...this.chatSessions.values()]
      .filter((session) => session.ownerId === ownerId)
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || String(b.updatedAt).localeCompare(String(a.updatedAt)))
      .slice(0, limit);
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
  async publish(id: string, event: unknown) { this.listeners.get(id)?.forEach((h) => h(event)); }
  async subscribe(id: string, h: (event: any) => void) {
    const set = this.listeners.get(id) || new Set();
    set.add(h);
    this.listeners.set(id, set);
    return async () => { set.delete(h); };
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
    this.publisher = createClient({ url: this.redisUrl });
    await this.publisher.connect();
  }
  async close() { await this.publisher?.quit(); await this.mongo.close(); }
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
  async getSession(id: string) { return await this.database.collection<Session>('sessions').findOne({ id }, { projection: { _id: 0 } }); }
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
    return await this.database.collection<StoredChatSession>('chat_sessions')
      .find({ ownerId }, { projection: { _id: 0, messages: 0 } })
      .sort({ pinned: -1, updatedAt: -1 }).limit(limit).toArray() as StoredChatSession[];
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
  async publish(id: string, event: unknown) { await this.publisher.publish(channel(id), JSON.stringify(event)); }
  async subscribe(id: string, h: (event: any) => void) {
    const sub = this.publisher.duplicate();
    await sub.connect();
    await sub.subscribe(channel(id), (p) => h(JSON.parse(p)));
    return async () => { await sub.unsubscribe(channel(id)); await sub.quit(); };
  }
}

export function createStore() {
  const mongoUrl = process.env.MONGODB_URI;
  const redisUrl = process.env.REDIS_URL;
  if (mongoUrl && redisUrl) return new MongoRedisStore(mongoUrl, redisUrl);
  if (process.env.NODE_ENV === 'production') throw new Error('MONGODB_URI and REDIS_URL are required in production');
  return new MemoryStore();
}
