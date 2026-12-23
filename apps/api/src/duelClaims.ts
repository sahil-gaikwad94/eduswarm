/**
 * Phase 3 — Tamper-proof WhatsApp Duel → collectible → account loop.
 *
 * Guests receive a stateless HMAC `startToken` when they accept a duel. On
 * finish, `POST /api/arena/duels/claim-token` recomputes the canonical five
 * rounds (same pools + PRNG as the browser), grades the submitted answers,
 * measures elapsed time from the signed start timestamp, and either claims
 * immediately (signed-in) or mints an HMAC `claimToken` to be redeemed after
 * Google OAuth. No client-asserted win or score is ever trusted.
 */
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import type { Express, Request, Response } from 'express';
import { filterQuestions, type Question } from './questionBank.js';
import { SEED_FLAWS } from './agora.js';
import { TRACE_SEEDS } from './arenaSeeds.js';
import {
  DUEL_FORMATS,
  DUEL_WORLDS,
  normalizeDuelSeed,
  type DuelFormat,
  type DuelWorld,
} from './duels.js';
import { istDayKey, recordDuelClaimFollowup } from './economy.js';
import type { Store, StoredUser } from './store.js';

const CLAIM_WINDOW_MS = 3_600_000;
const CLAIM_LIMIT = 5;
const CLAIM_TOKEN_TTL_MS = 86_400_000;
const JTI_TTL_MS = 90_000;
const MIN_ROUND_MS = 1800;

const DUEL_WIN_ITEMS = ['frame_duel_ticket', 'title_duel_challenger'];
const DUEL_COMPLETE_ITEMS = ['title_duel_challenger'];

type ClaimLimiterBucket = { count: number; resetAt: number };
const claimBuckets = new Map<string, ClaimLimiterBucket>();

export function resetDuelClaimLimit(): void {
  claimBuckets.clear();
}

function allowClaim(ip: string, nowMs: number): boolean {
  if (claimBuckets.size > 2000) {
    for (const [key, slot] of claimBuckets) if (slot.resetAt <= nowMs) claimBuckets.delete(key);
  }
  const slot = claimBuckets.get(ip);
  if (!slot || slot.resetAt <= nowMs) {
    claimBuckets.set(ip, { count: 1, resetAt: nowMs + CLAIM_WINDOW_MS });
    return true;
  }
  slot.count += 1;
  return slot.count <= CLAIM_LIMIT;
}

/* -------------------------------------------------------------- PRNG parity */

