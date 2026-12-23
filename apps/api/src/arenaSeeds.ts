/**
 * Arena — Trace & Predict seeds (Phase 2B, Step 3).
 *
 * Deterministic mental-execution snippets for the three canonical worlds.
 * Every seed carries a PRECOMPUTED, server-authored step trace (`steps`) so
 * the stepper plays in 0ms on phones and inside timed duels — no Pyodide boot
 * is ever on the critical path. The optional "Experiment in sandbox" action
 * runs the same snippet in the client worker only when the learner asks for it.
 *
 * Audit M2: `GET /api/arena/traces` must NEVER ship `answerIndex`, `explanation`,
 * or `steps`; those leave only from `POST /api/arena/traces/:id/grade` after the
 * learner commits to a prediction.
 */
import type { Express, Request, Response } from 'express';
import type { Store, StoredUser } from './store.js';
import { recordTraceRun, resolveTzOffsetMinutes } from './economy.js';

export type ArenaGoal = 'gate-cs' | 'web-dev' | 'ai-ml';

export type TraceStep = {
  /** 1-based line number active in the stepped snippet. */
  line: number;
  /** Live watch-table values at this step (all strings, tabular-nums rendering). */
  vars: Record<string, string>;
  /** Cumulative stdout visible up to this step. */
  stdout?: string;
  /** SQL intermediate/final table (columns + rows) at this step. */
  table?: { columns: string[]; rows: Array<Array<string | number | null>> };
};

export type TraceSeed = {
  id: string;
  goal: ArenaGoal;
  title: string;
  language: 'python' | 'javascript' | 'sql';
  /** Full snippet, newline separated. Line numbers in steps refer to this string. */
  code: string;
  /** The line the breakpoint marker (● Ln) highlights as the prediction target. */
  breakpointLine: number;
  options: [string, string, string, string];
  answerIndex: number;
  explanation: string;
  steps: TraceStep[];
};

const N = (s: string) => s.trimStart().replace(/^\n+/, '').replace(/\s+$/, '');

