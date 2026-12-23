import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { app, store, sessionSecret } from './server.js';
import {
  awardSparks,
  classifyActivityTime,
  recordPracticeSession,
  resolveTzOffsetMinutes,
  updateStreakOnActivity,
  ensureCosmeticsInitialized,
  buildCosmeticsPayload,
} from './economy.js';
import {
  canonicalDuelRounds,
  createClaimToken,
  createStartToken,
  resetDuelClaimLimit,
  type CanonicalDuelRound,
} from './duelClaims.js';
import type { StoredUser } from './store.js';

type HttpResult = { status: number; body: any; raw: string; headers: http.IncomingHttpHeaders };

function request(path: string, options: any = {}): Promise<HttpResult> {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, () => {
      const address = server.address() as any;
      const payload = options.body !== undefined ? Buffer.from(JSON.stringify(options.body)) : null;
      const req = http.request({
        hostname: '127.0.0.1',
        port: address.port,
        path,
        method: options.method || 'GET',
        headers: {
          ...(payload ? { 'content-type': 'application/json', 'content-length': String(payload.length) } : {}),
          ...(options.headers || {}),
        },
      }, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
        res.on('end', () => {
          server.close();
          const raw = Buffer.concat(chunks).toString('utf8');
          let body: any = null;
          try { body = raw ? JSON.parse(raw) : null; } catch { body = null; }
          resolve({ status: res.statusCode || 0, body, raw, headers: res.headers });
        });
      });
      req.on('error', (error) => { server.close(); reject(error); });
      if (payload) req.write(payload);
      req.end();
    });
  });
}

function demoHeaders(userId: string): Record<string, string> {
  return { 'x-demo-user': userId };
}

function makeUser(id: string, overrides: Partial<StoredUser> = {}): StoredUser {
  const stamp = new Date().toISOString();
  return {
    id,
    name: 'Phase Three Learner',
    handle: `${id.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${id.slice(-4).toLowerCase()}`,
    bio: '',
    skillLevel: 'beginner',
    dailyMinutes: 60,
    avatar: { base: 'owl', color: 'ember', accessory: 'glasses' },
    goals: [],
    createdAt: stamp,
    updatedAt: stamp,
    tokenVersion: 0,
    ...overrides,
  };
}

async function seedUser(id: string, overrides: Partial<StoredUser> = {}): Promise<StoredUser> {
  const existing = await store.getUser(id);
  const base = existing || makeUser(id);
  const next: StoredUser = { ...base, ...overrides };
  await store.upsertUser(next);
  return next;
}

/* ------------------------------------------------------------------ 1 + 2 */

test('phase3: Practice pays 9 for >=90%, 0 for <60%, and 0 for fast-bot runs', async () => {
  for (const id of ['p3-practice-good', 'p3-practice-low', 'p3-practice-fast']) {
    await seedUser(id, { cosmeticsInitialized: true, unlockedIds: [], sparks: 0 });
  }
  const good = await recordPracticeSession(store, 'p3-practice-good', {
    ref: 'practice-good-1',
    answered: 10,
    correct: 9,
    elapsedMs: 90_000,
    medianMs: 2_600,
    tzOffsetMinutes: 330,
    nowMs: Date.parse('2026-12-23T10:00:00Z'),
  });
  assert.equal(good.qualified, true);
  assert.equal(good.mainSparks, 9);
  assert.equal(good.sparksAwarded, 9);

  const low = await recordPracticeSession(store, 'p3-practice-low', {
    ref: 'practice-low-1',
    answered: 10,
    correct: 5,
    elapsedMs: 90_000,
    medianMs: 3_000,
    tzOffsetMinutes: 330,
    nowMs: Date.parse('2026-12-23T10:30:00Z'),
  });
  assert.equal(low.qualified, false);
  assert.equal(low.mainSparks, 0);

  const fast = await recordPracticeSession(store, 'p3-practice-fast', {
    ref: 'practice-fast-1',
    answered: 10,
    correct: 10,
    elapsedMs: 10_000, // < 10 * 2200ms
    medianMs: 900,
    tzOffsetMinutes: 330,
    nowMs: Date.parse('2026-12-23T10:45:00Z'),
  });
  assert.equal(fast.qualified, false);
  assert.equal(fast.mainSparks, 0);
});

