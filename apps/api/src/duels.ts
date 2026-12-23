/**
 * Arena — WhatsApp Friendly Duels (Phase 2B, Step 5).
 *
 * Zero-DB minting: a duel invite is just (seed, world, format, pace) in a URL.
 * The only write is a completed run's benchmark (`duel_runs`, 30-day TTL), so
 * MongoDB M0 and Redis stay untouched during gameplay.
 *
 * `GET /d/:seed` is the link WhatsApp actually previews. The global CSP at
 * server.ts adds `sandbox`, which blocks navigation and scripts inside a
 * previewed document, so this route relaxes it to `default-src 'none'` for
 * the static OpenGraph page and 302-redirects real browsers straight into the
 * SPA. Every query value is allowlist-validated and HTML-escaped.
 */
import { randomBytes } from 'node:crypto';
import type { Express, Request, Response } from 'express';
import type { Store, StoredDuelRun } from './store.js';

export const DUEL_WORLDS = ['gate-cs', 'web-dev', 'ai-ml'] as const;
export const DUEL_FORMATS = ['mixed', 'flaw', 'trace', 'concept'] as const;
export const DUEL_PACES = ['chill', 'blitz'] as const;
export type DuelWorld = (typeof DUEL_WORLDS)[number];
export type DuelFormat = (typeof DUEL_FORMATS)[number];
export type DuelPace = (typeof DUEL_PACES)[number];

export type DuelLink = { seed: string; w: DuelWorld; f: DuelFormat; p: DuelPace; b?: string };
export type DuelRunInput = Pick<StoredDuelRun, 'seed' | 'w' | 'f' | 'p' | 'name' | 'score' | 'ms' | 't' | 'ok'>;

const RUN_DAYS = 30;
const MAX_MS = 60 * 60 * 1000;
const SEED_RE = /^[A-Z0-9]{4,6}$/;
const RUN_ID_RE = /^[A-Za-z0-9]{8}$/;
const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const WORLD_LABEL: Record<DuelWorld, string> = { 'gate-cs': 'GATE CSE', 'web-dev': 'Full-stack', 'ai-ml': 'AI/ML' };
const FORMAT_LABEL: Record<DuelFormat, string> = { mixed: 'Mixed 5', flaw: 'Bug Autopsy', trace: 'Trace Sprint', concept: 'Concept Blitz' };

/** Crawlers that render link previews without running JavaScript. */
const CRAWLER_RE = /WhatsApp|facebookexternalhit|Twitterbot|Slackbot|TelegramBot|Discordbot|LinkedInBot/i;

export function isPreviewCrawler(userAgent: string | undefined): boolean {
  return CRAWLER_RE.test(String(userAgent || ''));
}

export function normalizeDuelSeed(raw: unknown): string | null {
  const seed = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  return SEED_RE.test(seed) ? seed : null;
}

function asEnum<T extends string>(raw: unknown, allowed: readonly T[]): T | null {
  return typeof raw === 'string' && (allowed as readonly string[]).includes(raw) ? (raw as T) : null;
}

/** Conservative display-name sanitizer: no markup, no controls, max 20 chars. */
export function sanitizeDuelName(raw: unknown): string {
  const text = String(raw ?? '')
    .normalize('NFKC')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 20);
  return text || 'Player';
}

const HTML_ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

export function randomRunId(): string {
  const bytes = randomBytes(8);
  let id = '';
  for (let i = 0; i < 8; i += 1) id += BASE62[bytes[i] % BASE62.length];
  return id;
}

export type DuelValidation = { ok: true; value: DuelRunInput } | { ok: false; error: string };

/**
 * Validate a benchmark submission. The score must equal the number of correct
 * rounds and cumulative round times must be monotone, bounded integers, so a
 * hand-crafted request can never inflate a shared ghost.
 */