function hashSeed(...parts: Array<string | number>): number {
  let hash = 2166136261 >>> 0;
  const text = parts.join('|');
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------------------------------------------------- canonical duel pools */

type ConceptRound = { type: 'concept'; id: string; q: Question };
type FlawRound = { type: 'flaw'; id: string; flaw: (typeof SEED_FLAWS)[number] };
type TraceRound = { type: 'trace'; id: string; seed: (typeof TRACE_SEEDS)[number] };
export type CanonicalDuelRound = ConceptRound | FlawRound | TraceRound;

type RoundType = 'concept' | 'flaw' | 'trace';
const MIXED_PATTERN: RoundType[] = ['concept', 'flaw', 'trace', 'concept', 'trace'];

function patternFor(format: DuelFormat): RoundType[] {
  return format === 'mixed' ? [...MIXED_PATTERN] : [format, format, format, format, format];
}

export function canonicalDuelRounds(seed: string, w: DuelWorld, f: DuelFormat): CanonicalDuelRound[] | { error: string } {
  // Mirror GET /api/quiz/catalog?course=<w>&source=all then sort by id.
  const concepts: ConceptRound[] = filterQuestions({ course: w, source: 'all' })
    .filter((q) => Array.isArray(q.options) && q.options.length >= 2)
    .map((q) => ({ type: 'concept' as const, id: q.id, q }))
    .sort((a, b) => a.id.localeCompare(b.id));
  // Mirror GET /api/agora/flaws?goal=<w> (guest seed pack) then sort by id.
  const flaws: FlawRound[] = SEED_FLAWS
    .filter((flaw) => flaw.goal === w && flaw.kind === 'seed' && Array.isArray(flaw.lines) && flaw.lines.length > 0)
    .map((flaw) => ({ type: 'flaw' as const, id: flaw.id, flaw }))
    .sort((a, b) => a.id.localeCompare(b.id));
  // Mirror GET /api/arena/traces?goal=<w> then sort by id.
  const traces: TraceRound[] = TRACE_SEEDS
    .filter((trace) => trace.goal === w)
    .map((trace) => ({ type: 'trace' as const, id: trace.id, seed: trace }))
    .sort((a, b) => a.id.localeCompare(b.id));

  const pattern = patternFor(f);
  const needed: Record<RoundType, number> = { concept: 0, flaw: 0, trace: 0 };
  for (const type of pattern) needed[type] += 1;
  const pools: Record<RoundType, Array<CanonicalDuelRound>> = {
    concept: concepts,
    flaw: flaws,
    trace: traces,
  };
  for (const type of ['concept', 'flaw', 'trace'] as const) {
    if (pools[type].length < needed[type]) {
      return { error: `This duel needs ${needed[type]} ${type} rounds but only ${pools[type].length} are available in this world.` };
    }
  }
  const random = mulberry32(hashSeed(seed, w, f));
  const used: Record<RoundType, Set<string>> = { concept: new Set(), flaw: new Set(), trace: new Set() };
  const rounds: CanonicalDuelRound[] = [];
  for (const type of pattern) {
    const open = pools[type].filter((item) => !used[type].has(item.id));
    const pick = open[Math.floor(random() * open.length)];
    used[type].add(pick.id);
    rounds.push(pick);
  }
  return rounds;
}

/* ---------------------------------------------------------------- HMAC tokens */

export type StartTokenPayload = {
  v: 1;
  seed: string;
  w: DuelWorld;
  f: DuelFormat;
  startedAt: number;
};

export type ClaimTokenPayload = {
  v: 1;
  jti: string;
  seed: string;
  w?: DuelWorld;
  f?: DuelFormat;
  items: string[];
  sparks: number;
  won?: boolean;
  tie?: boolean;
  score?: number;
  elapsedMs?: number;
  exp: number;
};

function b64url(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url');
}

function signPayload(secret: string, payload: object): string {
  const body = b64url(JSON.stringify(payload));
  const sig = createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function readSignedPayload<T>(secret: string, token: unknown): T | null {
  if (typeof token !== 'string' || token.length < 10 || token.length > 8192) return null;
  const dot = token.indexOf('.');
  if (dot <= 0 || dot !== token.lastIndexOf('.')) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!body || !sig) return null;
  const expected = createHmac('sha256', secret).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as T;
  } catch {
    return null;
  }
}

export function createStartToken(
  secret: string,
  input: { seed: string; w: DuelWorld; f: DuelFormat; startedAt?: number },
): string {
  const payload: StartTokenPayload = {
    v: 1,
    seed: input.seed,
    w: input.w,
    f: input.f,
    startedAt: Number.isFinite(Number(input.startedAt)) ? Number(input.startedAt) : Date.now(),
  };
  return signPayload(secret, payload);
}

export function verifyStartToken(secret: string, token: unknown): StartTokenPayload | null {
  const payload = readSignedPayload<StartTokenPayload>(secret, token);
  if (!payload || payload.v !== 1) return null;
  if (typeof payload.seed !== 'string' || typeof payload.startedAt !== 'number' || !Number.isFinite(payload.startedAt)) return null;
  if (!(DUEL_WORLDS as readonly string[]).includes(payload.w)) return null;
  if (!(DUEL_FORMATS as readonly string[]).includes(payload.f)) return null;
  return payload;
}

