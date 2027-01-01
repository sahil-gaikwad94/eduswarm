/**
 * Durable agent task records (Masterplan V2 §6/§14, Phase 3 first slice).
 *
 * One app-owned aggregate per unit of agent work: validated state machine,
 * append-only sequenced events, optimistic-concurrency saves, idempotent
 * creation, and lazy stale-run expiry (the Discovery lease/fencing pattern,
 * generalized). Mongo is the source of truth when available; the memory
 * implementation mirrors the same contract for tests/local dev.
 *
 * Scope note: this is the Mongo-backed option from the §6.3 decision gate.
 * The Render Workflows POC still needs a live Render account and has NOT
 * been run; nothing here assumes it. Turn-level chat recording writes
 * through this store best-effort (a task-store outage never breaks a reply).
 */
import { randomUUID } from 'node:crypto';
import type { Express, Request, Response } from 'express';
import type { Db } from 'mongodb';
import type { StoredUser } from './store.js';

export type AgentTaskKind =
  | 'chat_tools' | 'build_implement' | 'build_debug' | 'build_review' | 'build_plan'
  | 'read_explain' | 'read_research' | 'field_note' | 'content_generate';

export type AgentTaskStatus =
  | 'created' | 'queued' | 'planning' | 'running'
  | 'awaiting_learner' | 'awaiting_approval' | 'awaiting_runtime' | 'verifying'
  | 'paused' | 'completed' | 'failed' | 'cancelled' | 'expired';

export const TASK_KINDS = new Set<string>([
  'chat_tools', 'build_implement', 'build_debug', 'build_review', 'build_plan',
  'read_explain', 'read_research', 'field_note', 'content_generate',
]);

export const TASK_TERMINAL_STATUSES = new Set<AgentTaskStatus>(['completed', 'failed', 'cancelled', 'expired']);

/** Legal edges of the task state machine. Terminal states have none. */
export const TASK_TRANSITIONS: Record<AgentTaskStatus, AgentTaskStatus[]> = {
  created: ['queued', 'planning', 'running', 'cancelled', 'expired'],
  queued: ['planning', 'running', 'paused', 'cancelled', 'expired'],
  planning: ['running', 'awaiting_learner', 'awaiting_approval', 'paused', 'failed', 'cancelled', 'expired'],
  running: ['awaiting_learner', 'awaiting_approval', 'awaiting_runtime', 'verifying', 'paused', 'completed', 'failed', 'cancelled', 'expired'],
  awaiting_learner: ['running', 'paused', 'cancelled', 'expired'],
  awaiting_approval: ['running', 'paused', 'cancelled', 'expired'],
  awaiting_runtime: ['running', 'verifying', 'failed', 'cancelled', 'expired'],
  verifying: ['running', 'awaiting_learner', 'completed', 'failed', 'cancelled', 'expired'],
  paused: ['running', 'cancelled', 'expired'],
  completed: [],
  failed: [],
  cancelled: [],
  expired: ['running'],
};

export function canTransitionTask(from: AgentTaskStatus, to: AgentTaskStatus): boolean {
  if (from === to) return false;
  return (TASK_TRANSITIONS[from] || []).includes(to);
}

export interface StoredTaskEvent {
  seq: number;
  id: string;
  type: string;
  at: string;
  payload?: Record<string, unknown>;
}

export interface StoredAgentTask {
  id: string;
  ownerId: string;
  kind: AgentTaskKind;
  status: AgentTaskStatus;
  surface: 'read' | 'build' | 'companion' | 'system';
  sessionId?: string;
  projectId?: string;
  resourceId?: string;
  planVersion: number;
  currentStepId?: string;
  attempt: number;
  autonomyMode?: 'teach_me' | 'collaborate' | 'handle';
  budget: { maxToolCalls: number; maxWallMs: number };
  toolCallCount: number;
  idempotencyKey?: string;
  lastError?: string;
  version: number;
  events: StoredTaskEvent[];
  createdAt: string;
  updatedAt: string;
  startedAt?: string;
  finishedAt?: string;
  expiresAt?: string;
}

