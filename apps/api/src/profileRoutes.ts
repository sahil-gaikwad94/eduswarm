/**
 * Phase 3 — Profile customization, Atelier, public profiles, respect and the
 * SSRF-guarded avatar proxy. Route contracts mirror blueprint §10 exactly.
 */
import { isIP } from 'node:net';
import type { Express, Request, Response } from 'express';
import type { Store, StoredUser } from './store.js';
import {
  COSMETIC_ITEMS,
  COSMETIC_BY_ID,
  buildAtelierCatalog,
  buildCosmeticsPayload,
  buildPublicProfile,
  buyCosmeticOrFreeze,
  ensureCosmeticsInitialized,
  grantEligibleUnlocks,
  emptyProfileStats,
  normalizeEquipped,
  computeProfileStats,
  recordConceptCheck,
  recordPracticeSession,
  recordSurgeRun,
  redeemPartnerDrop,
  resolveTzOffsetMinutes,
  syncEquippedDefaults,
  validateEquippedPatch,
  validatePinnedMedalsPatch,
  validateStatGridPatch,
  validateStreakTotemPatch,
} from './economy.js';

export type ProfileRouteDeps = {
  store: Store;
  requireUser: (req: Request, res: Response) => Promise<StoredUser | null>;
  optionalUser: (req: Request) => Promise<StoredUser | null>;
  clientIp: (req: Request) => string;
  publicWebUrl: () => string;
  nowMs?: () => number;
  /** Phase 3: verified shipped builds for the public profile (optional). */
  getShippedBuilds?: (userId: string) => Promise<unknown[]>;
};

const AVATAR_CACHE_CONTROL = 'public, max-age=86400';
const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

function blockedHostname(hostRaw: string): boolean {
  const host = hostRaw.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (!host) return true;
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return true;
  if (isIP(host) !== 0) return true;
  if (host.includes('..')) return true;
  return false;
}

function isGoogleusercontentHost(host: string): boolean {
  return host === 'lh3.googleusercontent.com' || (host.endsWith('.googleusercontent.com') && host.length > '.googleusercontent.com'.length);
}

function ownOriginTarget(publicWebUrl: string): { protocol: string; hostname: string; port: string } | null {
  try {
    const url = new URL(publicWebUrl);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (blockedHostname(url.hostname)) return null;
    return {
      protocol: url.protocol,
      hostname: url.hostname.toLowerCase(),
      port: url.port || (url.protocol === 'https:' ? '443' : '80'),
    };
  } catch {
    return null;
  }
}

function avatarTarget(raw: unknown, publicWebUrl: string): { url: URL } | { status: 400 | 403; error: string; code: string } {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { status: 400, error: 'url query parameter is required.', code: 'URL_REQUIRED' };
  }
  if (raw.length > 2000) return { status: 400, error: 'URL is too long.', code: 'BAD_URL' };
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return { status: 400, error: 'url must be an absolute http(s) URL.', code: 'BAD_URL' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { status: 400, error: 'url must use http or https.', code: 'BAD_SCHEME' };
  }
  if (url.username || url.password) {
    return { status: 403, error: 'Credentials are not allowed in avatar URLs.', code: 'URL_FORBIDDEN' };
  }
  const hostname = url.hostname.toLowerCase().replace(/\.$/, '');
  if (blockedHostname(hostname)) {
    return { status: 403, error: 'Avatar host is not allowed.', code: 'HOST_FORBIDDEN' };
  }
  if (isGoogleusercontentHost(hostname)) {
    if (url.port && url.port !== '443' && url.port !== '80') {
      return { status: 403, error: 'Avatar host is not allowed.', code: 'HOST_FORBIDDEN' };
    }
    return { url };
  }
  const own = ownOriginTarget(publicWebUrl);
  if (own) {
    const port = url.port || (url.protocol === 'https:' ? '443' : '80');
    if (url.protocol === own.protocol && hostname === own.hostname && port === own.port) {
      return { url };
    }
  }
  return { status: 403, error: 'Avatar host is not allowed.', code: 'HOST_FORBIDDEN' };
}