export function createClaimToken(
  secret: string,
  input: Omit<ClaimTokenPayload, 'v'> & { v?: 1 },
): string {
  const payload: ClaimTokenPayload = {
    v: 1,
    jti: input.jti,
    seed: input.seed,
    ...(input.w ? { w: input.w } : {}),
    ...(input.f ? { f: input.f } : {}),
    items: [...input.items],
    sparks: Math.max(0, Math.round(Number(input.sparks) || 0)),
    ...(input.won !== undefined ? { won: Boolean(input.won) } : {}),
    ...(input.tie !== undefined ? { tie: Boolean(input.tie) } : {}),
    ...(input.score !== undefined ? { score: Number(input.score) } : {}),
    ...(input.elapsedMs !== undefined ? { elapsedMs: Number(input.elapsedMs) } : {}),
    exp: Number(input.exp),
  };
  return signPayload(secret, payload);
}

export function verifyClaimToken(
  secret: string,
  token: unknown,
  nowMs = Date.now(),
): { ok: true; payload: ClaimTokenPayload } | { ok: false; reason: 'invalid' | 'expired' } {
  const payload = readSignedPayload<ClaimTokenPayload>(secret, token);
  if (
    !payload
    || payload.v !== 1
    || typeof payload.jti !== 'string' || !payload.jti
    || typeof payload.seed !== 'string' || !payload.seed
    || !Array.isArray(payload.items)
    || typeof payload.exp !== 'number'
  ) {
    return { ok: false, reason: 'invalid' };
  }
  if (payload.exp <= nowMs) return { ok: false, reason: 'expired' };
  return { ok: true, payload };
}

/* ------------------------------------------------------------- answer grading */

function normalizedSelection(raw: unknown): number {
  if (typeof raw === 'number') return raw;
  if (typeof raw === 'string' && /^\d{1,2}$/.test(raw.trim())) return Number(raw.trim());
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>;
    const value = obj.selectedIndex ?? obj.index ?? obj.option;
    if (typeof value === 'number') return value;
    if (typeof value === 'string' && /^\d{1,2}$/.test(value.trim())) return Number(value.trim());
  }
  return NaN;
}

function normalizedSelections(raw: unknown): number[] {
  if (Array.isArray(raw)) {
    return raw.map((value) => (typeof value === 'number' ? value : Number(value))).filter((value) => Number.isInteger(value));
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (Array.isArray(obj.selectedIndices)) return normalizedSelections(obj.selectedIndices);
    if (Array.isArray(obj.selected)) return normalizedSelections(obj.selected);
    if (Array.isArray(obj.indices)) return normalizedSelections(obj.indices);
  }
  const one = normalizedSelection(raw);
  return Number.isInteger(one) ? [one] : [];
}

function sameSet(a: number[], b: number[]): boolean {
  const sa = [...new Set(a)].sort((x, y) => x - y);
  const sb = [...new Set(b)].sort((x, y) => x - y);
  return sa.length === sb.length && sa.every((value, index) => value === sb[index]);
}

export function gradeDuelAnswers(rounds: CanonicalDuelRound[], answers: unknown): number {
  const list = Array.isArray(answers) ? answers : [];
  let score = 0;
  rounds.forEach((round, index) => {
    const raw = list[index];
    if (raw === undefined || raw === null) return;
    if (round.type === 'concept') {
      const q = round.q;
      if (q.kind === 'msq') {
        const expected = Array.isArray(q.answers) && q.answers.length ? q.answers : [q.answer];
        if (sameSet(normalizedSelections(raw), expected)) score += 1;
      } else {
        const picked = normalizedSelection(raw);
        if (Number.isInteger(picked) && picked === q.answer) score += 1;
      }
      return;
    }
    if (round.type === 'flaw') {
      let line = normalizedSelection(raw);
      let diagnosisId = '';
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        const obj = raw as Record<string, unknown>;
        const rawLine = obj.line ?? obj.pickedLine ?? obj.selectedIndex ?? obj.index;
        line = normalizedSelection(rawLine);
        if (typeof obj.diagnosisId === 'string') diagnosisId = obj.diagnosisId;
      }
      const lineOk = Number.isInteger(line) && line === round.flaw.buggyLine;
      let diagnosisOk = true;
      if (diagnosisId) {
        const chosen = round.flaw.diagnoses?.find((d) => d.id === diagnosisId);
        diagnosisOk = Boolean(chosen?.correct);
      }
      if (lineOk && diagnosisOk) score += 1;
      return;
    }
    const picked = normalizedSelection(raw);
    if (Number.isInteger(picked) && picked === round.seed.answerIndex) score += 1;
  });
  return score;
}

