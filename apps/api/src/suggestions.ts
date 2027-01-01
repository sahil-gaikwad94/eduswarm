/**
 * Persisted proactive suggestions (Masterplan V2 §10, Phase 6).
 *
 * The heartbeat computes deterministic, zero-LLM nudges; this module turns
 * them into durable candidates with evidence refs, a dedupe key, an expiry,
 * and learner controls (dismiss / snooze). Flow: detect (heartbeat rules) →
 * shape (candidate with evidence + expiry) → present on next visit.
 * No per-user background loop: candidates are created when the heartbeat is
 * evaluated (dashboard load / heartbeat endpoint) and expire on their own.
 */
import { randomUUID } from 'node:crypto';
import type { Express, Request, Response } from 'express';
import type { Db } from 'mongodb';
import type { StoredUser } from './store.js';
import type { HeartbeatNudge } from './heartbeat.js';

export type SuggestionKind = HeartbeatNudge['kind'];
export type SuggestionStatus = 'pending' | 'shown' | 'dismissed' | 'snoozed' | 'expired';

export interface StoredSuggestion {
  id: string;
  ownerId: string;
  kind: SuggestionKind;
  title: string;
  body: string;
  dedupeKey: string;
  evidenceRefs: string[];
  status: SuggestionStatus;
  version: number;
  createdAt: string;
  expiresAt: string;
  lastShownAt?: string;
  dismissedAt?: string;
  snoozedUntil?: string;
  updatedAt: string;
}

const KIND_TTL_MS: Record<SuggestionKind, number> = {
  fsrs_decay: 7 * 86_400_000,
  repeated_mistakes: 14 * 86_400_000,
  stalled_build: 14 * 86_400_000,
  build_completed: 14 * 86_400_000,
};

/** Stable candidate identity per evidence source (not per wording). */
export function dedupeKeyFor(nudge: HeartbeatNudge): string {
  return nudge.id;
}

export interface SuggestionRepository {
  init(): Promise<void>;
  findLatestByDedupe(ownerId: string, dedupeKey: string): Promise<StoredSuggestion | null>;
  insert(suggestion: StoredSuggestion): Promise<StoredSuggestion>;
  get(ownerId: string, id: string): Promise<StoredSuggestion | null>;
  list(ownerId: string, limit?: number): Promise<StoredSuggestion[]>;
  save(suggestion: StoredSuggestion, expectedVersion: number): Promise<StoredSuggestion>;
  deleteByOwner(ownerId: string): Promise<number>;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export class SuggestionError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function isExpired(s: StoredSuggestion, nowMs: number): boolean {
  const exp = Date.parse(s.expiresAt);
  return Number.isFinite(exp) && exp <= nowMs;
}

function isActiveForLearner(s: StoredSuggestion, nowMs: number): boolean {
  if (s.status === 'dismissed' || s.status === 'expired') return false;
  if (isExpired(s, nowMs)) return false;
  if (s.status === 'snoozed' && s.snoozedUntil && Date.parse(s.snoozedUntil) > nowMs) return false;
  return true;
}

/**
 * Shape heartbeat nudges into candidates (dedupe + expiry + respect for
 * dismiss/snooze), mark returned ones shown, and expire stale rows.
 * Returns the learner-visible candidates, newest-evidence first.
 */
export async function syncSuggestionCandidates(
  repo: SuggestionRepository,
  ownerId: string,
  nudges: HeartbeatNudge[],
  nowIso: string,
): Promise<StoredSuggestion[]> {
  const nowMs = Date.parse(nowIso);
  const visible: StoredSuggestion[] = [];
  for (const nudge of nudges) {
    const dedupeKey = dedupeKeyFor(nudge);
    const existing = await repo.findLatestByDedupe(ownerId, dedupeKey).catch(() => null);
    if (existing && !isExpired(existing, nowMs) && existing.status !== 'expired') {
      // Live candidate: refresh wording/evidence in place (unless the
      // learner dismissed or snoozed it — those controls win).
      if (existing.status === 'dismissed' || (existing.status === 'snoozed' && existing.snoozedUntil && Date.parse(existing.snoozedUntil) > nowMs)) {
        continue;
      }
      let current = existing;
      if (current.title !== nudge.title || current.body !== nudge.body || current.status === 'pending') {
        current = await repo.save({
          ...current,
          title: nudge.title.slice(0, 200),
          body: nudge.body.slice(0, 600),
          status: 'shown',
          lastShownAt: nowIso,
          snoozedUntil: undefined,
          updatedAt: nowIso,
        }, current.version).catch(() => existing);
      }
      visible.push(current);
      continue;
    }
    const candidate: StoredSuggestion = {
      id: randomUUID(),
      ownerId,
      kind: nudge.kind,
      title: nudge.title.slice(0, 200),
      body: nudge.body.slice(0, 600),
      dedupeKey,
      evidenceRefs: [nudge.id],
      status: 'shown',
      version: 1,
      createdAt: nowIso,
      expiresAt: new Date(nowMs + KIND_TTL_MS[nudge.kind]).toISOString(),
      lastShownAt: nowIso,
      updatedAt: nowIso,
    };
    const inserted = await repo.insert(candidate).catch(() => candidate);
    visible.push(inserted);
  }
  // Expire stale rows lazily and include still-active older candidates
  // (e.g. a stalled-build nudge from yesterday the dashboard didn't recompute).
  const all = await repo.list(ownerId, 100).catch(() => [] as StoredSuggestion[]);
  for (const row of all) {
    if (row.status !== 'expired' && isExpired(row, nowMs)) {
      await repo.save({ ...row, status: 'expired', updatedAt: nowIso }, row.version).catch(() => row);
    }
  }
  const seen = new Set(visible.map((s) => s.id));
  for (const row of all) {
    if (!seen.has(row.id) && isActiveForLearner(row, nowMs)) visible.push(row);
  }
  return visible;
}

export function suggestionToNudge(s: StoredSuggestion): HeartbeatNudge {
  return {
    id: s.dedupeKey,
    kind: s.kind,
    title: s.title,
    body: s.body,
    ...(s.evidenceRefs[0]?.startsWith('stalled-build:') ? { sessionId: s.evidenceRefs[0].slice('stalled-build:'.length) } : {}),
  };
}

/* ---------------------------------------------------------- repositories */

export class MemorySuggestionRepository implements SuggestionRepository {
  private rows = new Map<string, StoredSuggestion>();