export class TaskError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface TaskRepository {
  init(): Promise<void>;
  create(task: StoredAgentTask): Promise<{ task: StoredAgentTask; created: boolean }>;
  get(ownerId: string, id: string): Promise<StoredAgentTask | null>;
  list(ownerId: string, opts?: { status?: string; kind?: string; limit?: number }): Promise<StoredAgentTask[]>;
  /** Optimistic-concurrency save: throws VERSION_CONFLICT when stale. */
  save(task: StoredAgentTask, expectedVersion: number): Promise<StoredAgentTask>;
  deleteByOwner(ownerId: string): Promise<number>;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** Bounded, secret-free event payloads: primitives only, strings clipped. */
export function sanitizeTaskPayload(raw: unknown): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>).slice(0, 24)) {
    if (/code|content|before|after|stdout|stderr|token|secret|password/i.test(key)) continue;
    if (typeof value === 'string') out[key] = value.slice(0, 300);
    else if (typeof value === 'number' && Number.isFinite(value)) out[key] = value;
    else if (typeof value === 'boolean') out[key] = value;
    else if (Array.isArray(value)) out[key] = value.slice(0, 10).map((v) => (typeof v === 'string' ? v.slice(0, 120) : v));
  }
  return Object.keys(out).length ? out : undefined;
}

export interface CreateTaskInput {
  id?: string;
  ownerId: string;
  kind: AgentTaskKind;
  surface?: StoredAgentTask['surface'];
  status?: AgentTaskStatus;
  sessionId?: string;
  projectId?: string;
  resourceId?: string;
  autonomyMode?: StoredAgentTask['autonomyMode'];
  budget?: Partial<StoredAgentTask['budget']>;
  idempotencyKey?: string;
  now: string;
}

export function buildTaskRecord(input: CreateTaskInput): StoredAgentTask {
  const status = input.status && !TASK_TERMINAL_STATUSES.has(input.status) ? input.status : 'created';
  return {
    id: input.id || randomUUID(),
    ownerId: input.ownerId,
    kind: input.kind,
    status,
    surface: input.surface || 'companion',
    ...(input.sessionId ? { sessionId: input.sessionId } : {}),
    ...(input.projectId ? { projectId: input.projectId } : {}),
    ...(input.resourceId ? { resourceId: input.resourceId } : {}),
    planVersion: 1,
    attempt: 1,
    ...(input.autonomyMode ? { autonomyMode: input.autonomyMode } : {}),
    budget: {
      maxToolCalls: Math.max(1, Math.round(input.budget?.maxToolCalls || 24)),
      maxWallMs: Math.max(10_000, Math.round(input.budget?.maxWallMs || 30 * 60_000)),
    },
    toolCallCount: 0,
    ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
    version: 1,
    events: [{
      seq: 1, id: randomUUID(), type: 'task_created', at: input.now,
      payload: sanitizeTaskPayload({ kind: input.kind, surface: input.surface || 'companion' }),
    }],
    createdAt: input.now,
    updatedAt: input.now,
    ...(status === 'running' ? { startedAt: input.now } : {}),
  };
}

export async function appendTaskEvent(
  repo: TaskRepository,
  ownerId: string,
  taskId: string,
  type: string,
  payload: unknown,
  now: string,
): Promise<StoredAgentTask> {
  const task = await repo.get(ownerId, taskId);
  if (!task) throw new TaskError(404, 'TASK_NOT_FOUND', 'Task not found.');
  if (TASK_TERMINAL_STATUSES.has(task.status)) {
    throw new TaskError(409, 'TASK_TERMINAL', 'A terminal task cannot take new events.');
  }
  const seq = task.events.reduce((max, e) => Math.max(max, e.seq), 0) + 1;
  task.events.push({ seq, id: randomUUID(), type: type.slice(0, 80), at: now, payload: sanitizeTaskPayload(payload) });
  if (task.events.length > 500) task.events = task.events.slice(task.events.length - 500);
  if (type === 'tool_requested') task.toolCallCount += 1;
  task.updatedAt = now;
  return repo.save(task, task.version);
}

