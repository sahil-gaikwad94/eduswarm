/**
 * Three instant, zero-LLM guest starter builds (one per world).
 *
 * Every starter is real work: mounted files in the shared WASM worker, a buggy
 * editable entry file, locked support files, and executable assertions that
 * return typed TestResult[]. No API call, no Pyodide wait for the JS/SQL pair.
 */
export type StarterLanguage = 'javascript' | 'python' | 'sql';

export type StarterFile = {
  path: string;
  content: string;
  /** Locked files are readable but not editable. */
  locked?: boolean;
};

export type StarterBuild = {
  id: string;
  world: string;
  title: string;
  pitch: string;
  minutes: number;
  language: StarterLanguage;
  entryFile: string;
  files: StarterFile[];
  /** Assertion source for the worker's runTests (JS/Python test code, SQL reference JSON). */
  testCode: string;
  task: string;
  why: string;
  hints: string[];
  checkpoint: string;
};

const LIMITER_TEST = `import { createLimiter } from './limiter.js';

test('allows exactly limit requests', () => {
  const allow = createLimiter(2, 1000);
  assertEqual(allow(0), true);
  assertEqual(allow(1), true);
});

test('blocks request limit + 1', () => {
  const allow = createLimiter(2, 1000);
  allow(0);
  allow(1);
  assertEqual(allow(2), false);
});

test('allows again after the exact window expires', () => {
  const allow = createLimiter(2, 1000);
  allow(0);
  allow(1);
  assertEqual(allow(1000), true);
});
`;

const RETRIEVAL_TEST = `import { cosine, topK } from './retrieval.js';

test('zero vectors return 0, never NaN', () => {
  const score = cosine([0, 0], [1, 2]);
  assertEqual(Number.isNaN(score), false);
  assertEqual(score, 0);
});

test('identical vectors return 1', () => {
  assertEqual(Math.abs(cosine([1, 2], [1, 2]) - 1) < 1e-9, true);
});

test('top-2 returns exact ranked doc ids', () => {
  const docs = [
    { id: 'a', embedding: [1, 0] },
    { id: 'b', embedding: [0, 1] },
    { id: 'c', embedding: [0.9, 0.1] },
  ];
  assertEqual(topK([1, 0], docs, 2).map((doc) => doc.id), ['a', 'c']);
});
`;

const JOIN_REFERENCE = `SELECT u.name AS name, SUM(o.amount) AS total
FROM users u
JOIN orders o ON o.user_id = u.id
GROUP BY u.name
ORDER BY u.name;`;

const JOIN_TESTS = JSON.stringify([
  { name: 'Columns are name and total', sql: JOIN_REFERENCE },
  { name: 'Exactly 3 users', sql: JOIN_REFERENCE },
  { name: 'Non-inflated totals (1200 / 800 / 500)', sql: JOIN_REFERENCE },
], null, 2);