  async init() { /* no-op */ }

  async findLatestByDedupe(ownerId: string, dedupeKey: string) {
    let best: StoredSuggestion | null = null;
    for (const row of this.rows.values()) {
      if (row.ownerId !== ownerId || row.dedupeKey !== dedupeKey) continue;
      if (!best || row.createdAt > best.createdAt) best = row;
    }
    return best ? clone(best) : null;
  }

  async insert(suggestion: StoredSuggestion) {
    this.rows.set(suggestion.id, clone(suggestion));
    return clone(suggestion);
  }

  async get(ownerId: string, id: string) {
    const row = this.rows.get(id);
    return row && row.ownerId === ownerId ? clone(row) : null;
  }

  async list(ownerId: string, limit = 100) {
    return [...this.rows.values()]
      .filter((r) => r.ownerId === ownerId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
      .slice(0, Math.min(Math.max(limit, 1), 200))
      .map(clone);
  }

  async save(suggestion: StoredSuggestion, expectedVersion: number) {
    const current = this.rows.get(suggestion.id);
    if (!current || current.ownerId !== suggestion.ownerId || current.version !== expectedVersion) {
      throw new SuggestionError(409, 'VERSION_CONFLICT', 'Suggestion changed underneath us — reload and retry.');
    }
    const saved = { ...clone(suggestion), version: expectedVersion + 1 };
    this.rows.set(saved.id, saved);
    return clone(saved);
  }

  async deleteByOwner(ownerId: string) {
    let removed = 0;
    for (const [id, row] of [...this.rows.entries()]) {
      if (row.ownerId !== ownerId) continue;
      this.rows.delete(id);
      removed += 1;
    }
    return removed;
  }
}

export class MongoSuggestionRepository implements SuggestionRepository {
  constructor(private db: Db) {}

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private col(): any { return this.db.collection('agent_suggestions'); }

  async init() {
    try {
      await this.col().createIndex({ ownerId: 1, dedupeKey: 1, createdAt: -1 });
      await this.col().createIndex({ ownerId: 1, status: 1, expiresAt: 1 });
      await this.col().createIndex({ ownerId: 1, id: 1 }, { unique: true });
    } catch { /* indexes are an optimization */ }
  }

  async findLatestByDedupe(ownerId: string, dedupeKey: string) {
    const row = await this.col().findOne({ ownerId, dedupeKey }, { projection: { _id: 0 }, sort: { createdAt: -1 } });
    return row ? clone(row as StoredSuggestion) : null;
  }

  async insert(suggestion: StoredSuggestion) {
    await this.col().insertOne(clone(suggestion));
    return clone(suggestion);
  }

