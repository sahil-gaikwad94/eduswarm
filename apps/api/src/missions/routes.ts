/**
 * Mission routes. Every route is behind requireUser; identity comes from
 * the token. Non-members answer 404 (existence-hiding); wrong-role members
 * answer 403. Quiz answers never leave the API pre-grading (public step
 * projection strips them). Errors use {error, code, retryable,
 * correlationId} + X-Correlation-Id header.
 */
import { randomUUID } from 'node:crypto';
import type { Express, NextFunction, Request, Response } from 'express';
import type { Store, StoredUser } from '../store.js';
import { decodeCursor, encodeCursor, isValidId } from '../discovery/schemas.js';
import { jobChannel } from './jobs.js';
import { MissionsError, MissionsService, type MissionsServiceDeps } from './service.js';

type MissionsRouteDeps = {
  store: Store;
  requireUser: (req: Request, res: Response) => Promise<StoredUser | null>;
  param: (value: string | string[] | undefined) => string;
  now: () => string;
  runtime?: string;
  service?: MissionsService;
  serviceDeps?: Omit<MissionsServiceDeps, 'store'>;
};

function fail(res: Response, status: number, error: string, code?: string, extra: Record<string, unknown> = {}) {
  const req = (res as any).req as Request | undefined;
  const correlationId = (req as any)?.correlationId as string | undefined;
  if (status >= 500) console.error({ missions: true, code: code || 'MISSIONS_ERROR', route: req?.path || 'unknown', status });
  const retryable = (extra.retryable as boolean | undefined) ?? (status >= 500 || status === 429);
  return res.status(status).json({ error, ...(code ? { code } : {}), retryable, ...(correlationId ? { correlationId } : {}), ...extra });
}

