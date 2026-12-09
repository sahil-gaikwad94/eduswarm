/**
 * Discovery routes. Every route is behind requireUser; ownerId always
 * comes from the token/user, never the body. Foreign runs/follows/saved
 * rows answer 404 (existence-hiding). Errors use {error, code} and never
 * leak stack traces.
 */
import { randomUUID } from 'node:crypto';
import type { Express, NextFunction, Request, Response } from 'express';
import type { Store, StoredUser } from '../store.js';
import { runChannel } from './jobs.js';
import { CooldownError, DiscoveryService, FollowLimitError, InvalidCursorError, NotFoundError, OriginalNotTransformableError } from './service.js';
import type { DiscoveryServiceDeps } from './service.js';
import {
  FOLLOW_KINDS, decodeCursor, encodeCursor, isValidId, parseView,
  sanitizeStringArray, sanitizeText, type FollowKind,
} from './schemas.js';

type DiscoveryRouteDeps = {
  store: Store;
  requireUser: (req: Request, res: Response) => Promise<StoredUser | null>;
  param: (value: string | string[] | undefined) => string;
  now: () => string;
  runtime?: string;
  service?: DiscoveryService;
  serviceDeps?: Omit<DiscoveryServiceDeps, 'store'>;
};

// Per-user in-process buckets (mirrors server.ts limiter pattern, capped).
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
  if (status >= 500) {
    console.error({ discovery: true, code: code || 'DISCOVERY_ERROR', route: req?.path || 'unknown', status });
  }
  const retryable = (extra.retryable as boolean | undefined) ?? (status >= 500 || status === 429);
  return res.status(status).json({ error, ...(code ? { code } : {}), retryable, ...(correlationId ? { correlationId } : {}), ...extra });
}

function catchFail(req: Request, res: Response, message: string, code: string, error?: unknown) {
  console.error({ discovery: true, code, route: req.path, correlationId: (req as any).correlationId, error: String((error as Error)?.message || error || '').slice(0, 300) });
  return fail(res, 500, message, code, { retryable: true });
}

/** Non-empty header key wins; empty-string header falls through to body. */
function idempotencyKeyFrom(req: Request): { key?: string; invalid: boolean } {
  const header = req.headers['idempotency-key'];
  const headerStr = Array.isArray(header) ? header[0] : header;
  const raw = (typeof headerStr === 'string' && headerStr.length > 0) ? headerStr : req.body?.idempotencyKey;
  if (raw === undefined || raw === null || raw === '') return { invalid: false };
  if (typeof raw !== 'string' || !isValidId(raw)) return { invalid: true };
  return { key: raw, invalid: false };
}

