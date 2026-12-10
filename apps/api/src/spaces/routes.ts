/**
 * Space routes. Every route is behind requireUser; identity always comes
 * from the token/user, never the body. Non-members answer 404
 * (existence-hiding); wrong-role members answer 403. Errors use
 * {error, code, retryable, correlationId} + X-Correlation-Id header.
 */
import { randomUUID } from 'node:crypto';
import type { Express, NextFunction, Request, Response } from 'express';
import type { Store, StoredUser } from '../store.js';
import { decodeCursor, encodeCursor, isValidId } from '../discovery/schemas.js';
import { jobChannel } from './jobs.js';
import { SpacesError, SpacesService, type SpacesServiceDeps } from './service.js';
import { SPACE_TEMPLATES, templateConfig } from './templates.js';

type SpacesRouteDeps = {
  store: Store;
  requireUser: (req: Request, res: Response) => Promise<StoredUser | null>;
  param: (value: string | string[] | undefined) => string;
  now: () => string;
  runtime?: string;
  service?: SpacesService;
  serviceDeps?: Omit<SpacesServiceDeps, 'store'>;
};

function fail(res: Response, status: number, error: string, code?: string, extra: Record<string, unknown> = {}) {
  const req = (res as any).req as Request | undefined;
  const correlationId = (req as any)?.correlationId as string | undefined;
  if (status >= 500) console.error({ spaces: true, code: code || 'SPACES_ERROR', route: req?.path || 'unknown', status });
  const retryable = (extra.retryable as boolean | undefined) ?? (status >= 500 || status === 429);
  return res.status(status).json({ error, ...(code ? { code } : {}), retryable, ...(correlationId ? { correlationId } : {}), ...extra });
}

function failFromError(res: Response, error: unknown, fallback = 'Something went wrong — please retry.', code = 'SPACES_ERROR') {
  if (error instanceof SpacesError) {
    return fail(res, error.status, error.message, error.code, { retryable: error.retryable, ...(error.extra || {}) });
  }
  console.error({ spaces: true, code, error: String((error as Error)?.message || error).slice(0, 300) });
  return fail(res, 500, fallback, code, { retryable: true });
}

function idempotencyKeyFrom(req: Request): { key?: string; invalid: boolean } {
  const header = req.headers['idempotency-key'];
  const headerStr = Array.isArray(header) ? header[0] : header;
  const raw = (typeof headerStr === 'string' && headerStr.length > 0) ? headerStr : req.body?.idempotencyKey;
  if (raw === undefined || raw === null || raw === '') return { invalid: false };
  if (typeof raw !== 'string' || !isValidId(raw) || raw.length > 128) return { invalid: true };
  return { key: raw, invalid: false };
}

/** Page cursors here key on updatedAt; discovery cursors key on createdAt. */
function decodePageCursor(raw: string | undefined): { cursor: { updatedAt: string; id: string } | null; invalid: boolean } {
  if (!raw) return { cursor: null, invalid: false };
  const decoded = decodeCursor(raw);
  if (!decoded) return { cursor: null, invalid: true };
  return { cursor: { updatedAt: decoded.createdAt, id: decoded.id }, invalid: false };
}