/* ----------------------------------------------------------- claim completion */

type ClaimInput = {
  seed: string;
  jti: string;
  items: string[];
  sparks: number;
  won: boolean;
  tie: boolean;
  score: number;
  elapsedMs: number;
};

function autoEquipFor(won: boolean): Record<string, string> {
  return won
    ? { pfpFrame: 'frame_duel_ticket', titlePlaque: 'title_duel_challenger' }
    : { titlePlaque: 'title_duel_challenger' };
}

async function completeClaim(
  store: Store,
  userId: string,
  claim: ClaimInput,
  nowMs: number,
): Promise<{
  status: number;
  body: Record<string, unknown>;
}> {
  const autoEquipped = autoEquipFor(claim.won);
  const res = await store.claimDuelReward(userId, {
    seed: claim.seed,
    jti: claim.jti,
    items: claim.items,
    sparks: claim.sparks,
    autoEquip: autoEquipped,
    dayKey: istDayKey(nowMs),
    won: claim.won,
    tie: claim.tie,
    score: claim.score,
    elapsedMs: claim.elapsedMs,
  });
  if (!res.ok) {
    return {
      status: 409,
      body: { error: 'This duel reward has already been claimed.', code: 'DUEL_ALREADY_CLAIMED' },
    };
  }
  if (res.alreadyClaimed) {
    const existing = await store.getDuelClaim(userId, claim.seed);
    return {
      status: 200,
      body: {
        claimed: true,
        alreadyClaimed: true,
        items: existing?.items?.length ? existing.items : claim.items,
        itemsGranted: [],
        sparksAdded: 0,
        autoEquipped: existing?.autoEquipped || autoEquipped,
        streakBonus: 0,
        totalSparksAdded: 0,
        unlocks: [],
        streak: null,
      },
    };
  }
  const followup = await recordDuelClaimFollowup(store, userId, {
    seed: claim.seed,
    won: claim.won,
    tie: claim.tie,
    score: claim.score,
    total: 5,
    elapsedMs: claim.elapsedMs,
    nowMs,
    mainSparksAdded: res.sparksAdded,
  });
  return {
    status: 200,
    body: {
      claimed: true,
      alreadyClaimed: false,
      items: claim.items,
      itemsGranted: res.itemsGranted,
      sparksAdded: res.sparksAdded,
      autoEquipped,
      streakBonus: followup.streakBonus,
      totalSparksAdded: followup.totalSparksAdded,
      unlocks: followup.unlocks,
      newUnlockedIds: followup.newUnlockedIds,
      streak: followup.streak,
    },
  };
}

/* ------------------------------------------------------------------- routes */

export type DuelClaimRouteDeps = {
  store: Store;
  sessionSecret: string;
  optionalUser: (req: Request) => Promise<StoredUser | null>;
  requireUser: (req: Request, res: Response) => Promise<StoredUser | null>;
  clientIp: (req: Request) => string;
  nowMs?: () => number;
};