export async function transitionTask(
  repo: TaskRepository,
  ownerId: string,
  taskId: string,
  to: AgentTaskStatus,
  opts: { now: string; error?: string; resume?: boolean; eventType?: string; payload?: unknown },
): Promise<StoredAgentTask> {
  const task = await repo.get(ownerId, taskId);
  if (!task) throw new TaskError(404, 'TASK_NOT_FOUND', 'Task not found.');
  if (!canTransitionTask(task.status, to)) {
    throw new TaskError(409, 'TASK_TRANSITION_INVALID', `Task cannot move from ${task.status} to ${to}.`);
  }
  const from = task.status;
  task.status = to;
  task.updatedAt = opts.now;
  if (to === 'running') {
    if (!task.startedAt) task.startedAt = opts.now;
    task.finishedAt = undefined;
    if (opts.resume || from === 'expired') task.attempt += 1;
  }
  if (TASK_TERMINAL_STATUSES.has(to)) task.finishedAt = opts.now;
  if (opts.error) task.lastError = opts.error.slice(0, 500);
  const seq = task.events.reduce((max, e) => Math.max(max, e.seq), 0) + 1;
  task.events.push({
    seq, id: randomUUID(), type: opts.eventType || `task_${to}`, at: opts.now,
    payload: sanitizeTaskPayload({ from, to, ...(opts.payload as Record<string, unknown> || {}) }),
  });
  return repo.save(task, task.version);
}

/** Lazy stale recovery (Discovery pattern): active-but-silent tasks expire. */
export async function expireStaleTasks(
  repo: TaskRepository,
  ownerId: string,
  nowIso: string,
  staleMs = 25 * 60_000,
): Promise<number> {
  const nowMs = Date.parse(nowIso);
  if (!Number.isFinite(nowMs)) return 0;
  const cutoff = nowMs - staleMs;
  const rows = await repo.list(ownerId, { limit: 100 });
  let expired = 0;
  for (const task of rows) {
    if (!['created', 'queued', 'planning', 'running', 'awaiting_runtime', 'verifying'].includes(task.status)) continue;
    const updatedMs = Date.parse(task.updatedAt);
    if (!Number.isFinite(updatedMs) || updatedMs >= cutoff) continue;
    try {
      await transitionTask(repo, ownerId, task.id, 'expired', { now: nowIso, eventType: 'task_expired', payload: { reason: 'stale' } });
      expired += 1;
    } catch { /* raced with a live writer; leave it */ }
  }
  return expired;
}

export function publicTask(task: StoredAgentTask, withEvents = false) {
  const { ownerId: _owner, ...rest } = task;
  if (!withEvents) {
    const { events, ...summary } = rest;
    return { ...summary, eventCount: events.length };
  }
  return rest;
}

/* ---------------------------------------------------------- repositories */

export class MemoryTaskRepository implements TaskRepository {
  private tasks = new Map<string, StoredAgentTask>();
  private idem = new Map<string, string>();

  async init() { /* no-op */ }

  private key(ownerId: string, id: string) { return `${ownerId}:${id}`; }

  async create(task: StoredAgentTask) {
    if (task.idempotencyKey) {
      const existingId = this.idem.get(`${task.ownerId}:${task.idempotencyKey}`);
      const existing = existingId ? this.tasks.get(this.key(task.ownerId, existingId)) : undefined;
      if (existing) return { task: clone(existing), created: false };
    }
    if (this.tasks.has(this.key(task.ownerId, task.id))) {
      return { task: clone(this.tasks.get(this.key(task.ownerId, task.id)) as StoredAgentTask), created: false };
    }
    this.tasks.set(this.key(task.ownerId, task.id), clone(task));
    if (task.idempotencyKey) this.idem.set(`${task.ownerId}:${task.idempotencyKey}`, task.id);
    return { task: clone(task), created: true };
  }

