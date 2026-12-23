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
import { filterQuestions, isMsq, questionById, stripAnswers } from './questionBank.js';
import { recordBugAutopsy, resolveTzOffsetMinutes } from './economy.js';
import type {
  Store, StoredAgoraFlaw, StoredBlitz, StoredUser,
} from './store.js';

type AgoraDeps = {
  store: Store;
  requireUser: (req: Request, res: Response) => Promise<StoredUser | null>;
  /** Guest-open reads (Phase 2B Bug Autopsy): null when no credential is sent. */
  optionalUser?: (req: Request) => Promise<StoredUser | null>;
  param: (value: string | string[] | undefined) => string;
  now: () => string;
  /** Shared goal rule (item 3, wired by server.ts). */
  goalFor?: (user: StoredUser, explicit?: string) => string;
};

// ------------------------------------------------------------------ seeds

const BASE_SEED_FLAWS: Array<Omit<StoredAgoraFlaw, 'createdAt'>> = [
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

// --------------------------------------------- Bug Autopsy pack (Phase 2B)
// 10 realistic PR-diff cards per world: the original 9 seeds plus 7 deeper
// cards each, every card carrying 4 concise root-cause diagnoses and a
// runnable fixSpec (buggy code + a failing assertion) for the sandbox.
// Audit M2: GET /api/agora/flaws projects diagnoses to { id, label } only and
// never ships fixSpec before the attempt.

type SeedFlaw = Omit<StoredAgoraFlaw, 'createdAt'>;
const joinLines = (...lines: string[]) => lines.join('\n');

const EXTRA_SEED_FLAWS: SeedFlaw[] = [
  // ---------------------------------------------------------- GATE CS (7)
  {
    id: 'seed-flaw-gate-dangling-pointer', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'gate-cs', kind: 'seed', topicId: 'gate-cs-programming-and-data-structures-c-programming-types-expressions-pointers-memory', buggyLine: 4,
    title: 'The pointer that outlived its frame',
    lines: [
      'char *make_greeting(const char *name) {',
      '    char buf[64];',
      '    snprintf(buf, sizeof buf, "hi, %s", name);',
      '    return buf;',
      '}',
      '',
      'void greet(const char *name) {',
      '    char *g = make_greeting(name);',
      '    printf("%s\\n", g);',
      '}',
    ],
    explanation: 'Returning buf hands back the address of a stack frame that dies when make_greeting returns. The caller then reads garbage (or a crash) — a dangling pointer. Return a heap buffer with a clear owner, a static buffer when reentrancy is not needed, or write into a caller-provided buffer.',
    diagnoses: [
      { id: 'dangling', label: 'Returns the address of a local array whose lifetime ends with the function', correct: true, reason: 'buf lives on make_greeting\'s stack frame. The pointer is invalid the moment the function returns, so greet reads freed stack memory.' },
      { id: 'snprintf', label: 'snprintf does not NUL-terminate the buffer', correct: false, reason: 'snprintf always writes a trailing NUL when the size is greater than 0; termination is not the problem here.' },
      { id: 'sizeof', label: 'sizeof buf is evaluated in the caller, not the callee', correct: false, reason: 'sizeof buf is evaluated in make_greeting where buf is visible, giving 64 bytes as intended.' },
      { id: 'strlen', label: 'The name argument is read past its end', correct: false, reason: 'snprintf reads name as a C string with a bounded size; the failure is the returned address, not the read.' },
    ],
  },
  {
    id: 'seed-flaw-gate-semaphore-init', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'gate-cs', kind: 'seed', topicId: 'gate-cs-operating-systems-process-synchronisation-critical-sections-locks-semaphores', buggyLine: 2,
    title: 'The buffer that blocks on its first item',
    lines: [
      '# bounded buffer of capacity 2',
      'empty = Semaphore(0)          # BUG: no empty slots advertised',
      'full = Semaphore(0)',
      'mutex = Semaphore(1)',
      '',
      'def producer(item):',
      '    empty.wait()',
      '    mutex.wait()',
      '    buffer.append(item)',
      '    mutex.signal()',
      '    full.signal()',
      '',
      'def consumer():',
      '    full.wait()',
      '    mutex.wait()',
      '    item = buffer.pop()',
      '    mutex.signal()',
      '    empty.signal()',
      '    return item',
    ],
    explanation: 'empty counts the free slots, so it must start at the buffer capacity (2), not 0. With empty = 0 the producer blocks at its first wait() before any item exists, the consumer blocks on full, and the system deadlocks immediately.',
    diagnoses: [
      { id: 'init', label: 'empty is initialized to 0 instead of the buffer capacity', correct: true, reason: 'There are 2 free slots at start. Initializing empty to 0 makes every producer wait forever before placing its first item.' },
      { id: 'swap', label: 'empty and full are swapped', correct: false, reason: 'Producer waits on empty and consumer waits on full — that pairing is correct.' },
      { id: 'race', label: 'mutex is acquired after the semaphore wait, causing a race', correct: false, reason: 'Acquiring the counting semaphore before the mutex is the classic and correct order here.' },
      { id: 'pop', label: 'buffer.pop() is unsafe because it removes from the middle', correct: false, reason: 'pop() removes the last element, which is fine inside the mutex; the deadlock happens before pop is ever reached.' },
    ],
  },
  {
    id: 'seed-flaw-gate-sql-having', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'gate-cs', kind: 'seed', topicId: 'gate-cs-databases-database-foundations-er-model-relational-model-relational-algebra', buggyLine: 3,
    title: 'The aggregate in the wrong clause',
    lines: [
      'SELECT dept, AVG(salary) AS avg_salary',
      'FROM employees',
      'WHERE AVG(salary) > 60000',
      'GROUP BY dept',
      'ORDER BY dept;',
    ],
    explanation: 'WHERE runs before grouping, so it cannot see aggregates: AVG(salary) is not defined per row and the query is rejected. Filter groups after aggregation with HAVING AVG(salary) > 60000.',
    diagnoses: [
      { id: 'having', label: 'An aggregate filter belongs in HAVING, not WHERE', correct: true, reason: 'WHERE filters individual rows before GROUP BY; aggregate predicates are evaluated after grouping in HAVING.' },
      { id: 'group', label: 'GROUP BY dept is missing from the SELECT list', correct: false, reason: 'dept is already in the SELECT list and GROUP BY; that is valid.' },
      { id: 'order', label: 'ORDER BY must come before GROUP BY', correct: false, reason: 'SQL clause order is WHERE → GROUP BY → HAVING → ORDER BY; ORDER BY is already in the right place.' },
      { id: 'avg', label: 'AVG cannot be aliased in SQL', correct: false, reason: 'Aliasing an aggregate is allowed; the error is using the aggregate in WHERE.' },
    ],
    fixSpec: {
      language: 'sql',
      files: {
        'schema.sql': joinLines('CREATE TABLE employees (id INTEGER, dept TEXT, salary INTEGER);'),
        'seed.sql': joinLines(
          "INSERT INTO employees VALUES (1, 'eng', 80000), (2, 'eng', 70000), (3, 'hr', 50000), (4, 'hr', 40000);",
        ),
        'query.sql': joinLines(
          'SELECT dept, AVG(salary) AS avg_salary',
          'FROM employees',
          'WHERE AVG(salary) > 60000',
          'GROUP BY dept',
          'ORDER BY dept;',
        ),
      },
      testCode: JSON.stringify([{ name: 'departments above 60000 average', sql: 'SELECT dept, AVG(salary) AS avg_salary FROM employees GROUP BY dept HAVING AVG(salary) > 60000 ORDER BY dept;' }]),
    },
  },
  {
    id: 'seed-flaw-gate-lock-order', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'gate-cs', kind: 'seed', topicId: 'gate-cs-operating-systems-deadlocks-conditions-resource-graphs-bankers-algorithm-recovery', buggyLine: 10,
    title: 'Two transfers, opposite lock orders',
    lines: [
      'def transfer(a, b, amount):',
      '    with accounts[a].lock:',
      '        with accounts[b].lock:',
      '            accounts[a].balance -= amount',
      '            accounts[b].balance += amount',
      '',
      'def reverse_transfer(a, b, amount):',
      '    # logically a transfer b -> a, but locks taken in the other order',
      '    with accounts[b].lock:',
      '        with accounts[a].lock:',
      '            accounts[b].balance -= amount',
      '            accounts[a].balance += amount',
    ],
    explanation: 'transfer(1, 2) holds accounts[1] and waits for accounts[2], while reverse_transfer(1, 2) holds accounts[2] and waits for accounts[1]. Hold-and-wait plus circular wait is a deadlock. Acquire locks in one global order (for example ascending account id) in both functions.',
    diagnoses: [
      { id: 'order', label: 'The same two locks are acquired in opposite order on two paths', correct: true, reason: 'Thread A holds lock 1 and waits for lock 2; thread B holds lock 2 and waits for lock 1 — a circular wait.' },
      { id: 'with', label: 'Python context managers do not release locks on exit', correct: false, reason: 'with calls __exit__ even on exceptions and releases the lock; release is not the problem.' },
      { id: 'validate', label: 'amount is not validated before locking', correct: false, reason: 'Negative amounts would be a logic issue, but the deadlock happens with positive amounts.' },
      { id: 'semaphore', label: 'Each account should use a counting semaphore instead of a lock', correct: false, reason: 'The exclusive lock is the right primitive; the bug is the acquisition order.' },
    ],
  },
  {
    id: 'seed-flaw-gate-knapsack-direction', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'gate-cs', kind: 'seed', topicId: 'gate-cs-algorithms-dynamic-programming-states-transitions-classic-patterns', buggyLine: 4,
    title: 'The knapsack that takes the same item twice',
    lines: [
      'def knapsack(wt, val, W):',
      '    dp = [0] * (W + 1)',
      '    for i in range(len(wt)):',
      '        for w in range(wt[i], W + 1):       # BUG: ascending capacity',
      '            dp[w] = max(dp[w], dp[w - wt[i]] + val[i])',
      '    return dp[W]',
      '',
      'print(knapsack([2], [3], 4))  # expects 3, prints 6',
    ],
    explanation: 'Iterating w upward reads dp[w - wt[i]] from the row already updated for item i, so one item is reused without limit (this becomes unbounded knapsack). Iterate w downward from W to wt[i] so each item is used at most once: with wt=[2], val=[3], W=4 the answer is 3, not 6.',
    diagnoses: [
      { id: 'asc', label: 'The ascending capacity loop reuses the current item more than once', correct: true, reason: 'dp[w - wt[i]] was already updated with item i earlier in the same ascending pass, so item i is counted repeatedly.' },
      { id: 'len', label: 'dp should have length W instead of W + 1', correct: false, reason: 'Indices run 0..W, so W + 1 slots are required; changing the length would cause index errors.' },
      { id: 'max', label: 'max should be replaced by min to minimize weight', correct: false, reason: 'We maximize value; min would compute something else entirely.' },
      { id: 'outer', label: 'The outer loop must iterate over capacities, not items', correct: false, reason: 'Loop order matters less than capacity direction; the classic order is items outside, capacities descending.' },
    ],
    fixSpec: {
      language: 'python',
      files: {
        'solution.py': joinLines(
          'def knapsack(wt, val, W):',
          '    dp = [0] * (W + 1)',
          '    for i in range(len(wt)):',
          '        for w in range(wt[i], W + 1):       # BUG: ascending capacity',
          '            dp[w] = max(dp[w], dp[w - wt[i]] + val[i])',
          '    return dp[W]',
        ),
      },
      testCode: joinLines(
        'def _single_item():',
        '    assert knapsack([2], [3], 4) == 3, "one item must be taken at most once"',
        'test("0/1 item is not reused", _single_item)',
        'def _two_items():',
        '    assert knapsack([2, 3], [3, 4], 5) == 7',
        'test("combines two distinct items", _two_items)',
      ),
    },
  },
  {
    id: 'seed-flaw-gate-lru-refresh', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'gate-cs', kind: 'seed', topicId: 'gate-cs-operating-systems-memory-management-paging-virtual-memory-page-replacement', buggyLine: 5,
    title: 'The LRU cache that behaves like FIFO',
    lines: [
      'def lru_faults(pages, cap):',
      '    cache = {}',
      '    faults = 0',
      '    for p in pages:',
      '        if p in cache:',
      '            continue                      # BUG: hit never refreshes recency',
      '        faults += 1',
      '        if len(cache) == cap:',
      '            cache.pop(next(iter(cache)))',
      '        cache[p] = p',
      '    return faults',
      '',
      'print(lru_faults([1, 2, 1, 3, 1], 2))  # LRU = 3; with the bug = 4',
    ],
    explanation: 'On a hit, LRU must move the page to the most-recent end (delete and re-insert in insertion-ordered dicts, or use OrderedDict.move_to_end). Without that refresh, eviction removes the oldest inserted page, which is FIFO: [1, 2, 1, 3, 1] with 2 frames gives 4 faults instead of 3.',
    diagnoses: [
      { id: 'hit', label: 'A cache hit does not mark the page as most recently used', correct: true, reason: 'The hit branch only continues; the page keeps its old insertion position, so eviction follows insertion order (FIFO).' },
      { id: 'evict', label: 'next(iter(cache)) evicts the newest page', correct: false, reason: 'Python dicts preserve insertion order, so iter() yields the OLDEST inserted key first.' },
      { id: 'cap', label: 'The capacity check should be len(cache) > cap', correct: false, reason: 'Evicting when the cache is full (== cap) before inserting keeps the size at cap; > would allow one over.' },
      { id: 'faults', label: 'Faults should also be counted on hits', correct: false, reason: 'A hit by definition is not a page fault.' },
    ],
    fixSpec: {
      language: 'python',
      files: {
        'solution.py': joinLines(
          'def lru_faults(pages, cap):',
          '    cache = {}',
          '    faults = 0',
          '    for p in pages:',
          '        if p in cache:',
          '            continue                      # BUG: hit never refreshes recency',
          '        faults += 1',
          '        if len(cache) == cap:',
          '            cache.pop(next(iter(cache)))',
          '        cache[p] = p',
          '    return faults',
        ),
      },
      testCode: joinLines(
        'def _lru():',
        '    assert lru_faults([1, 2, 1, 3, 1], 2) == 3, "a hit should refresh recency"',
        'test("LRU refreshes on hit", _lru)',
        'def _fifo_diff():',
        '    assert lru_faults([1, 2, 3, 1], 2) == 4',
        'test("LRU baseline", _fifo_diff)',
      ),
    },
  },
  {
    id: 'seed-flaw-gate-subnet-hosts', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'gate-cs', kind: 'seed', topicId: 'gate-cs-computer-networks-ip-addressing-subnetting-routing', buggyLine: 3,
    title: 'The /26 that has 64 hosts',
    lines: [
      'def usable_hosts(prefix):',
      '    host_bits = 32 - prefix',
      '    return 2 ** host_bits          # BUG: counts network + broadcast',
      '',
      'print(usable_hosts(26))  # /26 must give 62 usable hosts',
    ],
    explanation: 'A /26 has 32 - 26 = 6 host bits, so 2^6 = 64 addresses. Two of them are reserved: the network address (all host bits 0) and the broadcast address (all host bits 1). Usable hosts = 64 - 2 = 62.',
    diagnoses: [
      { id: 'minus2', label: 'The formula must subtract 2 for network and broadcast addresses', correct: true, reason: '2^host_bits counts every address in the block; reserving the all-zeros network and all-ones broadcast leaves 2^host_bits - 2 usable hosts.' },
      { id: 'bits', label: 'host_bits should be 32 - prefix + 1', correct: false, reason: 'Adding a bit doubles the block; a /26 exactly reserves 6 host bits.' },
      { id: 'exp', label: 'The exponent should be the prefix length, not host_bits', correct: false, reason: 'The number of addresses depends on host bits (32 - prefix), not the prefix itself.' },
      { id: 'invalid', label: 'Prefixes longer than 30 have no usable hosts', correct: false, reason: '/30 (2 usable) and /31 and /32 point-to-point conventions exist; /26 certainly has usable hosts.' },
    ],
    fixSpec: {
      language: 'python',
      files: {
        'solution.py': joinLines(
          'def usable_hosts(prefix):',
          '    host_bits = 32 - prefix',
          '    return 2 ** host_bits          # BUG: counts network + broadcast',
        ),
      },
      testCode: joinLines(
        'def _p26():',
        '    assert usable_hosts(26) == 62, "/26 has 62 usable hosts"',
        'test("/26 usable hosts", _p26)',
        'def _p24():',
        '    assert usable_hosts(24) == 254',
        'test("/24 usable hosts", _p24)',
      ),
    },
  },

  // ---------------------------------------------------------- WEB DEV (7)
  {
    id: 'seed-flaw-web-sse-timer-leak', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'web-dev', kind: 'seed', topicId: 'web-dev-backend-with-node-js-realtime-and-background-jobs', buggyLine: 6,
    title: 'The SSE stream that keeps ticking',
    lines: [
      'const active = new Set();',
      '',
      'function attachStream(client, res) {',
      '  active.add(client.id);',
      '  res.writeHead(200, { "content-type": "text/event-stream" });',
      '  setInterval(() => res.write("event: tick\\n\\n"), 5000);  // BUG: handle discarded',
      '  res.on("close", () => active.delete(client.id));',
      '}',
    ],
    explanation: 'The close handler frees the Set entry but the interval handle is thrown away, so the timer keeps firing after the client disconnects — writing to a dead response and retaining the socket closure in memory. Store the handle (const timer = setInterval(...)) and clearInterval(timer) in the close handler.',
    diagnoses: [
      { id: 'timer', label: 'The interval handle is never stored or cleared when the stream closes', correct: true, reason: 'setInterval returns a handle that must be passed to clearInterval on close; discarding it makes cancellation impossible.' },
      { id: 'head', label: 'writeHead must be called after res.on("close") is registered', correct: false, reason: 'Listener registration order does not leak timers; writeHead first is fine.' },
      { id: 'set', label: 'A Set is not concurrency-safe across connections', correct: false, reason: 'Node runs one JS thread; Set add/delete are safe. The leak is the uncancelled timer.' },
      { id: 'flush', label: 'SSE requires res.flushHeaders() before the first event', correct: false, reason: 'flushHeaders helps latency, but it is not the cause of the permanent timer leak.' },
    ],
  },
  {
    id: 'seed-flaw-web-join-fanout', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'web-dev', kind: 'seed', topicId: 'web-dev-data-and-persistence-sql-querying-in-depth-joins-ctes-and-window-functions', buggyLine: 4,
    title: 'The revenue report that counts refunds',
    lines: [
      'SELECT u.name, SUM(o.amount) AS total',
      'FROM users u',
      'JOIN orders o ON o.user_id = u.id',
      'LEFT JOIN refunds r ON r.order_id = o.id',
      'GROUP BY u.name',
      'ORDER BY u.name;',
    ],
    explanation: 'Each order fans out once per matching refund row, so SUM(o.amount) adds the same order multiple times (order 1 has two refunds → 1000 counted twice). Pre-aggregate refunds per order in a CTE, or drop the join when the report only needs order totals.',
    diagnoses: [
      { id: 'fan', label: 'Joining the many-side refunds table multiplies order rows before SUM', correct: true, reason: 'The join emits one row per (order, refund) pair, so SUM over o.amount counts each order as many times as it has refunds.' },
      { id: 'distinct', label: 'SUM should be SUM(DISTINCT o.amount)', correct: false, reason: 'That would also drop two genuinely equal order amounts from different orders — wrong fix for the wrong grain.' },
      { id: 'inner', label: 'LEFT JOIN is the problem; INNER JOIN would fix it', correct: false, reason: 'Switching join type still fans out each order across its refunds; the many-side join itself is the issue.' },
      { id: 'grain', label: 'GROUP BY must include o.id', correct: false, reason: 'Grouping by order id would produce one row per order instead of one total per user.' },
    ],
    fixSpec: {
      language: 'sql',
      files: {
        'schema.sql': joinLines(
          'CREATE TABLE users (id INTEGER, name TEXT);',
          'CREATE TABLE orders (id INTEGER, user_id INTEGER, amount INTEGER);',
          'CREATE TABLE refunds (id INTEGER, order_id INTEGER, amount INTEGER);',
        ),
        'seed.sql': joinLines(
          "INSERT INTO users VALUES (1, 'Asha'), (2, 'Dev'), (3, 'Meera');",
          'INSERT INTO orders VALUES (1, 1, 1000), (2, 1, 200), (3, 2, 800), (4, 3, 500);',
          'INSERT INTO refunds VALUES (1, 1, 100), (2, 1, 50), (3, 2, 20);',
        ),
        'query.sql': joinLines(
          'SELECT u.name, SUM(o.amount) AS total',
          'FROM users u',
          'JOIN orders o ON o.user_id = u.id',
          'LEFT JOIN refunds r ON r.order_id = o.id',
          'GROUP BY u.name',
          'ORDER BY u.name;',
        ),
      },
      testCode: JSON.stringify([{ name: 'revenue per user without fan-out', sql: 'SELECT u.name, SUM(o.amount) AS total FROM users u JOIN orders o ON o.user_id = u.id GROUP BY u.name ORDER BY u.name;' }]),
    },
  },
  {
    id: 'seed-flaw-web-jwt-unverified', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'web-dev', kind: 'seed', topicId: 'web-dev-backend-with-node-js-authentication-and-authorization', buggyLine: 5,
    title: 'The session token that trusts anyone',
    lines: [
      'function verifyToken(token, secret) {',
      '  const [payload, signature] = token.split("|");',
      '  if (!payload || !signature) return null;',
      '  // BUG: decodes the payload but never compares the signature',
      '  return JSON.parse(payload);',
      '}',
      '',
      'function sign(payload, secret) {',
      '  return "sig:" + secret + ":" + payload;',
      '}',
    ],
    explanation: 'Decoding the payload is not verification. Anyone can edit the payload and keep any signature string. Recompute the signature with the server key and compare (in constant time for real HMACs); reject when it differs.',
    diagnoses: [
      { id: 'nocheck', label: 'The signature is never recomputed and compared with the server key', correct: true, reason: 'The function parses payload and returns it without checking signature against sign(payload, secret).' },
      { id: 'parse', label: 'JSON.parse cannot parse the payload format', correct: false, reason: 'The payload is plain JSON here and parses fine; accepting forged payloads is the bug.' },
      { id: 'split', label: 'split("|") should be split(".") because JWTs use dots', correct: false, reason: 'The separator is part of this toy format; real JWTs use dots, but the missing signature check is the flaw in both.' },
      { id: 'deny', label: 'Tokens must also be checked against a deny-list on every verify', correct: false, reason: 'Revocation is a separate concern; even revoked tokens should first fail signature verification.' },
    ],
    fixSpec: {
      language: 'javascript',
      files: {
        'solution.js': joinLines(
          'function sign(payload, secret) {',
          '  return "sig:" + secret + ":" + payload;',
          '}',
          'function verifyToken(token, secret) {',
          '  const [payload, signature] = token.split("|");',
          '  if (!payload || !signature) return null;',
          '  // BUG: decodes the payload but never compares the signature',
          '  return JSON.parse(payload);',
          '}',
        ),
      },
      testCode: joinLines(
        'test("rejects a forged signature", () => {',
        '  const forged = JSON.stringify({ sub: "admin" }) + "|" + "sig:wrong:payload";',
        '  assertEqual(verifyToken(forged, "s3cret"), null);',
        '});',
        'test("accepts a correctly signed token", () => {',
        '  const payload = JSON.stringify({ sub: "1" });',
        '  assertEqual(verifyToken(payload + "|" + sign(payload, "s3cret"), "s3cret").sub, "1");',
        '});',
      ),
    },
  },
  {
    id: 'seed-flaw-web-effect-deps', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'web-dev', kind: 'seed', topicId: 'web-dev-react-ecosystem-hooks-in-depth-rules-custom-hooks-and-pitfalls', buggyLine: 8,
    title: 'The search box that never searches again',
    lines: [
      'useEffect(() => {',
      '  const controller = new AbortController();',
      '  fetch("/api/search?q=" + encodeURIComponent(query), { signal: controller.signal })',
      '    .then((r) => r.json())',
      '    .then(setResults);',
      '  return () => controller.abort();',
      '  // eslint-disable-next-line react-hooks/exhaustive-deps',
      '}, []);  // BUG: query is missing from the dependency array',
    ],
    explanation: 'With [] the effect runs once on mount, so it always searches the initial query and never re-fetches when query changes. Add query to the dependency array; the cleanup then aborts the previous request before starting the next.',
    diagnoses: [
      { id: 'deps', label: 'The empty dependency array freezes the initial query', correct: true, reason: 'The effect captures the query from the first render and never re-runs when query state changes.' },
      { id: 'abort', label: 'AbortController must be created outside the effect', correct: false, reason: 'One controller per effect run is correct; cleanup aborts only that run\'s request.' },
      { id: 'fetch', label: 'fetch does not support AbortController signals', correct: false, reason: 'fetch has supported signal natively for years; aborting stale requests works as written.' },
      { id: 'await', label: 'setResults should be awaited', correct: false, reason: 'State setters are synchronous fire-and-forget; awaiting them changes nothing.' },
    ],
  },
  {
    id: 'seed-flaw-web-lock-owner', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'web-dev', kind: 'seed', topicId: 'web-dev-data-and-persistence-redis-in-depth-data-structures-eviction-and-cache-stampedes', buggyLine: 9,
    title: 'The lock that deletes someone else\'s work',
    lines: [
      '// PR diff: cache-stampede lock on Redis',
      'async function acquire(redis, key, token) {',
      '  const ok = await redis.set(key, token, "NX", "PX", 5000);',
      '  return ok === "OK";',
      '}',
      '',
      'async function release(redis, key) {',
      '  // BUG: unconditional delete — no owner check',
      '  await redis.del(key);',
      '}',
    ],
    explanation: 'If worker A stalls past the 5s TTL, worker B acquires the lock. When A finishes, release() deletes B\'s lock and a third worker enters the critical section. Store a random token as the value and release with a compare-and-delete (Lua script or WATCH/MULTI that checks the value still equals the token).',
    diagnoses: [
      { id: 'owner', label: 'The lock is deleted without checking that the caller still owns it', correct: true, reason: 'del removes whatever value is there; after TTL expiry a different worker owns the key and its lock is destroyed.' },
      { id: 'nx', label: 'The NX flag allows overwriting an existing lock', correct: false, reason: 'NX means set only if the key does not exist — it correctly refuses to overwrite a held lock.' },
      { id: 'ttl', label: 'PX 5000 is seconds, so the lock lasts too long', correct: false, reason: 'PX is milliseconds (PEXPIRE); 5000 ms is the intended 5-second TTL.' },
      { id: 'expire', label: 'del should be replaced with expire so other holders stay safe', correct: false, reason: 'Expiring someone else\'s lock shortens their lease just as badly; ownership check is the fix.' },
    ],
  },
  {
    id: 'seed-flaw-web-not-in-null', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'web-dev', kind: 'seed', topicId: 'web-dev-data-and-persistence-sql-querying-in-depth-joins-ctes-and-window-functions', buggyLine: 3,
    title: 'The clean list that came back empty',
    lines: [
      'SELECT u.name',
      'FROM users u',
      'WHERE u.id NOT IN (SELECT user_id FROM bans)',
      'ORDER BY u.name;',
    ],
    explanation: 'bans.user_id contains a NULL row (an unassigned ban). For every user, NOT IN evaluates id <> 2 AND id <> NULL; the second comparison is UNKNOWN, so nothing passes and the list is empty. Use NOT EXISTS (or filter NULLs inside the subquery).',
    diagnoses: [
      { id: 'null', label: 'A NULL in the NOT IN subquery makes every comparison UNKNOWN', correct: true, reason: 'NOT IN is negation of OR-equality: with a NULL member the predicate is never TRUE, even for ids that do not match any ban.' },
      { id: 'order', label: 'ORDER BY name hides rows with NULL names', correct: false, reason: 'The users have non-NULL names; ORDER BY does not filter rows.' },
      { id: 'types', label: 'NOT IN only works when the subquery returns integers', correct: false, reason: 'The subquery returns integers (and one NULL); types are not the issue.' },
      { id: 'distinct', label: 'The subquery must use SELECT DISTINCT user_id', correct: false, reason: 'Duplicates do not matter for IN/NOT IN; the NULL is the culprit.' },
    ],
    fixSpec: {
      language: 'sql',
      files: {
        'schema.sql': joinLines('CREATE TABLE users (id INTEGER, name TEXT);', 'CREATE TABLE bans (user_id INTEGER);'),
        'seed.sql': joinLines(
          "INSERT INTO users VALUES (1, 'Ada'), (2, 'Lin'), (3, 'Sam');",
          'INSERT INTO bans VALUES (2), (NULL);',
        ),
        'query.sql': joinLines(
          'SELECT u.name',
          'FROM users u',
          'WHERE u.id NOT IN (SELECT user_id FROM bans)',
          'ORDER BY u.name;',
        ),
      },
      testCode: JSON.stringify([{ name: 'users without a ban row', sql: 'SELECT u.name FROM users u WHERE NOT EXISTS (SELECT 1 FROM bans b WHERE b.user_id = u.id) ORDER BY u.name;' }]),
    },
  },
  {
    id: 'seed-flaw-web-double-charge', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'web-dev', kind: 'seed', topicId: 'web-dev-backend-with-node-js-webhooks-and-event-delivery', buggyLine: 5,
    title: 'The checkout that charges twice',
    lines: [
      'async function checkout(orderId, db, chargeCard) {',
      '  const order = await db.getOrder(orderId);',
      '  if (order.paid) return order;          // check',
      '  await chargeCard(order.total);          // act',
      '  await db.markPaid(orderId);             // BUG: two requests both pass the check',
      '  return { ...order, paid: true };',
      '}',
    ],
    explanation: 'Check-then-act is not atomic across async awaits: two concurrent requests both read paid=false and both call chargeCard. Claim the order atomically first (UPDATE orders SET paid = true WHERE id = $1 AND paid = false RETURNING id, or a unique idempotency key on the charge) and charge only the request that won the claim.',
    diagnoses: [
      { id: 'race', label: 'Check-then-act is not atomic, so concurrent requests both pass the check', correct: true, reason: 'Between getOrder and markPaid another request can read the stale paid=false and charge the same order.' },
      { id: 'await', label: 'chargeCard must be called twice with retries', correct: false, reason: 'Retrying a successful charge duplicates money movement; idempotency keys make retries safe, but the bug here is concurrency.' },
      { id: 'mark', label: 'markPaid should run before getOrder', correct: false, reason: 'Marking paid first would charge nothing when the order was already paid; the problem is the non-atomic check.' },
      { id: 'string', label: 'order.total is a string, so chargeCard fails', correct: false, reason: 'Amount formatting is not the cause; the double charge comes from the race window.' },
    ],
  },

  // ----------------------------------------------------------- AI / ML (7)
  {
    id: 'seed-flaw-ai-timeseries-shuffle', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'ai-ml', kind: 'seed', topicId: 'ai-ml-classical-machine-learning-cross-validation-and-model-selection', buggyLine: 2,
    title: 'The shuffled time series',
    lines: [
      'def split(rows, test_frac=0.2):',
      '    random.shuffle(rows)                 # BUG: mixes future into train',
      '    cut = int(len(rows) * (1 - test_frac))',
      '    return rows[:cut], rows[cut:]',
    ],
    explanation: 'Shuffling time-ordered rows puts later observations into the training set and earlier ones into the test set, so the model trains on the future and the score is optimistic. Split chronologically: train on the earliest rows, test on the latest.',
    diagnoses: [
      { id: 'leak', label: 'A random shuffle on time-ordered data leaks future information into training', correct: true, reason: 'After shuffling, the training slice contains rows that occur after test rows, breaking the causal train→predict assumption.' },
      { id: 'frac', label: 'test_frac should be 0.5 for time series', correct: false, reason: 'The split ratio is a design choice; any random shuffle leaks regardless of fraction.' },
      { id: 'sort', label: 'Rows must be sorted by target value before splitting', correct: false, reason: 'Sorting by target is itself leakage; the order should be time.' },
      { id: 'mutate', label: 'random.shuffle mutates the list in place, which corrupts the labels', correct: false, reason: 'In-place shuffling permutes rows as whole units; labels stay attached. The issue is temporal leakage.' },
    ],
  },
  {
    id: 'seed-flaw-ai-crossentropy-targets', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'ai-ml', kind: 'seed', topicId: 'ai-ml-deep-learning-neural-network-fundamentals', buggyLine: 2,
    title: 'The one-hot labels that break the loss',
    lines: [
      'logits = model(x)',
      'loss = criterion(logits, y_one_hot.float())   # BUG: CrossEntropyLoss wants class indices',
      'loss.backward()',
      'optimizer.step()',
      'optimizer.zero_grad()',
    ],
    explanation: 'torch.nn.CrossEntropyLoss expects a LongTensor of class indices (shape [batch]) because it applies LogSoftmax + NLL. Passing one-hot float targets fails with a dtype/shape error; either keep integer labels or use a soft-target KL-divergence loss.',
    diagnoses: [
      { id: 'targets', label: 'CrossEntropyLoss expects integer class indices, not one-hot floats', correct: true, reason: 'The class target must be a LongTensor of indices; CrossEntropyLoss itself adds the log-softmax.' },
      { id: 'mse', label: 'The criterion should be MSELoss for classification', correct: false, reason: 'MSE on classification saturates gradients and is not standard; the fix is target format, not a new loss.' },
      { id: 'softmax', label: 'logits must be passed through softmax before CrossEntropyLoss', correct: false, reason: 'CrossEntropyLoss applies LogSoftmax internally; applying softmax first double-normalizes.' },
      { id: 'transpose', label: 'y_one_hot should be transposed', correct: false, reason: 'Transposing keeps it float; the issue is dtype/one-hot encoding rather than axis order.' },
    ],
  },
  {
    id: 'seed-flaw-ai-rag-embedder-mismatch', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'ai-ml', kind: 'seed', topicId: 'ai-ml-generative-ai-applications-embeddings-and-semantic-search', buggyLine: 3,
    title: 'The query in another embedding space',
    lines: [
      '// PR diff: semantic search pipeline',
      'doc_index = embedDocuments(docs, { model: "text-embedding-3-small" })',
      'query_vec = embedQuery(query, { model: "text-embedding-ada-002" })   // BUG: different model',
      'hits = topKByCosine(query_vec, doc_index)',
      'return hits',
    ],
    explanation: 'Vectors from different embedding models live in different, incompatible spaces: dot products and cosine similarities between them are meaningless, so retrieval returns noise. Embed queries and documents with the same model (and re-index if you change it).',
    diagnoses: [
      { id: 'model', label: 'Query and documents are embedded with different models', correct: true, reason: 'Cosine similarity assumes both vectors share one coordinate system; different models break that assumption.' },
      { id: 'sort', label: 'topKByCosine should sort ascending', correct: false, reason: 'Similarity is higher-is-better; ascending would return the least relevant chunks.' },
      { id: 'batch', label: 'Documents must be embedded one at a time, never in a batch', correct: false, reason: 'Batching is recommended; batched and single embeddings from the same model are directly comparable.' },
      { id: 'prompt', label: 'The query needs a longer prompt before embedding', correct: false, reason: 'Query prefixes help some models, but no prompt fixes comparing across two different model spaces.' },
    ],
  },
  {
    id: 'seed-flaw-ai-cosine-zero-vector', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'ai-ml', kind: 'seed', topicId: 'ai-ml-generative-ai-applications-embeddings-and-semantic-search', buggyLine: 7,
    title: 'The zero vector that poisons ranking',
    lines: [
      'import math',
      '',
      'def cosine(a, b):',
      '    dot = sum(x * y for x, y in zip(a, b))',
      '    na = math.sqrt(sum(x * x for x in a))',
      '    nb = math.sqrt(sum(y * y for y in b))',
      '    return dot / (na * nb)          # BUG: zero denominator',
      '',
      'print(cosine([0, 0], [1, 2]))  # expects 0.0',
    ],
    explanation: 'A missing or padded document can embed as the zero vector. Then na * nb is 0 and the division raises ZeroDivisionError (in NumPy: 0/0 = NaN), poisoning the whole ranking/aggregation. Define similarity with zero vectors as 0 and return early when either norm is 0.',
    diagnoses: [
      { id: 'zero', label: 'A zero vector makes the denominator 0', correct: true, reason: 'na and nb are both 0 when either vector is all zeros; dividing dot by 0 raises or produces NaN.' },
      { id: 'sqrt', label: 'math.sqrt returns None for 0', correct: false, reason: 'math.sqrt(0) is 0.0; the failure is the division by the product of norms.' },
      { id: 'abs', label: 'The dot product must use absolute values', correct: false, reason: 'Cosine is signed; absolute values would change the similarity definition.' },
      { id: 'zip', label: 'zip silently returns NaN when the vectors differ in length', correct: false, reason: 'zip truncates to the shorter length and does not return NaN; the crash is from the zero denominator.' },
    ],
    fixSpec: {
      language: 'python',
      files: {
        'solution.py': joinLines(
          'import math',
          '',
          'def cosine(a, b):',
          '    dot = sum(x * y for x, y in zip(a, b))',
          '    na = math.sqrt(sum(x * x for x in a))',
          '    nb = math.sqrt(sum(y * y for y in b))',
          '    return dot / (na * nb)          # BUG: zero denominator',
        ),
      },
      testCode: joinLines(
        'def _zero():',
        '    assert cosine([0, 0], [1, 2]) == 0.0, "a zero vector has similarity 0"',
        'test("zero vector is safe", _zero)',
        'def _same():',
        '    assert round(cosine([1, 0], [2, 0]), 6) == 1.0',
        'test("parallel vectors have similarity 1", _same)',
      ),
    },
  },
  {
    id: 'seed-flaw-ai-batch-accuracy-mean', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'ai-ml', kind: 'seed', topicId: 'ai-ml-deep-learning-model-evaluation-metrics', buggyLine: 3,
    title: 'The accuracy skewed by the last batch',
    lines: [
      'def epoch_accuracy(batch_accs, batch_sizes):',
      '    # batch_accs[i] in [0, 1], batch_sizes[i] = examples in batch i',
      '    return sum(batch_accs) / len(batch_accs)   # BUG: ignores batch sizes',
      '',
      'print(epoch_accuracy([1.0, 0.0], [99, 1]))  # true accuracy = 0.99',
    ],
    explanation: 'Averaging batch accuracies equally lets a 1-example tail batch count as much as a 99-example batch. The true accuracy is the example-weighted mean: sum(acc * size) / sum(size) = 0.99, not 0.5.',
    diagnoses: [
      { id: 'weight', label: 'Equal-weighted batch means ignore different batch sizes', correct: true, reason: 'The mean of (1.0, 0.0) is 0.5, but 99 of 100 examples were classified correctly — the tiny last batch is overweighted.' },
      { id: 'scale', label: 'Accuracy should be multiplied by 100', correct: false, reason: 'Scale changes presentation, not the 0.5 vs 0.99 discrepancy.' },
      { id: 'drop', label: 'The final partial batch should be dropped from evaluation', correct: false, reason: 'Dropping data biases the metric and still ignores size weighting for uneven batches.' },
      { id: 'len', label: 'len(batch_accs) is always the dataset size', correct: false, reason: 'len(batch_accs) is the number of batches, not examples; with 99 and 1 examples that is 2 vs 100.' },
    ],
    fixSpec: {
      language: 'python',
      files: {
        'solution.py': joinLines(
          'def epoch_accuracy(batch_accs, batch_sizes):',
          '    return sum(batch_accs) / len(batch_accs)   # BUG: ignores batch sizes',
        ),
      },
      testCode: joinLines(
        'def _weighted():',
        '    assert round(epoch_accuracy([1.0, 0.0], [99, 1]), 4) == 0.99, "weight by examples"',
        'test("accuracy is example-weighted", _weighted)',
        'def _even():',
        '    assert round(epoch_accuracy([0.5, 0.5], [10, 10]), 4) == 0.5',
        'test("even batches unchanged", _even)',
      ),
    },
  },
  {
    id: 'seed-flaw-ai-clip-after-step', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'ai-ml', kind: 'seed', topicId: 'ai-ml-deep-learning-optimization-and-training', buggyLine: 3,
    title: 'The gradient clip that runs too late',
    lines: [
      'loss.backward()',
      'optimizer.step()',
      'torch.nn.utils.clip_grad_norm_(params, 1.0)   # BUG: after step()',
      'optimizer.zero_grad()',
    ],
    explanation: 'optimizer.step() has already applied the exploding gradients to the weights before clip_grad_norm_ runs; clipping afterwards only squashes gradients that are immediately zeroed. Call clip after backward() and before step().',
    diagnoses: [
      { id: 'order', label: 'Gradients are clipped after the optimizer already updated the weights', correct: true, reason: 'step() consumes .grad; clipping later cannot undo the oversized update.' },
      { id: 'loss', label: 'clip_grad_norm_ needs the loss tensor instead of the parameters', correct: false, reason: 'clip_grad_norm_ takes an iterable of parameters/tensors and reads their .grad fields.' },
      { id: 'zero', label: 'zero_grad must come before backward', correct: false, reason: 'Zeroing before backward is harmless but the correct order is typically zero → backward → clip → step; the flaw is clip after step.' },
      { id: 'lr', label: 'Clipping should be applied to the learning rate instead', correct: false, reason: 'Gradient clipping bounds gradient norm; changing the learning rate is a different control.' },
    ],
  },
  {
    id: 'seed-flaw-ai-log-zero-nll', authorId: 'eduswarm-seed', authorName: 'EduSwarm',
    goal: 'ai-ml', kind: 'seed', topicId: 'ai-ml-deep-learning-loss-functions-and-numerical-stability', buggyLine: 6,
    title: 'The log(0) that kills the loss',
    lines: [
      'import math',
      '',
      'def nll(probs, labels):',
      '    total = 0.0',
      '    for p, y in zip(probs, labels):',
      '        total -= math.log(p if y else 1 - p)   # BUG: p == 0 or 1 → log(0)',
      '    return total / len(probs)',
      '',
      'print(nll([1.0, 0.0], [1, 1]))',
    ],
    explanation: 'After softmax underflow (or a confident wrong prediction), a probability can be exactly 0. math.log(0) raises ValueError in Python and yields −inf/NaN in float tensors. Clamp probabilities to [eps, 1 − eps] (e.g. 1e-12) or compute the loss from logits with log-softmax.',
    diagnoses: [
      { id: 'clamp', label: 'log() of zero has no finite value; probabilities need an epsilon clamp', correct: true, reason: 'math.log(0.0) raises ValueError; clamping p to at least 1e-12 keeps the penalty large but finite.' },
      { id: 'deg', label: 'math.log expects its argument in degrees', correct: false, reason: 'math.log is natural log over positive reals; it has nothing to do with degrees.' },
      { id: 'labels', label: 'labels must be probabilities rather than 0/1 integers', correct: false, reason: 'Binary labels of 0/1 are the standard inputs; the failure is the zero probability.' },
      { id: 'total', label: 'total should start at 1.0 to avoid zero', correct: false, reason: 'Starting the sum at 1 adds a constant bias to every loss without preventing log(0).' },
    ],
    fixSpec: {
      language: 'python',
      files: {
        'solution.py': joinLines(
          'import math',
          '',
          'def nll(probs, labels):',
          '    total = 0.0',
          '    for p, y in zip(probs, labels):',
          '        total -= math.log(p if y else 1 - p)   # BUG: p == 0 or 1 → log(0)',
          '    return total / len(probs)',
        ),
      },
      testCode: joinLines(
        'def _zero_prob():',
        '    value = nll([1.0, 0.0], [1, 1])',
        '    assert value == value and value > 10, "a confident miss must be a large finite penalty"',
        'test("zero probability does not crash", _zero_prob)',
        'def _normal():',
        '    assert round(nll([0.5], [1]), 6) == round(math.log(2), 6)',
        'test("normal probability unchanged", _normal)',
      ),
    },
  },
];

// Diagnoses + runnable fixes for the original 9 seeds (same audit rules).
const SEED_ENRICHMENT: Record<string, Pick<SeedFlaw, 'diagnoses' | 'fixSpec'>> = {
  'seed-flaw-gate-binary-search': {
    diagnoses: [
      { id: 'overflow', label: 'lo + hi can overflow a fixed-width int before the division', correct: true, reason: 'lo + hi is computed first; for large arrays it exceeds INT_MAX. lo + (hi - lo) / 2 never exceeds hi. In Python, / also returns float — use //.' },
      { id: 'loop', label: 'The loop condition should be lo < hi instead of lo <= hi', correct: false, reason: 'lo <= hi is required to test the final single-element range; lo < hi would miss it.' },
      { id: 'offbyone', label: 'mid is off by one on the upper half', correct: false, reason: 'Both branches move past mid (mid + 1 / mid - 1), which is correct once mid is computed safely.' },
      { id: 'index', label: 'Array indexing should start at 1', correct: false, reason: 'Python lists are 0-based; lo=0 and hi=n-1 are correct bounds.' },
    ],
    fixSpec: {
      language: 'python',
      files: {
        'solution.py': joinLines(
          'def bsearch(a, x):',
          '    lo, hi = 0, len(a) - 1',
          '    while lo <= hi:',
          '        mid = (lo + hi) / 2',
          '        if a[mid] == x: return mid',
          '        if a[mid] < x: lo = mid + 1',
          '        else: hi = mid - 1',
          '    return -1',
        ),
      },
      testCode: joinLines(
        'def _found():',
        '    assert bsearch([1, 3, 5, 7, 9], 7) == 3',
        'test("finds an existing key", _found)',
        'def _missing():',
        '    assert bsearch([1, 3, 5, 7, 9], 4) == -1',
        'test("returns -1 for a missing key", _missing)',
      ),
    },
  },
  'seed-flaw-gate-fifo': {
    diagnoses: [
      { id: 'pop', label: 'pop() removes the newest frame instead of the oldest', correct: true, reason: 'Python list pop() removes from the end. FIFO must evict frames[0] (pop(0)) or use a deque.popleft().' },
      { id: 'lru', label: 'FIFO should evict the least recently used page', correct: false, reason: 'That describes LRU; FIFO ignores recency and evicts by arrival order.' },
      { id: 'order', label: 'faults should be incremented after eviction', correct: false, reason: 'A miss increments faults once regardless of when eviction runs; ordering does not change the count.' },
      { id: 'set', label: 'frames should be a set for O(1) membership', correct: false, reason: 'A set has no order, so FIFO eviction would be undefined; a dict or deque keeps arrival order.' },
    ],
    fixSpec: {
      language: 'python',
      files: {
        'solution.py': joinLines(
          'def fifo_faults(pages, capacity):',
          '    frames = []',
          '    faults = 0',
          '    for page in pages:',
          '        if page not in frames:',
          '            faults += 1',
          '            if len(frames) == capacity:',
          '                frames.pop()          # BUG: evicts the newest frame',
          '            frames.append(page)',
          '    return faults',
        ),
      },
      testCode: joinLines(
        'def _belady():',
        '    assert fifo_faults([1, 2, 3, 4, 1], 3) == 5, "FIFO must evict the oldest frame first"',
        'test("FIFO evicts oldest", _belady)',
        'def _all_hits():',
        '    assert fifo_faults([1, 2, 1, 2], 2) == 2',
        'test("hits do not fault", _all_hits)',
      ),
    },
  },
  'seed-flaw-gate-sql-null': {
    diagnoses: [
      { id: 'three', label: 'NULL != 42 evaluates to UNKNOWN, so WHERE drops those rows', correct: true, reason: 'Three-valued logic: the predicate is not TRUE for a NULL advisor_id, so the row disappears. Add OR advisor_id IS NULL.' },
      { id: 'eq', label: 'The operator should be = instead of !=', correct: false, reason: '= would keep only advisor 42 and still drop NULL rows — a different wrong result.' },
      { id: 'type', label: 'advisor_id is a string, so numeric comparison fails', correct: false, reason: 'Type mismatch would be an error or coercion issue, but the empty NULL rows are the visible bug.' },
      { id: 'order', label: 'ORDER BY name filters rows before WHERE', correct: false, reason: 'ORDER BY sorts the result set after WHERE; it never removes rows.' },
    ],
    fixSpec: {
      language: 'sql',
      files: {
        'schema.sql': joinLines('CREATE TABLE students (id INTEGER, name TEXT, advisor_id INTEGER);'),
        'seed.sql': joinLines("INSERT INTO students VALUES (1, 'Ada', 42), (2, 'Lin', NULL), (3, 'Sam', 7);"),
        'query.sql': joinLines('SELECT name, advisor_id', 'FROM students', 'WHERE advisor_id != 42', 'ORDER BY name;'),
      },
      testCode: JSON.stringify([{ name: 'students excluding advisor 42, keeping unassigned', sql: 'SELECT name, advisor_id FROM students WHERE (advisor_id != 42 OR advisor_id IS NULL) ORDER BY name;' }]),
    },
  },
  'seed-flaw-web-stale-closure': {
    diagnoses: [
      { id: 'stale', label: 'The interval callback reads the initial count forever', correct: true, reason: 'The effect runs once with count = 0 captured in its closure; setCount(count + 1) always sets 1. Use setCount(c => c + 1).' },
      { id: 'cleanup', label: 'clearInterval in cleanup cancels the first tick', correct: false, reason: 'Cleanup only runs when the effect re-runs or the component unmounts; on mount it does not fire.' },
      { id: 'deps', label: 'Adding count to the dependencies fixes it without side effects', correct: false, reason: 'Re-creating the interval on every count change works but churns timers; the functional updater is the direct fix.' },
      { id: 'async', label: 'setInterval cannot call React state setters', correct: false, reason: 'State setters are safe from timers; the bug is the stale captured value, not the timing source.' },
    ],
    fixSpec: {
      language: 'javascript',
      files: {
        'solution.js': joinLines(
          'function makeCounter(setCount) {',
          '  let count = 0;',
          '  // BUG: the scheduled callback reads the stale count snapshot and always sends 1',
          '  const start = (schedule) => schedule(() => setCount(count + 1));',
          '  return { start };',
          '}',
        ),
      },
      testCode: joinLines(
        'test("repeated ticks accumulate", () => {',
        '  let latest = 0;',
        '  const setCount = (next) => { latest = typeof next === "function" ? next(latest) : next; };',
        '  const counter = makeCounter(setCount);',
        '  const callbacks = [];',
        '  counter.start((fn) => { callbacks.push(fn); return callbacks.length; });',
        '  callbacks.forEach((fn) => fn());',
        '  callbacks.forEach((fn) => fn());',
        '  callbacks.forEach((fn) => fn());',
        '  assertEqual(latest, 3);',
        '});',
      ),
    },
  },
  'seed-flaw-web-async-error': {
    diagnoses: [
      { id: 'catch', label: 'The async handler has no try/catch, so rejections never produce a response', correct: true, reason: 'Express 4 ignores the returned promise; a db rejection becomes an unhandled rejection and the request hangs until timeout.' },
      { id: 'status', label: 'res.json must be called with a string', correct: false, reason: 'res.json accepts objects; the missing response path on failure is the bug.' },
      { id: 'method', label: 'findUser should be synchronous', correct: false, reason: 'Async database access is normal; the handler must handle rejections.' },
      { id: 'route', label: 'The route path /users conflicts with a static file', correct: false, reason: 'Path conflicts do not cause hanging async failures.' },
    ],
    fixSpec: {
      language: 'javascript',
      files: {
        'solution.js': joinLines(
          'function handleUser(db, res) {',
          '  // BUG: no try/catch — a thrown lookup leaves res unanswered',
          '  const user = db.findUser();',
          '  res.json(user);',
          '}',
        ),
      },
      testCode: joinLines(
        'test("lookup failure responds 500", () => {',
        '  let status = 200; let body = null;',
        '  const res = { status(c) { status = c; return res; }, json(b) { body = b; } };',
        '  handleUser({ findUser() { throw new Error("db down"); } }, res);',
        '  assertEqual(status, 500);',
        '  assertEqual(body.error, "unavailable");',
        '});',
      ),
    },
  },
  'seed-flaw-web-sql-injection': {
    diagnoses: [
      { id: 'concat', label: 'Untrusted text is concatenated into SQL instead of passed as a parameter', correct: true, reason: 'The value 1 OR 1=1 turns the WHERE clause always-true. Parameterized queries send SQL and data separately.' },
      { id: 'escape', label: 'The input should only be HTML-escaped', correct: false, reason: 'HTML encoders do not protect SQL parsing; the database still executes the injected syntax.' },
      { id: 'select', label: 'SELECT * exposes too many columns', correct: false, reason: 'Column selection is a least-privilege nicety, not the injection vector.' },
      { id: 'auth', label: 'The route needs authentication to prevent injection', correct: false, reason: 'Auth limits who can attack, but an authenticated attacker can still inject; parameterization fixes the flaw.' },
    ],
    fixSpec: {
      language: 'javascript',
      files: {
        'solution.js': joinLines(
          'function findPost(db, rawId) {',
          '  const q = "SELECT * FROM posts WHERE id = " + rawId;   // BUG: raw input inside SQL',
          '  return db.query(q);',
          '}',
        ),
      },
      testCode: joinLines(
        'test("injected input cannot widen the result", () => {',
        '  const db = {',
        '    query(sql, params) {',
        '      if (Array.isArray(params) && params.length) return [{ id: 1, title: "Hello" }];',
        '      if (/OR\\s+1\\s*=\\s*1/i.test(sql)) return [{ id: 1 }, { id: 2 }];',
        '      return [{ id: 1 }];',
        '    },',
        '  };',
        '  assertEqual(findPost(db, "1 OR 1=1").length, 1);',
        '});',
        'test("placeholder query still returns the row", () => {',
        '  const db = { query(sql, params) { return Array.isArray(params) && params.length ? [{ id: 2, title: "World" }] : []; } };',
        '  assertEqual(findPost(db, "2")[0].id, 2);',
        '});',
      ),
    },
  },
  'seed-flaw-ai-leakage': {
    diagnoses: [
      { id: 'fit-test', label: 'Fitting the scaler on X_test leaks test statistics into training', correct: true, reason: 'The mean and variance of the test split influence X_train_s, so evaluation is no longer on unseen data.' },
      { id: 'order', label: 'The scaler should be fit after model.fit instead of before', correct: false, reason: 'The timing of fit vs model.fit is irrelevant; which DATA the scaler sees is the leak.' },
      { id: 'transform', label: 'transform should be replaced by fit_transform on the test set', correct: false, reason: 'fit_transform on test is exactly the leakage; test data must only be transformed.' },
      { id: 'score', label: 'model.score must be called on X_test before transform', correct: false, reason: 'Scoring on unscaled data would be a train/serve mismatch, not a fix.' },
    ],
    fixSpec: {
      language: 'python',
      files: {
        'solution.py': joinLines(
          'def fit_scaler(train, test):',
          '    # BUG: test values leak into the scaler statistics',
          '    values = train + test',
          '    return sum(values) / len(values)',
        ),
      },
      testCode: joinLines(
        'def _train_only():',
        '    assert fit_scaler([1, 3], [100]) == 2.0, "scaler statistics come from train only"',
        'test("fit on train only", _train_only)',
        'def _train_only_two():',
        '    assert fit_scaler([2, 4], [1000]) == 3.0',
        'test("test split never shifts the mean", _train_only_two)',
      ),
    },
  },
  'seed-flaw-ai-softmax': {
    diagnoses: [
      { id: 'overflow', label: 'exp() overflows for large logits; subtract max(z) first', correct: true, reason: 'exp(1000) is inf and inf / inf is NaN. exp(z - max(z)) is mathematically identical and bounded by [0, 1].' },
      { id: 'sum', label: 'The denominator should be len(z) instead of sum(e)', correct: false, reason: 'Softmax normalizes by the sum of exponentials, not the count.' },
      { id: 'negate', label: 'z should be negated before exp', correct: false, reason: 'Negating changes the distribution (it would favor the smallest logit).' },
      { id: 'round', label: 'Rounding z to integers prevents overflow', correct: false, reason: 'Rounding destroys probabilities and still overflows once logits are large enough.' },
    ],
    fixSpec: {
      language: 'python',
      files: {
        'solution.py': joinLines(
          'import math',
          '',
          'def softmax(z):',
          '    e = [math.exp(v) for v in z]',
          '    total = sum(e)',
          '    return [v / total for v in e]',
        ),
      },
      testCode: joinLines(
        'def _big():',
        '    out = softmax([1000.0, 1001.0])',
        '    assert round(out[0], 4) == 0.2689 and round(out[1], 4) == 0.7311',
        'test("large logits stay finite", _big)',
        'def _sum():',
        '    out = softmax([1.0, 2.0, 3.0])',
        '    assert abs(sum(out) - 1.0) < 1e-9',
        'test("probabilities sum to 1", _sum)',
      ),
    },
  },
  'seed-flaw-ai-grad-accumulation': {
    diagnoses: [
      { id: 'zero', label: 'Gradients are never reset between steps', correct: true, reason: 'loss.backward() accumulates into .grad; without zero_grad() the effective gradient grows every iteration.' },
      { id: 'order', label: 'step() must run before backward()', correct: false, reason: 'Parameters need gradients before the optimizer can apply them; step comes after backward.' },
      { id: 'epoch', label: 'The loop should iterate over batches, not epochs', correct: false, reason: 'Even with epochs, missing zero_grad causes accumulation; loop granularity is not the flaw.' },
      { id: 'detach', label: 'forward() should be wrapped in torch.no_grad()', correct: false, reason: 'no_grad would stop gradient tracking entirely, making training impossible.' },
    ],
    fixSpec: {
      language: 'javascript',
      files: {
        'solution.js': joinLines(
          'function train(model, steps) {',
          '  for (let i = 0; i < steps; i += 1) {',
          '    model.backward();                 // accumulates into model.grad',
          '    model.step();',
          '    // BUG: model.grad is never reset before the next backward()',
          '  }',
          '  return model.w;',
          '}',
        ),
      },
      testCode: joinLines(
        'test("each step uses only its own gradient", () => {',
        '  const model = {',
        '    w: 1,',
        '    grad: 0,',
        '    backward() { this.grad += 2 * this.w; },',
        '    step() { this.w -= 0.1 * this.grad; },',
        '  };',
        '  assertEqual(Number(train(model, 3).toFixed(2)), 0.51);',
        '});',
      ),
    },
  },
};

const SEED_FLAWS: SeedFlaw[] = [...BASE_SEED_FLAWS, ...EXTRA_SEED_FLAWS].map((flaw) => ({
  ...flaw,
  ...(SEED_ENRICHMENT[flaw.id] || {}),
}));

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

export { SEED_FLAWS };

export function registerAgoraRoutes(app: Express, deps: AgoraDeps) {
  const { store, requireUser, optionalUser, param, now } = deps;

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

  /** Optional-auth resolver shared by the guest-open Bug Autopsy routes. */
  const viewerFor = async (req: Request, res: Response): Promise<{ user: StoredUser | null; ok: boolean }> => {
    if (optionalUser) return { user: await optionalUser(req), ok: true };
    const user = await requireUser(req, res);
    return { user, ok: Boolean(user) };
  };

  const ARENA_GOALS = new Set(['gate-cs', 'web-dev', 'ai-ml']);
  const seedById = (id: string) => SEED_FLAWS.find((f) => f.id === id);
  /** A seed card always serves its freshest definition (diagnoses/fixSpec added later). */
  const freshFlaw = (flaw: StoredAgoraFlaw): StoredAgoraFlaw => {
    const seed = seedById(flaw.id);
    return seed ? ({ ...seed, createdAt: flaw.createdAt } as StoredAgoraFlaw) : flaw;
  };
  /** Audit M2: before an attempt, diagnoses project to { id, label } only. */
  const publicDiagnoses = (flaw: StoredAgoraFlaw) => flaw.diagnoses?.map((d) => ({ id: d.id, label: d.label }));

  app.get('/api/agora/flaws', async (req: Request, res: Response) => {
    const { user, ok } = await viewerFor(req, res);
    if (!ok) return;
    const explicitGoal = String(req.query.goal || '');
    const goal = user ? goalOf(req, user) : (ARENA_GOALS.has(explicitGoal) ? explicitGoal : 'gate-cs');
    const date = dateKey();
    // Rotate the two daily cards to the front, then the rest of the deep seed
    // pack, then peer-published cards. Seed ids always resolve to fresh seed
    // definitions so older stored copies never hide diagnoses/fix specs.
    const dailyIds = new Set(dailySeedFlaws(goal, date, 2).map((f) => f.id));
    const ordered: StoredAgoraFlaw[] = [
      ...SEED_FLAWS.filter((f) => f.goal === goal && dailyIds.has(f.id)),
      ...SEED_FLAWS.filter((f) => f.goal === goal && !dailyIds.has(f.id)).sort((a, b) => a.id.localeCompare(b.id)),
    ].map((f) => ({ ...f, createdAt: '2026-01-01T00:00:00.000Z' }));
    const seen = new Set(ordered.map((f) => f.id));
    // Guests are fully stateless: no store reads at all, only the seed pack.
    if (user) {
      const stored = await store.listAgoraFlaws(goal, 40).catch(() => [] as StoredAgoraFlaw[]);
      for (const raw of stored) {
        if (raw.goal !== goal || seen.has(raw.id)) continue;
        seen.add(raw.id);
        ordered.push(freshFlaw(raw) as StoredAgoraFlaw);
      }
    }
    const visibleFlaws = ordered.slice(0, 30);

    // Guest mode: stateless and DB-write free — seeded cards answer-free.
    if (!user) {
      const flaws = visibleFlaws.filter((flaw) => flaw.kind === 'seed').map((flaw) => ({
        id: flaw.id, authorName: flaw.authorName, goal: flaw.goal, title: flaw.title,
        lines: flaw.lines, topicId: flaw.topicId, kind: flaw.kind, createdAt: flaw.createdAt,
        attempted: false, pickedLine: null, correct: null, attempts: 0, peersCaughtPct: null,
        masteryBadge: null, diagnoses: publicDiagnoses(flaw),
      }));
      return res.json({ goal, date, flaws, guest: true });
    }

    const badgeCache = new Map<string, number | null>();
    const authorCache = new Map<string, StoredUser | null>();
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
        diagnoses: publicDiagnoses(flaw),
      };
      if (attempt) {
        base.buggyLine = flaw.buggyLine;
        base.explanation = flaw.explanation;
        if (flaw.fixSpec) base.fixSpec = flaw.fixSpec;
        if (attempt.diagnosisCorrect !== undefined && attempt.diagnosisCorrect !== null) {
          base.diagnosisCorrect = attempt.diagnosisCorrect;
          const chosen = flaw.diagnoses?.find((d) => d.id === attempt.diagnosisId);
          base.diagnosisReason = chosen?.reason || null;
        }
      }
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
    const { user, ok } = await viewerFor(req, res);
    if (!ok) return;
    const id = param(req.params.id);
    // Seeds resolve from the in-memory pack first, so guests never touch Mongo.
    const seed = seedById(id);
    // Guests are stateless: unknown ids never trigger a DB read.
    if (!user && !seed) return res.status(404).json({ error: 'Flaw card not found' });
    const flaw: StoredAgoraFlaw | undefined = seed
      ? ({ ...seed, createdAt: '2026-01-01T00:00:00.000Z' } as StoredAgoraFlaw)
      : (await store.getAgoraFlaw(id)) || undefined;
    if (!flaw) return res.status(404).json({ error: 'Flaw card not found' });
    const rawLine = req.body?.line;
    const line = typeof rawLine === 'number'
      ? rawLine
      : (typeof rawLine === 'string' && /^\d{1,3}$/.test(rawLine.trim()) ? Number(rawLine.trim()) : NaN);
    if (!Number.isInteger(line) || line < 1 || line > flaw.lines.length) {
      return res.status(400).json({ error: 'Pick a line from the card.' });
    }
    // Optional root-cause diagnosis (Bug Autopsy): must be one of this card's
    // published ids; omitted on legacy callers, which still grade the line.
    const rawDiagnosis = req.body?.diagnosisId;
    let diagnosisId: string | null = null;
    if (rawDiagnosis !== undefined && rawDiagnosis !== null && rawDiagnosis !== '') {
      diagnosisId = String(rawDiagnosis).slice(0, 80);
      if (!flaw.diagnoses?.length) {
        return res.status(400).json({ error: 'This flaw card has no failure-mode choices.', code: 'UNKNOWN_DIAGNOSIS' });
      }
      if (!flaw.diagnoses.some((d) => d.id === diagnosisId)) {
        return res.status(400).json({ error: 'Pick one of the listed failure modes.', code: 'UNKNOWN_DIAGNOSIS' });
      }
    }
    const chosen = diagnosisId ? flaw.diagnoses?.find((d) => d.id === diagnosisId) : undefined;
    const diagnosisCorrect = chosen ? Boolean(chosen.correct) : (flaw.diagnoses?.length ? null : undefined);
    const diagnosisReason = chosen?.reason || null;
    const correct = line === flaw.buggyLine;
    const reveal = {
      buggyLine: flaw.buggyLine,
      explanation: flaw.explanation,
      ...(diagnosisCorrect !== undefined ? { diagnosisCorrect, diagnosisReason } : {}),
      ...(flaw.fixSpec ? { fixSpec: flaw.fixSpec } : {}),
    };

    // Guest mode: stateless grading, zero DB writes, zero XP.
    if (!user) {
      return res.json({
        correct, ...reveal, pickedLine: line, alreadyAttempted: false, peersCaughtPct: null,
      });
    }
    // Item 1: authors cannot farm their own flaw card for XP/knowledge.
    if (flaw.authorId === user.id) {
      return res.status(403).json({ error: 'You cannot attempt your own flaw card.', code: 'SELF_ATTEMPT' });
    }
    const existing = await store.getFlawAttempt(flaw.id, user.id);
    if (existing) {
      const stats = await store.flawStats(flaw.id);
      const prevChosen = existing.diagnosisId ? flaw.diagnoses?.find((d) => d.id === existing.diagnosisId) : undefined;
      const prevDiagnosis = existing.diagnosisCorrect;
      return res.json({
        correct: existing.correct, ...reveal, pickedLine: existing.pickedLine, alreadyAttempted: true,
        ...(prevDiagnosis !== undefined && prevDiagnosis !== null
          ? { diagnosisCorrect: prevDiagnosis, diagnosisReason: prevChosen?.reason || null }
          : {}),
        peersCaughtPct: stats.attempts ? Math.round((stats.correct / stats.attempts) * 100) : null,
      });
    }
    const hintsUsed = Math.max(0, Math.min(50, Math.round(Number(req.body?.hintsUsed ?? 0) || 0)));
    const elapsedMs = Math.max(0, Math.round(Number(req.body?.elapsedMs ?? req.body?.ms ?? 0) || 0));
    const fixPassed = req.body?.fixPassed !== false;
    const { created } = await store.recordFlawAttempt({
      id: randomUUID(), flawId: flaw.id, userId: user.id, pickedLine: line, correct, createdAt: now(),
      ...(diagnosisId ? { diagnosisId } : {}),
      ...(diagnosisCorrect !== undefined ? { diagnosisCorrect } : {}),
      hintsUsed, elapsedMs, fixPassed,
    });
    if (created && correct) logXp(user.id, 'flaw-correct', 15, { flawId: flaw.id }, `xp:flaw:${flaw.id}:${user.id}`);
    let economy: unknown = null;
    if (created) {
      try {
        economy = await recordBugAutopsy(store, user.id, {
          ref: `flaw:${flaw.id}`,
          flawId: flaw.id,
          correct,
          diagnosisCorrect: diagnosisCorrect === undefined ? null : diagnosisCorrect,
          fixPassed,
          hintsUsed,
          elapsedMs,
          tzOffsetMinutes: resolveTzOffsetMinutes(req.body?.tzOffsetMinutes),
        });
      } catch (error) {
        console.error({ kind: 'flaw_economy_failed', userId: user.id, error: String((error as Error)?.message || error).slice(0, 240) });
      }
    }
    const stats = await store.flawStats(flaw.id);
    res.json({
      correct, ...reveal, pickedLine: line,
      alreadyAttempted: false,
      peersCaughtPct: stats.attempts ? Math.round((stats.correct / stats.attempts) * 100) : null,
      ...(economy ? { economy } : {}),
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
    // Blitz grades a single integer answer per PYQ; MSQ rows stay out.
    const pool = filterQuestions({ course: goal }).filter((q) => !isMsq(q));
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