export function registerDuelClaimRoutes(app: Express, deps: DuelClaimRouteDeps): void {
  const nowMs = deps.nowMs || (() => Date.now());

  // Mint a stateless start timestamp bound to the invite (no DB write).
  app.post('/api/arena/duels/start', (req: Request, res: Response) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const seed = normalizeDuelSeed(body.seed ?? body.duelSeed);
    if (!seed) return res.status(400).json({ error: 'seed must be 4-6 letters or digits.', code: 'BAD_SEED' });
    const w = (typeof body.w === 'string' && (DUEL_WORLDS as readonly string[]).includes(body.w))
      ? body.w as DuelWorld
      : 'gate-cs';
    const f = (typeof body.f === 'string' && (DUEL_FORMATS as readonly string[]).includes(body.f))
      ? body.f as DuelFormat
      : 'mixed';
    const startedAt = nowMs();
    const startToken = createStartToken(deps.sessionSecret, { seed, w, f, startedAt });
    res.json({ startToken, startedAt, seed, w, f });
  });

  // Server grades the run from the canonical pools + signed start timestamp.
  app.post('/api/arena/duels/claim-token', async (req: Request, res: Response) => {
    if (!allowClaim(deps.clientIp(req), nowMs())) {
      return res.status(429).json({ error: 'Too many duel claims from this address — try again in an hour.', code: 'RATE_LIMITED' });
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const seedRaw = normalizeDuelSeed(body.duelSeed ?? body.seed);
    if (!seedRaw) return res.status(400).json({ error: 'duelSeed must be 4-6 letters or digits.', code: 'BAD_SEED' });
    const start = verifyStartToken(deps.sessionSecret, body.startToken);
    if (!start) return res.status(400).json({ error: 'Invalid or tampered start token.', code: 'BAD_START_TOKEN' });
    if (start.seed !== seedRaw) {
      return res.status(400).json({ error: 'Start token does not match this duel.', code: 'SEED_MISMATCH' });
    }
    if (body.w !== undefined && typeof body.w === 'string' && body.w !== start.w) {
      return res.status(400).json({ error: 'Start token does not match this world.', code: 'WORLD_MISMATCH' });
    }
    if (body.f !== undefined && typeof body.f === 'string' && body.f !== start.f) {
      return res.status(400).json({ error: 'Start token does not match this format.', code: 'FORMAT_MISMATCH' });
    }
    if (!Array.isArray(body.answers)) {
      return res.status(400).json({ error: 'answers must be an array of five selections.', code: 'BAD_ANSWERS' });
    }
    const rounds = canonicalDuelRounds(seedRaw, start.w, start.f);
    if (!Array.isArray(rounds)) {
      return res.status(400).json({ error: rounds.error, code: 'POOL_UNAVAILABLE' });
    }
    const now = nowMs();
    const elapsedMs = Math.max(0, Math.round(now - start.startedAt));
    if (!Number.isFinite(elapsedMs) || elapsedMs < rounds.length * MIN_ROUND_MS) {
      return res.status(400).json({ error: 'Finish the duel before claiming — the run was impossibly fast.', code: 'TOO_FAST' });
    }
    // Server-authoritative score: any client-sent `score` / `won` is ignored.
    const score = gradeDuelAnswers(rounds, body.answers);
    let won = score >= 4;
    let tie = false;

    let benchmarkRunId: string | null = null;
    if (typeof body.benchmarkRunId === 'string' && /^[A-Za-z0-9]{8}$/.test(body.benchmarkRunId)) {
      benchmarkRunId = body.benchmarkRunId;
      const benchmark = await deps.store.getDuelRun(benchmarkRunId).catch(() => null);
      if (
        benchmark && benchmark.seed === seedRaw && benchmark.w === start.w
        && benchmark.f === start.f && benchmark.p !== undefined
      ) {
        if (score > benchmark.score) { won = true; tie = false; }
        else if (score === benchmark.score) { won = false; tie = true; }
        else { won = false; tie = false; }
      }
    }
    const items = won ? [...DUEL_WIN_ITEMS] : [...DUEL_COMPLETE_ITEMS];
    const sparks = won ? 18 : tie ? 14 : 14;
    const preview = { items, sparks, won, tie, score, elapsedMs };

    const user = await deps.optionalUser(req).catch(() => null);
    if (user) {
      const claim: ClaimInput = {
        seed: seedRaw,
        jti: randomUUID(),
        items,
        sparks,
        won,
        tie,
        score,
        elapsedMs,
      };
      const completed = await completeClaim(deps.store, user.id, claim, now);
      if (completed.status !== 200) {
        return res.status(completed.status).json(completed.body);
      }
      return res.status(200).json({
        ...completed.body,
        immediate: true,
        claimToken: null,
        expiresAt: now,
        preview,
      });
    }

    const jti = randomUUID();
    const exp = now + CLAIM_TOKEN_TTL_MS;
    const claimToken = createClaimToken(deps.sessionSecret, {
      jti,
      seed: seedRaw,
      w: start.w,
      f: start.f,
      items,
      sparks,
      won,
      tie,
      score,
      elapsedMs,
      exp,
    });
    res.json({
      claimToken,
      expiresAt: new Date(exp).toISOString(),
      preview,
    });
  });

  // Atomic signed-in claim on return from Google OAuth.
  app.post('/api/arena/duels/claim', async (req: Request, res: Response) => {
    const user = await deps.requireUser(req, res);
    if (!user) return;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    if (typeof body.claimToken !== 'string' || !body.claimToken.trim()) {
      return res.status(400).json({ error: 'claimToken is required.', code: 'CLAIM_TOKEN_REQUIRED' });
    }
    const now = nowMs();
    const verified = verifyClaimToken(deps.sessionSecret, body.claimToken.trim(), now);
    if (!verified.ok) {
      return res.status(400).json({
        error: verified.reason === 'expired' ? 'This claim link has expired.' : 'Invalid or tampered claim token.',
        code: verified.reason === 'expired' ? 'CLAIM_TOKEN_EXPIRED' : 'INVALID_CLAIM_TOKEN',
      });
    }
    const payload = verified.payload;
    const seed = normalizeDuelSeed(payload.seed);
    if (!seed) return res.status(400).json({ error: 'Invalid duel seed in claim token.', code: 'BAD_SEED' });

    // Idempotent same-user retry: valid token for an already-claimed seed.
    const prior = await deps.store.getDuelClaim(user.id, seed);
    if (prior) {
      return res.status(200).json({
        claimed: true,
        alreadyClaimed: true,
        items: prior.items,
        itemsGranted: [],
        sparksAdded: 0,
        autoEquipped: prior.autoEquipped || autoEquipFor(Boolean(prior.won)),
        streakBonus: 0,
        totalSparksAdded: 0,
        unlocks: [],
        streak: null,
      });
    }

    const fresh = await deps.store.consumeClaimJti(payload.jti, JTI_TTL_MS);
    if (!fresh) {
      const race = await deps.store.getDuelClaim(user.id, seed);
      if (race) {
        return res.status(200).json({
          claimed: true,
          alreadyClaimed: true,
          items: race.items,
          itemsGranted: [],
          sparksAdded: 0,
          autoEquipped: race.autoEquipped || autoEquipFor(Boolean(race.won)),
          streakBonus: 0,
          totalSparksAdded: 0,
          unlocks: [],
          streak: null,
        });
      }
      return res.status(409).json({ error: 'This claim token has already been used.', code: 'CLAIM_TOKEN_USED' });
    }

    const items = payload.items.filter((id) => typeof id === 'string' && id.length > 0).slice(0, 8);
    const sparks = Math.max(0, Math.min(44, Math.round(Number(payload.sparks) || 0)));
    const claim: ClaimInput = {
      seed,
      jti: payload.jti,
      items,
      sparks,
      won: payload.won === true,
      tie: payload.tie === true,
      score: Math.max(0, Math.min(5, Math.round(Number(payload.score) || 0))),
      elapsedMs: Math.max(0, Math.round(Number(payload.elapsedMs) || 0)),
    };
    const completed = await completeClaim(deps.store, user.id, claim, now);
    res.status(completed.status).json(completed.body);
  });
}
