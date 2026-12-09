/**
 * Sources routes (Part II). Every route is behind requireUser; ownerId
 * always comes from the token/user, never the body. Foreign
 * sources/artifacts/jobs/files answer 404 (existence-hiding). Errors use
 * {error, code, retryable, correlationId} + X-Correlation-Id header.
 * Registration order matters: literal segments (export, jobs, uploads)
 * are mounted before :sourceId routes.
 */
import { randomUUID } from 'node:crypto';
import type { Express, NextFunction, Request, Response } from 'express';
import type { Store, StoredUser } from '../store.js';
import type { DiscoveryRepository } from '../discovery/repository.js';
import { decodeCursor, encodeCursor, isValidId } from './schemas.js';
import { SourcesError, SourcesService, type SourcesServiceDeps } from './service.js';
import { jobChannel } from './jobs.js';
import { MAX_FILE_BYTES, sanitizeFilename } from './policy.js';

type SourcesRouteDeps = {
  store: Store;
  requireUser: (req: Request, res: Response) => Promise<StoredUser | null>;
  param: (value: string | string[] | undefined) => string;
  now: () => string;
  runtime?: string;
  service?: SourcesService;
  serviceDeps?: Omit<SourcesServiceDeps, 'store'>;
  discoveryService?: { repository: () => Promise<DiscoveryRepository> };
};

const buckets = new Map<string, { count: number; resetAt: number }>();
const MAX_BUCKETS = 5000;
function pruneBuckets(nowMs: number): void {
  for (const [key, slot] of buckets) if (slot.resetAt <= nowMs) buckets.delete(key);
  while (buckets.size > MAX_BUCKETS) {
    const oldest = buckets.keys().next().value as string | undefined;
    if (!oldest) break;
    buckets.delete(oldest);
  }
}
function rateLimited(key: string, perMinute: number): boolean {
  const nowMs = Date.now();
  if (buckets.size > MAX_BUCKETS) pruneBuckets(nowMs);
  const slot = buckets.get(key);
  if (!slot || slot.resetAt <= nowMs) {
    buckets.set(key, { count: 1, resetAt: nowMs + 60_000 });
    return false;
  }
  slot.count += 1;
  return slot.count > perMinute;
}

function fail(res: Response, status: number, error: string, code?: string, extra: Record<string, unknown> = {}) {
  const req = (res as any).req as Request | undefined;
  const correlationId = (req as any)?.correlationId as string | undefined;
  if (status >= 500) console.error({ sources: true, code: code || 'SOURCES_ERROR', route: req?.path || 'unknown', status });
  const retryable = (extra.retryable as boolean | undefined) ?? (status >= 500 || status === 429);
  return res.status(status).json({ error, ...(code ? { code } : {}), retryable, ...(correlationId ? { correlationId } : {}), ...extra });
}

