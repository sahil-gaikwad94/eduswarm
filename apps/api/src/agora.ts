/**
 * The Agora (Sprint 3) — out-of-the-box social learning with zero cold-start:
 * playable Spot-the-Flaw cards, the Daily Concept Blitz with ghost races,
 * inline annotations, executable code duels, forkable kits, proof-of-mastery
 * badges, and XP bounties on questions.
 *
 * Flaw answers and blitz keys are server-graded and never ship before the
 * attempt. Code duels are the honest exception (item 2): counterexample
 * execution happens only in the browser sandbox, so duel reports are
 * SELF-REPORTED (verified:false) and earn no XP or verifiedCount credit —
 * Part IV's isolated server-side runner will replace self-reporting with
 * real verification. Bounty payouts are recorded once.
 */
import { randomUUID, createHash } from 'node:crypto';
import type { Express, Request, Response } from 'express';
import { catalogs, getCatalog, getTopic } from './curriculum.js';
import { seededShuffle, dateKey } from './intelligence.js';
import { buildLocalPack } from './localPack.js';
import { masteryMapFor, mintFlashcard } from './learnerState.js';
import { filterQuestions, questionById, stripAnswers } from './questionBank.js';
import type {
  Store, StoredAgoraFlaw, StoredBlitz, StoredUser,
} from './store.js';

type AgoraDeps = {
  store: Store;
  requireUser: (req: Request, res: Response) => Promise<StoredUser | null>;
  param: (value: string | string[] | undefined) => string;
  now: () => string;
  /** Shared goal rule (item 3, wired by server.ts). */
  goalFor?: (user: StoredUser, explicit?: string) => string;
};

// ------------------------------------------------------------------ seeds

const SEED_FLAWS: Array<Omit<StoredAgoraFlaw, 'createdAt'>> = [
  {
    id: 'seed-flaw-gate-binary-search', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'gate-cs', kind: 'seed', topicId: 'algo-complexity', buggyLine: 4,
    title: 'The overflow in the middle',
    lines: ['lo = 0', 'hi = n - 1', 'while lo <= hi:', '  mid = (lo + hi) / 2', '  if a[mid] == x: return mid', '  elif a[mid] < x: lo = mid + 1', '  else: hi = mid - 1'],
    explanation: 'In fixed-width integer languages (C/Java), lo + hi can overflow long before the array does. The safe form is mid = lo + (hi - lo) / 2 — the gap never exceeds the array size.',
  },
  {
    id: 'seed-flaw-gate-fifo', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'gate-cs', kind: 'seed', topicId: 'gate-cs-operating-systems-operating-system-foundations-system-calls-processes-threads', buggyLine: 7,
    title: 'FIFO that evicts the newest',
    lines: ['frames = []', 'faults = 0', 'for page in pages:', '  if page not in frames:', '    faults += 1', '    frames.append(page)', '    frames.pop()'],
    explanation: 'pop() removes the newest frame (LIFO), not the oldest. FIFO eviction must take frames[0] — pop(0) — or the cache keeps re-faulting on the pages it just loaded.',
  },
  {
    id: 'seed-flaw-gate-sql-null', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'gate-cs', kind: 'seed', topicId: 'gate-cs-databases-database-foundations-er-model-relational-model-relational-algebra', buggyLine: 3,
    title: 'The students who vanished',
    lines: ['SELECT name, advisor_id', 'FROM students', 'WHERE advisor_id != 42', 'ORDER BY name;'],
    explanation: 'Three-valued logic: NULL != 42 evaluates to UNKNOWN, not TRUE, so students with no advisor are silently filtered out. Use (advisor_id != 42 OR advisor_id IS NULL) when they belong in the result.',
  },
  {
    id: 'seed-flaw-web-stale-closure', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'web-dev', kind: 'seed', topicId: 'web-dev-react-ecosystem-react-fundamentals', buggyLine: 2,
    title: 'The counter that never moves',
    lines: ['useEffect(() => {', '  const id = setInterval(() => setCount(count + 1), 1000);', '  return () => clearInterval(id);', '}, []);'],
    explanation: 'The effect runs once, so the callback forever captures the initial count. Use the functional updater setCount(c => c + 1) — or add count to the dependency array and recreate the interval.',
  },
  {
    id: 'seed-flaw-web-async-error', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'web-dev', kind: 'seed', topicId: 'web-dev-backend-with-node-js-node-js-runtime', buggyLine: 2,
    title: 'The request that hangs forever',
    lines: ["app.get('/users', async (req, res) => {", '  const user = await db.findUser(req.query.id);', '  res.json(user);', '});'],
    explanation: 'Express 4 does not catch rejected promises from async handlers: a database failure becomes an unhandled rejection and the request hangs until timeout. Wrap in try/catch (or use express-async-handler) and respond 500.',
  },
  {
    id: 'seed-flaw-web-sql-injection', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'web-dev', kind: 'seed', topicId: 'web-dev-data-and-persistence-sql-and-postgresql', buggyLine: 1,
    title: 'One quote away from disaster',
    lines: ['const q = "SELECT * FROM posts WHERE id = " + req.params.id;', 'const rows = await db.query(q);', 'res.json(rows);'],
    explanation: 'req.params.id is attacker-controlled text concatenated into SQL — classic injection (id = 1 OR 1=1). Parameterize: db.query("... WHERE id = $1", [req.params.id]).',
  },
  {
    id: 'seed-flaw-ai-leakage', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'ai-ml', kind: 'seed', topicId: 'ai-ml-python-and-data-foundations-pandas-and-data-preparation', buggyLine: 1,
    title: 'Fitting on the test set',
    lines: ['scaler.fit(X_test)', 'X_train_s = scaler.transform(X_train)', 'model.fit(X_train_s, y_train)', 'score = model.score(scaler.transform(X_test), y_test)'],
    explanation: 'Fitting the scaler on X_test leaks test statistics (mean/variance) into training — target leakage that inflates the score. Fit preprocessing on the training split only, then transform both.',
  },
  {
    id: 'seed-flaw-ai-softmax', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'ai-ml', kind: 'seed', topicId: 'ai-ml-deep-learning-neural-network-fundamentals', buggyLine: 2,
    title: 'exp() grows up fast',
    lines: ['def softmax(z):', '  e = exp(z)', '  return e / sum(e)'],
    explanation: 'exp(1000) overflows to inf and inf/inf is NaN. Subtract the max first: exp(z - max(z)) — identical result, bounded range. This is the log-sum-exp trick.',
  },
  {
    id: 'seed-flaw-ai-grad-accumulation', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'ai-ml', kind: 'seed', topicId: 'ai-ml-deep-learning-neural-network-fundamentals', buggyLine: 4,
    title: 'Gradients that never reset',
    lines: ['for epoch in range(10):', '  loss = model.forward(x)', '  loss.backward()', '  step()'],
    explanation: 'Without zero_grad() each epoch, gradients accumulate across steps — the effective step size grows every iteration and training diverges. Zero the gradients before (or after) each backward pass.',
  },
];