function failFromError(res: Response, error: unknown, fallback = 'Something went wrong — please retry.', code = 'MISSIONS_ERROR') {
  if (error instanceof MissionsError) {
    return fail(res, error.status, error.message, error.code, { retryable: error.retryable, ...(error.extra || {}) });
  }
  console.error({ missions: true, code, error: String((error as Error)?.message || error).slice(0, 300) });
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

export function registerMissionsRoutes(app: Express, deps: MissionsRouteDeps): MissionsService {
  const service = deps.service || new MissionsService({
    store: deps.store,
    ...(deps.serviceDeps || {}),
  });
  const { requireUser, param } = deps;

  // Per-app buckets (scoped to this registration; mirrors server.ts limiter).
  const buckets = new Map<string, { count: number; resetAt: number }>();  const MAX_BUCKETS = 5000;  function pruneBuckets(nowMs: number): void {    for (const [key, slot] of buckets) if (slot.resetAt <= nowMs) buckets.delete(key);    while (buckets.size > MAX_BUCKETS) {      const oldest = buckets.keys().next().value as string | undefined;      if (!oldest) break;      buckets.delete(oldest);    }  }  function rateLimited(key: string, perMinute: number): boolean {    const nowMs = Date.now();    if (buckets.size > MAX_BUCKETS) pruneBuckets(nowMs);    const slot = buckets.get(key);    if (!slot || slot.resetAt <= nowMs) {      buckets.set(key, { count: 1, resetAt: nowMs + 60_000 });      return false;    }    slot.count += 1;    return slot.count > perMinute;  }


  app.use((req: Request, res: Response, next: NextFunction) => {
    if (!req.path.startsWith('/api/missions')) return next();
    const correlationId = randomUUID();
    (req as any).correlationId = correlationId;
    res.setHeader('X-Correlation-Id', correlationId);
    next();
  });

  const mutation = (req: Request, res: Response, userId: string): boolean => {
    if (rateLimited(`mission-mutate:${userId}`, 60)) {
      fail(res, 429, 'Too many changes — please slow down.', 'RATE_LIMITED');
      return false;
    }
    return true;
  };

  app.post('/api/missions/turn-into-mission', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`mission-job:${user.id}`, 10)) return fail(res, 429, 'Too many mission requests — please slow down.', 'RATE_LIMITED');
      const { key, invalid } = idempotencyKeyFrom(req);
      if (invalid) return fail(res, 400, 'Invalid idempotency key.', 'BAD_IDEMPOTENCY_KEY');
      const out = await service.turnIntoMission(user.id, { chatSessionId: req.body?.chatSessionId }, key);
      res.status(202).json(out);
    } catch (error) { failFromError(res, error, 'The mission could not be started from this chat.'); }
  });

  app.post('/api/missions/plan', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`mission-job:${user.id}`, 10)) return fail(res, 429, 'Too many mission requests — please slow down.', 'RATE_LIMITED');
      const { key, invalid } = idempotencyKeyFrom(req);
      if (invalid) return fail(res, 400, 'Invalid idempotency key.', 'BAD_IDEMPOTENCY_KEY');
      const out = await service.requestPlan(user.id, { spaceId: req.body?.spaceId, outcome: req.body?.outcome, constraints: req.body?.constraints, customConcepts: req.body?.customConcepts }, key);
      res.status(202).json({ missionId: out.mission.id, jobId: out.job.id, status: out.job.status, ...(out.deduplicated ? { deduplicated: true } : {}) });
    } catch (error) { failFromError(res, error, 'The mission plan could not be started.'); }
  });

  app.post('/api/missions', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (!mutation(req, res, user.id)) return;
      const { key, invalid } = idempotencyKeyFrom(req);
      if (invalid) return fail(res, 400, 'Invalid idempotency key.', 'BAD_IDEMPOTENCY_KEY');
      const out = await service.createFromTemplate(user.id, { spaceId: req.body?.spaceId, templateId: req.body?.templateId }, key);
      res.status(201).json({ mission: out.mission, planVersion: { id: out.planVersion.id, version: out.planVersion.version, payloadHash: out.planVersion.payloadHash, status: out.planVersion.status, plan: out.planVersion.plan } });
    } catch (error) { failFromError(res, error, 'The mission could not be created.'); }
  });

  app.get('/api/missions/jobs/:jobId', async (req: Request, res: Response) => {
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

  app.post('/api/missions/jobs/:jobId/cancel', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (!mutation(req, res, user.id)) return;
      const jobId = param(req.params.jobId);
      if (!isValidId(jobId)) return fail(res, 400, 'Invalid job id.', 'INVALID_ID');
      const job = await service.cancelJob(user.id, jobId);
      if (!job) return fail(res, 404, 'Job not found.', 'NOT_FOUND');
      res.json(job);
    } catch (error) { failFromError(res, error, 'The job could not be cancelled.'); }
  });

  app.get('/api/missions/jobs/:jobId/events', async (req: Request, res: Response) => {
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
      if (!res.headersSent) fail(res, 500, 'The job stream could not be opened.', 'MISSIONS_ERROR', { retryable: true });
      else { try { res.end(); } catch { /* already closed */ } }
    }
  });

  app.get('/api/missions', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const limitRaw = Number(req.query.limit || 30);
      const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.floor(limitRaw), 1), 100) : 30;
      const cursorRaw = typeof req.query.cursor === 'string' ? req.query.cursor : undefined;
      const { cursor, invalid } = decodePageCursor(cursorRaw);
      if (invalid) return fail(res, 400, 'Invalid pagination cursor.', 'INVALID_CURSOR');
      const out = await service.listMissions(user.id, {
        spaceId: typeof req.query.spaceId === 'string' ? req.query.spaceId : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        cursor,
        limit,
      });
      res.json({ items: out.items, nextCursor: out.nextCursor ? encodeCursor({ createdAt: out.nextCursor.updatedAt, id: out.nextCursor.id }) : null });
    } catch (error) { failFromError(res, error, 'Missions could not be loaded.'); }
  });

  app.get('/api/missions/:missionId', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const missionId = param(req.params.missionId);
      if (!isValidId(missionId)) return fail(res, 400, 'Invalid mission id.', 'INVALID_ID');
      res.json(await service.getMission(user.id, missionId));
    } catch (error) { failFromError(res, error, 'The mission could not be loaded.'); }
  });

  app.get('/api/missions/:missionId/export', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const missionId = param(req.params.missionId);
      if (!isValidId(missionId)) return fail(res, 400, 'Invalid mission id.', 'INVALID_ID');
      res.json(await service.exportMission(user.id, missionId));
    } catch (error) { failFromError(res, error, 'The mission could not be exported.'); }
  });

  app.get('/api/missions/:missionId/events', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const missionId = param(req.params.missionId);
      if (!isValidId(missionId)) return fail(res, 400, 'Invalid mission id.', 'INVALID_ID');
      let afterSequence: number | undefined;
      if (typeof req.query.afterSequence === 'string') {
        const n = Number(req.query.afterSequence);
        if (!Number.isFinite(n) || n < 0) return fail(res, 400, 'Invalid sequence cursor.', 'INVALID_CURSOR');
        afterSequence = Math.floor(n);
      }
      const limitRaw = Number(req.query.limit || 50);
      const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.floor(limitRaw), 1), 200) : 50;
      res.json({ items: await service.listEvents(user.id, missionId, afterSequence, limit) });
    } catch (error) { failFromError(res, error, 'Mission events could not be loaded.'); }
  });

  app.get('/api/missions/:missionId/plans', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const missionId = param(req.params.missionId);
      if (!isValidId(missionId)) return fail(res, 400, 'Invalid mission id.', 'INVALID_ID');
      res.json({ items: await service.listPlanVersions(user.id, missionId) });
    } catch (error) { failFromError(res, error, 'Plan history could not be loaded.'); }
  });

  app.post('/api/missions/:missionId/approve-plan', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (!mutation(req, res, user.id)) return;
      const missionId = param(req.params.missionId);
      if (!isValidId(missionId)) return fail(res, 400, 'Invalid mission id.', 'INVALID_ID');
      const out = await service.approvePlan(user.id, missionId, {
        planVersion: req.body?.planVersion, payloadHash: req.body?.payloadHash, expectedVersion: req.body?.expectedVersion,
      });
      res.json({ mission: out.mission, planVersion: { version: out.planVersion.version, payloadHash: out.planVersion.payloadHash, status: out.planVersion.status, approval: out.planVersion.approval }, ...(out.deduplicated ? { deduplicated: true } : {}) });
    } catch (error) { failFromError(res, error, 'The plan could not be approved.'); }
  });

  app.post('/api/missions/:missionId/adapt', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`mission-job:${user.id}`, 10)) return fail(res, 429, 'Too many mission requests — please slow down.', 'RATE_LIMITED');
      const missionId = param(req.params.missionId);
      if (!isValidId(missionId)) return fail(res, 400, 'Invalid mission id.', 'INVALID_ID');
      const { key, invalid } = idempotencyKeyFrom(req);
      if (invalid) return fail(res, 400, 'Invalid idempotency key.', 'BAD_IDEMPOTENCY_KEY');
      const out = await service.requestAdaptation(user.id, missionId, { reason: req.body?.reason, customConcepts: req.body?.customConcepts }, key);
      res.status(202).json({ jobId: out.job.id, status: out.job.status, ...(out.deduplicated ? { deduplicated: true } : {}) });
    } catch (error) { failFromError(res, error, 'The adaptation could not be started.'); }
  });

  app.post('/api/missions/:missionId/approve-adaptation', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (!mutation(req, res, user.id)) return;
      const missionId = param(req.params.missionId);
      if (!isValidId(missionId)) return fail(res, 400, 'Invalid mission id.', 'INVALID_ID');
      const out = await service.approveAdaptation(user.id, missionId, {
        payloadHash: req.body?.payloadHash, expectedVersion: req.body?.expectedVersion,
      });
      res.json({ mission: out.mission, planVersion: { version: out.planVersion.version, payloadHash: out.planVersion.payloadHash, status: out.planVersion.status, diff: out.planVersion.diff }, ...(out.deduplicated ? { deduplicated: true } : {}) });
    } catch (error) { failFromError(res, error, 'The adaptation could not be approved.'); }
  });

  app.post('/api/missions/:missionId/pause', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (!mutation(req, res, user.id)) return;
      const missionId = param(req.params.missionId);
      if (!isValidId(missionId)) return fail(res, 400, 'Invalid mission id.', 'INVALID_ID');
      res.json(await service.pauseMission(user.id, missionId, req.body?.expectedVersion));
    } catch (error) { failFromError(res, error, 'The mission could not be paused.'); }
  });

  app.post('/api/missions/:missionId/resume', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (!mutation(req, res, user.id)) return;
      const missionId = param(req.params.missionId);
      if (!isValidId(missionId)) return fail(res, 400, 'Invalid mission id.', 'INVALID_ID');
      res.json(await service.resumeMission(user.id, missionId, req.body?.expectedVersion));
    } catch (error) { failFromError(res, error, 'The mission could not be resumed.'); }
  });

  app.post('/api/missions/:missionId/cancel', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (!mutation(req, res, user.id)) return;
      const missionId = param(req.params.missionId);
      if (!isValidId(missionId)) return fail(res, 400, 'Invalid mission id.', 'INVALID_ID');
      res.json(await service.cancelMission(user.id, missionId, req.body?.expectedVersion));
    } catch (error) { failFromError(res, error, 'The mission could not be cancelled.'); }
  });

  app.post('/api/missions/:missionId/complete-review', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`mission-job:${user.id}`, 10)) return fail(res, 429, 'Too many mission requests — please slow down.', 'RATE_LIMITED');
      const missionId = param(req.params.missionId);
      if (!isValidId(missionId)) return fail(res, 400, 'Invalid mission id.', 'INVALID_ID');
      const { key, invalid } = idempotencyKeyFrom(req);
      if (invalid) return fail(res, 400, 'Invalid idempotency key.', 'BAD_IDEMPOTENCY_KEY');
      const out = await service.requestCompleteReview(user.id, missionId, key);
      res.status(202).json({ jobId: out.job.id, status: out.job.status, ...(out.deduplicated ? { deduplicated: true } : {}) });
    } catch (error) { failFromError(res, error, 'The completion review could not be started.'); }
  });

  app.delete('/api/missions/:missionId', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (!mutation(req, res, user.id)) return;
      const missionId = param(req.params.missionId);
      if (!isValidId(missionId)) return fail(res, 400, 'Invalid mission id.', 'INVALID_ID');
      if (req.body?.confirm !== true && req.query.confirm !== 'true') {
        return fail(res, 400, 'Send {"confirm":true} to delete this mission.', 'CONFIRM_REQUIRED');
      }
      const counts = await service.deleteMission(user.id, missionId);
      res.json({ missionId, deleted: true, counts });
    } catch (error) { failFromError(res, error, 'The mission could not be deleted.'); }
  });

  // ------------------------------------------------------------- step routes

  const stepIdOf = (req: Request, res: Response): string | null => {
    const missionId = param(req.params.missionId);
    const stepId = param(req.params.stepId);
    if (!isValidId(missionId) || !stepId) { fail(res, 400, 'Invalid id.', 'INVALID_ID'); return null; }
    return stepId;
  };
  const missionIdOf = (req: Request) => param(req.params.missionId);

  app.post('/api/missions/:missionId/steps/:stepId/start', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (!mutation(req, res, user.id)) return;
      const stepId = stepIdOf(req, res); if (!stepId) return;
      res.json(await service.startStep(user.id, missionIdOf(req), stepId));
    } catch (error) { failFromError(res, error, 'The step could not be started.'); }
  });

  app.post('/api/missions/:missionId/steps/:stepId/submit', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (!mutation(req, res, user.id)) return;
      const stepId = stepIdOf(req, res); if (!stepId) return;
      const { key, invalid } = idempotencyKeyFrom(req);
      if (invalid) return fail(res, 400, 'Invalid idempotency key.', 'BAD_IDEMPOTENCY_KEY');
      const out = await service.submitStep(user.id, missionIdOf(req), stepId, { output: req.body?.output ?? req.body, idempotencyKey: key });
      res.json({ step: out.step, ...(out.deduplicated ? { deduplicated: true } : {}) });
    } catch (error) { failFromError(res, error, 'The step work could not be submitted.'); }
  });

  app.post('/api/missions/:missionId/steps/:stepId/assess', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`mission-job:${user.id}`, 10)) return fail(res, 429, 'Too many mission requests — please slow down.', 'RATE_LIMITED');
      const stepId = stepIdOf(req, res); if (!stepId) return;
      const { key, invalid } = idempotencyKeyFrom(req);
      if (invalid) return fail(res, 400, 'Invalid idempotency key.', 'BAD_IDEMPOTENCY_KEY');
      const out = await service.requestAssessment(user.id, missionIdOf(req), stepId, key);
      res.status(202).json({ jobId: out.job.id, status: out.job.status, ...(out.deduplicated ? { deduplicated: true } : {}) });
    } catch (error) { failFromError(res, error, 'The assessment could not be started.'); }
  });

  app.post('/api/missions/:missionId/steps/:stepId/attempt', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (!mutation(req, res, user.id)) return;
      const stepId = stepIdOf(req, res); if (!stepId) return;
      res.json(await service.attemptStep(user.id, missionIdOf(req), stepId, { answers: req.body?.answers }));
    } catch (error) { failFromError(res, error, 'The attempt could not be graded.'); }
  });

  app.post('/api/missions/:missionId/steps/:stepId/confirm', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (!mutation(req, res, user.id)) return;
      const stepId = stepIdOf(req, res); if (!stepId) return;
      res.json(await service.confirmStep(user.id, missionIdOf(req), stepId, { confirm: req.body?.confirm }));
    } catch (error) { failFromError(res, error, 'The step could not be confirmed.'); }
  });

  app.post('/api/missions/:missionId/steps/:stepId/skip', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (!mutation(req, res, user.id)) return;
      const stepId = stepIdOf(req, res); if (!stepId) return;
      res.json(await service.skipStep(user.id, missionIdOf(req), stepId, { reason: req.body?.reason }));
    } catch (error) { failFromError(res, error, 'The step could not be skipped.'); }
  });

  return service;
}