test('phase3: diminishing returns apply per mode and the global daily cap enforces <= 150/day', async () => {
  const userId = 'p3-diminishing';
  await seedUser(userId, { cosmeticsInitialized: true, unlockedIds: [], sparks: 0 });
  const nowMs = Date.parse('2026-12-23T08:00:00Z');
  // 4 qualifying practice awards: 3 full + 1 half (9 * 0.5 = 4) before cap math.
  const awards: number[] = [];
  for (let i = 0; i < 4; i += 1) {
    const result = await store.applySparkAward(userId, {
      src: 'practice',
      ref: `dim-${i}`,
      dayKey: '20261223',
      mode: 'practice',
      requested: 9,
      modeCap: 36,
      diminishing: { fullRuns: 3, halfRuns: 3 },
    });
    awards.push(result.applied);
  }
  assert.deepEqual(awards, [9, 9, 9, 4]);

  const capUser = 'p3-global-cap';
  await seedUser(capUser, { cosmeticsInitialized: true, unlockedIds: [], sparks: 0, economyRev: 1 });
  let total = 0;
  for (let i = 0; i < 40; i += 1) {
    const res = await awardSparks(store, capUser, {
      src: 'cap-test',
      ref: `cap-${i}`,
      mode: 'cap-test',
      requested: 20,
      modeCap: 1000,
      nowMs,
    });
    total += res.applied;
    assert.equal(res.capTotal <= 150, true, 'daily cap never exceeds 150');
    if (res.applied === 0) break;
  }
  assert.equal(total <= 150, true);
  assert.equal(total > 120, true, 'crosses into the 0.25× drip zone');
  const userAfter = await store.getUser(capUser);
  assert.equal(Number(userAfter?.sparks || 0) <= 150, true);
  assert.equal(Number(userAfter?.sparks || 0) >= 120, true);
});

test('phase3: duplicate src+ref on awardSparks() is idempotent', async () => {
  const userId = 'p3-idempotent';
  await seedUser(userId, { cosmeticsInitialized: true, unlockedIds: [], sparks: 0 });
  const first = await awardSparks(store, userId, {
    src: 'practice', ref: 'same-ref', mode: 'practice', requested: 9, modeCap: 36,
    nowMs: Date.parse('2026-12-23T09:00:00Z'),
  });
  const before = await store.getUser(userId);
  const second = await awardSparks(store, userId, {
    src: 'practice', ref: 'same-ref', mode: 'practice', requested: 9, modeCap: 36,
    nowMs: Date.parse('2026-12-23T09:00:01Z'),
  });
  const after = await store.getUser(userId);
  assert.equal(first.duplicate, false);
  assert.equal(first.applied, 9);
  assert.equal(second.duplicate, true);
  assert.equal(second.applied, 0);
  assert.equal(Number(before?.sparks), 9);
  assert.equal(Number(after?.sparks), 9);
});

/* ---------------------------------------------------------------------- 3 */