const SEED_DUELS = [
  {
    id: 'seed-duel-is-prime', title: 'Break is_prime', language: 'python',
    problem: 'is_prime(n) must return True iff n is prime. Find an input that proves it wrong.',
    code: 'def is_prime(n):\n    if n < 2:\n        return True\n    for i in range(2, int(n ** 0.5) + 1):\n        if n % i == 0:\n            return False\n    return True\n\nprint(is_prime(1))',
    topicId: 'algo-complexity',
  },
  {
    id: 'seed-duel-sum-evens', title: 'Break sumEvens', language: 'javascript',
    problem: 'sumEvens(arr) must return the sum of the even numbers in arr. Find an input that proves it wrong.',
    code: 'function sumEvens(arr) {\n  let total = 0;\n  for (let i = 0; i < arr.length; i++) {\n    if (arr[i] % 2 === 1) total += arr[i];\n  }\n  return total;\n}\nconsole.log(sumEvens([2, 4, 5, 6]));',
    topicId: 'web-dev-javascript-and-typescript-typescript-deep-dive',
  },
];

function dailySeedFlaws(goal: string, date: string, count = 2): StoredAgoraFlaw[] {
  const pool = SEED_FLAWS.filter((f) => f.goal === goal);
  if (!pool.length) return [];
  const dayNumber = Math.floor(new Date(`${date}T00:00:00Z`).getTime() / 86_400_000);
  const start = ((dayNumber % pool.length) + pool.length) % pool.length;
  return Array.from({ length: Math.min(count, pool.length) }, (_, i) => pool[(start + i) % pool.length] as StoredAgoraFlaw);
}

// ------------------------------------------------------------------ helpers