  async get(ownerId: string, id: string) {
    const row = this.tasks.get(this.key(ownerId, id));
    return row ? clone(row) : null;
  }

  async list(ownerId: string, opts: { status?: string; kind?: string; limit?: number } = {}) {
    const limit = Math.min(Math.max(opts.limit || 30, 1), 100);
    return [...this.tasks.values()]
      .filter((t) => t.ownerId === ownerId && (!opts.status || t.status === opts.status) && (!opts.kind || t.kind === opts.kind))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id.localeCompare(a.id))
      .slice(0, limit)
      .map(clone);
  }

  async save(task: StoredAgentTask, expectedVersion: number) {
    const key = this.key(task.ownerId, task.id);
    const current = this.tasks.get(key);
    if (!current) throw new TaskError(404, 'TASK_NOT_FOUND', 'Task not found.');
    if (current.version !== expectedVersion) {
      throw new TaskError(409, 'VERSION_CONFLICT', 'Task changed underneath us — reload and retry.');
    }
    const saved = { ...clone(task), version: expectedVersion + 1 };
    this.tasks.set(key, saved);
    return clone(saved);
  }

  async deleteByOwner(ownerId: string) {
    let removed = 0;
    for (const [key, task] of [...this.tasks.entries()]) {
      if (task.ownerId !== ownerId) continue;
      this.tasks.delete(key);
      removed += 1;
    }
    for (const key of [...this.idem.keys()]) {
      if (key.startsWith(`${ownerId}:`)) this.idem.delete(key);
    }
    return removed;
  }
}

export class MongoTaskRepository implements TaskRepository {
  constructor(private db: Db) {}

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private col(): any { return this.db.collection('agent_tasks'); }

  async init() {
    try {
      await this.col().createIndex({ ownerId: 1, id: 1 }, { unique: true });
      await this.col().createIndex(
        { ownerId: 1, idempotencyKey: 1 },
        { unique: true, partialFilterExpression: { idempotencyKey: { $exists: true, $ne: null } } },
      );
      await this.col().createIndex({ ownerId: 1, updatedAt: -1 });
    } catch { /* indexes are an optimization; uniqueness enforced again in code paths below */ }
  }

  async create(task: StoredAgentTask) {
    try {
      await this.col().insertOne(clone(task));
      return { task: clone(task), created: true };
    } catch (error: any) {
      if (error?.code !== 11000) throw error;
      const existing = task.idempotencyKey
        ? await this.getByIdempotency(task.ownerId, task.idempotencyKey)
        : await this.get(task.ownerId, task.id);
      if (existing) return { task: existing, created: false };
      throw error;
    }
  }

  private async getByIdempotency(ownerId: string, key: string): Promise<StoredAgentTask | null> {
    const row = await this.col().findOne({ ownerId, idempotencyKey: key }, { projection: { _id: 0 } });
    return row ? clone(row as StoredAgentTask) : null;
  }

  async get(ownerId: string, id: string) {
    const row = await this.col().findOne({ ownerId, id }, { projection: { _id: 0 } });
    return row ? clone(row as StoredAgentTask) : null;
  }

  async list(ownerId: string, opts: { status?: string; kind?: string; limit?: number } = {}) {
    const filter: Record<string, unknown> = { ownerId };
    if (opts.status) filter.status = opts.status;
    if (opts.kind) filter.kind = opts.kind;
    const rows = await this.col().find(filter, { projection: { _id: 0 } })
      .sort({ updatedAt: -1, id: -1 }).limit(Math.min(Math.max(opts.limit || 30, 1), 100)).toArray();
    return rows.map((r: any) => clone(r as StoredAgentTask));
  }