test('phase3: concurrent double-tap atelier buys never go negative and cap freezes at 2', async () => {
  const userId = 'p3-atomic-buy';
  await seedUser(userId, {
    cosmeticsInitialized: true,
    unlockedIds: [],
    sparks: 250,
    streakFreezesHeld: 0,
  });
  const headers = demoHeaders(userId);
  const [buyA, buyB] = await Promise.all([
    request('/api/atelier/buy', { method: 'POST', headers, body: { itemId: 'frame_postage_ring' } }),
    request('/api/atelier/buy', { method: 'POST', headers, body: { itemId: 'frame_postage_ring' } }),
  ]);
  const statuses = [buyA.status, buyB.status].sort();
  assert.deepEqual(statuses, [200, 409]);
  const afterItem = await store.getUser(userId);
  assert.equal(Number(afterItem?.sparks), 50, 'sparks debited exactly once (250 - 200)');
  assert.equal((afterItem?.unlockedIds || []).filter((id) => id === 'frame_postage_ring').length, 1);

  const freezeUser = 'p3-atomic-freeze';
  await seedUser(freezeUser, {
    cosmeticsInitialized: true,
    unlockedIds: [],
    sparks: 600,
    streakFreezesHeld: 0,
  });
  const freezeHeaders = demoHeaders(freezeUser);
  const attempts = await Promise.all([
    request('/api/atelier/buy', { method: 'POST', headers: freezeHeaders, body: { itemId: 'streak_freeze' } }),
    request('/api/atelier/buy', { method: 'POST', headers: freezeHeaders, body: { itemId: 'streak_freeze' } }),
    request('/api/atelier/buy', { method: 'POST', headers: freezeHeaders, body: { itemId: 'streak_freeze' } }),
  ]);
  const freezeStatuses = attempts.map((r) => r.status).sort();
  assert.deepEqual(freezeStatuses, [200, 200, 409]);
  const afterFreeze = await store.getUser(freezeUser);
  assert.equal(Number(afterFreeze?.sparks), 100);
  assert.equal(Number(afterFreeze?.streakFreezesHeld), 2);
});

/* ---------------------------------------------------------------------- 4 */

test('phase3: streak freeze auto-consumes on gapDays=2 and peakStreak survives a later break', async () => {
  const userId = 'p3-streak';
  await seedUser(userId, {
    cosmeticsInitialized: true,
    unlockedIds: [],
    sparks: 0,
    streakCount: 5,
    peakStreak: 5,
    streakFreezesHeld: 1,
    lastActiveIstDay: '20261220',
  });
  const saveOutcome = await updateStreakOnActivity(store, userId, '20261222', {
    nowMs: Date.parse('2026-12-22T06:00:00Z'),
  });
  assert.equal(saveOutcome.freezeConsumed, true);
  assert.equal(saveOutcome.streakCount, 6);
  assert.equal(saveOutcome.peakStreak, 6);
  const savedUser = await store.getUser(userId);
  assert.equal(savedUser?.streakFreezeActive, true);
  assert.equal(savedUser?.lastActiveIstDay, '20261222');
  assert.equal(savedUser?.streakFreezesHeld, 0);
  const aggregate = await store.getProfileAggregate(userId);
  assert.equal(aggregate.sparkTransactions.some((tx) => tx.src === 'freeze_consumed' && tx.ref === '20261222' && Number(tx.amount) === 0), true);

  // Same-day activity does not double-increment.
  const sameDay = await updateStreakOnActivity(store, userId, '20261222', {
    nowMs: Date.parse('2026-12-22T08:00:00Z'),
  });
  assert.equal(sameDay.changed, false);
  assert.equal(sameDay.streakCount, 6);

  // Gap >= 3 with no freeze resets count to 1 but preserves peakStreak.
  const broken = await updateStreakOnActivity(store, userId, '20261225', {
    nowMs: Date.parse('2026-12-25T06:00:00Z'),
  });
  assert.equal(broken.streakCount, 1);
  assert.equal(broken.peakStreak, 6);
  const brokenUser = await store.getUser(userId);
  assert.equal(brokenUser?.peakStreak, 6);
  assert.equal(brokenUser?.streakFreezeActive, false);
});

/* ---------------------------------------------------------------------- 5 */

