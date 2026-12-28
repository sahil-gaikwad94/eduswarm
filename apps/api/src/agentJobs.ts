/**
 * Detached async swarm (Phase 3): long-running agent work (chat turns, build
 * proposals/expansions, space generation) is recorded as a job whose events
 * stream into a replayable log. Clients subscribe with `Last-Event-ID`
 * replay; when Redis is available events also fan out via `store.publish`
 * on channel `agent:job:<jobId>` (the in-memory log is the replay source on
 * a single instance, Redis Streams semantics degrade to best-effort live
 * fan-out across instances). Jobs survive the HTTP socket that created
 * them: unmounting the chat only closes the local reader.
 */
import { randomUUID } from 'node:crypto';
import type { Express, Request, Response } from 'express';
import type { Store, StoredUser } from './store.js';

export type AgentJobKind = 'chat_turn' | 'build_propose' | 'build_expand' | 'space_generate' | 'url_digest';
export type AgentJobStatus = 'queued' | 'running' | 'awaiting_client_tool' | 'completed' | 'failed';

export interface AgentJob {
  id: string;
  ownerId: string;
  sessionId?: string;
  kind: AgentJobKind;
  status: AgentJobStatus;
  statusLabel: string;
  summary?: string;
  pendingClientTool?: { callId: string; tool: string } | null;
  resultPayload?: Record<string, unknown> | null;
  error?: string;
  unseen: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AgentJobEvent {
  seq: number;
  type: string;
  data: Record<string, unknown>;
  at: string;
}

const KIND_LABELS: Record<AgentJobKind, string> = {
  chat_turn: 'Companion reply',
  build_propose: 'Build proposal',
  build_expand: 'Milestone expansion',
  space_generate: 'Interactive Space',
  url_digest: 'Source digest',
};

export class AgentJobStore {
  private jobs = new Map<string, AgentJob>();
  private events = new Map<string, AgentJobEvent[]>();
  private listeners = new Map<string, Set<(event: AgentJobEvent) => void>>();
  private publishFn: ((channel: string, event: unknown) => Promise<void>) | null = null;

  constructor(deps: { publish?: (channel: string, event: unknown) => Promise<void> } = {}) {
    this.publishFn = deps.publish || null;
  }

  private touch(job: AgentJob): AgentJob {
    job.updatedAt = new Date().toISOString();
    return job;
  }

  create(input: { ownerId: string; kind: AgentJobKind; sessionId?: string; statusLabel?: string }): AgentJob {
    const now = new Date().toISOString();
    const job: AgentJob = {
      id: randomUUID(),
      ownerId: input.ownerId,
      ...(input.sessionId ? { sessionId: input.sessionId } : {}),
      kind: input.kind,
      status: 'running',
      statusLabel: input.statusLabel || `${KIND_LABELS[input.kind]} in progress`,
      unseen: true,
      createdAt: now,
      updatedAt: now,
    };
    this.jobs.set(job.id, job);
    this.events.set(job.id, []);
    this.append(job.id, 'job_started', { jobId: job.id, kind: job.kind, statusLabel: job.statusLabel });
    return job;
  }

  append(jobId: string, type: string, data: Record<string, unknown>): AgentJobEvent | null {
    const job = this.jobs.get(jobId);
    if (!job) return null;
    const log = this.events.get(jobId) || [];
    const event: AgentJobEvent = { seq: log.length + 1, type, data, at: new Date().toISOString() };
    log.push(event);
    this.events.set(jobId, log);
    this.listeners.get(jobId)?.forEach((handler) => { try { handler(event); } catch { /* closed */ } });
    if (this.publishFn) void this.publishFn(`agent:job:${jobId}`, event).catch(() => undefined);
    return event;
  }

  setStatus(jobId: string, status: AgentJobStatus, patch: Partial<AgentJob> = {}): AgentJob | null {
    const job = this.jobs.get(jobId);
    if (!job) return null;
    job.status = status;
    Object.assign(job, patch);
    this.touch(job);
    this.append(job.id, status === 'completed' ? 'job_completed' : status === 'failed' ? 'job_failed' : 'job_status', {
      jobId: job.id, status, statusLabel: job.statusLabel, summary: job.summary || null,
    });
    return job;
  }

  complete(jobId: string, summary: string, resultPayload?: Record<string, unknown>): AgentJob | null {
    return this.setStatus(jobId, 'completed', {
      summary: summary.slice(0, 240),
      statusLabel: 'Done',
      unseen: true,
      ...(resultPayload ? { resultPayload } : {}),
    });
  }

  fail(jobId: string, error: string): AgentJob | null {
    return this.setStatus(jobId, 'failed', { error: error.slice(0, 400), statusLabel: 'Failed', unseen: true });
  }

  get(jobId: string): AgentJob | null {
    return this.jobs.get(jobId) || null;
  }