export function registerProfileRoutes(app: Express, deps: ProfileRouteDeps): void {
  const { store, requireUser, optionalUser, clientIp } = deps;
  const nowMs = deps.nowMs || (() => Date.now());
  const param = (value: string | string[] | undefined) => String(Array.isArray(value) ? value[0] : value ?? '');

  // ------------------------------------------------ GET /api/profile/cosmetics

  app.get('/api/profile/cosmetics', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const payload = await buildCosmeticsPayload(store, user.id, { nowMs: nowMs() });
    if (!payload) return res.status(401).json({ error: 'Account not found.' });
    res.set('Cache-Control', 'no-store');
    res.json(payload);
  });

  // ------------------------------------------------ PATCH /api/profile/customize

  app.patch('/api/profile/customize', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const body = (req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {}) as Record<string, unknown>;
    if (Object.keys(body).length === 0) {
      return res.status(400).json({ error: 'Send at least one customization field.', code: 'EMPTY_PATCH' });
    }
    // Keep earned/backfilled grants in sync so equipping a just-earned item works.
    await ensureCosmeticsInitialized(store, user.id, { nowMs: nowMs() });
    await grantEligibleUnlocks(store, user.id, 'earned');
    const current = await store.getUser(user.id);
    if (!current) return res.status(401).json({ error: 'Account not found.' });

    const patch: {
      equipped?: Record<string, unknown>;
      streakTotem?: string;
      dropNotify?: boolean;
      pinnedMedals?: string[];
      statGrid?: string[];
    } = {};

    if (body.equipped !== undefined || body.vibeText !== undefined) {
      const equippedInput = body.equipped !== undefined ? body.equipped : {};
      if (!equippedInput || typeof equippedInput !== 'object' || Array.isArray(equippedInput)) {
        return res.status(400).json({ error: 'equipped must be an object.', code: 'BAD_EQUIPPED' });
      }
      const mergedInput = { ...(equippedInput as Record<string, unknown>) };
      if (body.vibeText !== undefined && mergedInput.vibeText === undefined) mergedInput.vibeText = body.vibeText;
      const checked = validateEquippedPatch(mergedInput, current);
      if (!checked.ok) return res.status(checked.status).json({ error: checked.error, code: checked.code });
      patch.equipped = checked.value as Record<string, unknown>;
    }
    if (body.streakTotem !== undefined) {
      if (!validateStreakTotemPatch(body.streakTotem)) {
        return res.status(400).json({ error: 'streakTotem must be bonsai, alchemy or orrery.', code: 'BAD_TOTEM' });
      }
      patch.streakTotem = body.streakTotem;
    }
    if (body.dropNotify !== undefined) {
      if (typeof body.dropNotify !== 'boolean') {
        return res.status(400).json({ error: 'dropNotify must be a boolean.', code: 'BAD_DROP_NOTIFY' });
      }
      patch.dropNotify = body.dropNotify;
    }
    if (body.statGrid !== undefined) {
      const checked = validateStatGridPatch(body.statGrid);
      if (!checked.ok) return res.status(400).json({ error: checked.error, code: 'BAD_STAT_GRID' });
      patch.statGrid = checked.value;
    }
    if (body.pinnedMedals !== undefined) {
      const checked = validatePinnedMedalsPatch(body.pinnedMedals);
      if (!checked.ok) return res.status(400).json({ error: checked.error, code: 'BAD_PINNED_MEDALS' });
      patch.pinnedMedals = checked.value;
    }
    const updated = await store.patchCosmetics(user.id, patch as any);
    if (!updated) return res.status(401).json({ error: 'Account not found.' });
    const equipped = normalizeEquipped(updated.equipped);
    res.json({
      equipped,
      streakTotem: updated.streakTotem || 'bonsai',
      dropNotify: Boolean(updated.dropNotify),
      statGrid: updated.statGrid || ['chapters_lit', 'attempts', 'accuracy', 'total_xp'],
      pinnedMedals: updated.pinnedMedals || [],
    });
  });

  // ------------------------------------------------------- GET /api/u/:handle

  app.get('/api/u/:handle', async (req: Request, res: Response) => {
    const handle = param(req.params.handle).replace(/^@/, '').trim().toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(handle)) return res.status(404).json({ error: 'Profile not found.' });
    const profile = await buildPublicProfile(store, handle, { nowMs: nowMs() });
    if (!profile) return res.status(404).json({ error: 'Profile not found.' });
    if (deps.getShippedBuilds) {
      try {
        const target = await store.getUserByHandle(handle);
        if (target) profile.shippedBuilds = await deps.getShippedBuilds(target.id).catch(() => []);
      } catch { /* shipped builds are additive */ }
    }
    res.set('Cache-Control', 'no-store');
    res.json(profile);
  });

  // -------------------------------------------- POST /api/u/:handle/respect

  app.post('/api/u/:handle/respect', async (req: Request, res: Response) => {
    const handle = param(req.params.handle).replace(/^@/, '').trim().toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(handle)) return res.status(404).json({ error: 'Profile not found.' });
    const target = await store.getUserByHandle(handle);
    if (!target) return res.status(404).json({ error: 'Profile not found.' });
    const visitor = await optionalUser(req).catch(() => null);
    const visitorKey = visitor ? `u:${visitor.id}` : `ip:${clientIp(req)}`;
    const outcome = await store.respectProfile(target.id, handle, visitorKey, nowMs());
    if (outcome.alreadyTapped) {
      return res.status(429).json({
        error: 'You already tapped respect for this profile in the last 24 hours.',
        code: 'ALREADY_TAPPED',
        respectCount: outcome.respectCount,
        alreadyTapped: true,
      });
    }
    res.json({ respectCount: outcome.respectCount, alreadyTapped: false });
  });

  // --------------------------------------------------- GET /api/atelier/catalog

  app.get('/api/atelier/catalog', async (req: Request, res: Response) => {
    const maybe = await optionalUser(req).catch(() => null);
    let user: StoredUser | null = null;
    if (maybe) {
      user = await ensureCosmeticsInitialized(store, maybe.id, { nowMs: nowMs() });
      await grantEligibleUnlocks(store, maybe.id, 'earned');
      user = await store.getUser(maybe.id);
    }
    const stats = user ? await computeProfileStats(store, user) : null;
    const catalog = buildAtelierCatalog(stats || ({} as any), user, { nowMs: nowMs() });
    if (!stats) {
      // Guest preview: show presentation state against empty stats.
      const empty = buildAtelierCatalog(emptyProfileStats(), null, { nowMs: nowMs() });
      return res.json({ ...empty, sparks: 0, guest: true });
    }
    res.set('Cache-Control', 'no-store');
    res.json({
      ...catalog,
      sparks: Math.max(0, Number(user?.sparks || 0)),
      equipped: normalizeEquipped(user?.equipped),
      stats,
      claimedDrops: Array.isArray(user?.claimedDrops) ? user.claimedDrops : [],
    });
  });

  // ------------------------------------------------------ POST /api/atelier/buy

  app.post('/api/atelier/buy', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const outcome = await buyCosmeticOrFreeze(store, user.id, body.itemId);
    if (!outcome.ok) {
      return res.status(outcome.status).json({ error: outcome.error, code: outcome.code });
    }
    res.json({
      itemId: outcome.itemId,
      sparks: Math.max(0, Number(outcome.sparks || 0)),
      unlockedIds: outcome.unlockedIds || [],
      streakFreezesHeld: Math.max(0, Number(outcome.streakFreezesHeld || 0)),
    });
  });

  // ------------------------------------------ POST /api/atelier/drops/:id/redeem

  app.post('/api/atelier/drops/:id/redeem', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const outcome = await redeemPartnerDrop(store, user.id, param(req.params.id), nowMs());
    if (!outcome.ok) {
      return res.status(outcome.status).json({
        error: outcome.error,
        code: outcome.code,
        ...(outcome.sparksRemaining !== undefined ? { sparksRemaining: outcome.sparksRemaining } : {}),
      });
    }
    res.json({
      dropId: outcome.dropId,
      code: outcome.dropCode,
      sparksRemaining: Math.max(0, Number(outcome.sparksRemaining || 0)),
    });
  });

  // ------------------------------------------------------ GET /api/avatar-proxy

  app.get('/api/avatar-proxy', async (req: Request, res: Response) => {
    let current = avatarTarget(req.query.url, deps.publicWebUrl());
    if (!('url' in current)) return res.status(current.status).json({ error: current.error, code: current.code });
    let upstream: Response | globalThis.Response | null = null;
    for (let hop = 0; hop < 3; hop += 1) {
      try {
        const response = await fetch(current.url.toString(), {
          method: 'GET',
          redirect: 'manual',
          headers: { accept: 'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8' },
          signal: AbortSignal.timeout(8000),
        });
        if (response.status >= 300 && response.status < 400) {
          const location = response.headers.get('location');
          if (!location) return res.status(502).json({ error: 'Avatar host returned an invalid redirect.' });
          const nextRaw = new URL(location, current.url).toString();
          const next = avatarTarget(nextRaw, deps.publicWebUrl());
          if (!('url' in next)) return res.status(next.status).json({ error: next.error, code: next.code });
          current = next;
          continue;
        }
        upstream = response;
        break;
      } catch {
        return res.status(502).json({ error: 'Avatar could not be fetched.' });
      }
    }
    if (!upstream) return res.status(502).json({ error: 'Avatar could not be fetched.' });
    if (!upstream.ok) return res.status(502).json({ error: 'Avatar host returned an error.' });
    const rawType = String(upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    // No silent image/jpeg default: an HTML error page must never be relayed
    // as a picture just because the upstream omitted its type.
    if (!rawType.startsWith('image/')) {
      return res.status(403).json({ error: 'Upstream response is not an image.', code: 'NOT_IMAGE' });
    }
    const declared = Number(upstream.headers.get('content-length') || 0);
    if (Number.isFinite(declared) && declared > AVATAR_MAX_BYTES) {
      return res.status(413).json({ error: 'Avatar image is too large.' });
    }
    let buffer: Buffer;
    try {
      if (!upstream.body) {
        const arrayBuffer = await upstream.arrayBuffer();
        if (arrayBuffer.byteLength > AVATAR_MAX_BYTES) {
          return res.status(413).json({ error: 'Avatar image is too large.' });
        }
        buffer = Buffer.from(arrayBuffer);
      } else {
        // Stream with a hard cap so a hostile/oversized upstream can never
        // make the API buffer past 5 MB before we notice.
        const reader = upstream.body.getReader();
        const chunks: Uint8Array[] = [];
        let total = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!value) continue;
          total += value.byteLength;
          if (total > AVATAR_MAX_BYTES) {
            await reader.cancel().catch(() => undefined);
            return res.status(413).json({ error: 'Avatar image is too large.' });
          }
          chunks.push(value);
        }
        buffer = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)));
      }
    } catch {
      return res.status(502).json({ error: 'Avatar could not be fetched.' });
    }
    res.setHeader('Content-Type', rawType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', AVATAR_CACHE_CONTROL);
    res.setHeader('Content-Length', String(buffer.length));
    res.end(buffer);
  });

  // ---------------------------------- activity completion helpers (Phase 3)

  app.post('/api/arena/practice/complete', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const result = await recordPracticeSession(store, user.id, {
      sessionId: typeof body.sessionId === 'string' ? body.sessionId : undefined,
      ref: typeof body.ref === 'string' ? body.ref : undefined,
      answered: Number(body.answered ?? body.total),
      correct: Number(body.correct),
      elapsedMs: Number(body.elapsedMs ?? body.ms),
      medianMs: body.medianMs !== undefined ? Number(body.medianMs) : undefined,
      answers: Array.isArray(body.answers) ? body.answers : undefined,
      tzOffsetMinutes: resolveTzOffsetMinutes(body.tzOffsetMinutes),
      nowMs: nowMs(),
    });
    res.json({ ok: true, ...result });
  });

  app.post('/api/arena/concept-check/complete', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const result = await recordConceptCheck(store, user.id, {
      sessionId: typeof body.sessionId === 'string' ? body.sessionId : undefined,
      ref: typeof body.ref === 'string' ? body.ref : undefined,
      conceptId: String(body.conceptId || ''),
      answered: Number(body.answered ?? body.total),
      correct: Number(body.correct),
      firstTryClean: body.firstTryClean !== undefined ? Boolean(body.firstTryClean) : body.cleanSweep === true,
      elapsedMs: Number(body.elapsedMs ?? body.ms ?? 0),
      tzOffsetMinutes: resolveTzOffsetMinutes(body.tzOffsetMinutes),
      nowMs: nowMs(),
    });
    res.json({ ok: true, ...result });
  });

  app.post('/api/arena/surge/complete', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const result = await recordSurgeRun(store, user.id, {
      sessionId: typeof body.sessionId === 'string' ? body.sessionId : undefined,
      ref: typeof body.ref === 'string' ? body.ref : undefined,
      answered: Number(body.answered ?? body.total),
      correct: Number(body.correct),
      elapsedMs: Number(body.elapsedMs ?? body.ms ?? 0),
      speedBonus: body.speedBonus !== undefined ? Boolean(body.speedBonus) : undefined,
      tzOffsetMinutes: resolveTzOffsetMinutes(body.tzOffsetMinutes),
      nowMs: nowMs(),
    });
    res.json({ ok: true, ...result });
  });
}

// Keep catalog exports reachable for server-side tests/tools.
export { COSMETIC_ITEMS, COSMETIC_BY_ID, syncEquippedDefaults };