function failFromError(res: Response, error: unknown, fallback = 'Something went wrong — please retry.', code = 'SOURCES_ERROR') {
  if (error instanceof SourcesError) return fail(res, error.status, error.message, error.code, { retryable: error.retryable });
  console.error({ sources: true, code, error: String((error as Error)?.message || error).slice(0, 300) });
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

export function registerSourcesRoutes(app: Express, deps: SourcesRouteDeps): SourcesService {
  const service = deps.service || new SourcesService({
    store: deps.store,
    discoveryService: deps.discoveryService,
    ...(deps.serviceDeps || {}),
  });
  const { requireUser, param } = deps;

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (!req.path.startsWith('/api/sources') && !req.path.startsWith('/api/artifacts')) return next();
    const correlationId = randomUUID();
    (req as any).correlationId = correlationId;
    res.setHeader('X-Correlation-Id', correlationId);
    next();
  });

  // --------------------------------------------------------------- imports

  app.post('/api/sources/import', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`src-import:${user.id}`, 10)) return fail(res, 429, 'Too many imports — please slow down.', 'RATE_LIMITED');
      const { key, invalid } = idempotencyKeyFrom(req);
      if (invalid) return fail(res, 400, 'Invalid idempotency key.', 'BAD_IDEMPOTENCY_KEY');
      if (req.body?.transcript !== undefined && typeof req.body.transcript !== 'string') return fail(res, 400, 'transcript must be text.', 'BAD_TRANSCRIPT');
      if (req.body?.options !== undefined && (typeof req.body.options !== 'object' || req.body.options === null || Array.isArray(req.body.options))) return fail(res, 400, 'options must be an object.', 'BAD_OPTIONS');
      const out = await service.importUrl(user.id, req.body?.url, {
        transcript: typeof req.body?.transcript === 'string' ? req.body.transcript : (typeof req.body?.options?.transcript === 'string' ? req.body.options.transcript : undefined),
        pdf: Boolean(req.body?.options?.pdf),
        idempotencyKey: key,
      });
      if (out.deduplicated && !out.job) return res.status(200).json({ sourceId: out.source.id, status: out.source.status, deduplicated: true });
      res.status(202).json({ jobId: out.job!.id, sourceId: out.source.id, status: out.job!.status, ...(out.deduplicated ? { deduplicated: true } : {}) });
    } catch (error) { failFromError(res, error, 'The import could not be started.'); }
  });

  app.post('/api/sources/import-repo', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`src-import:${user.id}`, 10)) return fail(res, 429, 'Too many imports — please slow down.', 'RATE_LIMITED');
      const { key, invalid } = idempotencyKeyFrom(req);
      if (invalid) return fail(res, 400, 'Invalid idempotency key.', 'BAD_IDEMPOTENCY_KEY');
      const out = await service.importRepo(user.id, req.body?.url, { idempotencyKey: key });
      if (out.deduplicated && !out.job) return res.status(200).json({ sourceId: out.source.id, status: out.source.status, deduplicated: true });
      res.status(202).json({ jobId: out.job!.id, sourceId: out.source.id, status: out.job!.status, ...(out.deduplicated ? { deduplicated: true } : {}) });
    } catch (error) { failFromError(res, error, 'The repository import could not be started.'); }
  });

  // --------------------------------------------------------------- uploads

  app.post('/api/sources/uploads', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`src-upload-intent:${user.id}`, 10)) return fail(res, 429, 'Too many uploads — please slow down.', 'RATE_LIMITED');
      const out = await service.createUploadIntent(user.id, {
        filename: req.body?.filename, sizeBytes: req.body?.sizeBytes, sha256: req.body?.sha256, sourceId: req.body?.sourceId,
      });
      res.status(201).json({ uploadId: out.uploadId, sourceId: out.sourceId });
    } catch (error) { failFromError(res, error, 'The upload could not be started.'); }
  });

  app.put('/api/sources/uploads/:uploadId/content', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`src-upload-put:${user.id}`, 10)) {
        req.resume?.();
        return fail(res, 429, 'Too many uploads — please slow down.', 'RATE_LIMITED');
      }
      const uploadId = param(req.params.uploadId);
      if (!isValidId(uploadId)) { req.resume?.(); return fail(res, 400, 'Invalid upload id.', 'INVALID_ID'); }
      const declared = Number(req.headers['content-length'] || 0);
      if (declared > MAX_FILE_BYTES) { req.resume?.(); return fail(res, 413, 'That file is larger than the 25 MB import cap.', 'TOO_LARGE'); }
      const shaHeader = req.headers['x-sha256'];
      const out = await service.completeUpload(user.id, uploadId, req as any, {
        contentLength: Number.isFinite(declared) && declared > 0 ? declared : undefined,
        sha256: typeof shaHeader === 'string' ? shaHeader : Array.isArray(shaHeader) ? shaHeader[0] : undefined,
      });
      if (out.deduplicated) {
        return res.status(200).json({ sourceId: out.source.id, status: out.source.status, deduplicated: true, ...(out.version ? { versionId: out.version.id } : {}) });
      }
      res.status(202).json({ jobId: out.job!.id, sourceId: out.source.id, status: out.job!.status, versionId: out.version!.id });
    } catch (error) { failFromError(res, error, 'The upload could not be stored.'); }
  });

  // ------------------------------------------------------ literal segments

  app.get('/api/sources/export', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try { res.json(await service.exportData(user.id)); }
    catch (error) { failFromError(res, error, 'Your sources could not be exported.'); }
  });

  app.get('/api/sources/jobs/:jobId', async (req: Request, res: Response) => {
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

  app.post('/api/sources/jobs/:jobId/cancel', async (req: Request, res: Response) => {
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

  app.get('/api/sources/jobs/:jobId/events', async (req: Request, res: Response) => {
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
      if (!res.headersSent) fail(res, 500, 'The job stream could not be opened.', 'SOURCES_ERROR', { retryable: true });
      else { try { res.end(); } catch { /* already closed */ } }
    }
  });

  // ------------------------------------------------------------ source reads

  app.get('/api/sources', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const limitRaw = Number(req.query.limit || 30);
      const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.floor(limitRaw), 1), 100) : 30;
      const cursorRaw = typeof req.query.cursor === 'string' ? req.query.cursor : undefined;
      const cursor = cursorRaw ? decodeCursor(cursorRaw) : null;
      if (cursorRaw && !cursor) return fail(res, 400, 'Invalid pagination cursor.', 'INVALID_CURSOR');
      const out = await service.listSources(user.id, cursor, limit);
      res.json({ items: out.items, nextCursor: out.nextCursor ? encodeCursor(out.nextCursor) : null });
    } catch (error) { failFromError(res, error, 'Sources could not be loaded.'); }
  });

  app.get('/api/sources/:sourceId/delete-preview', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const sourceId = param(req.params.sourceId);
      if (!isValidId(sourceId)) return fail(res, 400, 'Invalid source id.', 'INVALID_ID');
      const preview = await service.deletePreview(user.id, sourceId);
      if (!preview) return fail(res, 404, 'Source not found.', 'NOT_FOUND');
      res.json(preview);
    } catch (error) { failFromError(res, error, 'The delete preview could not be loaded.'); }
  });

  app.get('/api/sources/:sourceId', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const sourceId = param(req.params.sourceId);
      if (!isValidId(sourceId)) return fail(res, 400, 'Invalid source id.', 'INVALID_ID');
      const detail = await service.getSourceDetail(user.id, sourceId);
      if (!detail) return fail(res, 404, 'Source not found.', 'NOT_FOUND');
      res.json(detail);
    } catch (error) { failFromError(res, error, 'The source could not be loaded.'); }
  });

  app.get('/api/sources/:sourceId/versions/:versionId/sections', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const sourceId = param(req.params.sourceId);
      const versionId = param(req.params.versionId);
      if (!isValidId(sourceId) || !isValidId(versionId)) return fail(res, 400, 'Invalid id.', 'INVALID_ID');
      const cursorRaw = typeof req.query.cursor === 'string' ? req.query.cursor : undefined;
      let cursorIndex: number | null = null;
      if (cursorRaw) {
        const decoded = decodeCursor(cursorRaw);
        const n = decoded ? Number(decoded.id) : Number(cursorRaw);
        if (!Number.isFinite(n)) return fail(res, 400, 'Invalid pagination cursor.', 'INVALID_CURSOR');
        cursorIndex = n;
      }
      const limitRaw = Number(req.query.limit || 50);
      const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.floor(limitRaw), 1), 200) : 50;
      const out = await service.listSections(user.id, sourceId, versionId, cursorIndex, limit);
      if (!out) return fail(res, 404, 'Source or version not found.', 'NOT_FOUND');
      res.json({
        items: out.items,
        total: out.total,
        nextCursor: out.nextCursorIndex !== null ? encodeCursor({ createdAt: '', id: String(out.nextCursorIndex) }) : null,
      });
    } catch (error) { failFromError(res, error, 'Sections could not be loaded.'); }
  });

  app.get('/api/sources/:sourceId/file', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const sourceId = param(req.params.sourceId);
      if (!isValidId(sourceId)) return fail(res, 400, 'Invalid source id.', 'INVALID_ID');
      const versionId = typeof req.query.versionId === 'string' ? req.query.versionId : undefined;
      const file = await service.getSourceFile(user.id, sourceId, versionId);
      if (!file) return fail(res, 404, 'Source file not found.', 'NOT_FOUND');
      res.setHeader('Content-Type', file.mime);
      res.setHeader('Content-Length', String(file.buffer.length));
      const inline = file.kind === 'image';
      res.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename="${sanitizeFilename(file.filename).replace(/"/g, '')}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(file.buffer);
    } catch (error) { failFromError(res, error, 'The file could not be loaded.'); }
  });

  // ------------------------------------------------------------ transforms

  app.post('/api/sources/:sourceId/transform', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`src-transform:${user.id}`, 10)) return fail(res, 429, 'Too many transformation requests — please slow down.', 'RATE_LIMITED');
      const sourceId = param(req.params.sourceId);
      if (!isValidId(sourceId)) return fail(res, 400, 'Invalid source id.', 'INVALID_ID');
      const { key, invalid } = idempotencyKeyFrom(req);
      if (invalid) return fail(res, 400, 'Invalid idempotency key.', 'BAD_IDEMPOTENCY_KEY');
      if (req.body?.force !== undefined && typeof req.body.force !== 'boolean') return fail(res, 400, 'force must be true or false.', 'BAD_FORCE');
      const out = await service.requestTransform(user.id, sourceId, {
        type: req.body?.type, depth: req.body?.depth, outcome: req.body?.outcome,
        sourceVersionId: req.body?.sourceVersionId, compareSourceId: req.body?.compareSourceId,
        mode: req.body?.mode, idempotencyKey: key, force: Boolean(req.body?.force),
      });
      if (out.artifact) {
        return res.status(200).json({
          artifactId: out.artifact.id, status: out.artifact.status, deduplicated: true,
          ...(out.artifact.reason ? { reason: out.artifact.reason } : {}),
        });
      }
      res.status(202).json({ jobId: out.job.id, sourceId, status: out.job.status, type: req.body?.type, ...(out.deduplicated ? { deduplicated: true } : {}) });
    } catch (error) { failFromError(res, error, 'The transformation could not be started.'); }
  });

  app.post('/api/sources/:sourceId/ask', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`src-ask:${user.id}`, 20)) return fail(res, 429, 'Too many questions — please slow down.', 'RATE_LIMITED');
      const sourceId = param(req.params.sourceId);
      if (!isValidId(sourceId)) return fail(res, 400, 'Invalid source id.', 'INVALID_ID');
      const { key, invalid } = idempotencyKeyFrom(req);
      if (invalid) return fail(res, 400, 'Invalid idempotency key.', 'BAD_IDEMPOTENCY_KEY');
      if (req.body?.force !== undefined && typeof req.body.force !== 'boolean') return fail(res, 400, 'force must be true or false.', 'BAD_FORCE');
      const out = await service.requestAsk(user.id, sourceId, {
        question: req.body?.question, mode: req.body?.mode, idempotencyKey: key, force: Boolean(req.body?.force),
      });
      if (out.artifact) {
        return res.status(200).json({ artifactId: out.artifact.id, status: out.artifact.status, deduplicated: true, ...(out.artifact.reason ? { reason: out.artifact.reason } : {}) });
      }
      res.status(202).json({ jobId: out.job.id, sourceId, status: out.job.status, ...(out.deduplicated ? { deduplicated: true } : {}) });
    } catch (error) { failFromError(res, error, 'The question could not be started.'); }
  });

  // --------------------------------------------------------------- artifacts

  app.get('/api/artifacts/:artifactId', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const artifactId = param(req.params.artifactId);
      if (!isValidId(artifactId)) return fail(res, 400, 'Invalid artifact id.', 'INVALID_ID');
      const artifact = await service.getArtifact(user.id, artifactId);
      if (!artifact) return fail(res, 404, 'Artifact not found.', 'NOT_FOUND');
      res.json(service.publicArtifact(artifact));
    } catch (error) { failFromError(res, error, 'The artifact could not be loaded.'); }
  });

  app.post('/api/artifacts/:artifactId/attempts', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`src-attempts:${user.id}`, 60)) return fail(res, 429, 'Too many attempts — please slow down.', 'RATE_LIMITED');
      const artifactId = param(req.params.artifactId);
      if (!isValidId(artifactId)) return fail(res, 400, 'Invalid artifact id.', 'INVALID_ID');
      const out = await service.attemptArtifact(user.id, artifactId, req.body?.answers);
      if (!out) return fail(res, 404, 'Artifact not found.', 'NOT_FOUND');
      res.status(201).json(out);
    } catch (error) { failFromError(res, error, 'The attempt could not be recorded.'); }
  });

  // ----------------------------------------------------------------- delete

  app.delete('/api/sources/:sourceId', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const sourceId = param(req.params.sourceId);
      if (!isValidId(sourceId)) return fail(res, 400, 'Invalid source id.', 'INVALID_ID');
      if (req.body?.confirm !== true) return fail(res, 400, 'Send {"confirm":true} to delete this source and its derivatives.', 'CONFIRM_REQUIRED');
      const deleted = await service.deleteSource(user.id, sourceId);
      if (!deleted) return fail(res, 404, 'Source not found.', 'NOT_FOUND');
      res.json({ sourceId, deleted: true });
    } catch (error) { failFromError(res, error, 'The source could not be deleted.'); }
  });

  return service;
}