export const STARTER_BUILDS: StarterBuild[] = [
  {
    id: 'starter-gate-join-fanout',
    world: 'gate-cs',
    title: 'Fix the Join Fan-Out Trap',
    pitch: 'One direct join multiplies every order by its refund rows. Aggregate first, then join.',
    minutes: 8,
    language: 'sql',
    entryFile: 'query.sql',
    files: [
      {
        path: 'schema.sql',
        locked: true,
        content: `CREATE TABLE users (
  id   INTEGER PRIMARY KEY,
  name TEXT    NOT NULL
);

CREATE TABLE orders (
  id      INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  amount  INTEGER NOT NULL
);

CREATE TABLE refunds (
  id       INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL,
  amount   INTEGER NOT NULL
);
`,
      },
      {
        path: 'seed.sql',
        locked: true,
        content: `INSERT INTO users (id, name) VALUES
  (1, 'Asha'),
  (2, 'Dev'),
  (3, 'Meera');

INSERT INTO orders (id, user_id, amount) VALUES
  (1, 1, 1000),
  (2, 1, 200),
  (3, 2, 800),
  (4, 3, 500);

-- Two refund rows for order 1, one for order 2:
-- the direct join counts order 1 twice and order 2 once.
INSERT INTO refunds (id, order_id, amount) VALUES
  (1, 1, 100),
  (2, 1, 50),
  (3, 2, 20);
`,
      },
      {
        path: 'query.sql',
        content: `-- BUG: joining refunds directly fans out each order.
-- Rewrite so every order contributes exactly once.
SELECT u.name, SUM(o.amount) AS total
FROM users u
JOIN orders o ON o.user_id = u.id
LEFT JOIN refunds r ON r.order_id = o.id
GROUP BY u.name
ORDER BY u.name;
`,
      },
    ],
    testCode: JOIN_TESTS,
    task: 'Rewrite query.sql so each order counts once. Keep the output columns name and total, one row per user.',
    why: 'A join to a many-side table changes the grain of your rows. SUM over the fanned-out rows silently over-counts, and the query still looks correct.',
    hints: [
      'Pre-aggregate refunds per order in a CTE, then join that one-row-per-order result.',
      'For this total you may not need the refunds join at all: ask what each join is for before keeping it.',
      'Compare the row count before and after your fix: 4 orders should still sum to 2500.',
    ],
    checkpoint: 'Three users with totals Asha 1200, Dev 800, Meera 500.',
  },
  {
    id: 'starter-web-rate-limiter',
    world: 'web-dev',
    title: 'Sliding-Window Rate Limiter',
    pitch: 'Fix the boundary off-by-one and prune expired hits so burst traffic recovers cleanly.',
    minutes: 7,
    language: 'javascript',
    entryFile: 'limiter.js',
    files: [
      {
        path: 'limiter.js',
        content: `/**
 * Fixed-capacity sliding-window limiter.
 * allow(now) returns true when this request fits in the window.
 */
export function createLimiter(limit, windowMs) {
  const hits = [];
  return function allow(now) {
    // BUG 1: a hit exactly windowMs old is still counted.
    while (hits.length && now - hits[0] > windowMs) hits.shift();
    // BUG 2: <= allows one request past the limit.
    if (hits.length <= limit) {
      hits.push(now);
      return true;
    }
    return false;
  };
}
`,
      },
      { path: 'test_limiter.js', locked: true, content: LIMITER_TEST },
    ],
    testCode: LIMITER_TEST,
    task: 'Fix the two boundary bugs in limiter.js: expiry is inclusive and the cap is strict. All three assertions must pass.',
    why: 'Rate limiters fail at exact boundaries: a request at t=window is outside the window, and a limit of N means N allows, not N+1.',
    hints: [
      'A hit at now - windowMs is expired: prune with >=, not >.',
      'With limit = 2 you allow two hits: the third needs hits.length < limit.',
    ],
    checkpoint: 'Exactly 2 allowed, the 3rd blocked, and a new request allowed at the exact window boundary.',
  },
  {
    id: 'starter-ml-cosine-topk',
    world: 'ai-ml',
    title: 'Safe Cosine Similarity & Top-K',
    pitch: 'Guard zero vectors against NaN and rank scores before slicing the top K.',
    minutes: 6,
    language: 'javascript',
    entryFile: 'retrieval.js',
    files: [
      {
        path: 'retrieval.js',
        content: `/** Cosine similarity between two equal-length vectors. */
export function cosine(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  // BUG 1: a zero vector divides by zero and returns NaN.
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/** The k docs most similar to the query. */
export function topK(query, docs, k) {
  // BUG 2: slices unsorted scores, so the "top" K are just the first K docs.
  return docs
    .map((doc) => ({ id: doc.id, score: cosine(query, doc.embedding) }))
    .slice(0, k);
}
`,
      },
      { path: 'test_retrieval.js', locked: true, content: RETRIEVAL_TEST },
    ],
    testCode: RETRIEVAL_TEST,
    task: 'Fix retrieval.js: zero-magnitude vectors return 0 (never NaN), and topK sorts by score descending before slicing.',
    why: 'Embedding pipelines hit empty and zero vectors in production. A NaN silently poisons every downstream ranking and threshold.',
    hints: [
      'Compute the denominator once and return 0 when it is zero.',
      'Sort a copy by score descending, then slice: .sort((x, y) => y.score - x.score).slice(0, k).',
    ],
    checkpoint: 'Zero vectors score 0, identical vectors score 1, and top-2 returns exactly [a, c].',
  },
];

/** The curated instant starter for a world (falls back to the first). */
export function starterForWorld(world: string | undefined): StarterBuild {
  const wanted = String(world || '').toLowerCase();
  return STARTER_BUILDS.find((starter) => starter.world === wanted) || STARTER_BUILDS[0];
}

export function starterById(id: string): StarterBuild | undefined {
  return STARTER_BUILDS.find((starter) => starter.id === id);
}

/** Assertion names shown before a run, parsed from the starter's test source. */
export function starterCheckNames(starter: StarterBuild): string[] {
  if (starter.language === 'sql') {
    try {
      const parsed = JSON.parse(starter.testCode);
      if (Array.isArray(parsed)) return parsed.map((entry, index) => String(entry?.name || `check ${index + 1}`));
    } catch { /* fall through */ }
  }
  const names: string[] = [];
  const pattern = /test\(\s*['"`]([^'"`]+)['"`]/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(starter.testCode))) names.push(match[1]);
  return names;
}

export function starterLanguageLabel(language: StarterLanguage): string {
  return language === 'sql' ? 'SQL' : language === 'python' ? 'PY' : 'JS';
}

/** Fill locked/unedited files for a starter run. */
export function starterFileMap(starter: StarterBuild, overrides: Record<string, string> = {}): Record<string, string> {
  const files: Record<string, string> = {};
  for (const file of starter.files) {
    // Saved progress never overrides locked schema/test files: a starter
    // update must reach every learner instead of being shadowed by old data.
    files[file.path] = file.locked ? file.content : (overrides[file.path] ?? file.content);
  }
  return files;
}

const PROGRESS_PREFIX = 'eduswarm.craft.starter.v1.';

/** Per-account local progress for instant starters (never sent to an LLM). */
export function loadStarterProgress(starterId: string, ownerKey: string): Record<string, string> | null {
  try {
    if (typeof localStorage === 'undefined' || !ownerKey) return null;
    const raw = localStorage.getItem(`${PROGRESS_PREFIX}${ownerKey}.${starterId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) if (typeof value === 'string') out[key] = value;
    return out;
  } catch {
    return null;
  }
}

export function saveStarterProgress(starterId: string, ownerKey: string, files: Record<string, string>): boolean {
  try {
    if (typeof localStorage === 'undefined' || !ownerKey) return false;
    localStorage.setItem(`${PROGRESS_PREFIX}${ownerKey}.${starterId}`, JSON.stringify(files));
    return true;
  } catch {
    return false;
  }
}