  async get(ownerId: string, id: string) {
    const row = await this.col().findOne({ ownerId, id }, { projection: { _id: 0 } });
    return row ? clone(row as StoredSuggestion) : null;
  }

  async list(ownerId: string, limit = 100) {
    const rows = await this.col().find({ ownerId }, { projection: { _id: 0 } })
      .sort({ createdAt: -1, id: -1 }).limit(Math.min(Math.max(limit, 1), 200)).toArray();
    return rows.map((r: any) => clone(r as StoredSuggestion));
  }

  async save(suggestion: StoredSuggestion, expectedVersion: number) {
    const saved = { ...clone(suggestion), version: expectedVersion + 1 };
    const result = await this.col().replaceOne(
      { ownerId: suggestion.ownerId, id: suggestion.id, version: expectedVersion },
      saved,
    );
    if (result.matchedCount === 0) {
      throw new SuggestionError(409, 'VERSION_CONFLICT', 'Suggestion changed underneath us — reload and retry.');
    }
    return clone(saved);
  }

  async deleteByOwner(ownerId: string) {
    const result = await this.col().deleteMany({ ownerId });
    return result.deletedCount || 0;
  }
}

/* ----------------------------------------------------------------- routes */

type SuggestionRouteDeps = {
  requireUser: (req: Request, res: Response) => Promise<StoredUser | null>;
  param: (value: string | string[] | undefined) => string;
  now: () => string;
  getRepo: () => Promise<SuggestionRepository>;
};

export function publicSuggestion(s: StoredSuggestion) {
  const { ownerId: _owner, ...rest } = s;
  return rest;
}

export function registerSuggestionRoutes(app: Express, deps: SuggestionRouteDeps): void {
  app.get('/api/agent/suggestions', async (req: Request, res: Response) => {
    const user = await deps.requireUser(req, res);
    if (!user) return;
    try {
      const repo = await deps.getRepo();
      const nowMs = Date.parse(deps.now());
      const rows = await repo.list(user.id, 100);
      const active: StoredSuggestion[] = [];
      for (const row of rows) {
        if (row.status !== 'expired' && isExpired(row, nowMs)) {
          await repo.save({ ...row, status: 'expired', updatedAt: deps.now() }, row.version).catch(() => row);
          continue;
        }
        if (isActiveForLearner(row, nowMs)) active.push(row);
      }
      res.json({ ok: true, suggestions: active.map(publicSuggestion) });
    } catch {
      res.status(500).json({ error: 'Suggestions could not be loaded.', code: 'SUGGESTION_ERROR' });
    }
  });

  app.post('/api/agent/suggestions/:id/dismiss', async (req: Request, res: Response) => {
    const user = await deps.requireUser(req, res);
    if (!user) return;
    try {
      const repo = await deps.getRepo();
      const row = await repo.get(user.id, deps.param(req.params.id));
      if (!row) return res.status(404).json({ error: 'Suggestion not found.', code: 'NOT_FOUND' });
      const saved = await repo.save({
        ...row, status: 'dismissed', dismissedAt: deps.now(), snoozedUntil: undefined, updatedAt: deps.now(),
      }, row.version);
      res.json({ ok: true, suggestion: publicSuggestion(saved) });
    } catch (error) {
      if (error instanceof SuggestionError) return res.status(error.status).json({ error: error.message, code: error.code });
      res.status(500).json({ error: 'That suggestion could not be dismissed.', code: 'SUGGESTION_ERROR' });
    }
  });

  app.post('/api/agent/suggestions/:id/snooze', async (req: Request, res: Response) => {
    const user = await deps.requireUser(req, res);
    if (!user) return;
    try {
      const repo = await deps.getRepo();
      const row = await repo.get(user.id, deps.param(req.params.id));
      if (!row) return res.status(404).json({ error: 'Suggestion not found.', code: 'NOT_FOUND' });
      const daysRaw = Number((req.body as any)?.days);
      const days = Number.isFinite(daysRaw) ? Math.min(Math.max(Math.round(daysRaw), 1), 30) : 3;
      const until = new Date(Date.parse(deps.now()) + days * 86_400_000).toISOString();
      const saved = await repo.save({
        ...row, status: 'snoozed', snoozedUntil: until, updatedAt: deps.now(),
      }, row.version);
      res.json({ ok: true, suggestion: publicSuggestion(saved) });
    } catch (error) {
      if (error instanceof SuggestionError) return res.status(error.status).json({ error: error.message, code: error.code });
      res.status(500).json({ error: 'That suggestion could not be snoozed.', code: 'SUGGESTION_ERROR' });
    }
  });
}
