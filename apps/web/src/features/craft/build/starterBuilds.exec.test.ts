/**
 * Executable starter-build contracts.
 *
 * These run the real starter files (no worker needed): the JS starters go
 * through a tiny CommonJS harness with the same assertion vocabulary, and the
 * SQL starter runs in sql.js. Each starter must FAIL while buggy and pass
 * after its intended fix, so the seeded bug and the checkpoints can never rot.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import initSqlJs from 'sql.js';
import { STARTER_BUILDS, starterFileMap, starterForWorld } from './starterBuilds';

type Check = { name: string; passed: boolean; error?: string };

function runJs(files: Record<string, string>, entry: string, testCode: string): Check[] {
  const checks: Check[] = [];
  const cache = new Map<string, any>();
  const resolve = (spec: string, from: string): string => {
    const clean = (base: string) => base.replace(/^\.\//, '');
    const target = spec.startsWith('.') ? clean(`${from.includes('/') ? from.slice(0, from.lastIndexOf('/') + 1) : ''}${spec}`) : clean(spec);
    for (const candidate of [target, `${target}.js`, `${target}/index.js`]) {
      if (candidate in files) return candidate;
    }
    throw new Error(`Cannot find module ${spec} from ${from}`);
  };
  const requireFrom = (spec: string, from: string): any => {
    const path = resolve(spec, from);
    if (cache.has(path)) return cache.get(path);
    const module = { exports: {} as any };
    cache.set(path, module.exports);
    const names: string[] = [];
    const source = files[path]
      .replace(/^export\s+(function|const|let|var|class)\s+([\w$]+)/gm, (_match, kind: string, name: string) => {
        names.push(name);
        return `${kind} ${name}`;
      })
      .concat(names.length ? `\n${names.map((name) => `module.exports.${name} = ${name};`).join('\n')}` : '');
    // eslint-disable-next-line no-new-func
    const fn = new Function('module', 'exports', 'require', source);
    fn(module, module.exports, (next: string) => requireFrom(next, path));
    cache.set(path, module.exports);
    return module.exports;
  };
  const assertEqual = (actual: unknown, expected: unknown, message?: string) => {
    assert.deepEqual(actual, expected, message);
  };
  const expect = (actual: any) => ({
    toBe: (expected: unknown) => assert.equal(actual, expected),
    toEqual: (expected: unknown) => assert.deepEqual(actual, expected),
    toContain: (part: unknown) => assert.ok(String(actual).includes(String(part))),
  });
  const harnessTest = (name: string, fn: () => void) => {
    try { fn(); checks.push({ name, passed: true }); }
    catch (error: any) { checks.push({ name, passed: false, error: String(error?.message || error) }); }
  };
  const rewritten = testCode.replace(/^import\s+\{([^}]+)\}\s+from\s+['"](.+?)['"]\s*;?/gm, 'const {$1} = require("$2");');
  // eslint-disable-next-line no-new-func
  const fn = new Function('require', 'test', 'assertEqual', 'expect', rewritten);
  fn((spec: string) => requireFrom(spec, entry), harnessTest, assertEqual, expect);
  return checks;
}

const JS_FIXES: Record<string, { path: string; content: string }> = {
  'starter-web-rate-limiter': {
    path: 'limiter.js',
    content: `export function createLimiter(limit, windowMs) {
  const hits = [];
  return function allow(now) {
    while (hits.length && now - hits[0] >= windowMs) hits.shift();
    if (hits.length < limit) {
      hits.push(now);
      return true;
    }
    return false;
  };
}
`,
  },
  'starter-ml-cosine-topk': {
    path: 'retrieval.js',
    content: `export function cosine(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denominator = Math.sqrt(normA) * Math.sqrt(normB);
  if (!denominator) return 0;
  return dot / denominator;
}

export function topK(query, docs, k) {
  return docs
    .map((doc) => ({ id: doc.id, score: cosine(query, doc.embedding) }))
    .sort((left, right) => right.score - left.score)
    .slice(0, k);
}
`,
  },
};

test('JS starters fail while buggy and pass after the intended fix', () => {
  for (const starter of STARTER_BUILDS.filter((entry) => entry.language === 'javascript')) {
    const buggyFiles = starterFileMap(starter);
    const buggy = runJs(buggyFiles, starter.entryFile, starter.testCode);
    assert.ok(buggy.length >= 3, `${starter.id} exposes its checks`);
    assert.ok(buggy.some((check) => !check.passed), `${starter.id} starts with a real failing bug`);

    const fix = JS_FIXES[starter.id];
    assert.ok(fix, `${starter.id} has an audit fix`);
    const fixed = runJs({ ...buggyFiles, [fix.path]: fix.content }, starter.entryFile, starter.testCode);
    assert.ok(fixed.every((check) => check.passed), `${starter.id} passes after the fix: ${JSON.stringify(fixed.filter((check) => !check.passed))}`);
  }
});

test('SQL starter fan-out inflates, and the pre-aggregated fix matches the checkpoint', async () => {
  const SQL = await initSqlJs();
  const starter = starterForWorld('gate-cs');
  const files = starterFileMap(starter);
  const query = (sqlText: string): Array<{ columns: string[]; values: Array<Array<string | number | null>> }> => {
    const db = new SQL.Database();
    try {
      db.run(files['schema.sql']);
      db.run(files['seed.sql']);
      return db.exec(sqlText).map((set) => ({ columns: set.columns.map(String), values: set.values as any }));
    } finally {
      db.close();
    }
  };

  const reference = JSON.parse(starter.testCode)[0].sql as string;
  const buggy = query(files[starter.entryFile]);
  const expected = query(reference);
  assert.deepEqual(expected[0].values, [['Asha', 1200], ['Dev', 800], ['Meera', 500]]);
  assert.deepEqual(buggy[0].values, [['Asha', 2200], ['Dev', 800], ['Meera', 500]], 'the direct refunds join doubles Asha');

  const fixed = `WITH refunds_per_order AS (
  SELECT order_id, SUM(amount) AS refunded FROM refunds GROUP BY order_id
)
SELECT u.name, SUM(o.amount) AS total
FROM users u
JOIN orders o ON o.user_id = u.id
LEFT JOIN refunds_per_order r ON r.order_id = o.id
GROUP BY u.name
ORDER BY u.name;`;
  assert.deepEqual(query(fixed)[0].values, expected[0].values);
});