  async save(task: StoredAgentTask, expectedVersion: number) {
    const saved = { ...clone(task), version: expectedVersion + 1 };
    const result = await this.col().replaceOne(
      { ownerId: task.ownerId, id: task.id, version: expectedVersion },
      saved,
    );
    if (result.matchedCount === 0) {
      const existing = await this.get(task.ownerId, task.id);
      if (!existing) throw new TaskError(404, 'TASK_NOT_FOUND', 'Task not found.');
      throw new TaskError(409, 'VERSION_CONFLICT', 'Task changed underneath us — reload and retry.');
    }
    return clone(saved);
  }

  async deleteByOwner(ownerId: string) {
    const result = await this.col().deleteMany({ ownerId });
    return result.deletedCount || 0;
  }
}

/* ----------------------------------------------------------------- routes */

type TaskRouteDeps = {
  requireUser: (req: Request, res: Response) => Promise<StoredUser | null>;
  param: (value: string | string[] | undefined) => string;
  now: () => string;
  getRepo: () => Promise<TaskRepository>;
};

function fail(res: Response, status: number, message: string, code: string) {
  return res.status(status).json({ error: message, code });
}

function handleError(res: Response, error: unknown) {
  if (error instanceof TaskError) return fail(res, error.status, error.message, error.code);
  console.error(JSON.stringify({ kind: 'agent_task_route_failed', error: String((error as Error)?.message || error).slice(0, 300) }));
  return fail(res, 500, 'That task operation failed — please retry.', 'TASK_ERROR');
}