export function registerDiscoveryRoutes(app: Express, deps: DiscoveryRouteDeps): DiscoveryService {
  const service = deps.service || new DiscoveryService({
    store: deps.store,
    runtimeUrl: deps.runtime,
    ...(deps.serviceDeps || {}),
  });
  const { requireUser, param } = deps;

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (!req.path.startsWith('/api/discover')) return next();
    const correlationId = randomUUID();
    (req as any).correlationId = correlationId;
    res.setHeader('X-Correlation-Id', correlationId);
    next();
  });

  app.get('/api/discover/feed', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const view = parseView(req.query.view);
      if (!view) return fail(res, 400, 'Unknown feed view.', 'BAD_VIEW');
      if (req.query.cursor !== undefined && typeof req.query.cursor !== 'string') return fail(res, 400, 'Invalid pagination cursor.', 'INVALID_CURSOR');
      const cursorRaw = typeof req.query.cursor === 'string' ? req.query.cursor : undefined;
      const cursor = cursorRaw ? decodeCursor(cursorRaw) : null;
      if (cursorRaw && !cursor) return fail(res, 400, 'Invalid pagination cursor.', 'INVALID_CURSOR');
      const out = await service.getFeed(user.id, view, cursor);
      res.json(out);
    } catch (error) {
      if (error instanceof InvalidCursorError) return fail(res, 400, 'Invalid pagination cursor.', 'INVALID_CURSOR');
      fail(res, 500, 'The feed could not be loaded — please retry.', 'DISCOVERY_ERROR');
    }
  });

  app.post('/api/discover/refresh', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`discover-refresh:${user.id}`, 10)) {
        return fail(res, 429, 'Too many refresh requests — please slow down.', 'RATE_LIMITED');
      }
      const view = parseView(req.body?.view ?? 'for-you');
      if (!view) return fail(res, 400, 'Unknown feed view.', 'BAD_VIEW');
      const { key: idempotencyKey, invalid } = idempotencyKeyFrom(req);
      if (invalid) return fail(res, 400, 'Invalid idempotency key.', 'BAD_IDEMPOTENCY_KEY');
      const { run } = await service.requestRefresh(user.id, view, idempotencyKey);
      res.status(202).json({ runId: run.id, status: run.status });
    } catch (error) {
      if (error instanceof CooldownError) {
        return fail(res, 429, 'A refresh already ran within the last minute — your current edition stays available.', 'REFRESH_COOLDOWN', error.runId ? { runId: error.runId } : {});
      }
      fail(res, 500, 'The refresh could not be started — please retry.', 'DISCOVERY_ERROR');
    }
  });

  app.get('/api/discover/runs/:runId', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const runId = param(req.params.runId);
      if (!isValidId(runId)) return fail(res, 400, 'Invalid run id.', 'INVALID_ID');
      const run = await service.getRun(user.id, runId);
      if (!run) return fail(res, 404, 'Run not found.', 'NOT_FOUND');
      res.json(run);
    } catch {
      fail(res, 500, 'The run could not be loaded.', 'DISCOVERY_ERROR');
    }
  });


  app.post('/api/discover/runs/:runId/cancel', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const runId = param(req.params.runId);
      if (!isValidId(runId)) return fail(res, 400, 'Invalid run id.', 'INVALID_ID');
      const run = await service.cancelRun(user.id, runId);
      if (!run) return fail(res, 404, 'Run not found.', 'NOT_FOUND');
      res.json(run);
    } catch (error) {
      catchFail(req, res, 'The run could not be cancelled.', 'DISCOVERY_ERROR', error);
    }
  });

  app.get('/api/discover/runs/:runId/events', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    // Cleanup is registered BEFORE subscribing and the heartbeat interval is
    // created only AFTER subscribe resolves, so a subscribe failure (or a
    // client disconnect mid-subscribe) can never leak the interval or the
    // subscription. Snapshot-first semantics are unchanged.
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
      const runId = param(req.params.runId);
      if (!isValidId(runId)) return res.status(404).end();
      const run = await service.getRun(user.id, runId);
      if (!run) return res.status(404).end();
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      (res as any).flushHeaders?.();
      res.write(`data: ${JSON.stringify(run)}\n\n`);
      unsubscribe = await deps.store.subscribe(runChannel(runId), (event) => {
        try { res.write(`data: ${JSON.stringify(event)}\n\n`); } catch { /* closed */ }
      });
      if (closed) {
        // Client went away while subscribing: tear the new subscription down.
        void unsubscribe().catch(() => undefined);
        unsubscribe = null;
        return;
      }
      heartbeat = setInterval(() => { try { res.write(': keep-alive\n\n'); } catch { /* closed */ } }, 15_000);
      (heartbeat as { unref?: () => void }).unref?.();
    } catch {
      if (heartbeat) { clearInterval(heartbeat); heartbeat = null; }
      if (unsubscribe) void unsubscribe().catch(() => undefined);
      if (!res.headersSent) fail(res, 500, 'The run stream could not be opened.', 'DISCOVERY_ERROR');
      else { try { res.end(); } catch { /* already closed */ } }
    }
  });

  app.get('/api/discover/following', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const out = await service.listFollowing(user.id);
      res.json(out);
    } catch {
      fail(res, 500, 'Following could not be loaded.', 'DISCOVERY_ERROR');
    }
  });

  app.post('/api/discover/explore', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`discover-explore:${user.id}`, 20)) {
        return fail(res, 429, 'Too many explore requests — please slow down.', 'RATE_LIMITED');
      }
      if (typeof req.body?.query !== 'string') return fail(res, 400, 'Give Explore a short search phrase.', 'BAD_QUERY');
      const query = sanitizeText(req.body.query, 200);
      if (query.length < 2) return fail(res, 400, 'Give Explore a short search phrase.', 'BAD_QUERY');
      const out = await service.explore(user.id, query);
      res.json(out);
    } catch {
      fail(res, 500, 'Explore failed — please retry.', 'DISCOVERY_ERROR');
    }
  });

  app.post('/api/discover/items/:candidateId/save', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const candidateId = param(req.params.candidateId);
      if (!isValidId(candidateId)) return fail(res, 400, 'Invalid item id.', 'BAD_ID');
      const out = await service.saveItem(user.id, candidateId);
      res.status(out.created ? 201 : 200).json({ savedId: out.savedId, candidateId, saved: true });
    } catch (error) {
      if (error instanceof NotFoundError) return fail(res, 404, 'Item not found.', 'NOT_FOUND');
      fail(res, 500, 'The item could not be saved.', 'DISCOVERY_ERROR');
    }
  });

  app.delete('/api/discover/items/:candidateId/save', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const candidateId = param(req.params.candidateId);
      if (!isValidId(candidateId)) return fail(res, 400, 'Invalid item id.', 'BAD_ID');
      const removed = await service.unsaveItem(user.id, candidateId);
      if (!removed) return fail(res, 404, 'Saved item not found.', 'NOT_FOUND');
      res.status(204).end();
    } catch {
      fail(res, 500, 'The item could not be removed from Saved.', 'DISCOVERY_ERROR');
    }
  });

  app.post('/api/discover/items/:candidateId/hide', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const candidateId = param(req.params.candidateId);
      if (!isValidId(candidateId)) return fail(res, 400, 'Invalid item id.', 'BAD_ID');
      if (req.body?.reason !== undefined && typeof req.body.reason !== 'string') return fail(res, 400, 'The hide reason must be text.', 'BAD_REASON');
      const reason = req.body?.reason !== undefined ? sanitizeText(req.body.reason, 500) : undefined;
      await service.hideItem(user.id, candidateId, reason || undefined);
      res.json({ candidateId, hidden: true });
    } catch (error) {
      if (error instanceof NotFoundError) return fail(res, 404, 'Item not found.', 'NOT_FOUND');
      fail(res, 500, 'The item could not be hidden.', 'DISCOVERY_ERROR');
    }
  });

  app.post('/api/discover/items/:candidateId/report', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const candidateId = param(req.params.candidateId);
      if (!isValidId(candidateId)) return fail(res, 400, 'Invalid item id.', 'BAD_ID');
      if (typeof req.body?.reason !== 'string') return fail(res, 400, 'Tell us briefly why you are reporting this item.', 'BAD_REASON');
      const reason = sanitizeText(req.body.reason, 500);
      if (!reason) return fail(res, 400, 'Tell us briefly why you are reporting this item.', 'BAD_REASON');
      await service.reportItem(user.id, candidateId, reason);
      res.json({ candidateId, reported: true });
    } catch (error) {
      if (error instanceof NotFoundError) return fail(res, 404, 'Item not found.', 'NOT_FOUND');
      fail(res, 500, 'The report could not be saved.', 'DISCOVERY_ERROR');
    }
  });

  app.post('/api/discover/follows', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const kind = String(req.body?.kind || '');
      if (!(FOLLOW_KINDS as string[]).includes(kind)) return fail(res, 400, 'Unknown follow kind.', 'BAD_FOLLOW_KIND');
      if (typeof req.body?.target !== 'string') return fail(res, 400, 'Nothing to follow was given.', 'BAD_TARGET');
      const target = sanitizeText(req.body.target, 150);
      if (!target) return fail(res, 400, 'Nothing to follow was given.', 'BAD_TARGET');
      const follow = await service.follow(user.id, kind as FollowKind, target);
      res.status(201).json(follow);
    } catch (error) {
      if (error instanceof FollowLimitError) return fail(res, 400, 'You are following as many publishers, topics and repos as your feed supports. Remove one before following more.', 'FOLLOW_LIMIT');
      fail(res, 500, 'The follow could not be saved.', 'DISCOVERY_ERROR');
    }
  });

  app.delete('/api/discover/follows/:followId', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const followId = param(req.params.followId);
      if (!isValidId(followId)) return fail(res, 400, 'Invalid follow id.', 'BAD_ID');
      const removed = await service.unfollow(user.id, followId);
      if (!removed) return fail(res, 404, 'Follow not found.', 'NOT_FOUND');
      res.status(204).end();
    } catch {
      fail(res, 500, 'The follow could not be removed.', 'DISCOVERY_ERROR');
    }
  });

  app.get('/api/discover/preferences', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      res.json(await service.getPreferences(user.id));
    } catch {
      fail(res, 500, 'Preferences could not be loaded.', 'DISCOVERY_ERROR');
    }
  });

  app.put('/api/discover/preferences', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const patch: { personalizationConsent?: boolean; mutedPublishers?: string[]; mutedTopics?: string[]; formatPrefs?: Record<string, boolean>; timeAppetite?: 'quick' | 'medium' | 'deep' | null; level?: 'beginner' | 'intermediate' | 'advanced' | null } = {};
      if (req.body?.personalizationConsent !== undefined) {
        if (typeof req.body.personalizationConsent !== 'boolean') return fail(res, 400, 'personalizationConsent must be true or false.', 'BAD_PREFERENCES');
        patch.personalizationConsent = req.body.personalizationConsent;
      }
      if (req.body?.mutedPublishers !== undefined) {
        const list = sanitizeStringArray(req.body.mutedPublishers, 50, 120);
        if (!list) return fail(res, 400, 'mutedPublishers must be a list of at most 50 names.', 'BAD_PREFERENCES');
        patch.mutedPublishers = list;
      }
      if (req.body?.mutedTopics !== undefined) {
        const list = sanitizeStringArray(req.body.mutedTopics, 50, 80);
        if (!list) return fail(res, 400, 'mutedTopics must be a list of at most 50 topics.', 'BAD_PREFERENCES');
        patch.mutedTopics = list;
      }
      if (req.body?.formatPrefs !== undefined) {
        const fp = req.body.formatPrefs;
        if (!fp || typeof fp !== 'object' || Array.isArray(fp)) return fail(res, 400, 'formatPrefs must be an object.', 'BAD_PREFERENCES');
        const allowed = ['practical', 'theory', 'research', 'video'];
        const clean: Record<string, boolean> = {};
        for (const k of allowed) {
          if (fp[k] !== undefined) {
            if (typeof fp[k] !== 'boolean') return fail(res, 400, 'formatPrefs values must be booleans.', 'BAD_PREFERENCES');
            clean[k] = fp[k];
          }
        }
        patch.formatPrefs = clean;
      }
      if (req.body?.timeAppetite !== undefined) {
        if (req.body.timeAppetite !== null && !['quick', 'medium', 'deep'].includes(req.body.timeAppetite)) return fail(res, 400, 'timeAppetite must be quick, medium, deep or null.', 'BAD_PREFERENCES');
        patch.timeAppetite = req.body.timeAppetite;
      }
      if (req.body?.level !== undefined) {
        if (req.body.level !== null && !['beginner', 'intermediate', 'advanced'].includes(req.body.level)) return fail(res, 400, 'level must be beginner, intermediate, advanced or null.', 'BAD_PREFERENCES');
        patch.level = req.body.level;
      }
      res.json(await service.setPreferences(user.id, patch));
    } catch {
      fail(res, 500, 'Preferences could not be saved.', 'DISCOVERY_ERROR');
    }
  });

  app.get('/api/discover/saved', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const limitRaw = Number(req.query.limit || 30);
      const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.floor(limitRaw), 1), 100) : 30;
      const cursorRaw = typeof req.query.cursor === 'string' ? req.query.cursor : undefined;
      const cursor = cursorRaw ? decodeCursor(cursorRaw) : null;
      if (cursorRaw && !cursor) return fail(res, 400, 'Invalid pagination cursor.', 'BAD_CURSOR');
      if (req.query.fields === 'ids') {
        return res.json({ ids: await service.listSavedIds(user.id) });
      }
      const out = await service.listSaved(user.id, cursor, limit);
      res.json({ items: out.items, nextCursor: out.nextCursor ? encodeCursor(out.nextCursor) : null });
    } catch {
      fail(res, 500, 'Saved items could not be loaded.', 'DISCOVERY_ERROR');
    }
  });

  app.post('/api/discover/migrate-saved', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const ids = req.body?.ids;
      if (!Array.isArray(ids)) return fail(res, 400, 'ids must be a list.', 'BAD_IDS');
      if (ids.length > 500) return fail(res, 400, 'At most 500 saved ids can migrate at once.', 'TOO_MANY_IDS');
      if (!ids.every((id) => typeof id === 'string' && id.length <= 128)) {
        return fail(res, 400, 'Each saved id must be a short string.', 'BAD_IDS');
      }
      const out = await service.migrateSaved(user.id, ids);
      res.json(out);
    } catch {
      fail(res, 500, 'Saved migration failed — please retry.', 'DISCOVERY_ERROR');
    }
  });

  app.post('/api/discover/items/:candidateId/transform', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (rateLimited(`discover-transform:${user.id}`, 10)) {
        return fail(res, 429, 'Too many explanation requests — please slow down.', 'RATE_LIMITED');
      }
      const candidateId = param(req.params.candidateId);
      if (!isValidId(candidateId)) return fail(res, 400, 'Invalid item id.', 'BAD_ID');
      const { key: idempotencyKey, invalid } = idempotencyKeyFrom(req);
      if (invalid) return fail(res, 400, 'Invalid idempotency key.', 'BAD_IDEMPOTENCY_KEY');
      let force = false;
      if (req.body?.force !== undefined) {
        if (typeof req.body.force !== 'boolean') return fail(res, 400, 'force must be true or false.', 'BAD_FORCE');
        force = req.body.force;
      }
      const { artifact, deduplicated } = await service.transform(user.id, candidateId, { idempotencyKey, force });
      res.status(200).json({
        artifactId: artifact.id,
        status: artifact.status,
        ...(artifact.summary ? { summary: artifact.summary } : {}),
        ...(artifact.summaryMode ? { summaryMode: artifact.summaryMode } : {}),
        ...(artifact.reason ? { reason: artifact.reason } : {}),
        ...(deduplicated ? { deduplicated: true } : {}),
      });
    } catch (error) {
      if (error instanceof OriginalNotTransformableError) return fail(res, 400, 'Swarm Originals cannot be transformed.', 'ORIGINAL_NOT_TRANSFORMABLE');
      if (error instanceof NotFoundError) return fail(res, 404, 'Item not found.', 'NOT_FOUND');
      catchFail(req, res, 'The explanation could not be prepared.', 'DISCOVERY_ERROR', error);
    }
  });

  app.get('/api/discover/artifacts/:artifactId', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const artifactId = param(req.params.artifactId);
      if (!isValidId(artifactId)) return fail(res, 400, 'Invalid artifact id.', 'BAD_ID');
      const artifact = await service.getArtifact(user.id, artifactId);
      if (!artifact) return fail(res, 404, 'Artifact not found.', 'NOT_FOUND');
      // Part II quiz artifacts share this collection: answers are server-held
      // and must never leave pre-attempt on ANY read route (the sources
      // surface strips them in publicArtifact; this route must too).
      const pub: Record<string, unknown> = JSON.parse(JSON.stringify(artifact));
      const content = pub.content as Record<string, unknown> | undefined;
      if (content && Array.isArray(content.questions)) {
        content.questions = (content.questions as Array<Record<string, unknown>>).map((q) => {
          const { correctIndex: _drop, ...rest } = q;
          return rest;
        });
      }
      res.json(pub);
    } catch (error) {
      catchFail(req, res, 'The artifact could not be loaded.', 'DISCOVERY_ERROR', error);
    }
  });

  app.get('/api/discover/originals/:originalId', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const originalId = param(req.params.originalId);
      if (!isValidId(originalId)) return fail(res, 400, 'Invalid original id.', 'BAD_ID');
      const original = await service.getOriginalById(user.id, originalId);
      if (!original) return fail(res, 404, 'Original not found.', 'NOT_FOUND');
      res.json(original);
    } catch (error) {
      catchFail(req, res, 'The original could not be loaded.', 'DISCOVERY_ERROR', error);
    }
  });

  app.post('/api/discover/mutes', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (typeof req.body?.publisher !== 'string') return fail(res, 400, 'publisher must be text.', 'BAD_PUBLISHER');
      const publisher = sanitizeText(req.body.publisher, 120);
      if (!publisher) return fail(res, 400, 'publisher must be text.', 'BAD_PUBLISHER');
      res.json(await service.addMutePublisher(user.id, publisher));
    } catch (error) {
      catchFail(req, res, 'The publisher could not be muted.', 'DISCOVERY_ERROR', error);
    }
  });

  app.get('/api/discover/export', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      res.json(await service.exportData(user.id));
    } catch (error) {
      catchFail(req, res, 'Your data could not be exported.', 'DISCOVERY_ERROR', error);
    }
  });

  app.post('/api/discover/reset-recommendations', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      if (req.body?.confirm !== true) return fail(res, 400, 'Send {"confirm":true} to reset recommendations.', 'CONFIRM_REQUIRED');
      res.json(await service.resetRecommendations(user.id));
    } catch (error) {
      catchFail(req, res, 'Recommendations could not be reset.', 'DISCOVERY_ERROR', error);
    }
  });

  app.delete('/api/discover/history', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      res.json(await service.deleteHistory(user.id));
    } catch (error) {
      catchFail(req, res, 'History could not be deleted.', 'DISCOVERY_ERROR', error);
    }
  });

  app.delete('/api/discover/account-data', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      res.json(await service.deleteAccountData(user.id));
    } catch (error) {
      catchFail(req, res, 'Account data could not be deleted.', 'DISCOVERY_ERROR', error);
    }
  });

  return service;
}