export const TRACE_SEEDS: TraceSeed[] = [
  // =================================================================== GATE CS
  {
    id: 'trace-gate-recursion-fib',
    goal: 'gate-cs',
    title: 'Call stack: recursive Fibonacci',
    language: 'python',
    breakpointLine: 6,
    code: N(`
def f(n):
    if n <= 1:
        return n
    return f(n - 1) + f(n - 2)

print(f(4))
`),
    options: ['3', '5', '4', '6'],
    answerIndex: 0,
    explanation:
      'f(1) = 1 and f(0) = 0 are the base cases. Then f(2) = f(1) + f(0) = 1, f(3) = f(2) + f(1) = 2, and f(4) = f(3) + f(2) = 2 + 1 = 3. Each call re-enters line 4 with a smaller n.',
    steps: [
      { line: 1, vars: { n: '4', stack: 'f(4)' } },
      { line: 4, vars: { n: '4', stack: 'f(4) → f(3)' } },
      { line: 1, vars: { n: '3', stack: 'f(4) → f(3)' } },
      { line: 4, vars: { n: '3', stack: 'f(4) → f(3) → f(2)' } },
      { line: 2, vars: { n: '2', stack: 'f(4) → f(3) → f(2)' } },
      { line: 2, vars: { n: '1', stack: 'f(4) → f(3) → f(2) → f(1)' }, stdout: 'f(1) → 1' },
      { line: 2, vars: { n: '0', stack: 'f(4) → f(3) → f(2) → f(0)' }, stdout: 'f(1) → 1 · f(0) → 0' },
      { line: 6, vars: { n: '4', result: '3' }, stdout: '3' },
    ],
  },
  {
    id: 'trace-gate-list-alias',
    goal: 'gate-cs',
    title: 'Aliasing: two names for one list',
    language: 'python',
    breakpointLine: 6,
    code: N(`
a = [1, 2, 3]
b = a
b[1] = 9
c = a[:]
c[0] = 7
print(a, c)
`),
    options: ['[1, 9, 3] [7, 9, 3]', '[1, 9, 3] [7, 2, 3]', '[1, 2, 3] [7, 2, 3]', '[7, 9, 3] [7, 9, 3]'],
    answerIndex: 0,
    explanation:
      'b = a aliases the same list object, so b[1] = 9 mutates a too. c = a[:] makes a shallow copy: c[0] = 7 changes only c. Printing gives [1, 9, 3] [7, 9, 3].',
    steps: [
      { line: 2, vars: { a: '[1, 2, 3]', b: 'same object as a', c: '—' } },
      { line: 4, vars: { a: '[1, 9, 3]', b: 'aliases a', c: '—' }, stdout: '' },
      { line: 5, vars: { a: '[1, 9, 3]', b: 'aliases a', c: 'copy of a' } },
      { line: 6, vars: { a: '[1, 9, 3]', b: 'aliases a', c: '[7, 9, 3]' } },
      { line: 6, vars: { a: '[1, 9, 3]', c: '[7, 9, 3]' }, stdout: '[1, 9, 3] [7, 9, 3]' },
    ],
  },
  {
    id: 'trace-gate-knapsack-row',
    goal: 'gate-cs',
    title: 'DP table: 0/1 knapsack roll',
    language: 'python',
    breakpointLine: 8,
    code: N(`
W = 5
wt = [2, 3, 4]
val = [3, 4, 5]
dp = [0] * (W + 1)
for i in range(len(wt)):
    for w in range(W, wt[i] - 1, -1):
        dp[w] = max(dp[w], dp[w - wt[i]] + val[i])
print(dp[5])
`),
    options: ['5', '7', '8', '4'],
    answerIndex: 1,
    explanation:
      'Iterating w downward keeps each item usable once. After item 0 (w=2, v=3): dp = [0,0,3,3,3,3]. After item 1 (w=3, v=4): dp[5] = dp[2]+4 = 7. After item 2 (w=4, v=5): dp[5] = max(7, dp[1]+5) = 7.',
    steps: [
      { line: 4, vars: { W: '5', dp: '[0, 0, 0, 0, 0, 0]' } },
      { line: 7, vars: { i: '0', w: '5', item: '(wt 2, val 3)', dp: '[0, 0, 3, 3, 3, 3]' } },
      { line: 7, vars: { i: '1', w: '5', item: '(wt 3, val 4)', dp: '[0, 0, 3, 3, 3, 7]' } },
      { line: 7, vars: { i: '2', w: '3', item: '(wt 4, val 5)', dp: '[0, 0, 3, 3, 5, 7]' } },
      { line: 8, vars: { dp: '[0, 0, 3, 3, 5, 7]' }, stdout: '7' },
    ],
  },
  {
    id: 'trace-gate-sql-null-filter',
    goal: 'gate-cs',
    title: 'SQL stage tables: WHERE drops NULL',
    language: 'sql',
    breakpointLine: 4,
    code: N(`
WITH employees(dept, bonus) AS (
  VALUES ('a', 10), ('a', NULL), ('b', 5), ('b', 7)
)
SELECT dept, COUNT(*) AS n
FROM employees
WHERE bonus IS NOT NULL
GROUP BY dept;
`),
    options: ['a: 2, b: 2', 'a: 1, b: 2', 'a: 1, b: 1', 'No rows returned'],
    answerIndex: 1,
    explanation:
      'Stage 1 reads four rows. Stage 2 keeps only rows where bonus IS NOT NULL, dropping (a, NULL). Stage 3 groups by dept: a has one row, b has two. Result: a: 1, b: 2.',
    steps: [
      {
        line: 2, vars: { stage: '1 · Source rows' },
        table: { columns: ['dept', 'bonus'], rows: [['a', 10], ['a', null], ['b', 5], ['b', 7]] },
      },
      {
        line: 6, vars: { stage: '2 · WHERE bonus IS NOT NULL' },
        table: { columns: ['dept', 'bonus'], rows: [['a', 10], ['b', 5], ['b', 7]] },
      },
      {
        line: 7, vars: { stage: '3 · GROUP BY dept' },
        table: { columns: ['dept', 'n'], rows: [['a', 1], ['b', 2]] },
      },
    ],
  },
  {
    id: 'trace-gate-bst-inorder',
    goal: 'gate-cs',
    title: 'BST insert + inorder walk',
    language: 'python',
    breakpointLine: 12,
    code: N(`
def ins(root, v):
    if root is None:
        return [v, None, None]
    if v < root[0]:
        root[1] = ins(root[1], v)
    else:
        root[2] = ins(root[2], v)
    return root

root = ins(None, 4)
for v in [2, 6, 1]:
    root = ins(root, v)
out = []
def walk(n):
    if n:
        walk(n[1]); out.append(n[0]); walk(n[2])
walk(root)
print(out)
`),
    options: ['[4, 2, 1, 6]', '[1, 2, 4, 6]', '[1, 2, 6, 4]', '[4, 2, 6, 1]'],
    answerIndex: 1,
    explanation:
      'Insertion builds root 4 with left 2 (whose left is 1) and right 6. Inorder visits left subtree, node, right subtree — for a BST that is ascending order: [1, 2, 4, 6].',
    steps: [
      { line: 4, vars: { inserting: '2', tree: '4 ← 2' } },
      { line: 4, vars: { inserting: '6', tree: '4 ← 2, 6' } },
      { line: 4, vars: { inserting: '1', tree: '2 ← 1' } },
      { line: 15, vars: { out: '[1, 2]' } },
      { line: 15, vars: { out: '[1, 2, 4]' } },
      { line: 15, vars: { out: '[1, 2, 4, 6]' } },
      { line: 17, vars: { out: '[1, 2, 4, 6]' }, stdout: '[1, 2, 4, 6]' },
    ],
  },
  {
    id: 'trace-gate-round-robin',
    goal: 'gate-cs',
    title: 'Round Robin with quantum 2',
    language: 'python',
    breakpointLine: 8,
    code: N(`
rem = {'P1': 4, 'P2': 2}
q = 2
log = []
while any(rem.values()):
    for p in ['P1', 'P2']:
        if rem[p] > 0:
            log.append(p)
            rem[p] = max(0, rem[p] - q)
print(log)
`),
    options: ["['P1', 'P2', 'P1']", "['P1', 'P1', 'P2']", "['P2', 'P1', 'P1']", "['P1', 'P2']"],
    answerIndex: 0,
    explanation:
      'Round 1: P1 4→2, P2 2→0, log [P1, P2]. Round 2: P1 2→0, P2 is finished and skipped, log [P1, P2, P1]. The loop ends when all remaining values are 0.',
    steps: [
      { line: 2, vars: { q: '2', rem: "{'P1': 4, 'P2': 2}", log: '[]' } },
      { line: 8, vars: { p: 'P1', rem: "{'P1': 2, 'P2': 2}", log: "['P1']" } },
      { line: 8, vars: { p: 'P2', rem: "{'P1': 2, 'P2': 0}", log: "['P1', 'P2']" } },
      { line: 8, vars: { p: 'P1', rem: "{'P1': 0, 'P2': 0}", log: "['P1', 'P2', 'P1']" } },
      { line: 9, vars: { rem: "{'P1': 0, 'P2': 0}" }, stdout: "['P1', 'P2', 'P1']" },
    ],
  },
  {
    id: 'trace-gate-postfix-stack',
    goal: 'gate-cs',
    title: 'Stack: postfix evaluation',
    language: 'python',
    breakpointLine: 8,
    code: N(`
expr = '5 3 2 * +'
st = []
for tok in expr.split():
    if tok.isdigit():
        st.append(int(tok))
    else:
        b = st.pop(); a = st.pop()
        st.append(a * b if tok == '*' else a + b)
print(st)
`),
    options: ['[11]', '[13]', '[10]', '[16]'],
    answerIndex: 0,
    explanation:
      'Push 5, 3, 2. For *, pop b=2 and a=3 and push 6 → stack [5, 6]. For +, pop b=6 and a=5 and push 11. Final stack: [11].',
    steps: [
      { line: 5, vars: { tok: '5', st: '[5]' } },
      { line: 5, vars: { tok: '3', st: '[5, 3]' } },
      { line: 5, vars: { tok: '2', st: '[5, 3, 2]' } },
      { line: 8, vars: { tok: '*', a: '3', b: '2', st: '[5, 6]' } },
      { line: 8, vars: { tok: '+', a: '5', b: '6', st: '[11]' } },
      { line: 9, vars: { st: '[11]' }, stdout: '[11]' },
    ],
  },
  {
    id: 'trace-gate-binary-search',
    goal: 'gate-cs',
    title: 'Iterations of binary search',
    language: 'python',
    breakpointLine: 11,
    code: N(`
a = [2, 5, 8, 12, 16, 23, 38, 56, 72, 91]
x = 23
lo, hi = 0, len(a) - 1
steps = 0
while lo <= hi:
    mid = (lo + hi) // 2
    steps += 1
    if a[mid] == x: break
    elif a[mid] < x: lo = mid + 1
    else: hi = mid - 1
print(mid, steps)
`),
    options: ['5 3', '4 3', '5 2', '6 3'],
    answerIndex: 0,
    explanation:
      'Iteration 1: lo=0, hi=9, mid=4 (16 < 23) → lo=5. Iteration 2: lo=5, hi=9, mid=7 (56 > 23) → hi=6. Iteration 3: lo=5, hi=6, mid=5 (23) → break. Prints mid=5, steps=3.',
    steps: [
      { line: 5, vars: { lo: '0', hi: '9', mid: '4', 'a[mid]': '16', steps: '1' } },
      { line: 5, vars: { lo: '5', hi: '9', mid: '7', 'a[mid]': '56', steps: '2' } },
      { line: 5, vars: { lo: '5', hi: '6', mid: '5', 'a[mid]': '23', steps: '3' } },
      { line: 11, vars: { mid: '5', steps: '3' }, stdout: '5 3' },
    ],
  },

  // =================================================================== WEB DEV
  {
    id: 'trace-web-event-loop-order',
    goal: 'web-dev',
    title: 'Event loop: sync, microtasks, timers',
    language: 'javascript',
    breakpointLine: 5,
    code: N(`
console.log('A')
setTimeout(() => console.log('B'), 0)
Promise.resolve().then(() => console.log('C'))
queueMicrotask(() => console.log('D'))
console.log('E')
`),
    options: ['A E C D B', 'A B C D E', 'A C D E B', 'A E D C B'],
    answerIndex: 0,
    explanation:
      "Synchronous code runs first: 'A' then 'E'. Then the microtask queue drains in FIFO order: 'C', then 'D'. The setTimeout callback is a macrotask and runs last: 'B'.",
    steps: [
      { line: 1, vars: { queue: 'micro: [] · macro: []' }, stdout: 'A' },
      { line: 5, vars: { queue: 'micro: [C, D] · macro: [B]' }, stdout: 'A\nE' },
      { line: 3, vars: { queue: 'micro: [D] · macro: [B]' }, stdout: 'A\nE\nC' },
      { line: 4, vars: { queue: 'micro: [] · macro: [B]' }, stdout: 'A\nE\nC\nD' },
      { line: 2, vars: { queue: 'idle' }, stdout: 'A\nE\nC\nD\nB' },
    ],
  },
  {
    id: 'trace-web-closure-capture',
    goal: 'web-dev',
    title: 'Closure capture: var vs let in a loop',
    language: 'javascript',
    breakpointLine: 5,
    code: N(`
const fns = []
for (var i = 0; i < 3; i++) fns.push(() => i)
const lets = []
for (let j = 0; j < 3; j++) lets.push(() => j)
console.log(fns.map(f => f()).join(','), lets.map(f => f()).join(','))
`),
    options: ['0,1,2 0,1,2', '3,3,3 0,1,2', '3,3,3 3,3,3', '0,1,2 3,3,3'],
    answerIndex: 1,
    explanation:
      'var i is function-scoped: all three closures share one binding, which is 3 after the loop ends. let j creates a fresh binding per iteration, so those closures see 0, 1, 2.',
    steps: [
      { line: 2, vars: { i: '1', fns: '[() => i, …]' } },
      { line: 2, vars: { i: '3', fns: '3 closures sharing var i' } },
      { line: 4, vars: { j: '2', lets: '3 closures with own j' } },
      { line: 5, vars: { 'fns()': '3,3,3', 'lets()': '0,1,2' }, stdout: '3,3,3 0,1,2' },
    ],
  },
  {
    id: 'trace-web-sql-left-join-count',
    goal: 'web-dev',
    title: 'SQL stages: LEFT JOIN then COUNT',
    language: 'sql',
    breakpointLine: 6,
    code: N(`
WITH users(id, name) AS (
  VALUES (1, 'Ada'), (2, 'Lin'), (3, 'Sam')
), orders(id, user_id, total) AS (
  VALUES (10, 1, 50), (11, 1, 70), (12, 2, 20)
)
SELECT u.name, COUNT(o.id) AS orders
FROM users u
LEFT JOIN orders o ON o.user_id = u.id
GROUP BY u.name
ORDER BY u.name;
`),
    options: ['Ada 2, Lin 1, Sam 0', 'Ada 2, Lin 1', 'Ada 3, Lin 2, Sam 0', 'Ada 1, Lin 1, Sam 1'],
    answerIndex: 0,
    explanation:
      'LEFT JOIN keeps all three users. Ada matches two orders, Lin one, and Sam none (one row with NULL o.id, which COUNT(o.id) ignores). Result: Ada 2, Lin 1, Sam 0.',
    steps: [
      {
        line: 2, vars: { stage: '1 · users' },
        table: { columns: ['id', 'name'], rows: [[1, 'Ada'], [2, 'Lin'], [3, 'Sam']] },
      },
      {
        line: 9, vars: { stage: '2 · LEFT JOIN orders' },
        table: { columns: ['name', 'order_id'], rows: [['Ada', 10], ['Ada', 11], ['Lin', 12], ['Sam', null]] },
      },
      {
        line: 10, vars: { stage: '3 · GROUP BY name' },
        table: { columns: ['name', 'orders'], rows: [['Ada', 2], ['Lin', 1], ['Sam', 0]] },
      },
    ],
  },
  {
    id: 'trace-web-hoisting-tdz',
    goal: 'web-dev',
    title: 'Hoisting: var vs let (TDZ)',
    language: 'javascript',
    breakpointLine: 5,
    code: N(`
console.log(typeof a)
var a = 1
function show() {
  console.log(typeof b)
  let b = 2
}
try { show() } catch (e) { console.log(e.name) }
`),
    options: ["'undefined' then 'ReferenceError'", "'number' then 'number'", "'ReferenceError' then 'ReferenceError'", "'undefined' then 'undefined'"],
    answerIndex: 0,
    explanation:
      "var a is hoisted and initialized to undefined, so typeof a is 'undefined'. let b is hoisted but uninitialized (temporal dead zone), so reading it throws ReferenceError, which the catch prints.",
    steps: [
      { line: 1, vars: { a: 'undefined (hoisted)' }, stdout: 'undefined' },
      { line: 3, vars: { 'show()': 'entered' } },
      { line: 4, vars: { b: 'TDZ — not initialized yet' } },
      { line: 7, vars: { error: 'ReferenceError' }, stdout: 'undefined\nReferenceError' },
    ],
  },
  {
    id: 'trace-web-join-fanout',
    goal: 'web-dev',
    title: 'SQL: join fan-out and COUNT(DISTINCT)',
    language: 'sql',
    breakpointLine: 7,
    code: N(`
WITH a(id, tag) AS (
  VALUES (1, 'x'), (1, 'y'), (2, 'x')
), b(id, item) AS (
  VALUES (1, 'p'), (1, 'q'), (2, 'r')
)
SELECT a.id, COUNT(*) AS n, COUNT(DISTINCT a.tag) AS tags
FROM a LEFT JOIN b ON b.id = a.id
GROUP BY a.id
ORDER BY a.id;
`),
    options: ['1 | 4 | 2, 2 | 1 | 1', '1 | 2 | 2, 2 | 1 | 1', '1 | 4 | 1, 2 | 1 | 1', '1 | 2 | 1, 2 | 1 | 1'],
    answerIndex: 0,
    explanation:
      'The two b rows for id=1 multiply each of the two a rows: 2 × 2 = 4 joined rows. COUNT(*) counts 4; COUNT(DISTINCT a.tag) collapses duplicates back to 2. id=2 gives 1 and 1.',
    steps: [
      {
        line: 5, vars: { stage: '1 · a' },
        table: { columns: ['id', 'tag'], rows: [[1, 'x'], [1, 'y'], [2, 'x']] },
      },
      {
        line: 8, vars: { stage: '2 · JOIN b (fan-out)' },
        table: { columns: ['a.id', 'tag', 'item'], rows: [[1, 'x', 'p'], [1, 'x', 'q'], [1, 'y', 'p'], [1, 'y', 'q'], [2, 'x', 'r']] },
      },
      {
        line: 9, vars: { stage: '3 · GROUP BY a.id' },
        table: { columns: ['id', 'n', 'tags'], rows: [[1, 4, 2], [2, 1, 1]] },
      },
    ],
  },
  {
    id: 'trace-web-sort-comparator',
    goal: 'web-dev',
    title: 'Array sort: default is lexicographic',
    language: 'javascript',
    breakpointLine: 2,
    code: N(`
const nums = [10, 9, 100, 25]
console.log(nums.slice().sort().join(','))
console.log(nums.slice().sort((a, b) => a - b).join(','))
`),
    options: ['10,100,25,9 then 9,10,25,100', '9,10,25,100 then 10,100,25,9', '9,10,25,100 then 9,10,25,100', '10,25,9,100 then 9,10,25,100'],
    answerIndex: 0,
    explanation:
      "With no comparator, Array.prototype.sort compares string representations: '10' < '100' < '25' < '9'. A numeric comparator (a, b) => a - b sorts ascending: 9, 10, 25, 100.",
    steps: [
      { line: 2, vars: { sort: 'default (string)', sorted: '10,100,25,9' }, stdout: '10,100,25,9' },
      { line: 3, vars: { sort: '(a, b) => a - b', sorted: '9,10,25,100' }, stdout: '10,100,25,9\n9,10,25,100' },
    ],
  },
  {
    id: 'trace-web-async-await-order',
    goal: 'web-dev',
    title: 'Async/await: sequential vs Promise.all',
    language: 'javascript',
    breakpointLine: 7,
    code: N(`
async function slow(tag, ms) {
  await new Promise(r => setTimeout(r, ms))
  return tag
}
async function run() {
  console.log(await slow('A', 30))
  const both = await Promise.all([slow('B', 20), slow('C', 10)])
  console.log(both.join(','))
}
run()
console.log('sync')
`),
    options: ['sync then A then B,C', 'A then sync then B,C', 'sync then B,C then A', 'A then B,C then sync'],
    answerIndex: 0,
    explanation:
      "run() starts and suspends at its first await, so the top-level console.log('sync') runs first. Awaiting slow('A') then logs A. Promise.all resolves after both timers in argument order, so both.join is 'B,C'.",
    steps: [
      { line: 11, vars: { 'run()': 'suspended at await slow(A)' }, stdout: 'sync' },
      { line: 6, vars: { awaited: "slow('A', 30)" }, stdout: 'sync\nA' },
      { line: 7, vars: { awaited: "Promise.all([B, C])" }, stdout: 'sync\nA' },
      { line: 8, vars: { both: "['B', 'C']" }, stdout: 'sync\nA\nB,C' },
    ],
  },
  {
    id: 'trace-web-not-in-null',
    goal: 'web-dev',
    title: 'SQL: NOT IN with a NULL in the list',
    language: 'sql',
    breakpointLine: 4,
    code: N(`
WITH a(x) AS (VALUES (1), (2), (3)), b(x) AS (VALUES (2), (NULL))
SELECT
  (SELECT COUNT(*) FROM a WHERE x IN (SELECT x FROM b)) AS in_count,
  (SELECT COUNT(*) FROM a WHERE x NOT IN (SELECT x FROM b)) AS not_in_count
`),
    options: ['1 | 0', '1 | 2', '0 | 2', '1 | 1'],
    answerIndex: 0,
    explanation:
      'x IN (2, NULL) is TRUE for x=2, so in_count = 1. x NOT IN (2, NULL) becomes x <> 2 AND x <> NULL; the second comparison is UNKNOWN for every row (even x=3), so no row passes and not_in_count = 0.',
    steps: [
      {
        line: 2, vars: { stage: '1 · b' },
        table: { columns: ['x'], rows: [[2], [null]] },
      },
      {
        line: 4, vars: { stage: '2 · IN (2, NULL)', note: 'x = 2 → TRUE; x = 1, 3 → UNKNOWN' },
        table: { columns: ['x', 'IN'], rows: [[1, 'UNKNOWN'], [2, 'TRUE'], [3, 'UNKNOWN']] },
      },
      {
        line: 4, vars: { stage: '3 · NOT IN (2, NULL)' },
        table: { columns: ['in_count', 'not_in_count'], rows: [[1, 0]] },
      },
    ],
  },

  // ==================================================================== AI / ML
  {
    id: 'trace-ai-broadcast-shapes',
    goal: 'ai-ml',
    title: 'NumPy broadcasting: (8,1,6) with (7,1)',
    language: 'python',
    breakpointLine: 8,
    code: N(`
shapes = [(8, 1, 6), (1, 7, 1)]
out = []
for a, b in zip(*shapes):
    if a == b or a == 1 or b == 1:
        out.append(max(a, b))
    else:
        out.append('error')
print(tuple(out))
`),
    options: ['(8, 7, 6)', '(8, 1, 6)', "'error' (incompatible shapes)", '(7, 8, 6)'],
    answerIndex: 0,
    explanation:
      'Broadcasting right-aligns the shapes: (8, 1, 6) and (1, 7, 1). Each dimension pair has a 1 or equal values, so the output takes the maximum per axis: (8, 7, 6).',
    steps: [
      { line: 2, vars: { aligned: '(8, 1, 6) vs (1, 7, 1)', out: '[]' } },
      { line: 4, vars: { 'a, b': '(8, 1)', out: '[8]' } },
      { line: 4, vars: { 'a, b': '(1, 7)', out: '[8, 7]' } },
      { line: 4, vars: { 'a, b': '(6, 1)', out: '[8, 7, 6]' } },
      { line: 8, vars: { out: '[8, 7, 6]' }, stdout: '(8, 7, 6)' },
    ],
  },
  {
    id: 'trace-ai-grad-accumulation',
    goal: 'ai-ml',
    title: 'Gradient accumulation across steps',
    language: 'python',
    breakpointLine: 12,
    code: N(`
w = 2.0
grads = 0.0
losses = []
for step in range(3):
    loss = w * w
    grad = 2 * w
    grads += grad
    if (step + 1) % 2 == 0:
        w -= 0.1 * grads
        grads = 0.0
    losses.append(round(loss, 2))
print(round(w, 2), losses)
`),
    options: ['1.2 [4.0, 4.0, 1.44]', '1.0 [4.0, 4.0, 1.44]', '1.2 [4.0, 1.44, 1.44]', '2.0 [4.0, 4.0, 1.44]'],
    answerIndex: 0,
    explanation:
      'Steps 0 and 1 each add grad 4.0, so grads = 8.0 before the update at step 1: w = 2.0 − 0.1 × 8.0 = 1.2. At step 2, loss = 1.44. Final print: w = 1.2, losses [4.0, 4.0, 1.44].',
    steps: [
      { line: 5, vars: { step: '0', w: '2.0', grad: '4.0', grads: '4.0', losses: '[]' } },
      { line: 5, vars: { step: '1', w: '2.0', grad: '4.0', grads: '8.0', losses: '[4.0]' } },
      { line: 9, vars: { step: '1', w: '1.2', grads: '0.0', losses: '[4.0, 4.0]' } },
      { line: 5, vars: { step: '2', w: '1.2', grad: '2.4', grads: '2.4', losses: '[4.0, 4.0]' } },
      { line: 12, vars: { w: '1.2', losses: '[4.0, 4.0, 1.44]' }, stdout: '1.2 [4.0, 4.0, 1.44]' },
    ],
  },
  {
    id: 'trace-ai-softmax-temperature',
    goal: 'ai-ml',
    title: 'Softmax probabilities for logits [2, 1]',
    language: 'python',
    breakpointLine: 9,
    code: N(`
import math
logits = [2.0, 1.0]
T = 1.0
scaled = [z / T for z in logits]
m = max(scaled)
exps = [math.exp(z - m) for z in scaled]
total = sum(exps)
probs = [round(e / total, 3) for e in exps]
print(probs)
`),
    options: ['[0.731, 0.269]', '[0.5, 0.5]', '[0.881, 0.119]', '[0.269, 0.731]'],
    answerIndex: 0,
    explanation:
      'Subtracting m = 2 gives exp(0) = 1 and exp(−1) ≈ 0.3679. Total ≈ 1.3679. Probabilities: 1 / 1.3679 ≈ 0.731 and 0.3679 / 1.3679 ≈ 0.269.',
    steps: [
      { line: 4, vars: { T: '1.0', scaled: '[2.0, 1.0]' } },
      { line: 5, vars: { m: '2.0', shifted: '[0.0, -1.0]' } },
      { line: 6, vars: { exps: '[1.0, 0.3679]' } },
      { line: 7, vars: { total: '1.3679' } },
      { line: 9, vars: { probs: '[0.731, 0.269]' }, stdout: '[0.731, 0.269]' },
    ],
  },
  {
    id: 'trace-ai-confusion-metrics',
    goal: 'ai-ml',
    title: 'Precision, recall, F1 from counts',
    language: 'python',
    breakpointLine: 5,
    code: N(`
tp, fp, fn = 8, 2, 4
precision = tp / (tp + fp)
recall = tp / (tp + fn)
f1 = 2 * precision * recall / (precision + recall)
print(round(precision, 2), round(recall, 2), round(f1, 2))
`),
    options: ['0.8 0.67 0.73', '0.8 0.67 0.72', '0.67 0.8 0.73', '0.8 0.8 0.8'],
    answerIndex: 0,
    explanation:
      'Precision = 8 / (8 + 2) = 0.8. Recall = 8 / (8 + 4) = 0.666… → 0.67. F1 = 2·0.8·0.6667 / (0.8 + 0.6667) ≈ 0.727 → 0.73 (computed from unrounded values).',
    steps: [
      { line: 2, vars: { precision: '8 / 10 = 0.8' } },
      { line: 3, vars: { recall: '8 / 12 = 0.6667' } },
      { line: 4, vars: { f1: '2·0.8·0.6667 / 1.4667 = 0.7273' } },
      { line: 5, vars: { precision: '0.8', recall: '0.67', f1: '0.73' }, stdout: '0.8 0.67 0.73' },
    ],
  },
  {
    id: 'trace-ai-causal-mask',
    goal: 'ai-ml',
    title: 'Causal attention mask on row 1',
    language: 'python',
    breakpointLine: 9,
    code: N(`
import math
scores = [[1.0, 2.0, 3.0]] * 3
mask = [[0, -1e9, -1e9], [0, 0, -1e9], [0, 0, 0]]
row = 1
masked = [s + m for s, m in zip(scores[row], mask[row])]
m = max(masked)
exps = [math.exp(v - m) for v in masked]
probs = [round(e / sum(exps), 2) for e in exps]
print(probs)
`),
    options: ['[0.27, 0.73, 0.0]', '[0.09, 0.24, 0.67]', '[0.33, 0.33, 0.33]', '[0.73, 0.27, 0.0]'],
    answerIndex: 0,
    explanation:
      'Row 1 may attend only to tokens 0 and 1; token 2 gets −1e9, so exp underflows to 0. Visible scores are [1, 2]: exp(−1) ≈ 0.368 and exp(0) = 1, total ≈ 1.368 → [0.27, 0.73, 0.0].',
    steps: [
      { line: 5, vars: { row: '1', scores: '[1.0, 2.0, 3.0]', mask: '[0, 0, -1e9]' } },
      { line: 6, vars: { masked: '[1.0, 2.0, -1e9]', m: '2.0' } },
      { line: 7, vars: { exps: '[0.3679, 1.0, 0.0]', total: '1.3679' } },
      { line: 9, vars: { probs: '[0.27, 0.73, 0.0]' }, stdout: '[0.27, 0.73, 0.0]' },
    ],
  },
  {
    id: 'trace-ai-kmeans-assign',
    goal: 'ai-ml',
    title: 'K-means: nearest-centroid assignment',
    language: 'python',
    breakpointLine: 7,
    code: N(`
pts = [(0, 0), (10, 0), (1, 1)]
cents = [(0, 0), (9, 0)]
assign = []
for px, py in pts:
    d = [round(((px - cx) ** 2 + (py - cy) ** 2) ** 0.5, 2) for cx, cy in cents]
    assign.append(d.index(min(d)))
print(assign)
`),
    options: ['[0, 1, 0]', '[0, 1, 1]', '[0, 0, 0]', '[1, 0, 0]'],
    answerIndex: 0,
    explanation:
      'Distances: (0,0) → [0, 9] assigns 0; (10,0) → [10, 1] assigns 1; (1,1) → [1.41, 8.06] assigns 0. Result: [0, 1, 0].',
    steps: [
      { line: 6, vars: { point: '(0, 0)', d: '[0.0, 9.0]', assign: '[0]' } },
      { line: 6, vars: { point: '(10, 0)', d: '[10.0, 1.0]', assign: '[0, 1]' } },
      { line: 6, vars: { point: '(1, 1)', d: '[1.41, 8.06]', assign: '[0, 1, 0]' } },
      { line: 7, vars: { assign: '[0, 1, 0]' }, stdout: '[0, 1, 0]' },
    ],
  },
  {
    id: 'trace-ai-gd-steps',
    goal: 'ai-ml',
    title: 'Gradient descent: three steps on (w − 3)²',
    language: 'python',
    breakpointLine: 8,
    code: N(`
w = 5.0
lr = 0.1
hist = []
for _ in range(3):
    grad = 2 * (w - 3)
    w -= lr * grad
    hist.append(round(w, 2))
print(hist)
`),
    options: ['[4.6, 4.28, 4.02]', '[4.6, 4.2, 3.8]', '[5.0, 4.6, 4.28]', '[4.8, 4.6, 4.4]'],
    answerIndex: 0,
    explanation:
      'Step 1: grad = 2(5 − 3) = 4, w = 5 − 0.4 = 4.6. Step 2: grad = 3.2, w = 4.28. Step 3: grad = 2.56, w = 4.024 → 4.02. The step shrinks as w approaches 3.',
    steps: [
      { line: 6, vars: { w: '5.0', grad: '4.0', lr: '0.1' } },
      { line: 8, vars: { w: '4.6', hist: '[4.6]' } },
      { line: 8, vars: { w: '4.28', hist: '[4.6, 4.28]' } },
      { line: 8, vars: { w: '4.024', hist: '[4.6, 4.28, 4.02]' }, stdout: '[4.6, 4.28, 4.02]' },
    ],
  },
  {
    id: 'trace-ai-bce-loss',
    goal: 'ai-ml',
    title: 'Binary cross-entropy average',
    language: 'python',
    breakpointLine: 8,
    code: N(`
import math
p = [0.9, 0.2, 0.7]
y = [1, 0, 1]
losses = []
for pi, yi in zip(p, y):
    loss = -(yi * math.log(pi) + (1 - yi) * math.log(1 - pi))
    losses.append(round(loss, 2))
print(round(sum(losses) / len(losses), 3))
`),
    options: ['0.23', '0.68', '0.21', '0.34'],
    answerIndex: 0,
    explanation:
      'Each loss is −log p when y = 1 and −log(1 − p) when y = 0: 0.1054 → 0.11, 0.2231 → 0.22, 0.3567 → 0.36. Mean of the recorded losses = 0.69 / 3 = 0.23.',
    steps: [
      { line: 7, vars: { 'p, y': '(0.9, 1)', loss: '-ln(0.9) = 0.11', losses: '[0.11]' } },
      { line: 7, vars: { 'p, y': '(0.2, 0)', loss: '-ln(0.8) = 0.22', losses: '[0.11, 0.22]' } },
      { line: 7, vars: { 'p, y': '(0.7, 1)', loss: '-ln(0.7) = 0.36', losses: '[0.11, 0.22, 0.36]' } },
      { line: 8, vars: { mean: '0.69 / 3 = 0.23' }, stdout: '0.23' },
    ],
  },
];