export function validateDuelRunInput(raw: unknown): DuelValidation {
  const body = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const seed = normalizeDuelSeed(body.seed);
  if (!seed) return { ok: false, error: 'seed must be 4-6 letters or digits.' };
  const w = asEnum(body.w, DUEL_WORLDS);
  if (!w) return { ok: false, error: 'w must be gate-cs, web-dev or ai-ml.' };
  const f = asEnum(body.f, DUEL_FORMATS);
  if (!f) return { ok: false, error: 'f must be mixed, flaw, trace or concept.' };
  const p = asEnum(body.p, DUEL_PACES);
  if (!p) return { ok: false, error: 'p must be chill or blitz.' };
  const name = sanitizeDuelName(body.name);

  if (!Array.isArray(body.ok) || body.ok.length !== 5) return { ok: false, error: 'ok must be 5 round flags.' };
  const ok = body.ok.map((value) => (value === 1 || value === true ? 1 : value === 0 || value === false ? 0 : NaN));
  if (ok.some((value) => !Number.isInteger(value))) return { ok: false, error: 'ok must contain only 0 or 1.' };
  const score = Number(body.score);
  if (!Number.isInteger(score) || score !== ok.reduce((sum, value) => sum + value, 0)) {
    return { ok: false, error: 'score must equal the number of correct rounds.' };
  }
  const ms = Number(body.ms);
  if (!Number.isInteger(ms) || ms < 0 || ms > MAX_MS) return { ok: false, error: 'ms must be a whole number of milliseconds under an hour.' };
  if (!Array.isArray(body.t) || body.t.length !== 5) return { ok: false, error: 't must be 5 cumulative round times.' };
  const t = body.t.map(Number);
  if (t.some((value) => !Number.isInteger(value) || value < 0 || value > MAX_MS)) {
    return { ok: false, error: 't must contain non-negative integer milliseconds.' };
  }
  if (t.some((value, i) => i > 0 && value < t[i - 1])) return { ok: false, error: 't must be cumulative (never decreasing).' };
  if (ms + 2000 < t[4]) return { ok: false, error: 'ms cannot be smaller than the last round time.' };

  return { ok: true, value: { seed, w, f, p, name, score, ms, t, ok } };
}