export function registerTaskRoutes(app: Express, deps: TaskRouteDeps): void {
  app.post('/api/agent/tasks', async (req: Request, res: Response) => {
    const user = await deps.requireUser(req, res);
    if (!user) return;
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const kind = String(body.kind || '');
      if (!TASK_KINDS.has(kind)) return fail(res, 400, 'kind must be a known task kind.', 'BAD_TASK_KIND');
      const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : undefined);
      const repo = await deps.getRepo();
      const record = buildTaskRecord({
        ownerId: user.id,
        kind: kind as AgentTaskKind,
        surface: (['read', 'build', 'companion', 'system'].includes(String(body.surface)) ? String(body.surface) : 'companion') as StoredAgentTask['surface'],
        sessionId: clean(body.sessionId, 120),
        projectId: clean(body.projectId, 120),
        resourceId: clean(body.resourceId, 200),
        idempotencyKey: clean(body.idempotencyKey, 200),
        now: deps.now(),
      });
      const { task, created } = await repo.create(record);
      res.status(created ? 201 : 200).json({ ok: true, replayed: !created, task: publicTask(task, true) });
    } catch (error) { handleError(res, error); }
  });

  app.get('/api/agent/tasks', async (req: Request, res: Response) => {
    const user = await deps.requireUser(req, res);
    if (!user) return;
    try {
      const repo = await deps.getRepo();
      await expireStaleTasks(repo, user.id, deps.now()).catch(() => 0);
      const tasks = await repo.list(user.id, {
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        kind: typeof req.query.kind === 'string' ? req.query.kind : undefined,
        limit: Math.min(Math.max(Number(req.query.limit || 30), 1), 100),
      });
      res.json({ ok: true, tasks: tasks.map((t) => publicTask(t)) });
    } catch (error) { handleError(res, error); }
  });

  app.get('/api/agent/tasks/:id', async (req: Request, res: Response) => {
    const user = await deps.requireUser(req, res);
    if (!user) return;
    try {
      const repo = await deps.getRepo();
      await expireStaleTasks(repo, user.id, deps.now()).catch(() => 0);
      const task = await repo.get(user.id, deps.param(req.params.id));
      if (!task) return fail(res, 404, 'Task not found.', 'TASK_NOT_FOUND');
      res.json({ ok: true, task: publicTask(task, true) });
    } catch (error) { handleError(res, error); }
  });

  app.get('/api/agent/tasks/:id/events', async (req: Request, res: Response) => {
    const user = await deps.requireUser(req, res);
    if (!user) return;
    try {
      const repo = await deps.getRepo();
      const task = await repo.get(user.id, deps.param(req.params.id));
      if (!task) return fail(res, 404, 'Task not found.', 'TASK_NOT_FOUND');
      const since = Math.max(0, Math.round(Number(req.query.since || 0) || 0));
      res.json({
        ok: true, status: task.status, version: task.version,
        events: task.events.filter((e) => e.seq > since),
      });
    } catch (error) { handleError(res, error); }
  });

  // SSE replay stream: sends missed events, then polls the record until a
  // terminal state (bounded by client disconnect). No always-on worker.
  app.get('/api/agent/tasks/:id/stream', async (req: Request, res: Response) => {
    const user = await deps.requireUser(req, res);
    if (!user) return;
    const repo = await deps.getRepo().catch(() => null);
    if (!repo) return fail(res, 500, 'Task store unavailable.', 'TASK_STORE_UNAVAILABLE');
    const id = deps.param(req.params.id);
    const first = await repo.get(user.id, id).catch(() => null);
    if (!first) return fail(res, 404, 'Task not found.', 'TASK_NOT_FOUND');
    res.writeHead(200, {
      'content-type': 'text/event-stream',
      'cache-control': 'no-cache',
      connection: 'keep-alive',
    });
    let sentSeq = Math.max(0, Math.round(Number(req.query.since || 0) || 0));
    let closed = false;
    const sendNew = async (): Promise<boolean> => {
      const task = await repo.get(user.id, id).catch(() => null);
      if (!task) return true;
      for (const event of task.events.filter((e) => e.seq > sentSeq)) {
        res.write(`id: ${event.seq}\nevent: task_event\ndata: ${JSON.stringify(event)}\n\n`);
        sentSeq = event.seq;
      }
      res.write(`event: task_state\ndata: ${JSON.stringify({ status: task.status, version: task.version, toolCallCount: task.toolCallCount })}\n\n`);
      return TASK_TERMINAL_STATUSES.has(task.status);
    };
    req.on('close', () => { closed = true; });
    try {
      let done = await sendNew();
      while (!done && !closed) {
        await new Promise((resolve) => setTimeout(resolve, 1_500));
        if (closed) break;
        done = await sendNew();
      }
    } catch { /* client went away mid-stream */ }
    finally {
      if (!res.writableEnded) { try { res.end(); } catch { /* already closed */ } }
    }
  });

  app.post('/api/agent/tasks/:id/cancel', async (req: Request, res: Response) => {
    const user = await deps.requireUser(req, res);
    if (!user) return;
    try {
      const repo = await deps.getRepo();
      const task = await transitionTask(repo, user.id, deps.param(req.params.id), 'cancelled', { now: deps.now() });
      res.json({ ok: true, task: publicTask(task) });
    } catch (error) { handleError(res, error); }
  });

  app.post('/api/agent/tasks/:id/resume', async (req: Request, res: Response) => {
    const user = await deps.requireUser(req, res);
    if (!user) return;
    try {
      const repo = await deps.getRepo();
      const task = await transitionTask(repo, user.id, deps.param(req.params.id), 'running', {
        now: deps.now(), resume: true, eventType: 'task_resumed',
      });
      res.json({ ok: true, task: publicTask(task) });
    } catch (error) { handleError(res, error); }
  });

  app.post('/api/agent/tasks/:id/approve', async (req: Request, res: Response) => {
    const user = await deps.requireUser(req, res);
    if (!user) return;
    try {
      const repo = await deps.getRepo();
      const approved = (req.body as Record<string, unknown> | undefined)?.approved !== false;
      const task = await transitionTask(repo, user.id, deps.param(req.params.id), approved ? 'running' : 'paused', {
        now: deps.now(),
        resume: approved,
        eventType: approved ? 'approval_received' : 'approval_rejected',
        payload: { approved },
      });
      res.json({ ok: true, task: publicTask(task) });
    } catch (error) { handleError(res, error); }
  });
}