  listForOwner(ownerId: string, opts: { status?: string; unseen?: boolean; limit?: number } = {}): AgentJob[] {
    const limit = Math.max(1, Math.min(100, opts.limit || 30));
    return [...this.jobs.values()]
      .filter((job) => job.ownerId === ownerId)
      .filter((job) => !opts.status || job.status === opts.status)
      .filter((job) => opts.unseen === undefined || job.unseen === opts.unseen)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, limit);
  }

  markSeen(jobId: string, ownerId: string): AgentJob | null {
    const job = this.jobs.get(jobId);
    if (!job || job.ownerId !== ownerId) return null;
    job.unseen = false;
    return this.touch(job);
  }

  replay(jobId: string, afterSeq = 0): AgentJobEvent[] {
    return (this.events.get(jobId) || []).filter((event) => event.seq > afterSeq);
  }

  subscribe(jobId: string, handler: (event: AgentJobEvent) => void): () => void {
    const set = this.listeners.get(jobId) || new Set();
    set.add(handler);
    this.listeners.set(jobId, set);
    return () => { set.delete(handler); };
  }
}

type AgentJobRouteDeps = {
  store: Store;
  requireUser: (req: Request, res: Response) => Promise<StoredUser | null>;
  param: (value: string | string[] | undefined) => string;
  now: () => string;
  jobs?: AgentJobStore;
};

const KINDS = new Set<string>(['chat_turn', 'build_propose', 'build_expand', 'space_generate', 'url_digest']);

export function registerAgentJobRoutes(app: Express, deps: AgentJobRouteDeps): AgentJobStore {
  const jobs = deps.jobs || new AgentJobStore({ publish: (channel, event) => deps.store.publish(channel, event) });
  const { requireUser, param } = deps;

  app.post('/api/agent/jobs', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const kind = String(req.body?.kind || '');
    if (!KINDS.has(kind)) return res.status(400).json({ error: 'Unknown job kind.', code: 'BAD_JOB_KIND' });
    const job = jobs.create({
      ownerId: user.id,
      kind: kind as AgentJobKind,
      sessionId: typeof req.body?.sessionId === 'string' ? req.body.sessionId.slice(0, 120) : undefined,
    });
    res.status(202).json(job);
  });

  app.get('/api/agent/jobs', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const unseen = req.query.unseen === '1' ? true : undefined;
    const limit = Math.max(1, Math.min(100, Number(req.query.limit || 30)));
    res.json({ items: jobs.listForOwner(user.id, { status, unseen, limit }) });
  });

  app.get('/api/agent/jobs/:jobId', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const job = jobs.get(param(req.params.jobId));
    if (!job || job.ownerId !== user.id) return res.status(404).json({ error: 'Job not found.', code: 'NOT_FOUND' });
    res.json(job);
  });

  app.post('/api/agent/jobs/:jobId/seen', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const job = jobs.markSeen(param(req.params.jobId), user.id);
    if (!job) return res.status(404).json({ error: 'Job not found.', code: 'NOT_FOUND' });
    res.json(job);
  });

  app.get('/api/agent/jobs/:jobId/stream', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const jobId = param(req.params.jobId);
    const job = jobs.get(jobId);
    if (!job || job.ownerId !== user.id) return res.status(404).json({ error: 'Job not found.', code: 'NOT_FOUND' });
    const headerAfter = Number(req.headers['last-event-id'] || req.query.after || 0);
    const after = Number.isFinite(headerAfter) && headerAfter > 0 ? Math.floor(headerAfter) : 0;
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    (res as unknown as { flushHeaders?: () => void }).flushHeaders?.();
    let closed = false;
    const send = (event: AgentJobEvent) => {
      if (closed) return;
      try { res.write(`id: ${event.seq}\nevent: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`); } catch { /* closed */ }
    };
    for (const event of jobs.replay(jobId, after)) send(event);
    const terminal = job.status === 'completed' || job.status === 'failed';
    if (terminal) {
      try { res.end(); } catch { /* closed */ }
      return;
    }
    const unsubscribe = jobs.subscribe(jobId, (event) => {
      send(event);
      if (event.type === 'job_completed' || event.type === 'job_failed') {
        try { res.end(); } catch { /* closed */ }
      }
    });
    const heartbeat = setInterval(() => { if (!closed) { try { res.write(': keep-alive\n\n'); } catch { /* closed */ } } }, 15_000);
    (heartbeat as unknown as { unref?: () => void }).unref?.();
    const cleanup = () => {
      closed = true;
      unsubscribe();
      clearInterval(heartbeat);
    };
    req.on('close', cleanup);
  });

  return jobs;
}

/** One-sentence completion summary for the orb bubble (first sentence, capped). */
export function jobSummaryFromText(text: string): string {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  const firstSentence = clean.split(/(?<=[.!?])\s+/)[0] || clean;
  return firstSentence.slice(0, 180);
}