function mmss(ms: number): string {
  const total = Math.max(0, Math.round(Number(ms) / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

const paceLabel = (pace: DuelPace) => (pace === 'blitz' ? 'Blitz 45s' : 'Untimed');

/** OpenGraph copy for a duel link (benchmark only when it matches the invite). */
export function duelPreview(run: StoredDuelRun | null, link: DuelLink): { title: string; description: string } {
  const world = WORLD_LABEL[link.w];
  if (run && run.seed === link.seed && run.w === link.w && run.f === link.f && run.p === link.p) {
    return {
      title: `${run.name} challenged you · ${run.score}/5 in ${world} Duel`,
      description: `Beat ${run.score}/5 in ${mmss(run.ms)} · ${paceLabel(run.p)} · No signup needed on EduSwarm`,
    };
  }
  return {
    title: 'Friendly Duel · 5 Quick Rounds',
    description: `${world} · ${FORMAT_LABEL[link.f]} · ${paceLabel(link.p)} · No signup needed on EduSwarm`,
  };
}

/** Static, script-free OpenGraph document (the CSP here has no `sandbox`). */
export function duelOgHtml(run: StoredDuelRun | null, link: DuelLink, canonical: string, target: string): string {
  const { title, description } = duelPreview(run, link);
  const t = escapeHtml(title);
  const d = escapeHtml(description);
  const url = escapeHtml(canonical);
  const href = escapeHtml(target);
  return [
    '<!doctype html>',
    '<html lang="en"><head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${t}</title>`,
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="EduSwarm">',
    `<meta property="og:title" content="${t}">`,
    `<meta property="og:description" content="${d}">`,
    `<meta property="og:url" content="${url}">`,
    '<meta name="twitter:card" content="summary">',
    `<meta name="twitter:title" content="${t}">`,
    `<meta name="twitter:description" content="${d}">`,
    `<meta http-equiv="refresh" content="0;url=${href}">`,
    '</head><body>',
    `<p><a href="${href}">Open your Friendly Duel on EduSwarm</a></p>`,
    '</body></html>',
  ].join('\n');
}

/** Parse + allowlist the invite query (unknown values fall back, never echo). */
export function parseDuelLink(seedRaw: unknown, query: Record<string, unknown>): DuelLink | null {
  const seed = normalizeDuelSeed(seedRaw);
  if (!seed) return null;
  const b = typeof query.b === 'string' && /^[A-Za-z0-9_-]{1,32}$/.test(query.b) ? query.b : undefined;
  return {
    seed,
    w: asEnum(query.w, DUEL_WORLDS) || 'gate-cs',
    f: asEnum(query.f, DUEL_FORMATS) || 'mixed',
    p: asEnum(query.p, DUEL_PACES) || 'blitz',
    ...(b ? { b } : {}),
  };
}

/** The SPA URL a duel invite resolves to. */
export function duelTargetUrl(webOrigin: string, link: DuelLink): string {
  const base = webOrigin.replace(/\/+$/, '');
  return `${base}/?duel=${link.seed}&w=${link.w}&f=${link.f}&p=${link.p}${link.b ? `&b=${link.b}` : ''}`;
}

/* --------------------------------------------------------- mint limiter */

const MINT_WINDOW_MS = 10 * 60_000;
const MINT_LIMIT = 10;
const mintBuckets = new Map<string, { count: number; resetAt: number }>();

function allowMint(ip: string, nowMs: number): boolean {
  if (mintBuckets.size > 2000) {
    for (const [key, slot] of mintBuckets) if (slot.resetAt <= nowMs) mintBuckets.delete(key);
  }
  const slot = mintBuckets.get(ip);
  if (!slot || slot.resetAt <= nowMs) {
    mintBuckets.set(ip, { count: 1, resetAt: nowMs + MINT_WINDOW_MS });
    return true;
  }
  slot.count += 1;
  return slot.count <= MINT_LIMIT;
}

/** Test hook: empty the per-IP mint window. */
export function resetDuelMintLimit(): void {
  mintBuckets.clear();
}

export type DuelRouteDeps = {
  store: Pick<Store, 'saveDuelRun' | 'getDuelRun'>;
  webOrigin: () => string;
  clientIp: (req: Request) => string;
  now?: () => string;
};

export function registerDuelRoutes(app: Express, deps: DuelRouteDeps): void {
  const { store, webOrigin, clientIp } = deps;
  const now = deps.now || (() => new Date().toISOString());

  // Mint a completed run's benchmark. Nothing is stored on invite creation.
  app.post('/api/arena/duels/runs', async (req: Request, res: Response) => {
    if (!allowMint(clientIp(req), Date.now())) {
      return res.status(429).json({ error: 'Too many duel runs from this address — try again in a few minutes.' });
    }
    const parsed = validateDuelRunInput(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    const createdAt = now();
    const run: StoredDuelRun = {
      id: randomRunId(),
      ...parsed.value,
      createdAt,
      expiresAt: new Date(Date.parse(createdAt) + RUN_DAYS * 86_400_000),
    };
    await store.saveDuelRun(run);
    res.status(201).json({ id: run.id });
  });

  // Public benchmark projection (never the raw stored document).
  app.get('/api/arena/duels/runs/:id', async (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    if (!RUN_ID_RE.test(id)) return res.status(400).json({ error: 'Invalid run id' });
    const run = await store.getDuelRun(id);
    if (!run) return res.status(404).json({ error: 'Duel run not found or expired' });
    res.set('Cache-Control', 'public, max-age=60');
    res.json({ id: run.id, name: run.name, score: run.score, ms: run.ms, t: run.t, ok: run.ok, seed: run.seed, w: run.w, f: run.f, p: run.p });
  });

  // WhatsApp-friendly invite: redirect humans, serve static OG HTML to crawlers.
  app.get('/d/:seed', async (req: Request, res: Response) => {
    const link = parseDuelLink(req.params.seed, req.query as Record<string, unknown>);
    if (!link) return res.status(400).type('text/plain').send('Invalid duel link.');
    const target = duelTargetUrl(webOrigin(), link);
    const wantsPreview = isPreviewCrawler(req.headers['user-agent']) || String(req.query.preview) === '1';
    if (!wantsPreview) return res.redirect(302, target);

    const run = link.b ? await store.getDuelRun(link.b).catch(() => null) : null;
    const canonical = `${webOrigin().replace(/\/+$/, '')}/d/${link.seed}?w=${link.w}&f=${link.f}&p=${link.p}${link.b ? `&b=${link.b}` : ''}`;
    // This page is static text: drop `sandbox` (it would block the meta refresh)
    // while keeping everything else locked down.
    res.set('Content-Security-Policy', "default-src 'none'; base-uri 'none'; form-action 'none'");
    res.set('Cache-Control', 'public, max-age=300');
    res.type('html').send(duelOgHtml(run, link, canonical, target));
  });
}