async function masteryBadge(
  store: Store, authorId: string, goal: string, topicId: string | undefined,
  cache: Map<string, number | null>,
): Promise<{ topicId: string; title: string; score: number } | null> {
  if (!topicId || authorId === 'eduswarm-seed') return null;
  const topic = getTopic(topicId);
  if (!topic) return null;
  const loadedKey = `${authorId}:${goal}:loaded`;
  if (!cache.has(loadedKey)) {
    // Item 9: cache the PROMISE synchronously so parallel badge lookups for
    // the same author share ONE listProgress instead of racing per flaw.
    const loading = (async () => {
      const progress = await store.listProgress(authorId).catch(() => []);
      const mastery = masteryMapFor(goal, progress as any);
      for (const [tid, m] of mastery) cache.set(`${authorId}:${goal}:${tid}`, m.attempts > 0 ? m.score : null);
    })();
    cache.set(loadedKey, loading as unknown as number | null);
    await loading;
  } else {
    await cache.get(loadedKey);
  }
  const score = cache.get(`${authorId}:${goal}:${topicId}`);
  return score === null || score === undefined ? null : { topicId, title: topic.title, score };
}

function normalizeOutput(text: string): string {
  return String(text || '').split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').trim();
}

/**
 * Private-author anonymization (audit M5): a learner who set `private` on
 * their profile appears as 'Anonymous learner' with no mastery badge to
 * everyone except themselves. Cached per request.
 */
async function publicAuthorIdentity(
  store: Store, authorId: string, authorName: string, requesterId: string,
  cache: Map<string, StoredUser | null>,
): Promise<{ authorName: string; hideBadge: boolean }> {
  if (!authorId || authorId === requesterId || authorId === 'eduswarm-seed') {
    return { authorName, hideBadge: false };
  }
  if (!cache.has(authorId)) cache.set(authorId, await store.getUser(authorId).catch(() => null));
  return cache.get(authorId)?.private
    ? { authorName: 'Anonymous learner', hideBadge: true }
    : { authorName, hideBadge: false };
}