test('phase3: Partner Drop redeems once, blocks the second claim, and refunds when sold out', async () => {
  const dropId = 'drop_01_paper_atelier';
  await store.saveDropCode(dropId, 'P3-DROP-CODE-1');
  const first = 'p3-drop-first';
  await seedUser(first, {
    cosmeticsInitialized: true, unlockedIds: [], sparks: 1000, streakFreezesHeld: 0,
  });
  const ok = await request(`/api/atelier/drops/${dropId}/redeem`, {
    method: 'POST', headers: demoHeaders(first), body: {},
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.dropId, dropId);
  assert.equal(ok.body.code, 'P3-DROP-CODE-1');
  assert.equal(ok.body.sparksRemaining, 700);
  const second = await request(`/api/atelier/drops/${dropId}/redeem`, {
    method: 'POST', headers: demoHeaders(first), body: {},
  });
  assert.equal(second.status, 409);
  const firstUser = await store.getUser(first);
  assert.equal(Number(firstUser?.sparks), 700, 'second claim never debits again');

  // A fresh user tries the same drop after all codes are claimed: sold out + no Spark loss.
  const soldOutUser = 'p3-drop-soldout';
  await seedUser(soldOutUser, {
    cosmeticsInitialized: true, unlockedIds: [], sparks: 1000, streakFreezesHeld: 0,
  });
  const soldOut = await request(`/api/atelier/drops/${dropId}/redeem`, {
    method: 'POST', headers: demoHeaders(soldOutUser), body: {},
  });
  assert.equal(soldOut.status, 409);
  assert.equal(soldOut.body.code, 'SOLD_OUT');
  const afterSoldOut = await store.getUser(soldOutUser);
  assert.equal(Number(afterSoldOut?.sparks), 1000, 'Sparks refunded / never debited on sold out');
});

/* ------------------------------------------------------------------- 6 + 7 */

function answersFor(rounds: CanonicalDuelRound[], correct: boolean): unknown[] {
  return rounds.map((round) => {
    if (round.type === 'concept') {
      if (round.q.kind === 'msq') {
        const key = Array.isArray(round.q.answers) && round.q.answers.length ? round.q.answers : [round.q.answer];
        return correct ? [...key] : [];
      }
      return correct ? round.q.answer : (round.q.answer + 1) % round.q.options.length;
    }
    if (round.type === 'flaw') {
      return { line: correct ? round.flaw.buggyLine : (round.flaw.buggyLine === 1 ? 2 : 1) };
    }
    return correct ? round.seed.answerIndex : (round.seed.answerIndex + 1) % round.seed.options.length;
  });
}

test('phase3: claim-token computes score/won/elapsed server-side and ignores tampered client score', async () => {
  resetDuelClaimLimit();
  const seed = 'P3A1';
  const rounds = canonicalDuelRounds(seed, 'gate-cs', 'mixed');
  assert.equal(Array.isArray(rounds), true);
  const list = rounds as CanonicalDuelRound[];
  const startToken = createStartToken(sessionSecret, {
    seed, w: 'gate-cs', f: 'mixed', startedAt: Date.now() - 30_000,
  });

  // Tampered client claims a loss / zero score while submitting perfect answers.
  const claim = await request('/api/arena/duels/claim-token', {
    method: 'POST',
    body: {
      duelSeed: seed,
      answers: answersFor(list, true),
      startToken,
      score: 0,
      won: false,
    },
  });
  assert.equal(claim.status, 200);
  assert.equal(claim.body.preview.score, 5);
  assert.equal(claim.body.preview.won, true);
  assert.equal(claim.body.preview.elapsedMs >= 30_000, true);
  assert.equal(claim.body.preview.sparks, 18);
  assert.deepEqual(claim.body.preview.items, ['frame_duel_ticket', 'title_duel_challenger']);
  assert.equal(typeof claim.body.claimToken, 'string');

  // Losing run is graded independently: complete-only payout = 14, no frame.
  resetDuelClaimLimit();
  const loseSeed = 'P3A2';
  const loseRounds = canonicalDuelRounds(loseSeed, 'gate-cs', 'mixed') as CanonicalDuelRound[];
  const loseStart = createStartToken(sessionSecret, {
    seed: loseSeed, w: 'gate-cs', f: 'mixed', startedAt: Date.now() - 30_000,
  });
  const lose = await request('/api/arena/duels/claim-token', {
    method: 'POST',
    body: {
      duelSeed: loseSeed,
      answers: answersFor(loseRounds, false),
      startToken: loseStart,
      // Forged win/score must be ignored.
      score: 5,
      won: true,
    },
  });
  assert.equal(lose.status, 200);
  assert.equal(lose.body.preview.score, 0);
  assert.equal(lose.body.preview.won, false);
  assert.equal(lose.body.preview.sparks, 14);
  assert.deepEqual(lose.body.preview.items, ['title_duel_challenger']);

  // Too-fast runs are rejected with 400.
  resetDuelClaimLimit();
  const fastSeed = 'P3A3';
  const fastRounds = canonicalDuelRounds(fastSeed, 'gate-cs', 'mixed') as CanonicalDuelRound[];
  const fastStart = createStartToken(sessionSecret, {
    seed: fastSeed, w: 'gate-cs', f: 'mixed', startedAt: Date.now(),
  });
  const tooFast = await request('/api/arena/duels/claim-token', {
    method: 'POST',
    body: { duelSeed: fastSeed, answers: answersFor(fastRounds, true), startToken: fastStart },
  });
  assert.equal(tooFast.status, 400);
});

test('phase3: duels/claim blocks cross-user replay (409), rejects tampered/expired HMACs (400), and is idempotent per user', async () => {
  resetDuelClaimLimit();
  const seed = 'P3B1';
  const rounds = canonicalDuelRounds(seed, 'gate-cs', 'mixed') as CanonicalDuelRound[];
  const startToken = createStartToken(sessionSecret, {
    seed, w: 'gate-cs', f: 'mixed', startedAt: Date.now() - 20_000,
  });
  const minted = await request('/api/arena/duels/claim-token', {
    method: 'POST',
    body: { duelSeed: seed, answers: answersFor(rounds, true), startToken },
  });
  assert.equal(minted.status, 200);
  const claimToken = String(minted.body.claimToken);

  const userA = 'p3-claim-a';
  const claimA = await request('/api/arena/duels/claim', {
    method: 'POST',
    headers: demoHeaders(userA),
    body: { claimToken },
  });
  assert.equal(claimA.status, 200);
  assert.equal(claimA.body.claimed, true);
  assert.equal(claimA.body.alreadyClaimed, false);
  assert.equal(claimA.body.sparksAdded, 18);
  assert.equal(claimA.body.autoEquipped.pfpFrame, 'frame_duel_ticket');
  assert.equal(claimA.body.autoEquipped.titlePlaque, 'title_duel_challenger');
  const storedA = await store.getUser(userA);
  assert.equal((storedA?.unlockedIds || []).includes('frame_duel_ticket'), true);
  assert.equal((storedA?.unlockedIds || []).includes('title_duel_challenger'), true);

  // Same-user retry with the same token is idempotent 200 and pays nothing again.
  const retryA = await request('/api/arena/duels/claim', {
    method: 'POST',
    headers: demoHeaders(userA),
    body: { claimToken },
  });
  assert.equal(retryA.status, 200);
  assert.equal(retryA.body.claimed, true);
  assert.equal(retryA.body.alreadyClaimed, true);
  assert.equal(retryA.body.sparksAdded, 0);
  const storedAfterRetry = await store.getUser(userA);
  assert.equal(Number(storedAfterRetry?.sparks), Number(storedA?.sparks), 'idempotent retry adds no Sparks');

  // A different user replaying the same seed/token gets 409.
  const userB = 'p3-claim-b';
  const claimB = await request('/api/arena/duels/claim', {
    method: 'POST',
    headers: demoHeaders(userB),
    body: { claimToken },
  });
  assert.equal(claimB.status, 409);

  // Tampered HMAC -> 400.
  const tampered = `${claimToken.slice(0, -2)}${claimToken.endsWith('aa') ? 'bb' : 'aa'}`;
  const tamperedRes = await request('/api/arena/duels/claim', {
    method: 'POST',
    headers: demoHeaders('p3-claim-tamper'),
    body: { claimToken: tampered },
  });
  assert.equal(tamperedRes.status, 400);

  // Expired (validly signed) HMAC -> 400.
  const expiredToken = createClaimToken(sessionSecret, {
    jti: 'p3-expired-jti',
    seed: 'P3EXP',
    w: 'gate-cs',
    f: 'mixed',
    items: ['title_duel_challenger'],
    sparks: 14,
    exp: Date.now() - 5_000,
  });
  const expiredRes = await request('/api/arena/duels/claim', {
    method: 'POST',
    headers: demoHeaders('p3-claim-expired'),
    body: { claimToken: expiredToken },
  });
  assert.equal(expiredRes.status, 400);
  assert.equal(expiredRes.body.code, 'CLAIM_TOKEN_EXPIRED');
});

/* ---------------------------------------------------------------------- 8 */

test('phase3: public /api/u/:handle never leaks email, sparks, or raw _id', async () => {
  const userId = 'p3-public-profile';
  const handle = 'p3_public_handle';
  await seedUser(userId, {
    email: 'secret@example.com',
    handle,
    createdAt: '2026-12-23T10:00:00.000Z',
    sparks: 777,
    cosmeticsInitialized: true,
    unlockedIds: ['frame_ink_brush', 'title_3am_demon'],
    equipped: {
      pfpFrame: 'frame_ink_brush',
      cover: 'cover_living_constellation',
      coverFrame: 'cframe_blueprint',
      titlePlaque: 'title_3am_demon',
      cornerStamp: 'stamp_smile_classic',
      vibeText: 'in flow',
    },
  });
  const res = await request(`/api/u/${handle}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.handle, handle);
  assert.equal(typeof res.body.stats, 'object');
  assert.equal('email' in res.body, false);
  assert.equal('sparks' in res.body, false);
  assert.equal('_id' in res.body, false);
  assert.equal(res.raw.includes('secret@example.com'), false);
  assert.equal(res.raw.includes('777'), false);
  assert.equal(res.body.title.id, 'title_3am_demon');
  const forbidden = new Set(['email', 'sparks', '_id', 'sparksLifetime', 'sparks_lifetime']);
  const scan = (value: unknown): void => {
    if (Array.isArray(value)) { for (const item of value) scan(item); return; }
    if (value && typeof value === 'object') {
      for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
        assert.equal(forbidden.has(key), false, `public projection must not expose ${key}`);
        scan(child);
      }
    }
  };
  scan(res.body);
  const missing = await request('/api/u/no_such_handle_phase3');
  assert.equal(missing.status, 404);

  // Respect is 1 / visitor / handle / 24h.
  const first = await request(`/api/u/${handle}/respect`, { method: 'POST', headers: demoHeaders('p3-respector'), body: {} });
  assert.equal(first.status, 200);
  assert.equal(first.body.alreadyTapped, false);
  assert.equal(first.body.respectCount, 1);
  const second = await request(`/api/u/${handle}/respect`, { method: 'POST', headers: demoHeaders('p3-respector'), body: {} });
  assert.equal(second.status, 429);
});

/* ---------------------------------------------------------------------- 9 */

test('phase3: avatar-proxy enforces SSRF host/IP allowlist and sets cache/CORP/content-type headers', async () => {
  const rejectCases: Array<[string, number]> = [
    ['', 400],
    ['not a url', 400],
    ['file:///etc/passwd', 400],
    ['http://169.254.169.254/latest/meta-data', 403],
    ['http://127.0.0.1/avatar.png', 403],
    ['http://localhost:4000/avatar.png', 403],
    ['https://evil.example.com/avatar.png', 403],
    ['http://[::1]/avatar.png', 403],
  ];
  for (const [target, status] of rejectCases) {
    const res = await request(`/api/avatar-proxy?url=${encodeURIComponent(target)}`);
    assert.equal(res.status, status, `expected ${status} for ${target || '(missing)'}`);
  }

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: any, init?: any) => {
    const url = String(input);
    if (url.startsWith('https://lh3.googleusercontent.com/')) {
      if (url.includes('/html.png')) {
        return new Response('<html>not an image</html>', { status: 200, headers: { 'content-type': 'text/html' } });
      }
      if (url.includes('/notype.png')) {
        return new Response('fake-image-bytes', { status: 200 });
      }
      if (url.includes('/huge.png')) {
        return new Response(new Uint8Array(5 * 1024 * 1024 + 1), { status: 200, headers: { 'content-type': 'image/png' } });
      }
      return new Response('fake-image-bytes', {
        status: 200,
        headers: { 'content-type': 'image/png' },
      });
    }
    return originalFetch(input, init);
  }) as typeof fetch;
  try {
    const ok = await request(`/api/avatar-proxy?url=${encodeURIComponent('https://lh3.googleusercontent.com/a/avatar.png')}`);
    assert.equal(ok.status, 200);
    assert.equal(ok.raw, 'fake-image-bytes');
    assert.equal(ok.headers['content-type'], 'image/png');
    assert.equal(ok.headers['x-content-type-options'], 'nosniff');
    assert.equal(ok.headers['cross-origin-resource-policy'], 'cross-origin');
    assert.equal(ok.headers['cache-control'], 'public, max-age=86400');
    assert.equal(ok.headers['content-security-policy'], "default-src 'none'; sandbox");

    // An HTML error page (or a typeless body) is never relayed as an image.
    const html = await request(`/api/avatar-proxy?url=${encodeURIComponent('https://lh3.googleusercontent.com/a/html.png')}`);
    assert.equal(html.status, 403);
    assert.equal(html.body.code, 'NOT_IMAGE');
    const typeless = await request(`/api/avatar-proxy?url=${encodeURIComponent('https://lh3.googleusercontent.com/a/notype.png')}`);
    assert.equal(typeless.status, 403);
    // The streaming cap stops an oversized body before it is buffered whole.
    const huge = await request(`/api/avatar-proxy?url=${encodeURIComponent('https://lh3.googleusercontent.com/a/huge.png')}`);
    assert.equal(huge.status, 413);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

/* --------------------------------------------------------------------- 10 */

test('phase3: tzOffsetMinutes clamps, and 21:00 UTC maps to 02:30 IST, Night Shift stats and the 3AM Demon title', async () => {
  assert.equal(resolveTzOffsetMinutes(undefined), 330);
  assert.equal(resolveTzOffsetMinutes(-9999), -720);
  assert.equal(resolveTzOffsetMinutes(9999), 840);
  const time = classifyActivityTime(Date.parse('2026-12-23T21:00:00Z'), 330);
  assert.equal(time.localHour, 2);
  assert.equal(time.localMinute, 30);
  assert.equal(time.isNight, true);
  assert.equal(time.istDayKey, '20261224');

  const userId = 'p3-night-owl';
  await seedUser(userId, {
    cosmeticsInitialized: true, unlockedIds: [], sparks: 0, createdAt: '2026-12-01T10:00:00.000Z',
  });
  // Three sessions completed at 02:30 IST across three consecutive IST days.
  for (const day of [23, 24, 25]) {
    const res = await recordPracticeSession(store, userId, {
      ref: `night-${day}`,
      answered: 5,
      correct: 5,
      elapsedMs: 20_000,
      medianMs: 3_000,
      tzOffsetMinutes: 330,
      nowMs: Date.parse(`2026-12-${day}T21:00:00Z`),
    });
    assert.equal(res.localHour, 2);
    assert.equal(res.isNight, true);
    assert.equal(res.qualified, true);
  }
  const user = await store.getUser(userId);
  assert.equal((user?.unlockedIds || []).includes('title_3am_demon'), true);
  assert.equal((user?.unlockedIds || []).includes('frame_founding_26'), true, '2026 legacy cohort');
  const payload = await buildCosmeticsPayload(store, userId, { nowMs: Date.parse('2026-12-25T21:05:00Z') });
  assert.equal(Number(payload?.stats.night_sessions), 3);
  const nightOwl = payload?.medals.find((medal) => medal.id === 'medal_night_owl');
  assert.equal(nightOwl?.tier, 1);
});

/* --------------------------------------------------------------------- 11 */

test('phase3: beta_backfill runs exactly once and grants Founding Fossil + First Principles at >= 50 chapters', async () => {
  const userId = 'p3-beta-legacy';
  const handle = 'p3_beta_legacy';
  await seedUser(userId, {
    handle,
    createdAt: '2026-01-15T10:00:00.000Z',
    xpBalance: 500,
    sparks: 0,
    unlockedIds: [],
    cosmeticsInitialized: undefined,
  });
  for (let i = 0; i < 50; i += 1) {
    await store.saveProgress({
      id: `${userId}:legacy-topic-${i}`,
      ownerId: userId,
      topicId: `legacy-topic-${i}`,
      completed: true,
      solvedQuestions: 0,
      reviewedFlashcards: 0,
      attempts: [],
      updatedAt: new Date().toISOString(),
    });
  }
  const first = await request('/api/profile/cosmetics', { headers: demoHeaders(userId) });
  assert.equal(first.status, 200);
  assert.equal(first.body.sparks, 100, 'min(500, floor(500 / 5)) credited once');
  assert.equal(first.body.unlockedIds.includes('frame_founding_26'), true);
  assert.equal(first.body.unlockedIds.includes('title_founding_fossil'), true);
  assert.equal(first.body.unlockedIds.includes('title_first_principles'), true);
  const aggregate1 = await store.getProfileAggregate(userId);
  const backfills1 = aggregate1.sparkTransactions.filter((tx) => tx.src === 'beta_backfill' && tx.ref === 'v1');
  assert.equal(backfills1.length, 1);
  assert.equal(Number(backfills1[0].amount), 100);

  // Second read must not re-credit or double-log the backfill.
  const second = await request('/api/profile/cosmetics', { headers: demoHeaders(userId) });
  assert.equal(second.status, 200);
  assert.equal(second.body.sparks, 100);
  const aggregate2 = await store.getProfileAggregate(userId);
  const backfills2 = aggregate2.sparkTransactions.filter((tx) => tx.src === 'beta_backfill' && tx.ref === 'v1');
  assert.equal(backfills2.length, 1);
  const stored = await store.getUser(userId);
  assert.equal(stored?.cosmeticsInitialized, true);

  // Direct helper is also a no-op once initialized.
  await ensureCosmeticsInitialized(store, userId);
  const after = await store.getUser(userId);
  assert.equal(Number(after?.sparks), 100);
});

/* ------------------------------------------------------------------ extras */

test('phase3: atelier catalog works for guests and the customize route validates ownership', async () => {
  const guest = await request('/api/atelier/catalog');
  assert.equal(guest.status, 200);
  assert.equal(Array.isArray(guest.body.items), true);
  assert.equal(guest.body.items.length >= 40, true);
  assert.equal(guest.body.drops.length, 3);
  assert.equal(guest.body.guest, true);

  const userId = 'p3-customize';
  await seedUser(userId, {
    cosmeticsInitialized: true,
    unlockedIds: ['frame_ink_brush', 'frame_drafting_compass', 'cover_living_constellation', 'cframe_blueprint', 'streak_totem'],
    sparks: 0,
  });
  const headers = demoHeaders(userId);
  const locked = await request('/api/profile/customize', {
    method: 'PATCH', headers, body: { equipped: { pfpFrame: 'frame_saturn_double' } },
  });
  assert.equal(locked.status, 403);

  const ok = await request('/api/profile/customize', {
    method: 'PATCH', headers,
    body: {
      equipped: { pfpFrame: 'streak_totem', titlePlaque: null, vibeText: '  <in flow>  ' },
      streakTotem: 'orrery',
      dropNotify: true,
      statGrid: ['chapters_lit', 'commits_shipped', 'duels_won', 'accuracy'],
    },
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.equipped.pfpFrame, 'streak_totem');
  assert.equal(ok.body.equipped.vibeText, 'in flow');
  assert.equal(ok.body.streakTotem, 'orrery');
  assert.equal(ok.body.dropNotify, true);
  assert.deepEqual(ok.body.statGrid, ['chapters_lit', 'commits_shipped', 'duels_won', 'accuracy']);

  const badGrid = await request('/api/profile/customize', {
    method: 'PATCH', headers,
    body: { statGrid: ['chapters_lit', 'chapters_lit', 'attempts', 'accuracy'] },
  });
  assert.equal(badGrid.status, 400);
});