export function registerSpacesRoutes(app: Express, deps: SpacesRouteDeps): SpacesService {
  const service = deps.service || new SpacesService({
    store: deps.store,
    ...(deps.serviceDeps || {}),
  });
  const { requireUser, param } = deps;

  // Per-app buckets (scoped to this registration; mirrors server.ts limiter).
  const buckets = new Map<string, { count: number; resetAt: number }>();  const MAX_BUCKETS = 5000;  function pruneBuckets(nowMs: number): void {    for (const [key, slot] of buckets) if (slot.resetAt <= nowMs) buckets.delete(key);    while (buckets.size > MAX_BUCKETS) {      const oldest = buckets.keys().next().value as string | undefined;      if (!oldest) break;      buckets.delete(oldest);    }  }  function rateLimited(key: string, perMinute: number): boolean {    const nowMs = Date.now();    if (buckets.size > MAX_BUCKETS) pruneBuckets(nowMs);    const slot = buckets.get(key);    if (!slot || slot.resetAt <= nowMs) {      buckets.set(key, { count: 1, resetAt: nowMs + 60_000 });      return false;    }    slot.count += 1;    return slot.count > perMinute;  }


  app.use((req: Request, res: Response, next: NextFunction) => {
    if (!req.path.startsWith('/api/spaces')) return next();
    const correlationId = randomUUID();
    (req as any).correlationId = correlationId;
    res.setHeader('X-Correlation-Id', correlationId);
    next();
  });

  app.get('/api/spaces/templates', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    res.json(SPACE_TEMPLATES.map((t) => ({
      templateId: t.templateId,
      title: t.title,
      goal: t.goal,
      goalText: t.goalText,
      config: templateConfig(t),
    })));
  });

  app.post('/api/spaces/design', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`space-design:${user.id}`, 10)) return fail(res, 429, 'Too many design requests — please slow down.', 'RATE_LIMITED');
      const { key, invalid } = idempotencyKeyFrom(req);
      if (invalid) return fail(res, 400, 'Invalid idempotency key.', 'BAD_IDEMPOTENCY_KEY');
      const { job, deduplicated } = await service.designSpace(user.id, { goalText: req.body?.goalText, answers: req.body?.answers }, key);
      res.status(202).json({ jobId: job.id, status: job.status, ...(deduplicated ? { deduplicated: true } : {}) });
    } catch (error) { failFromError(res, error, 'The space design could not be started.'); }
  });

  app.get('/api/spaces/jobs/:jobId', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const jobId = param(req.params.jobId);
      if (!isValidId(jobId)) return fail(res, 400, 'Invalid job id.', 'INVALID_ID');
      const job = await service.getJob(user.id, jobId);
      if (!job) return fail(res, 404, 'Job not found.', 'NOT_FOUND');
      res.json(job);
    } catch (error) { failFromError(res, error, 'The job could not be loaded.'); }
  });

  app.post('/api/spaces/jobs/:jobId/cancel', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const jobId = param(req.params.jobId);
      if (!isValidId(jobId)) return fail(res, 400, 'Invalid job id.', 'INVALID_ID');
      const job = await service.cancelJob(user.id, jobId);
      if (!job) return fail(res, 404, 'Job not found.', 'NOT_FOUND');
      res.json(job);
    } catch (error) { failFromError(res, error, 'The job could not be cancelled.'); }
  });

  app.get('/api/spaces/jobs/:jobId/events', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    let heartbeat: ReturnType<typeof setInterval> | null = null;
    let unsubscribe: (() => Promise<void>) | null = null;
    let closed = false;
    const cleanup = () => {
      if (closed) return;
      closed = true;
      if (heartbeat) { clearInterval(heartbeat); heartbeat = null; }
      if (unsubscribe) void unsubscribe().catch(() => undefined);
    };
    req.on('close', cleanup);
    try {
      const jobId = param(req.params.jobId);
      if (!isValidId(jobId)) return res.status(404).end();
      const job = await service.getJob(user.id, jobId);
      if (!job) return res.status(404).end();
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      (res as any).flushHeaders?.();
      res.write(`data: ${JSON.stringify(job)}\n\n`);
      unsubscribe = await deps.store.subscribe(jobChannel(jobId), (event) => {
        try { res.write(`data: ${JSON.stringify(event)}\n\n`); } catch { /* closed */ }
      });
      if (closed) {
        void unsubscribe().catch(() => undefined);
        unsubscribe = null;
        return;
      }
      heartbeat = setInterval(() => { try { res.write(': keep-alive\n\n'); } catch { /* closed */ } }, 15_000);
      (heartbeat as { unref?: () => void }).unref?.();
    } catch {
      if (heartbeat) { clearInterval(heartbeat); heartbeat = null; }
      if (unsubscribe) void unsubscribe().catch(() => undefined);
      if (!res.headersSent) fail(res, 500, 'The job stream could not be opened.', 'SPACES_ERROR', { retryable: true });
      else { try { res.end(); } catch { /* already closed */ } }
    }
  });

  app.post('/api/spaces', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`space-mutate:${user.id}`, 60)) return fail(res, 429, 'Too many changes — please slow down.', 'RATE_LIMITED');
      const { key, invalid } = idempotencyKeyFrom(req);
      if (invalid) return fail(res, 400, 'Invalid idempotency key.', 'BAD_IDEMPOTENCY_KEY');
      const out = await service.createSpace(user.id, {
        templateId: req.body?.templateId,
        config: req.body?.config,
        draftHash: req.body?.draftHash,
        idempotencyKey: key,
      });
      res.status(out.deduplicated ? 200 : 201).json(out.space);
    } catch (error) { failFromError(res, error, 'The space could not be created.'); }
  });

  app.get('/api/spaces', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const limitRaw = Number(req.query.limit || 30);
      const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.floor(limitRaw), 1), 100) : 30;
      const cursorRaw = typeof req.query.cursor === 'string' ? req.query.cursor : undefined;
      const { cursor, invalid } = decodePageCursor(cursorRaw);
      if (invalid) return fail(res, 400, 'Invalid pagination cursor.', 'INVALID_CURSOR');
      const out = await service.listSpaces(user.id, cursor, limit);
      res.json({ items: out.items, nextCursor: out.nextCursor ? encodeCursor({ createdAt: out.nextCursor.updatedAt, id: out.nextCursor.id }) : null });
    } catch (error) { failFromError(res, error, 'Spaces could not be loaded.'); }
  });

  app.get('/api/spaces/:spaceId', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const spaceId = param(req.params.spaceId);
      if (!isValidId(spaceId)) return fail(res, 400, 'Invalid space id.', 'INVALID_ID');
      const found = await service.getSpaceWithRole(spaceId, user.id);
      if (!found) return fail(res, 404, 'Space not found.', 'NOT_FOUND');
      res.json({ ...found.space, role: found.role, members: found.members });
    } catch (error) { failFromError(res, error, 'The space could not be loaded.'); }
  });

  app.patch('/api/spaces/:spaceId', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`space-mutate:${user.id}`, 60)) return fail(res, 429, 'Too many changes — please slow down.', 'RATE_LIMITED');
      const spaceId = param(req.params.spaceId);
      if (!isValidId(spaceId)) return fail(res, 400, 'Invalid space id.', 'INVALID_ID');
      const space = await service.updateSpace(user.id, spaceId, req.body || {}, req.body?.expectedVersion);
      res.json(space);
    } catch (error) { failFromError(res, error, 'The space could not be updated.'); }
  });

  app.post('/api/spaces/:spaceId/archive', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`space-mutate:${user.id}`, 60)) return fail(res, 429, 'Too many changes — please slow down.', 'RATE_LIMITED');
      const spaceId = param(req.params.spaceId);
      if (!isValidId(spaceId)) return fail(res, 400, 'Invalid space id.', 'INVALID_ID');
      res.json(await service.archiveSpace(user.id, spaceId, req.body?.expectedVersion));
    } catch (error) { failFromError(res, error, 'The space could not be archived.'); }
  });

  app.post('/api/spaces/:spaceId/restore', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`space-mutate:${user.id}`, 60)) return fail(res, 429, 'Too many changes — please slow down.', 'RATE_LIMITED');
      const spaceId = param(req.params.spaceId);
      if (!isValidId(spaceId)) return fail(res, 400, 'Invalid space id.', 'INVALID_ID');
      res.json(await service.restoreSpace(user.id, spaceId, req.body?.expectedVersion));
    } catch (error) { failFromError(res, error, 'The space could not be restored.'); }
  });

  app.delete('/api/spaces/:spaceId', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`space-mutate:${user.id}`, 60)) return fail(res, 429, 'Too many changes — please slow down.', 'RATE_LIMITED');
      const spaceId = param(req.params.spaceId);
      if (!isValidId(spaceId)) return fail(res, 400, 'Invalid space id.', 'INVALID_ID');
      if (req.body?.confirm !== true && req.query.confirm !== 'true') {
        return fail(res, 400, 'Send {"confirm":true} to delete this space and its missions (linked sources are kept).', 'CONFIRM_REQUIRED');
      }
      const counts = await service.deleteSpace(user.id, spaceId);
      res.json({ spaceId, deleted: true, counts });
    } catch (error) { failFromError(res, error, 'The space could not be deleted.'); }
  });

  app.get('/api/spaces/:spaceId/versions', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const spaceId = param(req.params.spaceId);
      if (!isValidId(spaceId)) return fail(res, 400, 'Invalid space id.', 'INVALID_ID');
      const limitRaw = Number(req.query.limit || 50);
      const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.floor(limitRaw), 1), 200) : 50;
      res.json({ items: await service.listVersions(user.id, spaceId, limit) });
    } catch (error) { failFromError(res, error, 'Space history could not be loaded.'); }
  });

  app.get('/api/spaces/:spaceId/members', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const spaceId = param(req.params.spaceId);
      if (!isValidId(spaceId)) return fail(res, 400, 'Invalid space id.', 'INVALID_ID');
      res.json({ items: await service.listMembers(user.id, spaceId) });
    } catch (error) { failFromError(res, error, 'Members could not be loaded.'); }
  });

  app.post('/api/spaces/:spaceId/members', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`space-mutate:${user.id}`, 60)) return fail(res, 429, 'Too many changes — please slow down.', 'RATE_LIMITED');
      const spaceId = param(req.params.spaceId);
      if (!isValidId(spaceId)) return fail(res, 400, 'Invalid space id.', 'INVALID_ID');
      res.status(201).json(await service.addMember(user.id, spaceId, { userId: req.body?.userId, role: req.body?.role }));
    } catch (error) { failFromError(res, error, 'The member could not be added.'); }
  });

  app.delete('/api/spaces/:spaceId/members/:userId', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`space-mutate:${user.id}`, 60)) return fail(res, 429, 'Too many changes — please slow down.', 'RATE_LIMITED');
      const spaceId = param(req.params.spaceId);
      const targetId = param(req.params.userId);
      if (!isValidId(spaceId) || !targetId) return fail(res, 400, 'Invalid id.', 'INVALID_ID');
      res.json(await service.removeMember(user.id, spaceId, targetId));
    } catch (error) { failFromError(res, error, 'The member could not be removed.'); }
  });

  app.post('/api/spaces/:spaceId/sources', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`space-mutate:${user.id}`, 60)) return fail(res, 429, 'Too many changes — please slow down.', 'RATE_LIMITED');
      const spaceId = param(req.params.spaceId);
      const sourceId = req.body?.sourceId;
      if (!isValidId(spaceId)) return fail(res, 400, 'Invalid space id.', 'INVALID_ID');
      if (typeof sourceId !== 'string' || !isValidId(sourceId)) return fail(res, 400, 'Invalid source id.', 'INVALID_ID');
      res.json(await service.linkSource(user.id, spaceId, sourceId));
    } catch (error) { failFromError(res, error, 'The source could not be linked.'); }
  });

  app.delete('/api/spaces/:spaceId/sources/:sourceId', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`space-mutate:${user.id}`, 60)) return fail(res, 429, 'Too many changes — please slow down.', 'RATE_LIMITED');
      const spaceId = param(req.params.spaceId);
      const sourceId = param(req.params.sourceId);
      if (!isValidId(spaceId) || !isValidId(sourceId)) return fail(res, 400, 'Invalid id.', 'INVALID_ID');
      res.json(await service.unlinkSource(user.id, spaceId, sourceId));
    } catch (error) { failFromError(res, error, 'The source could not be unlinked.'); }
  });

  return service;
}