export function registerAgoraRoutes(app: Express, deps: AgoraDeps) {
  const { store, requireUser, param, now } = deps;

  // Seed the flaw pool + starter duels (idempotent).
  for (const seed of SEED_FLAWS) {
    void store.saveAgoraFlaw({ ...seed, createdAt: '2026-01-01T00:00:00.000Z' }).catch(() => {});
  }
  for (const duel of SEED_DUELS) {
    void store.saveDuel({
      ...duel, ownerId: 'eduswarm-seed', authorName: 'EduSwarm',
      goal: duel.topicId.startsWith('web-dev') ? 'web-dev' : 'gate-cs',
      verifiedCount: 0, createdAt: '2026-01-01T00:00:00.000Z',
    }).catch(() => {});
  }

  const goalOf = (req: Request, user: StoredUser) => {
    if (deps.goalFor) return deps.goalFor(user, String(req.query.goal || req.body?.goal || ''));
    // Fallback mirrors goalFor validation (M1/M2): first VALID catalog goal.
    const valid = (v: unknown): v is string => typeof v === 'string' && Boolean(catalogs[v as keyof typeof catalogs]);
    const explicit = req.query.goal || req.body?.goal;
    if (valid(explicit)) return explicit;
    if (valid(user.activeGoal)) return user.activeGoal;
    for (const g of user.goals || []) { const t = (g as any)?.type; if (valid(t)) return t; }
    return 'gate-cs';
  };

  // Item 1: awards hit the persistent XP balance (deduped, replay-safe),
  // never a bare activity row that a retention window could shrink.
  // Failures are structured-logged, not silently swallowed.
  const logXp = (ownerId: string, kind: string, xp: number, extra: Record<string, unknown> = {}, dedupeKey?: string) => {
    void store.adjustUserXp(ownerId, xp, { dedupeKey, kind, extra }).catch((error) => {
      console.error({ kind: 'xp_award_failed', ownerId, xpKind: kind, xp, dedupeKey: dedupeKey || null, error: String((error as Error)?.message || error).slice(0, 300) });
    });
  };

  // ---------------------------------------------------------- spot-the-flaw

  app.get('/api/agora/flaws', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const goal = goalOf(req, user);
    const date = dateKey();
    const seeds = dailySeedFlaws(goal, date).map((f) => ({ ...f, createdAt: '2026-01-01T00:00:00.000Z' }));
    const stored = await store.listAgoraFlaws(goal, 24);
    const byId = new Map<string, StoredAgoraFlaw>();
    for (const flaw of [...seeds, ...stored]) if (flaw.goal === goal) byId.set(flaw.id, flaw);
    const badgeCache = new Map<string, number | null>();
    const authorCache = new Map<string, StoredUser | null>();
    const visibleFlaws = [...byId.values()].slice(0, 24);
    // Item 9: one batched stats query for the whole list (was per-flaw finds).
    const statsByFlaw = await store.flawStatsBatch(visibleFlaws.map((f) => f.id)).catch(() => new Map());
    const flaws = await Promise.all(visibleFlaws.map(async (flaw) => {
      const attempt = await store.getFlawAttempt(flaw.id, user.id);
      const stats = statsByFlaw.get(flaw.id) || { attempts: 0, correct: 0 };
      const identity = await publicAuthorIdentity(store, flaw.authorId, flaw.authorName, user.id, authorCache);
      const base: Record<string, unknown> = {
        id: flaw.id, authorName: identity.authorName, goal: flaw.goal, title: flaw.title,
        lines: flaw.lines, topicId: flaw.topicId, kind: flaw.kind, createdAt: flaw.createdAt,
        attempted: Boolean(attempt), pickedLine: attempt?.pickedLine ?? null,
        correct: attempt?.correct ?? null,
        attempts: stats.attempts,
        peersCaughtPct: attempt && stats.attempts ? Math.round((stats.correct / stats.attempts) * 100) : null,
        masteryBadge: identity.hideBadge ? null : await masteryBadge(store, flaw.authorId, flaw.goal, flaw.topicId, badgeCache),
      };
      if (attempt) { base.buggyLine = flaw.buggyLine; base.explanation = flaw.explanation; }
      return base;
    }));
    res.json({ goal, date, flaws });
  });

  app.post('/api/agora/flaws', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const goal = goalOf(req, user);
    const title = String(req.body?.title || '').trim().slice(0, 160);
    const lines = Array.isArray(req.body?.lines) ? req.body.lines.map((l: any) => String(l).slice(0, 300)) : [];
    const buggyLine = Number(req.body?.buggyLine);
    const explanation = String(req.body?.explanation || '').trim().slice(0, 1000);
    const topicId = String(req.body?.topicId || getCatalog(goal)[0]?.id || '');
    if (!title || lines.length < 2 || lines.length > 12 || !lines.every((l: string) => l.trim())) {
      return res.status(400).json({ error: 'A flaw card needs a title and 2–12 non-empty lines.' });
    }
    if (!Number.isInteger(buggyLine) || buggyLine < 1 || buggyLine > lines.length) {
      return res.status(400).json({ error: 'buggyLine must point at one of the lines.' });
    }
    if (!getTopic(topicId)) return res.status(400).json({ error: 'Unknown topic' });
    if (!explanation) return res.status(400).json({ error: 'Explain the flaw so learners learn from the reveal.' });
    const flaw = await store.saveAgoraFlaw({
      id: randomUUID(), authorId: user.id, authorName: user.name, goal, title, lines, buggyLine,
      explanation, topicId, kind: 'user', createdAt: now(),
    });
    res.status(201).json({ flaw });
  });

  app.post('/api/agora/flaws/:id/attempt', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const flaw = (await store.getAgoraFlaw(param(req.params.id)))
      || SEED_FLAWS.find((f) => f.id === param(req.params.id)) as StoredAgoraFlaw | undefined;
    if (!flaw) return res.status(404).json({ error: 'Flaw card not found' });
    const line = Number(req.body?.line);
    if (!Number.isInteger(line) || line < 1 || line > flaw.lines.length) {
      return res.status(400).json({ error: 'Pick a line from the card.' });
    }
    // Item 1: authors cannot farm their own flaw card for XP/knowledge.
    if (flaw.authorId === user.id) {
      return res.status(403).json({ error: 'You cannot attempt your own flaw card.', code: 'SELF_ATTEMPT' });
    }
    const existing = await store.getFlawAttempt(flaw.id, user.id);
    if (existing) {
      const stats = await store.flawStats(flaw.id);
      return res.json({
        correct: existing.correct, buggyLine: flaw.buggyLine, explanation: flaw.explanation,
        pickedLine: existing.pickedLine, alreadyAttempted: true,
        peersCaughtPct: stats.attempts ? Math.round((stats.correct / stats.attempts) * 100) : null,
      });
    }
    const correct = line === flaw.buggyLine;
    const { created } = await store.recordFlawAttempt({
      id: randomUUID(), flawId: flaw.id, userId: user.id, pickedLine: line, correct, createdAt: now(),
    });
    if (created && correct) logXp(user.id, 'flaw-correct', 15, { flawId: flaw.id }, `xp:flaw:${flaw.id}:${user.id}`);
    const stats = await store.flawStats(flaw.id);
    res.json({
      correct, buggyLine: flaw.buggyLine, explanation: flaw.explanation, pickedLine: line,
      alreadyAttempted: false,
      peersCaughtPct: stats.attempts ? Math.round((stats.correct / stats.attempts) * 100) : null,
    });
  });

  app.get('/api/agora/flaws/:id/comments', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const flaw = (await store.getAgoraFlaw(param(req.params.id)))
      || SEED_FLAWS.find((f) => f.id === param(req.params.id)) as StoredAgoraFlaw | undefined;
    if (!flaw) return res.status(404).json({ error: 'Flaw card not found' });
    const rows = await store.listFlawComments(flaw.id);
    const badgeCache = new Map<string, number | null>();
    const authorCache = new Map<string, StoredUser | null>();
    const comments = await Promise.all(rows.map(async (c) => {
      const identity = await publicAuthorIdentity(store, c.authorId, c.authorName, user.id, authorCache);
      return {
        ...c,
        authorName: identity.authorName,
        masteryBadge: identity.hideBadge ? null : await masteryBadge(store, c.authorId, flaw.goal, flaw.topicId, badgeCache),
      };
    }));
    res.json({ comments });
  });

  app.post('/api/agora/flaws/:id/comments', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const flaw = (await store.getAgoraFlaw(param(req.params.id)))
      || SEED_FLAWS.find((f) => f.id === param(req.params.id)) as StoredAgoraFlaw | undefined;
    if (!flaw) return res.status(404).json({ error: 'Flaw card not found' });
    const body = String(req.body?.body || '').trim().slice(0, 2000);
    if (body.length < 2) return res.status(400).json({ error: 'Write the intuition you want to share.' });
    const comment = await store.saveFlawComment({
      id: randomUUID(), flawId: flaw.id, authorId: user.id, authorName: user.name, body, createdAt: now(),
    });
    const badgeCache = new Map<string, number | null>();
    res.status(201).json({
      comment: { ...comment, masteryBadge: await masteryBadge(store, user.id, flaw.goal, flaw.topicId, badgeCache) },
    });
  });

  // ---------------------------------------------------------- daily blitz

  function blitzQuestions(goal: string, date: string) {
    const pool = filterQuestions({ course: goal });
    const pyqs = seededShuffle(pool, `${goal}:${date}:blitz`).slice(0, 3);
    const flaw = dailySeedFlaws(goal, date, 1)[0];
    return { pyqs, flaw };
  }

  app.get('/api/agora/blitz', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const goal = goalOf(req, user);
    const date = dateKey();
    const { pyqs, flaw } = blitzQuestions(goal, date);
    if (!pyqs.length && !flaw) return res.status(404).json({ error: 'No blitz is available for this universe today.' });
    const completions = await store.listBlitzes(goal, date).catch(() => []);
    const rounds = completions.map((b) => b.paceSec || []).filter((p) => p.length > 0);
    const width = Math.min(4, ...rounds.map((r) => r.length).concat([4]).filter((n) => n > 0));
    const ghostCumulative: number[] = [];
    for (let i = 0; i < width; i += 1) {
      const cumulative = rounds
        .filter((p) => p.length > i)
        .map((p) => p.slice(0, i + 1).reduce((a, b) => a + (Number(b) || 0), 0))
        .sort((a, b) => a - b);
      if (cumulative.length) ghostCumulative.push(Math.round(cumulative[Math.floor(cumulative.length / 2)]));
    }
    const mine = await store.getBlitz(user.id, goal, date).catch(() => null);
    res.json({
      goal, date,
      questions: [
        ...stripAnswers(pyqs).map((q: any) => ({ ...q, kind: 'pyq' })),
        ...(flaw ? [{ id: flaw.id, kind: 'flaw', title: flaw.title, lines: flaw.lines, topicId: flaw.topicId }] : []),
      ],
      ghost: { medianCumulativeSec: ghostCumulative, completions: completions.length },
      alreadySubmitted: mine,
    });
  });

  app.post('/api/agora/blitz/submit', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const goal = goalOf(req, user);
    const date = dateKey();
    const existing = await store.getBlitz(user.id, goal, date).catch(() => null);
    if (existing) return res.json({ blitz: existing, alreadySubmitted: true });
    const { pyqs, flaw } = blitzQuestions(goal, date);
    const answers = (req.body?.answers && typeof req.body.answers === 'object') ? req.body.answers : {};
    const paceSec = (Array.isArray(req.body?.paceSec) ? req.body.paceSec : [])
      .slice(0, 4).map((v: any) => Math.max(0, Math.min(600, Math.round(Number(v) || 0))));
    const durationSec = Math.max(0, Math.min(1800, Math.round(Number(req.body?.durationSec) || paceSec.reduce((a: number, b: number) => a + b, 0))));
    let score = 0;
    let maxMarks = 0;
    for (const q of pyqs) {
      maxMarks += q.marks || 1;
      const canonical = questionById(q.id);
      if (canonical && answers[q.id] === canonical.answer) score += canonical.marks || 1;
    }
    if (flaw) {
      maxMarks += 1;
      if (Number(answers[flaw.id]) === flaw.buggyLine) score += 1;
    }
    const pct = maxMarks ? Math.round((score / maxMarks) * 100) : 0;
    const blitz: StoredBlitz = {
      id: randomUUID(), ownerId: user.id, goal, date, score, maxMarks, pct,
      answers: answers as Record<string, number | null>, paceSec, durationSec, createdAt: now(),
    };
    // Item 1: atomic claim (unique owner+goal+date) — concurrent submits
    // race $setOnInsert and exactly one wins the XP award.
    const recorded = await store.recordBlitz(blitz);
    if (!recorded.created) return res.json({ blitz: recorded.blitz, alreadySubmitted: true });
    logXp(user.id, 'blitz-complete', 20, { goal, date, pct }, `xp:blitz:${user.id}:${goal}:${date}`);
    const peers = (await store.listBlitzes(goal, date).catch(() => [])).filter((b) => b.ownerId !== user.id);
    const beatPct = peers.length
      ? Math.round(((peers.filter((b) => b.pct < pct).length + peers.filter((b) => b.pct === pct).length * 0.5) / peers.length) * 100)
      : null;
    res.status(201).json({ blitz, beatPct, peers: peers.length });
  });

  // ---------------------------------------------------------- annotations

  app.get('/api/agora/annotations', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const anchorType = String(req.query.anchorType || '');
    const anchorId = String(req.query.anchorId || '');
    if (!['lesson', 'blog'].includes(anchorType) || !anchorId) {
      return res.status(400).json({ error: 'anchorType (lesson|blog) and anchorId are required.' });
    }
    const rows = await store.listAnnotations(anchorType, anchorId, anchorType === 'lesson');
    const badgeCache = new Map<string, number | null>();
    const authorCache = new Map<string, StoredUser | null>();
    const annotations = await Promise.all(rows.map(async (a) => {
      const identity = await publicAuthorIdentity(store, a.ownerId, a.authorName, user.id, authorCache);
      return {
        ...a,
        authorName: identity.authorName,
        masteryBadge: identity.hideBadge ? null : await masteryBadge(store, a.ownerId, goalOf(req, user), a.topicId || (a.anchorType === 'lesson' ? a.anchorId.split('#')[0] : undefined), badgeCache),
      };
    }));
    res.json({ annotations });
  });

  app.post('/api/agora/annotations', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const anchorType = String(req.body?.anchorType || '');
    const anchorId = String(req.body?.anchorId || '').trim().slice(0, 600);
    const passage = String(req.body?.passage || '').replace(/\s+/g, ' ').trim().slice(0, 500);
    const body = String(req.body?.body || '').trim().slice(0, 1000);
    if (!['lesson', 'blog'].includes(anchorType) || !anchorId || !body) {
      return res.status(400).json({ error: 'An anchor and a note are required.' });
    }
    if (anchorType === 'lesson' && !getTopic(anchorId.split('#')[0])) {
      return res.status(400).json({ error: 'Unknown lesson anchor' });
    }
    const annotation = await store.saveAnnotation({
      id: randomUUID(), ownerId: user.id, authorName: user.name,
      anchorType: anchorType as 'lesson' | 'blog', anchorId, passage, body,
      topicId: anchorType === 'lesson' ? anchorId.split('#')[0] : (req.body?.topicId ? String(req.body.topicId).slice(0, 120) : undefined),
      createdAt: now(),
    });
    // Content-hash dedupe: the annotation id is minted fresh per POST, so
    // keying the award on it let identical resubmissions farm +5 XP each.
    // Identical (anchor, passage, body) content earns once per learner.
    const annotationHash = createHash('sha256').update(`${user.id}|${anchorType}|${anchorId}|${passage}|${body}`).digest('hex').slice(0, 32);
    logXp(user.id, 'annotation', 5, { annotationId: annotation.id }, `xp:annotation:${user.id}:${annotationHash}`);
    res.status(201).json({ annotation });
  });

  app.delete('/api/agora/annotations/:id', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    await store.deleteAnnotation(user.id, param(req.params.id));
    res.status(204).end();
  });

  // ---------------------------------------------------------- code duels

  app.get('/api/agora/duels', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const duels = await store.listDuels(30);
    const badgeCache = new Map<string, number | null>();
    const authorCache = new Map<string, StoredUser | null>();
    res.json({
      duels: await Promise.all(duels.map(async (d) => {
        const identity = await publicAuthorIdentity(store, d.ownerId, d.authorName, user.id, authorCache);
        return {
          ...d,
          authorName: identity.authorName,
          masteryBadge: identity.hideBadge ? null : await masteryBadge(store, d.ownerId, d.goal || 'gate-cs', d.topicId, badgeCache),
        };
      })),
    });
  });

  app.post('/api/agora/duels', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const title = String(req.body?.title || '').trim().slice(0, 160);
    const language = String(req.body?.language || '').toLowerCase();
    const code = String(req.body?.code || '').slice(0, 5000);
    const problem = String(req.body?.problem || '').trim().slice(0, 500);
    const topicId = String(req.body?.topicId || '');
    if (!title || !code.trim() || !problem) return res.status(400).json({ error: 'A title, runnable code, and the intended behavior are required.' });
    if (!['python', 'javascript'].includes(language)) return res.status(400).json({ error: 'Duels run Python or JavaScript only.' });
    if (topicId && !getTopic(topicId)) return res.status(400).json({ error: 'Unknown topic' });
    const duel = await store.saveDuel({
      id: randomUUID(), ownerId: user.id, authorName: user.name, title, language, code, problem,
      topicId: topicId || undefined, goal: goalOf(req, user), verifiedCount: 0, createdAt: now(),
    });
    res.status(201).json({ duel });
  });

  app.post('/api/agora/duels/:id/tests', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const duel = await store.getDuel(param(req.params.id));
    if (!duel) return res.status(404).json({ error: 'Duel not found' });
    if (duel.ownerId === user.id) return res.status(400).json({ error: 'You cannot duel your own code — challenge a peer instead.' });
    const input = String(req.body?.input || '').slice(0, 1000);
    const observedOutput = String(req.body?.observedOutput || '').slice(0, 2000);
    const expectedOutput = req.body?.expectedOutput === undefined || req.body?.expectedOutput === null
      ? null : String(req.body.expectedOutput).slice(0, 2000);
    const status = String(req.body?.status || '') as 'completed' | 'error' | 'timeout';
    if (!['completed', 'error', 'timeout'].includes(status)) {
      return res.status(400).json({ error: 'Report the execution status (completed|error|timeout).' });
    }
    const breaks = status !== 'completed'
      || (expectedOutput !== null && normalizeOutput(observedOutput) !== normalizeOutput(expectedOutput));
    const prior = await store.duelTestByUser(duel.id, user.id);
    const test = await store.saveDuelTest({
      id: randomUUID(), duelId: duel.id, userId: user.id, input, status,
      observedOutput, expectedOutput, breaks, createdAt: now(),
    });
    // Item 2/C2: execution ran in the CLIENT sandbox — this is a
    // self-report, not server verification. No XP, no verifiedCount credit;
    // the row is kept as a fun completion record only. Part IV's isolated
    // runner replaces this with real re-execution.
    res.status(201).json({
      test, verified: false, verification: 'self_reported',
      breaksReported: breaks, alreadyReported: Boolean(prior), xpAwarded: 0,
    });
  });

  // ---------------------------------------------------------- forkable kits

  app.get('/api/agora/kits', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const kits = await store.listSharedKits(30);
    const authorCache = new Map<string, StoredUser | null>();
    res.json({
      kits: await Promise.all(kits.map(async (k) => ({
        ...k,
        authorName: (await publicAuthorIdentity(store, k.ownerId, k.authorName, user.id, authorCache)).authorName,
      }))),
    });
  });

  app.post('/api/agora/kits', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const topicId = String(req.body?.topicId || '');
    const topic = getTopic(topicId);
    if (!topic) return res.status(400).json({ error: 'Unknown topic' });
    const title = String(req.body?.title || `${topic.title} — repair deck`).trim().slice(0, 160);
    let cards: Array<{ question: string; answer: string }> = [];
    try {
      const pack = buildLocalPack(topicId, topic, 'standard') as any;
      cards = (pack.flashcards || []).slice(0, 20)
        .map((c: any) => ({ question: String(c.question || '').slice(0, 400), answer: String(c.answer || '').slice(0, 500) }))
        .filter((c: any) => c.question && c.answer);
    } catch { /* authored pack missing — forkable kit needs cards */ }
    if (!cards.length) return res.status(422).json({ error: 'That topic has no flashcards to share yet.' });
    const slugBase = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || topicId;
    let slug = '';
    for (let attempt = 0; attempt < 4; attempt += 1) {
      slug = `${slugBase}-${randomUUID().slice(0, 6)}`;
      if (!(await store.getSharedKitBySlug(slug))) break;
    }
    const kit = await store.saveSharedKit({
      id: randomUUID(), slug, ownerId: user.id, authorName: user.name, title,
      topicId, goal: goalOf(req, user), cards, forkCount: 0, createdAt: now(),
    });
    res.status(201).json({ kit });
  });

  app.post('/api/agora/kits/:id/fork', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const key = param(req.params.id);
    const kit = (await store.getSharedKitBySlug(key)) || (await store.listSharedKits(100)).find((k) => k.id === key) || null;
    if (!kit) return res.status(404).json({ error: 'Kit not found' });
    let minted = 0;
    let existing = 0;
    for (const card of kit.cards.slice(0, 20)) {
      const result = await mintFlashcard(store, user.id, {
        cardKey: `${kit.topicId}:kit:${kit.slug}:${card.question}`, topicId: kit.topicId,
        question: card.question, answer: card.answer,
      }, now());
      if (result.created) minted += 1; else existing += 1;
    }
    await store.bumpKitForks(kit.id);
    logXp(user.id, 'kit-fork', 5, { kitId: kit.id }, `xp:kitFork:${user.id}:${kit.id}`);
    res.json({ ok: true, minted, existing });
  });

  // ---------------------------------------------------------- doubts + bounties

  app.get('/api/agora/posts', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const posts = await store.listAgoraPosts(goalOf(req, user), 30);
    const badgeCache = new Map<string, number | null>();
    const authorCache = new Map<string, StoredUser | null>();
    res.json({
      posts: await Promise.all(posts.map(async (p) => {
        const identity = await publicAuthorIdentity(store, p.ownerId, p.authorName, user.id, authorCache);
        const comments = await Promise.all((p.comments || []).map(async (c) => ({
          ...c,
          authorName: (await publicAuthorIdentity(store, c.authorId, c.authorName, user.id, authorCache)).authorName,
        })));
        return {
          ...p,
          authorName: identity.authorName,
          comments,
          masteryBadge: identity.hideBadge ? null : await masteryBadge(store, p.ownerId, p.goal, p.topicId, badgeCache),
        };
      })),
    });
  });

  app.post('/api/agora/posts', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const title = String(req.body?.title || '').trim().slice(0, 200);
    const body = String(req.body?.body || '').trim().slice(0, 3000);
    const topicId = String(req.body?.topicId || '');
    const bountyXp = [0, 20, 50].includes(Number(req.body?.bountyXp)) ? Number(req.body.bountyXp) : 0;
    if (title.length < 4 || body.length < 10) return res.status(400).json({ error: 'Give your doubt a title and a few details.' });
    if (topicId && !getTopic(topicId)) return res.status(400).json({ error: 'Unknown topic' });
    const ts = now();
    const post = await store.saveAgoraPost({
      id: randomUUID(), ownerId: user.id, authorName: user.name, title, body,
      topicId: topicId || undefined, goal: goalOf(req, user), bountyXp,
      comments: [], bestCommentId: null, createdAt: ts, updatedAt: ts,
    });
    res.status(201).json({ post });
  });

  app.post('/api/agora/posts/:id/comments', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const body = String(req.body?.body || '').trim().slice(0, 2000);
    if (body.length < 2) return res.status(400).json({ error: 'Write a reply first.' });
    const post = await store.addAgoraComment(param(req.params.id), {
      id: randomUUID(), postId: param(req.params.id), authorId: user.id, authorName: user.name, body, createdAt: now(),
    });
    if (!post) return res.status(404).json({ error: 'Post not found' });
    res.status(201).json({ post });
  });

  app.post('/api/agora/posts/:id/best', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const post = await store.getAgoraPost(param(req.params.id));
    if (!post) return res.status(404).json({ error: 'Post not found' });
    if (post.ownerId !== user.id) return res.status(403).json({ error: 'Only the asker can mark the best reply.' });
    const commentId = String(req.body?.commentId || '');
    const comment = (post.comments || []).find((c) => c.id === commentId);
    if (!comment) return res.status(404).json({ error: 'Reply not found on this post' });
    const alreadyAwarded = Boolean(post.bestCommentId);
    const updated = await store.setAgoraBestReply(post.id, commentId);
    if (!updated) return res.status(404).json({ error: 'Post not found' });
    let xpAwarded = 0;
    if (!alreadyAwarded && post.bountyXp > 0 && comment.authorId !== user.id) {
      xpAwarded = post.bountyXp;
      logXp(comment.authorId, 'bounty-paid', post.bountyXp, { postId: post.id }, `xp:bounty:${post.id}`);
    }
    res.json({ post: updated, xpAwarded });
  });
}