const TRACE_BY_ID = new Map(TRACE_SEEDS.map((seed) => [seed.id, seed]));

export type ArenaGoalOrNull = ArenaGoal | null;

const GOALS: ArenaGoal[] = ['gate-cs', 'web-dev', 'ai-ml'];

/** Coerce a query/body goal to a canonical world id (never aliases). */
export function canonicalArenaGoal(value: unknown): ArenaGoal {
  return GOALS.includes(value as ArenaGoal) ? (value as ArenaGoal) : 'gate-cs';
}

/** Answer-free projection for GET /api/arena/traces (audit M2). */
export function publicTrace(seed: TraceSeed) {
  return {
    id: seed.id,
    goal: seed.goal,
    title: seed.title,
    language: seed.language,
    code: seed.code,
    breakpointLine: seed.breakpointLine,
    options: seed.options,
  };
}

export type ArenaRouteDeps = {
  store?: Store;
  optionalUser?: (req: Request) => Promise<StoredUser | null>;
};

export function registerArenaRoutes(app: Express, deps: ArenaRouteDeps = {}): void {
  app.get('/api/arena/traces', (req: Request, res: Response) => {
    const goal = canonicalArenaGoal(req.query.goal);
    const traces = TRACE_SEEDS
      .filter((seed) => seed.goal === goal)
      .sort((a, b) => a.id.localeCompare(b.id))
      .map(publicTrace);
    res.json({ goal, traces });
  });

  app.post('/api/arena/traces/:id/grade', async (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    const seed = TRACE_BY_ID.get(id);
    if (!seed) return res.status(404).json({ error: 'Trace not found' });
    const raw = req.body?.selectedIndex;
    if (raw === undefined || raw === null || raw === '') {
      return res.status(400).json({ error: 'Choose one of the four predicted outputs to commit.', code: 'SELECTION_REQUIRED' });
    }
    // Strict parse: arrays, booleans and objects must not coerce into an index.
    const selectedIndex = typeof raw === 'number'
      ? raw
      : (typeof raw === 'string' && /^\d{1,2}$/.test(raw.trim()) ? Number(raw.trim()) : NaN);
    if (!Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex >= seed.options.length) {
      return res.status(400).json({ error: 'Choose one of the four predicted outputs to commit.', code: 'SELECTION_INVALID' });
    }
    const correct = selectedIndex === seed.answerIndex;
    let economy: unknown = null;
    if (deps.store && deps.optionalUser) {
      const user = await deps.optionalUser(req).catch(() => null);
      if (user) {
        try {
          economy = await recordTraceRun(deps.store, user.id, {
            traceId: seed.id,
            ref: typeof req.body?.ref === 'string' ? req.body.ref : undefined,
            correct,
            attemptOrdinal: Number(req.body?.attemptOrdinal ?? req.body?.attempt ?? 1) || 1,
            elapsedMs: Number(req.body?.elapsedMs ?? req.body?.ms ?? 0) || 0,
            tzOffsetMinutes: resolveTzOffsetMinutes(req.body?.tzOffsetMinutes),
          });
        } catch (error) {
          console.error({ kind: 'trace_economy_failed', userId: user.id, error: String((error as Error)?.message || error).slice(0, 240) });
        }
      }
    }
    res.json({
      traceId: seed.id,
      correct,
      correctIndex: seed.answerIndex,
      explanation: seed.explanation,
      steps: seed.steps,
      ...(economy ? { economy } : {}),
    });
  });
}
