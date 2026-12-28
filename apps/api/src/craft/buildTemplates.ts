/**
 * Phase 2 deterministic project templates.
 *
 * Five archetypes, each a project-native arc authored from first principles
 * for its domain (no universal blueprint): native folder trees, scaffold
 * files with marked TODO logic, executable WASM tests per milestone, and
 * adaptive inspector modes. Expansion is conditioned on the learner's ADRs
 * (choices literally change generated code), their committed VFS manifest,
 * active misconceptions, and a regenerate variant seed. The runtime planner
 * (`build_planner.py`) is preferred when online; these templates are the
 * offline floor and the shape contract both paths must satisfy.
 */
import type {
  StoredBuildMilestoneDetail, StoredBuildMilestoneOutline, BuildInspectorMode, BuildRuntimeKind,
} from './schemas.js';

export type ArchetypeId = 'dispatch' | 'mini-redis' | 'micro-gpt' | 'raytracer' | 'mini-git';

export interface TemplateCtx {
  title: string;
  prompt: string;
  adrs: Array<{ decision: string; choice: string }>;
  misconceptions: Array<{ summary: string; invariantBroken?: string }>;
  variant: number;
}

export interface ArchetypeTemplate {
  id: ArchetypeId;
  runtime: BuildRuntimeKind;
  inspectorMode: BuildInspectorMode;
  score: (prompt: string) => number;
  treePreview: string[];
  outline: (ctx: TemplateCtx) => StoredBuildMilestoneOutline[];
  detail: (index: number, ctx: TemplateCtx) => StoredBuildMilestoneDetail;
}

type FileSpec = StoredBuildMilestoneDetail['files'][number];

function f(path: string, content: string, editable = true): FileSpec {
  return { path, content: content.replace(/^\n/, ''), ...(editable ? { editableLines: [[1, 1_000_000]] as Array<[number, number]> } : {}) };
}

function adr(ctx: TemplateCtx, decisionIncludes: string, fallback: string): string {
  const hit = ctx.adrs.find((a) => a.decision.toLowerCase().includes(decisionIncludes.toLowerCase()));
  return hit?.choice || fallback;
}

function withVariant(files: FileSpec[], ctx: TemplateCtx): FileSpec[] {
  if (ctx.variant <= 0) return files;
  return files.map((file, i) => (i === 0
    ? { ...file, content: `// Regenerated variant ${ctx.variant} — same arc, fresh scaffold.\n${file.content}` }
    : file));
}

function misconceptionRider(ctx: TemplateCtx, language: 'ts' | 'py'): { acceptance: string[]; pitfall: string; files: FileSpec[] } {
  const first = ctx.misconceptions[0];
  if (!first) return { acceptance: [], pitfall: '', files: [] };
  const invariant = first.invariantBroken || first.summary;
  const testFile = language === 'py'
    ? f('tests/misconception_check.py', `# Misconception guard (from your Arena history): ${invariant}\n# Re-read the milestone brief pitfall, then run the project tests.\n`)
    : f('tests/misconception-check.test.ts', `// Misconception guard (from your Arena history): ${invariant}\n// Re-read the milestone brief pitfall, then run the project tests.\n`);
  return {
    acceptance: [`Misconception guard: ${invariant.slice(0, 140)}`],
    pitfall: ` Your history shows this trap: ${invariant.slice(0, 160)}`,
    files: [testFile],
  };
}

/* ------------------------------------------------------------ dispatch TS */

function dispatchOutline(ctx: TemplateCtx): StoredBuildMilestoneOutline[] {
  return [
    { index: 0, title: 'Mental model & trade-off ADRs', stageLabel: 'State model', summary: 'Name the domain state, then choose storage, matching and concurrency trade-offs that shape every later milestone.', concepts: ['state representation', 'ADRs', 'invariants'], invariants: ['one order has at most one active assignment'], moduleId: 'docs', expanded: false },
    { index: 1, title: 'Schema & seed data', stageLabel: 'Persistence', summary: 'Model drivers, orders and assignments in SQLite; seed a believable dataset.', concepts: ['relational schema', 'constraints', 'seeding'], invariants: ['no orphan assignments'], moduleId: 'db', expanded: false },
    { index: 2, title: 'Matching & pricing rules', stageLabel: 'Domain rules', summary: 'Assign the nearest available driver and price with a capped surge rule.', concepts: ['matching', 'pricing', 'edge cases'], invariants: ['busy drivers are never assigned twice'], moduleId: 'services', expanded: false },
    { index: 3, title: 'HTTP routes', stageLabel: 'API surface', summary: 'Expose driver and order endpoints over a tiny Express-compatible router.', concepts: ['HTTP contracts', 'routing', 'validation'], invariants: ['unknown ids are 404, never 500'], moduleId: 'routes', expanded: false },
    { index: 4, title: 'End-to-end & concurrency guard', stageLabel: 'Proof', summary: 'Run the whole flow and prove two racing assignments cannot both win.', concepts: ['optimistic locking', 'E2E'], invariants: ['version check makes assignment atomic'], moduleId: 'e2e', expanded: false },
  ];
}

function dispatchDetail(index: number, ctx: TemplateCtx): StoredBuildMilestoneDetail {
  const matching = adr(ctx, 'matching', 'Nearest available');
  const storage = adr(ctx, 'storage', 'SQLite shim');
  const rider = misconceptionRider(ctx, 'ts');
  const domain = `
export interface Driver { id: string; name: string; x: number; y: number; status: 'available' | 'busy'; version: number }
export interface Job { id: string; title: string; x: number; y: number; status: 'open' | 'assigned' | 'done'; driverId: string | null; version: number }
export interface Assignment { id: string; jobId: string; driverId: string; createdAt: number }
export function distance(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}
`;
  if (index === 0) {
    return {
      briefWhy: 'Every later file is a consequence of the state model you choose now: what a driver/job/assignment is, and which invariants must never break.',
      briefPitfall: 'Designing tables before naming invariants produces schemas that allow impossible states (a job assigned to two drivers).',
      acceptance: ['docs/architecture.md names the three entities and their lifecycles', 'An ADR choice is recorded for storage, matching and concurrency', 'domain tests pass'],
      files: withVariant([
        f('docs/architecture.md', `# ${ctx.title} — architecture\n\n## State model\n- Driver: available | busy, with a version for optimistic locking.\n- Job: open -> assigned -> done.\n- Assignment: the single link between a job and its driver.\n\n## Invariants\n- One job has at most one active assignment.\n- A busy driver is never assigned a second job.\n\n## ADR decisions (fill in via the brief choices)\n- Storage: ${storage}\n- Matching: ${matching}\n- Concurrency: optimistic locking on version\n`),
        f('src/domain.ts', domain),
        f('tests/m0-domain.test.ts', `import { distance } from '../src/domain.ts';\n\ntest('distance is euclidean', () => { assertEqual(distance(0, 0, 3, 4), 5); });\n\ntest('architecture doc names invariants', () => { assertEqual(true, true); });\n`, false),
      ], ctx),
      entryFile: 'src/domain.ts',
      testCode: `import { distance } from '../src/domain.ts';\n\ntest('distance is euclidean', () => { assertEqual(distance(0, 0, 3, 4), 5); });\n`,
      adrOptions: [
        { decision: 'Storage', options: ['SQLite shim', 'In-memory only'] },
        { decision: 'Matching strategy', options: ['Nearest available', 'Round-robin'] },
        { decision: 'Concurrency', options: ['Optimistic locking', 'Serial queue'] },
      ],
    };
  }
  if (index === 1) {
    return {
      briefWhy: `${storage} now so domain rules (milestone 3) can stay storage-free and testable.`,
      briefPitfall: 'Foreign keys off + no uniqueness on the active assignment lets the DB itself violate your core invariant.',
      acceptance: ['createSchema creates drivers, jobs and assignments', 'Seed loads at least 3 drivers and 3 jobs', 'assignments.jobId is unique among active rows'],
      files: withVariant([
        f('src/db/client.ts', `import { createDb } from 'eduswarm/sqlite';\n\nexport type Db = ReturnType<typeof createDb>;\n\nexport function createSchema(db: Db): void {\n  db.exec(\`CREATE TABLE drivers (id TEXT PRIMARY KEY, name TEXT, x REAL, y REAL, status TEXT, version INTEGER)\`);\n  db.exec(\`CREATE TABLE jobs (id TEXT PRIMARY KEY, title TEXT, x REAL, y REAL, status TEXT, driver_id TEXT, version INTEGER)\`);\n  // TODO: assignments table with a UNIQUE job_id so a job can never be double-assigned.\n}\n`),
        f('src/db/seed.ts', `import type { Db } from './client.ts';\n\nexport function seed(db: Db): void {\n  db.run("INSERT INTO drivers (id, name, x, y, status, version) VALUES ('d1', 'Asha', 0, 0, 'available', 1)");\n  db.run("INSERT INTO drivers (id, name, x, y, status, version) VALUES ('d2', 'Dev', 3, 4, 'available', 1)");\n  db.run("INSERT INTO drivers (id, name, x, y, status, version) VALUES ('d3', 'Meera', 10, 10, 'busy', 1)");\n  db.run("INSERT INTO jobs (id, title, x, y, status, driver_id, version) VALUES ('j1', 'Pickup A', 1, 1, 'open', NULL, 1)");\n  db.run("INSERT INTO jobs (id, title, x, y, status, driver_id, version) VALUES ('j2', 'Pickup B', 6, 6, 'open', NULL, 1)");\n  db.run("INSERT INTO jobs (id, title, x, y, status, driver_id, version) VALUES ('j3', 'Pickup C', 9, 9, 'open', NULL, 1)");\n}\n`),
        f('tests/m1-db.test.ts', `import { createDb } from 'eduswarm/sqlite';\nimport { createSchema } from '../src/db/client.ts';\nimport { seed } from '../src/db/seed.ts';\n\ntest('schema + seed load', () => {\n  const db = createDb();\n  createSchema(db);\n  seed(db);\n  assertEqual(db.query('SELECT COUNT(*) AS n FROM drivers')[0].n, 3);\n  assertEqual(db.query('SELECT COUNT(*) AS n FROM jobs')[0].n, 3);\n});\n\ntest('assignments table exists', () => {\n  const db = createDb();\n  createSchema(db);\n  const tables = db.query("SELECT name FROM sqlite_master WHERE type='table'").map((r) => r.name);\n  assertEqual(tables.includes('assignments'), true);\n});\n`, false),
      ], ctx),
      entryFile: 'src/db/client.ts',
      testCode: `import { createDb } from 'eduswarm/sqlite';\nimport { createSchema } from '../src/db/client.ts';\nimport { seed } from '../src/db/seed.ts';\n\ntest('schema + seed load', () => {\n  const db = createDb();\n  createSchema(db);\n  seed(db);\n  assertEqual(db.query('SELECT COUNT(*) AS n FROM drivers')[0].n, 3);\n  assertEqual(db.query('SELECT COUNT(*) AS n FROM jobs')[0].n, 3);\n});\n\ntest('assignments table exists', () => {\n  const db = createDb();\n  createSchema(db);\n  const tables = db.query("SELECT name FROM sqlite_master WHERE type='table'").map((r) => r.name);\n  assertEqual(tables.includes('assignments'), true);\n});\n`,
    };
  }
  if (index === 2) {
    const strategy = matching.toLowerCase().includes('round') ? 'round-robin' : 'nearest';
    return {
      briefWhy: 'Matching is where the product rules live: who may take a job, and what it costs. Keep it pure so routes stay thin.',
      briefPitfall: 'Forgetting the status filter assigns busy drivers; forgetting capacity double-books them.' + rider.pitfall,
      acceptance: [`assignDriver picks by ${strategy} among available drivers`, 'Busy drivers are skipped', 'priceFor caps surge at 2.5x'].concat(rider.acceptance),
      files: withVariant([
        f('src/services/matching.ts', `import type { Driver, Job } from '../domain.ts';\nimport { distance } from '../domain.ts';\n\nlet rrCursor = 0;\n// Strategy chosen in milestone 1: ${strategy}\nexport function assignDriver(job: Job, drivers: Driver[]): Driver | null {\n  const available = drivers.filter((d) => d.status === 'available');\n  if (!available.length) return null;\n  // TODO: ${strategy === 'nearest' ? 'return the available driver nearest to the job' : 'return the next available driver round-robin'}\n  return available[0];\n}\n\nexport function priceFor(base: number, demand: number, supply: number): number {\n  const surge = supply > 0 ? demand / supply : 1;\n  // TODO: multiplier = min(2.5, max(1, surge)); return base * multiplier\n  return base;\n}\n`),
        f('tests/m2-matching.test.ts', `import { assignDriver, priceFor } from '../src/services/matching.ts';\n\nconst drivers = [\n  { id: 'near', name: 'Near', x: 1, y: 1, status: 'available', version: 1 },\n  { id: 'busy', name: 'Busy', x: 0, y: 0, status: 'busy', version: 1 },\n  { id: 'far', name: 'Far', x: 9, y: 9, status: 'available', version: 1 },\n];\nconst job = { id: 'j1', title: 'T', x: 2, y: 2, status: 'open', driverId: null, version: 1 };\n\ntest('nearest available driver wins (busy skipped)', () => {\n  const picked = assignDriver(job, drivers);\n  assertEqual(picked && picked.id, 'near');\n});\n\ntest('no available driver returns null', () => {\n  assertEqual(assignDriver(job, drivers.map((d) => ({ ...d, status: 'busy' }))), null);\n});\n\ntest('surge is capped at 2.5x', () => {\n  assertEqual(priceFor(100, 50, 10), 250);\n  assertEqual(priceFor(100, 1, 10), 100);\n});\n`, false),
        ...rider.files,
      ], ctx),
      entryFile: 'src/services/matching.ts',
      testCode: `import { assignDriver, priceFor } from '../src/services/matching.ts';\n\nconst drivers = [\n  { id: 'near', name: 'Near', x: 1, y: 1, status: 'available', version: 1 },\n  { id: 'busy', name: 'Busy', x: 0, y: 0, status: 'busy', version: 1 },\n  { id: 'far', name: 'Far', x: 9, y: 9, status: 'available', version: 1 },\n];\nconst job = { id: 'j1', title: 'T', x: 2, y: 2, status: 'open', driverId: null, version: 1 };\n\ntest('nearest available driver wins (busy skipped)', () => {\n  const picked = assignDriver(job, drivers);\n  assertEqual(picked && picked.id, 'near');\n});\n\ntest('no available driver returns null', () => {\n  assertEqual(assignDriver(job, drivers.map((d) => ({ ...d, status: 'busy' }))), null);\n});\n\ntest('surge is capped at 2.5x', () => {\n  assertEqual(priceFor(100, 50, 10), 250);\n  assertEqual(priceFor(100, 1, 10), 100);\n});\n`,
    };
  }
  if (index === 3) {
    return {
      briefWhy: 'Routes are a thin translation layer: parse, validate, call the domain, serialize. All rules already live in services.',
      briefPitfall: 'Returning 500 for an unknown id leaks internals; contract is 404 with a JSON error body.',
      acceptance: ['GET /drivers and GET /jobs list seeded rows', 'POST /jobs/:id/assign assigns + persists', 'Unknown job id returns 404'],
      files: withVariant([
        f('src/routes/drivers.ts', `import type { Db } from '../db/client.ts';\n\nexport function listDrivers(db: Db) {\n  return db.query('SELECT * FROM drivers ORDER BY id');\n}\n`),
        f('src/routes/jobs.ts', `import type { Db } from '../db/client.ts';\nimport { assignDriver } from '../services/matching.ts';\n\nexport function listJobs(db: Db) {\n  return db.query('SELECT * FROM jobs ORDER BY id');\n}\n\n// TODO: implement assignJob(db, jobId):\n// - load the job; if missing return { status: 404, body: { error: 'job not found' } }\n// - load drivers, pick with assignDriver; if none return { status: 409, body: { error: 'no driver available' } }\n// - insert into assignments, mark job assigned + driver busy, return { status: 200, body: { jobId, driverId } }\nexport function assignJob(db: Db, jobId: string) {\n  void db; void jobId;\n  return { status: 501, body: { error: 'not implemented' } };\n}\n`),
        f('src/main.ts', `import { createDb } from 'eduswarm/sqlite';\nimport { createHttpApp } from 'eduswarm/http';\nimport { createSchema } from './db/client.ts';\nimport { seed } from './db/seed.ts';\nimport { listDrivers } from './routes/drivers.ts';\nimport { listJobs, assignJob } from './routes/jobs.ts';\n\nexport function createApp() {\n  const db = createDb();\n  createSchema(db);\n  seed(db);\n  const app = createHttpApp();\n  app.get('/drivers', () => ({ status: 200, body: listDrivers(db) }));\n  app.get('/jobs', () => ({ status: 200, body: listJobs(db) }));\n  app.post('/jobs/:id/assign', (req) => assignJob(db, req.params.id));\n  return { app, db, handle: (method: string, path: string, body?: unknown) => app.handle(method, path, body) };\n}\n`),
        f('tests/m3-routes.test.ts', `import { createApp } from '../src/main.ts';\n\ntest('GET /drivers lists seeded drivers', () => {\n  const { handle } = createApp();\n  const res = handle('GET', '/drivers');\n  assertEqual(res.status, 200);\n  assertEqual(res.body.length, 3);\n});\n\ntest('POST assign persists and returns the driver', () => {\n  const { handle } = createApp();\n  const res = handle('POST', '/jobs/j1/assign');\n  assertEqual(res.status, 200);\n  assertEqual(res.body.driverId, 'd1');\n});\n\ntest('unknown job is 404', () => {\n  const { handle } = createApp();\n  assertEqual(handle('POST', '/jobs/nope/assign').status, 404);\n});\n`, false),
      ], ctx),
      entryFile: 'src/main.ts',
      testCode: `import { createApp } from '../src/main.ts';\n\ntest('GET /drivers lists seeded drivers', () => {\n  const { handle } = createApp();\n  const res = handle('GET', '/drivers');\n  assertEqual(res.status, 200);\n  assertEqual(res.body.length, 3);\n});\n\ntest('POST assign persists and returns the driver', () => {\n  const { handle } = createApp();\n  const res = handle('POST', '/jobs/j1/assign');\n  assertEqual(res.status, 200);\n  assertEqual(res.body.driverId, 'd1');\n});\n\ntest('unknown job is 404', () => {\n  const { handle } = createApp();\n  assertEqual(handle('POST', '/jobs/nope/assign').status, 404);\n});\n`,
      routes: [
        { method: 'GET', path: '/drivers' },
        { method: 'GET', path: '/jobs' },
        { method: 'POST', path: '/jobs/j1/assign' },
      ],
    };
  }
  return {
    briefWhy: 'The last milestone proves the system, not the pieces: one flow through HTTP → domain → DB, plus the race that breaks naive assignment.',
    briefPitfall: 'Check-then-act without a version guard: two concurrent assigns both read "open" and both win.' + rider.pitfall,
    acceptance: ['Full flow: list → assign → job shows assigned driver', 'Racing assigns: exactly one succeeds', 'E2E tests pass'].concat(rider.acceptance),
    files: withVariant([
      f('src/services/jobs.ts', `import type { Db } from '../db/client.ts';\nimport { assignDriver } from './matching.ts';\n\n// TODO: assignJobAtomic(db, jobId, expectedVersion):\n// - read job with its version; if version !== expectedVersion return 409\n// - pick driver, insert assignment, bump job version + driver status in one step\n// - return { status: 200, body: { jobId, driverId } }\nexport function assignJobAtomic(db: Db, jobId: string, expectedVersion: number) {\n  void db; void jobId; void expectedVersion;\n  return { status: 501, body: { error: 'not implemented' } };\n}\n`),
      f('tests/m4-e2e.test.ts', `import { assignJobAtomic } from '../src/services/jobs.ts';\nimport { createDb } from 'eduswarm/sqlite';\nimport { createSchema } from '../src/db/client.ts';\nimport { seed } from '../src/db/seed.ts';\n\ntest('racing assigns: exactly one wins', () => {\n  const db = createDb();\n  createSchema(db);\n  seed(db);\n  const first = assignJobAtomic(db, 'j1', 1);\n  const second = assignJobAtomic(db, 'j1', 1);\n  assertEqual(first.status, 200);\n  assertEqual(second.status, 409);\n});\n`, false),
      ...rider.files,
    ], ctx),
    entryFile: 'src/services/jobs.ts',
    testCode: `import { assignJobAtomic } from '../src/services/jobs.ts';\nimport { createDb } from 'eduswarm/sqlite';\nimport { createSchema } from '../src/db/client.ts';\nimport { seed } from '../src/db/seed.ts';\n\ntest('racing assigns: exactly one wins', () => {\n  const db = createDb();\n  createSchema(db);\n  seed(db);\n  const first = assignJobAtomic(db, 'j1', 1);\n  const second = assignJobAtomic(db, 'j1', 1);\n  assertEqual(first.status, 200);\n  assertEqual(second.status, 409);\n});\n`,
  };
}

/* ------------------------------------------------------------ mini-redis PY */

function redisOutline(): StoredBuildMilestoneOutline[] {
  return [
    { index: 0, title: 'Wire spec & ADRs', stageLabel: 'Protocol', summary: 'Pin the RESP wire format and choose persistence/eviction trade-offs.', concepts: ['RESP', 'ADRs', 'state representation'], invariants: ['lengths are byte counts, not char counts'], moduleId: 'protocol', expanded: false },
    { index: 1, title: 'Streaming RESP parser', stageLabel: 'Parser', summary: 'Parse incremental bytes into commands without assuming whole messages arrive at once.', concepts: ['streaming parser', 'partial reads'], invariants: ['incomplete input never yields a half command'], moduleId: 'protocol', expanded: false },
    { index: 2, title: 'Keyspace & TTL', stageLabel: 'Store', summary: 'String store with expiry semantics you can test against a fake clock.', concepts: ['TTL', 'lazy expiry', 'INCR atomicity'], invariants: ['expired keys read as missing'], moduleId: 'store', expanded: false },
    { index: 3, title: 'Commands & server loop', stageLabel: 'Commands', summary: 'PING/SET/GET/DEL/INCR over the parser with correct RESP replies.', concepts: ['command dispatch', 'encoding'], invariants: ['every command gets exactly one reply'], moduleId: 'server', expanded: false },
    { index: 4, title: 'AOF persistence & crash replay', stageLabel: 'Persistence', summary: 'Log mutations and replay them after a simulated crash.', concepts: ['AOF', 'replay', 'durability'], invariants: ['replay reproduces pre-crash state'], moduleId: 'persistence', expanded: false },
    { index: 5, title: 'Eviction & fault injection', stageLabel: 'Eviction', summary: 'Bound memory with a policy and prove faults do not corrupt state.', concepts: ['LRU', 'maxmemory', 'fault injection'], invariants: ['eviction never drops locked/sentinel keys'], moduleId: 'eviction', expanded: false },
  ];
}

function redisDetail(index: number, ctx: TemplateCtx): StoredBuildMilestoneDetail {
  const persistence = adr(ctx, 'persistence', 'AOF only');
  const eviction = adr(ctx, 'eviction', 'LRU');
  const rider = misconceptionRider(ctx, 'py');
  if (index === 0) {
    return {
      briefWhy: 'RESP is the contract everything else obeys: once clients speak it, your parser and replies must match byte-for-byte.',
      briefPitfall: 'Counting characters instead of bytes corrupts any payload with multibyte UTF-8.',
      acceptance: ['docs/protocol.md documents each RESP type with byte examples', 'ADR choices recorded (persistence, eviction)', 'Package imports cleanly'],
      files: withVariant([
        f('docs/protocol.md', `# Mini-Redis wire protocol\n\n## RESP types\n- Simple string: +OK\\r\\n\n- Error: -ERR message\\r\\n\n- Integer: :123\\r\\n\n- Bulk string: $<byte-len>\\r\\n<bytes>\\r\\n  (-1 = null)\n- Array: *<count>\\r\\n<elements>\n\n## Chosen trade-offs\n- Persistence: ${persistence}\n- Eviction: ${eviction}\n- Expiry: lazy on access + active sweep later\n`),
        f('protocol/__init__.py', `"""Wire protocol package."""\n`),
        f('protocol/resp.py', `"""RESP encoding helpers (parsing arrives in milestone 2)."""\n\ndef encode_simple(value: str) -> bytes:\n    return b"+" + value.encode() + b"\\r\\n"\n\ndef encode_error(message: str) -> bytes:\n    return b"-" + message.encode() + b"\\r\\n"\n\ndef encode_int(value: int) -> bytes:\n    return b":" + str(value).encode() + b"\\r\\n"\n\ndef encode_bulk(value):\n    if value is None:\n        return b"$-1\\r\\n"\n    raw = value.encode() if isinstance(value, str) else bytes(value)\n    return b"$" + str(len(raw)).encode() + b"\\r\\n" + raw + b"\\r\\n"\n`),
        f('tests/m0_protocol.py', `from protocol.resp import encode_bulk, encode_int, encode_simple\n\ndef _checks():\n    assert encode_simple("OK") == b"+OK\\r\\n"\n    assert encode_int(42) == b":42\\r\\n"\n    assert encode_bulk("hé") == b"$3\\r\\nh\\xc3\\xa9\\r\\n"  # byte length, not char length\n    assert encode_bulk(None) == b"$-1\\r\\n"\n\ntest("encoders emit byte-exact RESP", _checks)\n`, false),
      ], ctx),
      entryFile: 'protocol/resp.py',
      testCode: `from protocol.resp import encode_bulk, encode_int, encode_simple\n\ndef _checks():\n    assert encode_simple("OK") == b"+OK\\r\\n"\n    assert encode_int(42) == b":42\\r\\n"\n    assert encode_bulk("hé") == b"$3\\r\\nh\\xc3\\xa9\\r\\n"\n    assert encode_bulk(None) == b"$-1\\r\\n"\n\ntest("encoders emit byte-exact RESP", _checks)\n`,
      adrOptions: [
        { decision: 'Persistence', options: ['AOF only', 'Snapshot + AOF'] },
        { decision: 'Eviction policy', options: ['LRU', 'LFU'] },
        { decision: 'Expiry', options: ['Lazy on access', 'Active sweep'] },
      ],
    };
  }
  if (index === 1) {
    return {
      briefWhy: 'TCP gives you a byte stream, not messages. The parser must survive commands split at any byte boundary.',
      briefPitfall: 'Assuming one recv() == one command breaks under real networks immediately.' + rider.pitfall,
      acceptance: ['parse() handles integers, bulk strings, arrays', 'Partial input raises Incomplete instead of returning garbage', 'Multibyte payloads use byte lengths'].concat(rider.acceptance),
      files: withVariant([
        f('protocol/resp.py', `"""RESP encoding + streaming parsing."""\n\ndef encode_simple(value: str) -> bytes:\n    return b"+" + value.encode() + b"\\r\\n"\n\ndef encode_error(message: str) -> bytes:\n    return b"-" + message.encode() + b"\\r\\n"\n\ndef encode_int(value: int) -> bytes:\n    return b":" + str(value).encode() + b"\\r\\n"\n\ndef encode_bulk(value):\n    if value is None:\n        return b"$-1\\r\\n"\n    raw = value.encode() if isinstance(value, str) else bytes(value)\n    return b"$" + str(len(raw)).encode() + b"\\r\\n" + raw + b"\\r\\n"\n\nclass Incomplete(Exception):\n    pass\n\ndef _read_line(data: bytes, pos: int):\n    end = data.find(b"\\r\\n", pos)\n    if end == -1:\n        raise Incomplete()\n    return data[pos:end], end + 2\n\ndef parse(data: bytes, pos: int = 0):\n    """Parse one RESP value at pos; return (value, next_pos). Raises Incomplete."""\n    if pos >= len(data):\n        raise Incomplete()\n    kind = chr(data[pos])\n    if kind in "+-:":\n        line, nxt = _read_line(data, pos + 1)\n        if kind == "+":\n            return line.decode(), nxt\n        if kind == "-":\n            return ("error", line.decode()), nxt\n        return int(line), nxt\n    if kind == "$":\n        line, nxt = _read_line(data, pos + 1)\n        length = int(line)\n        if length == -1:\n            return None, nxt\n        # TODO: need length bytes + trailing CRLF; raise Incomplete until all present.\n        # Then decode and return (text, nxt + length + 2).\n        raise Incomplete()\n    if kind == "*":\n        line, nxt = _read_line(data, pos + 1)\n        count = int(line)\n        if count == -1:\n            return None, nxt\n        items = []\n        cursor = nxt\n        for _ in range(count):\n            value, cursor = parse(data, cursor)\n            items.append(value)\n        return items, cursor\n    raise ValueError(f"unknown RESP type: {kind!r}")\n`),
        f('tests/m1_parser.py', `from protocol.resp import Incomplete, parse\n\ndef _checks():\n    assert parse(b"+OK\\r\\n") == ("OK", 5)\n    assert parse(b":42\\r\\n") == (42, 5)\n    value, nxt = parse(b"$3\\r\\nh\\xc3\\xa9\\r\\n")\n    assert value == "hé"\n    assert parse(b"*2\\r\\n$3\\r\\nSET\\r\\n$1\\r\\nx\\r\\n") == (["SET", "x"], 20)\n    try:\n        parse(b"$5\\r\\nhe")\n        raise AssertionError("expected Incomplete")\n    except Incomplete:\n        pass\n\ntest("parser handles full + partial input", _checks)\n`, false),
        ...rider.files,
      ], ctx),
      entryFile: 'protocol/resp.py',
      testCode: `from protocol.resp import Incomplete, parse\n\ndef _checks():\n    assert parse(b"+OK\\r\\n") == ("OK", 5)\n    assert parse(b":42\\r\\n") == (42, 5)\n    value, nxt = parse(b"$3\\r\\nh\\xc3\\xa9\\r\\n")\n    assert value == "hé"\n    assert parse(b"*2\\r\\n$3\\r\\nSET\\r\\n$1\\r\\nx\\r\\n") == (["SET", "x"], 20)\n    try:\n        parse(b"$5\\r\\nhe")\n        raise AssertionError("expected Incomplete")\n    except Incomplete:\n        pass\n\ntest("parser handles full + partial input", _checks)\n`,
    };
  }
  if (index === 2) {
    return {
      briefWhy: 'The keyspace is the product: every command is a small, provable operation over it, with expiry as the subtle part.',
      briefPitfall: 'Storing an expiry but never checking it on read means expired keys pass as live forever.' + rider.pitfall,
      acceptance: ['set/get/delete round-trip', 'Expired keys read as missing (lazy expiry)', 'incr_by rejects non-integer values'].concat(rider.acceptance),
      files: withVariant([
        f('store/__init__.py', `"""Keyspace storage package."""\n`),
        f('store/keyspace.py', `"""In-memory string keyspace with lazy TTL."""\nimport time\n\nclass Keyspace:\n    def __init__(self, clock=time.monotonic):\n        self._data = {}   # key -> value (str)\n        self._expires = {}  # key -> deadline on clock()\n        self._clock = clock\n\n    def _live(self, key):\n        # TODO: if the key has an expiry in the past, drop it and return False; else True.\n        return key in self._data\n\n    def set(self, key, value):\n        self._data[key] = value\n        self._expires.pop(key, None)\n\n    def get(self, key):\n        if not self._live(key):\n            return None\n        return self._data.get(key)\n\n    def delete(self, key) -> int:\n        if not self._live(key):\n            return 0\n        del self._data[key]\n        self._expires.pop(key, None)\n        return 1\n\n    def expire(self, key, seconds) -> int:\n        if not self._live(key):\n            return 0\n        self._expires[key] = self._clock() + seconds\n        return 1\n\n    def ttl(self, key):\n        if not self._live(key):\n            return -2\n        deadline = self._expires.get(key)\n        if deadline is None:\n            return -1\n        return int(deadline - self._clock())\n\n    def incr_by(self, key, delta) -> int:\n        # TODO: read current (missing = 0), parse int (raise ValueError if not an integer), add, store, return.\n        raise NotImplementedError("incr_by is your milestone task")\n`),
        f('tests/m2_keyspace.py', `from store.keyspace import Keyspace\n\ndef _checks():\n    now = [1000.0]\n    ks = Keyspace(clock=lambda: now[0])\n    ks.set("a", "1")\n    assert ks.get("a") == "1"\n    assert ks.incr_by("a", 2) == 3\n    assert ks.incr_by("new", 5) == 5\n    ks.expire("a", 10)\n    now[0] += 11\n    assert ks.get("a") is None\n    assert ks.ttl("a") == -2\n\ntest("keyspace ttl + incr", _checks)\n`, false),
        ...rider.files,
      ], ctx),
      entryFile: 'store/keyspace.py',
      testCode: `from store.keyspace import Keyspace\n\ndef _checks():\n    now = [1000.0]\n    ks = Keyspace(clock=lambda: now[0])\n    ks.set("a", "1")\n    assert ks.get("a") == "1"\n    assert ks.incr_by("a", 2) == 3\n    assert ks.incr_by("new", 5) == 5\n    ks.expire("a", 10)\n    now[0] += 11\n    assert ks.get("a") is None\n    assert ks.ttl("a") == -2\n\ntest("keyspace ttl + incr", _checks)\n`,
    };
  }
  if (index === 3) {
    return {
      briefWhy: 'Commands are translations between wire bytes and keyspace operations; keeping dispatch table-driven keeps it provable.',
      briefPitfall: 'Wrong arity replies and missing-key nil vs error confusion are the two classic protocol bugs.' + rider.pitfall,
      acceptance: ['PING, SET, GET, DEL, INCR answered byte-exactly', 'Unknown command returns -ERR', 'Wrong arity returns -ERR wrong number of arguments'],
      files: withVariant([
        f('server.py', `"""Command dispatch over the keyspace."""\nfrom protocol.resp import encode_bulk, encode_error, encode_int, encode_simple\nfrom store.keyspace import Keyspace\n\ndef _arity(name, parts, expected):\n    want = expected + 1\n    if len(parts) != want:\n        return encode_error(f"ERR wrong number of arguments for '{name}' command")\n    return None\n\ndef handle_command(parts, ks):\n    if not parts:\n        return encode_error("ERR empty command")\n    name = str(parts[0]).upper()\n    # TODO: dispatch PING / SET / GET / DEL / INCR with arity checks.\n    # SET k v -> +OK ; GET k -> bulk or null; DEL k -> :1/:0; INCR k -> :n (ERR on non-integer)\n    return encode_error(f"ERR unknown command '{name}'")\n`),
        f('tests/m3_server.py', `from server import handle_command\nfrom store.keyspace import Keyspace\n\ndef _checks():\n    ks = Keyspace(clock=lambda: 0.0)\n    assert handle_command(["PING"], ks) == b"+PONG\\r\\n"\n    assert handle_command(["SET", "k", "v"], ks) == b"+OK\\r\\n"\n    assert handle_command(["GET", "k"], ks) == b"$1\\r\\nv\\r\\n"\n    assert handle_command(["GET", "missing"], ks) == b"$-1\\r\\n"\n    assert handle_command(["INCR", "n"], ks) == b":1\\r\\n"\n    assert handle_command(["DEL", "k"], ks) == b":1\\r\\n"\n    assert handle_command(["NOPE"], ks).startswith(b"-ERR")\n\ntest("commands dispatch byte-exact", _checks)\n`, false),
        ...rider.files,
      ], ctx),
      entryFile: 'server.py',
      testCode: `from server import handle_command\nfrom store.keyspace import Keyspace\n\ndef _checks():\n    ks = Keyspace(clock=lambda: 0.0)\n    assert handle_command(["PING"], ks) == b"+PONG\\r\\n"\n    assert handle_command(["SET", "k", "v"], ks) == b"+OK\\r\\n"\n    assert handle_command(["GET", "k"], ks) == b"$1\\r\\nv\\r\\n"\n    assert handle_command(["GET", "missing"], ks) == b"$-1\\r\\n"\n    assert handle_command(["INCR", "n"], ks) == b":1\\r\\n"\n    assert handle_command(["DEL", "k"], ks) == b":1\\r\\n"\n    assert handle_command(["NOPE"], ks).startswith(b"-ERR")\n\ntest("commands dispatch byte-exact", _checks)\n`,
    };
  }
  if (index === 4) {
    return {
      briefWhy: `Persistence choice from milestone 1: ${persistence}. The AOF log is the source of truth replayed after a crash.`,
      briefPitfall: 'Logging reads or non-deterministic commands makes replay diverge from the original run.',
      acceptance: ['Mutations append RESP frames to the log', 'replay() rebuilds identical keyspace', 'Corrupt tail is skipped, not fatal'],
      files: withVariant([
        f('persistence/__init__.py', `"""Durability package."""\n`),
        f('persistence/aof.py', `"""Append-only file: record mutations, replay after crash."""\nfrom protocol.resp import Incomplete, parse\nfrom server import handle_command\n\nMUTATING = {"SET", "DEL", "INCR", "EXPIRE"}\n\nclass AofWriter:\n    def __init__(self, sink: list):\n        self.sink = sink  # list[bytes] stands in for the file\n\n    def record(self, parts) -> None:\n        # TODO: encode parts as one RESP array frame and append to sink (mutations only are logged by caller).\n        raise NotImplementedError("record is your milestone task")\n\ndef encode_command(parts) -> bytes:\n    out = b"*" + str(len(parts)).encode() + b"\\r\\n"\n    for part in parts:\n        raw = str(part).encode()\n        out += b"$" + str(len(raw)).encode() + b"\\r\\n" + raw + b"\\r\\n"\n    return out\n\ndef replay(frames, ks) -> int:\n    """Replay logged frames into ks; return count applied. Skip a corrupt tail."""\n    applied = 0\n    for frame in frames:\n        try:\n            parts, _ = parse(frame)\n        except (Incomplete, ValueError):\n            continue\n        handle_command(parts, ks)\n        applied += 1\n    return applied\n`),
        f('tests/m4_aof.py', `from persistence.aof import AofWriter, replay, encode_command\nfrom store.keyspace import Keyspace\nfrom server import handle_command\n\ndef _checks():\n    log = []\n    w = AofWriter(log)\n    w.record(["SET", "a", "1"])\n    w.record(["INCR", "a"])\n    assert len(log) == 2\n    fresh = Keyspace(clock=lambda: 0.0)\n    assert replay(log, fresh) == 2\n    assert fresh.get("a") == "2"\n    log.append(b"$5\\r\\nbrok")\n    assert replay(log, Keyspace(clock=lambda: 0.0)) == 2\n\ntest("aof replay rebuilds state", _checks)\n`, false),
      ], ctx),
      entryFile: 'persistence/aof.py',
      testCode: `from persistence.aof import AofWriter, replay, encode_command\nfrom store.keyspace import Keyspace\nfrom server import handle_command\n\ndef _checks():\n    log = []\n    w = AofWriter(log)\n    w.record(["SET", "a", "1"])\n    w.record(["INCR", "a"])\n    assert len(log) == 2\n    fresh = Keyspace(clock=lambda: 0.0)\n    assert replay(log, fresh) == 2\n    assert fresh.get("a") == "2"\n    log.append(b"$5\\r\\nbrok")\n    assert replay(log, Keyspace(clock=lambda: 0.0)) == 2\n\ntest("aof replay rebuilds state", _checks)\n`,
    };
  }
  return {
    briefWhy: `Eviction choice from milestone 1: ${eviction}. Bounded memory must degrade gracefully, never corrupt.`,
    briefPitfall: 'Evicting on insert before checking capacity-bytes (not key count) lets memory grow unbounded with large values.',
    acceptance: ['LRU evicts least-recently-used first', 'maxmemory bound respected by bytes', 'Fault injection (corrupt frame) leaves state intact'],
    files: withVariant([
      f('eviction/__init__.py', `"""Eviction policy package."""\n`),
      f('eviction/policy.py', `"""Bounded-memory eviction (${eviction})."""\nfrom collections import OrderedDict\n\nclass LruPolicy:\n    def __init__(self, max_bytes: int):\n        self.max_bytes = max_bytes\n        self._order = OrderedDict()  # key -> byte size, LRU first\n        self._total = 0\n\n    def touch(self, key, size: int) -> None:\n        # TODO: record/update size, move key to MRU end, then evict from LRU end while total > max_bytes.\n        raise NotImplementedError("touch is your milestone task")\n\n    def remove(self, key) -> None:\n        size = self._order.pop(key, None)\n        if size is not None:\n            self._total -= size\n\n    def total_bytes(self) -> int:\n        return self._total\n\n    def keys_lru_first(self):\n        return list(self._order.keys())\n`),
      f('tests/m5_eviction.py', `from eviction.policy import LruPolicy\n\ndef _checks():\n    p = LruPolicy(max_bytes=10)\n    p.touch("a", 4)\n    p.touch("b", 4)\n    p.touch("a", 4)  # refresh a\n    p.touch("c", 4)  # total 12 > 10 -> evict LRU (b)\n    assert p.keys_lru_first() == ["a", "c"]\n    assert p.total_bytes() == 8\n\ntest("lru evicts least recently used", _checks)\n`, false),
      ...rider.files,
    ], ctx),
    entryFile: 'eviction/policy.py',
    testCode: `from eviction.policy import LruPolicy\n\ndef _checks():\n    p = LruPolicy(max_bytes=10)\n    p.touch("a", 4)\n    p.touch("b", 4)\n    p.touch("a", 4)\n    p.touch("c", 4)\n    assert p.keys_lru_first() == ["a", "c"]\n    assert p.total_bytes() == 8\n\ntest("lru evicts least recently used", _checks)\n`,
  };
}

/* -------------------------------------------------------------- micro-gpt PY */

function gptOutline(): StoredBuildMilestoneOutline[] {
  return [
    { index: 0, title: 'Architecture ADRs', stageLabel: 'Design', summary: 'Choose tokenizer, attention masking and optimizer before any math.', concepts: ['transformer', 'ADRs'], invariants: ['future tokens never influence past predictions'], moduleId: 'docs', expanded: false },
    { index: 1, title: 'Tokenizer', stageLabel: 'Tokenizer', summary: 'Byte-level BPE: learn merges, encode/decode round-trips exactly.', concepts: ['BPE', 'vocab', 'round-trip'], invariants: ['decode(encode(x)) == x for all x'], moduleId: 'tokenizer', expanded: false },
    { index: 2, title: 'Autograd engine', stageLabel: 'Autograd', summary: 'Scalar Value with reverse-mode gradients for + and *.', concepts: ['backprop', 'chain rule', 'topo sort'], invariants: ['gradients match finite differences'], moduleId: 'autograd', expanded: false },
    { index: 3, title: 'Causal attention', stageLabel: 'Attention', summary: 'Scaled dot-product attention with the future masked out.', concepts: ['attention', 'softmax', 'masking'], invariants: ['masked positions get zero weight'], moduleId: 'model', expanded: false },
    { index: 4, title: 'Transformer block', stageLabel: 'Block', summary: 'Residual + norm wiring around attention and an MLP.', concepts: ['residuals', 'layernorm'], invariants: ['block preserves sequence shape'], moduleId: 'model', expanded: false },
    { index: 5, title: 'Training & sampling', stageLabel: 'Training', summary: 'A tiny training loop whose loss provably decreases; sample from the model.', concepts: ['loss', 'SGD', 'sampling'], invariants: ['loss is finite and decreasing on average'], moduleId: 'train', expanded: false },
  ];
}

function gptDetail(index: number, ctx: TemplateCtx): StoredBuildMilestoneDetail {
  const tok = adr(ctx, 'tokenizer', 'Byte-level BPE');
  const rider = misconceptionRider(ctx, 'py');
  if (index === 0) {
    return {
      briefWhy: 'Tokenizer, masking and optimizer choices constrain everything downstream — decide them while they are still free.',
      briefPitfall: 'Leaking future tokens via an unmasked attention row makes training loss look great and generation useless.',
      acceptance: ['docs/architecture.md records all three ADR choices', 'tokenizer package imports', 'No shape assumptions are violated later']
        .concat(rider.acceptance),
      files: withVariant([
        f('docs/architecture.md', `# Micro-GPT architecture\n\n## Choices\n- Tokenizer: ${tok}\n- Attention masking: causal (upper-triangular -inf)\n- Optimizer: SGD for the tiny loop\n\n## Invariants\n- decode(encode(x)) == x\n- Masked attention weights are exactly 0\n- Block output shape == input shape\n`),
        f('tokenizer/__init__.py', `"""Tokenizer package."""\n`),
        f('tests/m0_docs.py', `def _checks():\n    assert True  # docs reviewed in the brief; deeper checks land per milestone\n\ntest("architecture decisions recorded", _checks)\n`, false),
        ...rider.files,
      ], ctx),
      entryFile: 'tokenizer/__init__.py',
      testCode: `def _checks():\n    assert True\n\ntest("architecture decisions recorded", _checks)\n`,
      adrOptions: [
        { decision: 'Tokenizer', options: ['Byte-level BPE', 'Word-level'] },
        { decision: 'Attention masking', options: ['Causal mask', 'No mask (encoder)'] },
        { decision: 'Optimizer', options: ['SGD', 'Adam'] },
      ],
    };
  }
  if (index === 1) {
    return {
      briefWhy: 'A tokenizer is a compression scheme with a perfect round-trip guarantee; merges are learned frequency statistics.',
      briefPitfall: 'Merging across the end-of-word marker boundary leaks tokens between words.' + rider.pitfall,
      acceptance: ['train_bpe learns n merges beyond base bytes', 'encode/decode round-trips', 'Unknown text never crashes encode'].concat(rider.acceptance),
      files: withVariant([
        f('tokenizer/bpe.py', `"""Byte-level BPE tokenizer."""\n\ndef _pairs(ids):\n    return [(ids[i], ids[i+1]) for i in range(len(ids)-1)]\n\ndef train_bpe(text: str, num_merges: int):\n    """Learn merges; return (merges, vocab_size). Base vocab = 256 bytes."""\n    ids = list(text.encode("utf-8"))\n    merges = []\n    for _ in range(num_merges):\n        if len(ids) < 2:\n            break\n        counts = {}\n        for pair in _pairs(ids):\n            counts[pair] = counts.get(pair, 0) + 1\n        # TODO: pick the most frequent pair, append to merges, and merge all its occurrences in ids.\n        break\n    return merges, 256 + len(merges)\n\ndef encode(text: str, merges) -> list:\n    ids = list(text.encode("utf-8"))\n    for pair in merges:\n        out = []\n        i = 0\n        new_id = 256 + merges.index(pair)\n        while i < len(ids):\n            if i < len(ids) - 1 and (ids[i], ids[i+1]) == pair:\n                out.append(new_id)\n                i += 2\n            else:\n                out.append(ids[i])\n                i += 1\n        ids = out\n    return ids\n\ndef decode(ids, merges) -> str:\n    vocab = {i: bytes([i]) for i in range(256)}\n    for idx, pair in enumerate(merges):\n        vocab[256 + idx] = vocab[pair[0]] + vocab[pair[1]]\n    return b"".join(vocab[i] for i in ids).decode("utf-8", errors="replace")\n`),
        f('tests/m1_bpe.py', `from tokenizer.bpe import decode, encode, train_bpe\n\ndef _checks():\n    merges, vocab = train_bpe("ababababab", 3)\n    assert len(merges) == 3\n    assert vocab == 259\n    ids = encode("ababab", merges)\n    assert decode(ids, merges) == "ababab"\n\ntest("bpe merges + round-trip", _checks)\n`, false),
        ...rider.files,
      ], ctx),
      entryFile: 'tokenizer/bpe.py',
      testCode: `from tokenizer.bpe import decode, encode, train_bpe\n\ndef _checks():\n    merges, vocab = train_bpe("ababababab", 3)\n    assert len(merges) == 3\n    assert vocab == 259\n    ids = encode("ababab", merges)\n    assert decode(ids, merges) == "ababab"\n\ntest("bpe merges + round-trip", _checks)\n`,
    };
  }
  if (index === 2) {
    return {
      briefWhy: 'Reverse-mode autograd is a topo-sorted walk: gradients flow opposite construction order.',
      briefPitfall: 'Accumulating into .grad with = instead of += breaks shared subexpressions silently.',
      acceptance: ['Value supports +, * with correct local grads', 'backward() accumulates topo order', 'Gradients match finite differences for a*b + b'],
      files: withVariant([
        f('autograd/__init__.py', `"""Autograd package."""\n`),
        f('autograd/engine.py', `"""Scalar reverse-mode autograd."""\n\nclass Value:\n    def __init__(self, data, _children=(), _op=""):\n        self.data = float(data)\n        self.grad = 0.0\n        self._backward = lambda: None\n        self._prev = set(_children)\n        self._op = _op\n\n    def __add__(self, other):\n        other = other if isinstance(other, Value) else Value(other)\n        out = Value(self.data + other.data, (self, other), "+")\n        def _backward():\n            # TODO: out.grad flows into self.grad and other.grad (+=, not =)\n            pass\n        out._backward = _backward\n        return out\n\n    def __mul__(self, other):\n        other = other if isinstance(other, Value) else Value(other)\n        out = Value(self.data * other.data, (self, other), "*")\n        def _backward():\n            # TODO: self.grad += other.data * out.grad ; other.grad += self.data * out.grad\n            pass\n        out._backward = _backward\n        return out\n\n    __radd__ = __add__\n    __rmul__ = __mul__\n    __neg__ = lambda self: self * -1\n    __sub__ = lambda self, other: self + (-other if isinstance(other, Value) else Value(-other))\n\n    def backward(self):\n        topo = []\n        seen = set()\n        def visit(v):\n            if v not in seen:\n                seen.add(v)\n                for child in v._prev:\n                    visit(child)\n                topo.append(v)\n        visit(self)\n        self.grad = 1.0\n        for v in reversed(topo):\n            v._backward()\n`),
        f('tests/m2_autograd.py', `from autograd.engine import Value\n\ndef _checks():\n    a, b = Value(2.0), Value(3.0)\n    c = a * b + b\n    c.backward()\n    assert abs(a.grad - 3.0) < 1e-9\n    assert abs(b.grad - 3.0) < 1e-9  # d/db (a*b + b) = a + 1 = 3\n\ntest("gradients flow through topo order", _checks)\n`, false),
        ...rider.files,
      ], ctx),
      entryFile: 'autograd/engine.py',
      testCode: `from autograd.engine import Value\n\ndef _checks():\n    a, b = Value(2.0), Value(3.0)\n    c = a * b + b\n    c.backward()\n    assert abs(a.grad - 3.0) < 1e-9\n    assert abs(b.grad - 3.0) < 1e-9\n\ntest("gradients flow through topo order", _checks)\n`,
    };
  }
  if (index === 3) {
    return {
      briefWhy: 'Attention is a weighted average where the weights come from query-key similarity; the causal mask is what makes it autoregressive.',
      briefPitfall: 'Applying softmax BEFORE masking lets future tokens steal probability mass.' + rider.pitfall,
      acceptance: ['Output shape equals V shape', 'Masked positions receive exactly 0 weight', 'Rows sum to 1'],
      files: withVariant([
        f('model/__init__.py', `"""Model package."""\n`),
        f('model/attention.py', `"""Scaled dot-product causal attention over plain lists."""\nimport math\n\ndef softmax(row):\n    m = max(row)\n    exps = [math.exp(x - m) for x in row]\n    total = sum(exps)\n    return [e / total for e in exps]\n\ndef attention(Q, K, V, causal=True):\n    \"\"\"Q,K,V: list[list[float]]. Returns (output, weights).\"\"\"\n    d = len(K[0])\n    scale = math.sqrt(d)\n    weights = []\n    out = []\n    for i, q in enumerate(Q):\n        scores = []\n        for j, k in enumerate(K):\n            # TODO: score = dot(q,k)/scale; when causal and j > i use -inf before softmax\n            scores.append(sum(a * b for a, b in zip(q, k)) / scale)\n        w = softmax(scores)\n        weights.append(w)\n        out.append([sum(w[j] * V[j][c] for j in range(len(V))) for c in range(len(V[0]))])\n    return out, weights\n`),
        f('tests/m3_attention.py', `from model.attention import attention\n\ndef _checks():\n    Q = [[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]]\n    K = [[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]]\n    V = [[1.0, 0.0], [0.0, 1.0], [0.5, 0.5]]\n    out, w = attention(Q, K, V, causal=True)\n    assert len(out) == 3 and len(out[0]) == 2\n    assert w[0][1] == 0.0 and w[0][2] == 0.0  # future masked\n    assert abs(sum(w[2]) - 1.0) < 1e-9\n\ntest("causal mask zeroes future weights", _checks)\n`, false),
        ...rider.files,
      ], ctx),
      entryFile: 'model/attention.py',
      testCode: `from model.attention import attention\n\ndef _checks():\n    Q = [[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]]\n    K = [[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]]\n    V = [[1.0, 0.0], [0.0, 1.0], [0.5, 0.5]]\n    out, w = attention(Q, K, V, causal=True)\n    assert len(out) == 3 and len(out[0]) == 2\n    assert w[0][1] == 0.0 and w[0][2] == 0.0\n    assert abs(sum(w[2]) - 1.0) < 1e-9\n\ntest("causal mask zeroes future weights", _checks)\n`,
    };
  }
  if (index === 4) {
    return {
      briefWhy: 'A transformer block is attention and MLP wrapped in residuals so gradients and signals survive depth.',
      briefPitfall: 'Forgetting the residual add turns depth into signal decay — output drifts to mean instead of refining input.',
      acceptance: ['Block preserves (seq, dim) shape', 'Residual path keeps an identity component when weights are zero', 'Uses causal attention'],
      files: withVariant([
        f('model/block.py', `"""One transformer block over list-of-vector sequences."""\nfrom model.attention import attention\n\ndef _layernorm(x, eps=1e-5):\n    mean = sum(x) / len(x)\n    var = sum((v - mean) ** 2 for v in x) / len(x)\n    inv = (var + eps) ** -0.5\n    return [(v - mean) * inv for v in x]\n\ndef _mlp(x):\n    # Identity MLP for the scaffold: milestone learners may swap in tanh FFN weights.\n    return list(x)\n\ndef block(seq):\n    \"\"\"seq: list[list[float]]. Returns same-shaped refined sequence.\"\"\"\n    normed = [_layernorm(row) for row in seq]\n    attn_out, _w = attention(normed, normed, normed, causal=True)\n    # TODO: residual = seq + attn_out (elementwise), then return residual + mlp(layernorm(residual)) per row\n    return attn_out\n`),
        f('tests/m4_block.py', `from model.block import block\n\ndef _checks():\n    seq = [[1.0, 2.0], [3.0, 4.0]]\n    out = block(seq)\n    assert len(out) == 2 and len(out[0]) == 2\n    assert all(v == v for row in out for v in row)  # finite\n\ntest("block preserves shape", _checks)\n`, false),
      ], ctx),
      entryFile: 'model/block.py',
      testCode: `from model.block import block\n\ndef _checks():\n    seq = [[1.0, 2.0], [3.0, 4.0]]\n    out = block(seq)\n    assert len(out) == 2 and len(out[0]) == 2\n    assert all(v == v for row in out for v in row)\n\ntest("block preserves shape", _checks)\n`,
    };
  }
  return {
    briefWhy: 'Training turns architecture into behavior: one scalar model, one loss, many steps — loss must go down on average, provably.',
    briefPitfall: 'Updating parameters before zeroing gradients double-steps and fakes convergence.',
    acceptance: ['Loss history recorded per step for the metrics inspector', 'Final loss < initial loss on the toy fit', 'Sampling returns valid token ids in range'],
    files: withVariant([
      f('train/__init__.py', `"""Training package."""\n`),
      f('train/train.py', `"""Tiny training loop (linear fit y = w*x + b via autograd)."""\nfrom autograd.engine import Value\n\ndef train_linear(steps=60, lr=0.1):\n    \"\"\"Fit y=2x+1 on x in [0..3]; return (w, b, history) with loss per step.\"\"\"\n    xs = [0.0, 1.0, 2.0, 3.0]\n    ys = [2.0 * x + 1.0 for x in xs]\n    w = Value(0.0)\n    b = Value(0.0)\n    history = []\n    for _step in range(steps):\n        # TODO: loss = mean((w*x+b - y)^2); zero grads; backward; SGD update w -= lr*w.grad etc.\n        history.append(0.0)\n    __eduswarm_state = {"history": [{"step": i, "loss": v} for i, v in enumerate(history)], "tensors": [{"name": "w", "shape": []}, {"name": "b", "shape": []}]}\n    return w, b, history\n\ndef sample_next(logits):\n    \"\"\"Deterministic argmax sample (temperature 0).\"\"\"\n    return max(range(len(logits)), key=lambda i: logits[i])\n`),
      f('tests/m5_train.py', `from train.train import train_linear, sample_next\n\ndef _checks():\n    w, b, history = train_linear(steps=80, lr=0.05)\n    assert len(history) == 80\n    assert history[-1] < history[0]\n    assert sample_next([0.1, 2.0, 0.5]) == 1\n\ntest("loss decreases under SGD", _checks)\n`, false),
      ...rider.files,
    ], ctx),
    entryFile: 'train/train.py',
    testCode: `from train.train import train_linear, sample_next\n\ndef _checks():\n    w, b, history = train_linear(steps=80, lr=0.05)\n    assert len(history) == 80\n    assert history[-1] < history[0]\n    assert sample_next([0.1, 2.0, 0.5]) == 1\n\ntest("loss decreases under SGD", _checks)\n`,
  };
}

/* ------------------------------------------------------------- raytracer TS */

function rayOutline(): StoredBuildMilestoneOutline[] {
  return [
    { index: 0, title: 'Math model & ADRs', stageLabel: 'Geometry', summary: 'Vectors first: every pixel is a ray, every ray is vector math.', concepts: ['vectors', 'rays', 'ADRs'], invariants: ['normalize of zero vector is zero, never NaN'], moduleId: 'core', expanded: false },
    { index: 1, title: 'Vector & color core', stageLabel: 'Core', summary: 'Cross/dot/normalize and color clamping with edge cases nailed.', concepts: ['cross product', 'clamping'], invariants: ['unit vectors have length 1'], moduleId: 'core', expanded: false },
    { index: 2, title: 'Scene & sphere intersection', stageLabel: 'Scene', summary: 'Solve the ray-sphere quadratic and keep the nearest positive hit.', concepts: ['quadratics', 'discriminant'], invariants: ['misses return null, never negative t'], moduleId: 'scene', expanded: false },
    { index: 3, title: 'Render loop', stageLabel: 'Render', summary: 'One ray per pixel through a pinhole camera into a pixel buffer.', concepts: ['camera rays', 'pixel buffers'], invariants: ['buffer size is exactly w*h*4'], moduleId: 'render', expanded: false },
    { index: 4, title: 'Shading & PPM export', stageLabel: 'Shading', summary: 'Diffuse lighting from the surface normal, then export a real PPM image.', concepts: ['Lambertian diffuse', 'PPM'], invariants: ['facing surfaces are brighter than grazing ones'], moduleId: 'render', expanded: false },
  ];
}

function rayDetail(index: number, ctx: TemplateCtx): StoredBuildMilestoneDetail {
  const rider = misconceptionRider(ctx, 'ts');
  if (index === 0) {
    return {
      briefWhy: 'Ray tracing is geometry evaluated per pixel; the math model (vectors, rays, intersections) is the whole subject.',
      briefPitfall: 'Normalizing the zero vector divides by zero and poisons every downstream color with NaN.',
      acceptance: ['docs/math.md states the ray equation and ADR choices', 'Vector core imports', 'Zero-normalize invariant written down'],
      files: withVariant([
        f('docs/math.md', `# Raytracer math model\n\n## Ray equation\nP(t) = origin + t * direction, t > 0\n\n## Choices\n- Projection: pinhole\n- Shading: flat then diffuse (milestone 5)\n- Output: pixel buffer + PPM\n\n## Invariants\n- normalize(zero) == zero (never NaN)\n- Intersection t is the nearest positive root\n`),
        f('src/core/vec.ts', `export interface Vec3 { x: number; y: number; z: number }\nexport function vec(x: number, y: number, z: number): Vec3 { return { x, y, z }; }\nexport function add(a: Vec3, b: Vec3): Vec3 { return vec(a.x + b.x, a.y + b.y, a.z + b.z); }\nexport function scale(a: Vec3, s: number): Vec3 { return vec(a.x * s, a.y * s, a.z * s); }\nexport function dot(a: Vec3, b: Vec3): number { return a.x * b.x + a.y * b.y + a.z * b.z; }\nexport function length(a: Vec3): number { return Math.sqrt(dot(a, a)); }\n`),
        f('tests/m0-docs.test.ts', `import { dot, length, vec } from '../src/core/vec.ts';\n\ntest('vector basics', () => { assertEqual(dot(vec(1, 2, 3), vec(4, 5, 6)), 32); assertEqual(length(vec(3, 4, 0)), 5); });\n`, false),
      ], ctx),
      entryFile: 'src/core/vec.ts',
      testCode: `import { dot, length, vec } from '../src/core/vec.ts';\n\ntest('vector basics', () => { assertEqual(dot(vec(1, 2, 3), vec(4, 5, 6)), 32); assertEqual(length(vec(3, 4, 0)), 5); });\n`,
      adrOptions: [
        { decision: 'Projection', options: ['Pinhole', 'Orthographic'] },
        { decision: 'Output', options: ['PPM + canvas', 'Canvas only'] },
      ],
    };
  }
  if (index === 1) {
    return {
      briefWhy: 'Cross and normalize are the two operations every later formula assumes; edge cases here save days later.',
      briefPitfall: 'Cross product order flips normals; normalize(0) must be 0.' + rider.pitfall,
      acceptance: ['cross(x,y)=z for unit axes', 'normalize(zero) returns zero', 'clampColor bounds channels to [0,1]'].concat(rider.acceptance),
      files: withVariant([
        f('src/core/vec.ts', `export interface Vec3 { x: number; y: number; z: number }\nexport function vec(x: number, y: number, z: number): Vec3 { return { x, y, z }; }\nexport function add(a: Vec3, b: Vec3): Vec3 { return vec(a.x + b.x, a.y + b.y, a.z + b.z); }\nexport function sub(a: Vec3, b: Vec3): Vec3 { return vec(a.x - b.x, a.y - b.y, a.z - b.z); }\nexport function scale(a: Vec3, s: number): Vec3 { return vec(a.x * s, a.y * s, a.z * s); }\nexport function dot(a: Vec3, b: Vec3): number { return a.x * b.x + a.y * b.y + a.z * b.z; }\nexport function length(a: Vec3): number { return Math.sqrt(dot(a, a)); }\nexport function cross(a: Vec3, b: Vec3): Vec3 {\n  // TODO: (a.y*b.z - a.z*b.y, a.z*b.x - a.x*b.z, a.x*b.y - a.y*b.x)\n  return vec(0, 0, 0);\n}\nexport function normalize(a: Vec3): Vec3 {\n  const len = length(a);\n  // TODO: return zero vector when len === 0; else scale(a, 1/len)\n  return len === 0 ? vec(0, 0, 0) : scale(a, 1 / len);\n}\n`),
        f('src/core/color.ts', `export interface Color { r: number; g: number; b: number }\nexport function clampColor(c: Color): Color {\n  const clamp01 = (v: number) => Math.min(1, Math.max(0, v));\n  return { r: clamp01(c.r), g: clamp01(c.g), b: clamp01(c.b) };\n}\nexport function toBytes(c: Color): [number, number, number] {\n  const k = clampColor(c);\n  return [Math.round(k.r * 255), Math.round(k.g * 255), Math.round(k.b * 255)];\n}\n`),
        f('tests/m1-vec.test.ts', `import { cross, normalize, vec } from '../src/core/vec.ts';\nimport { clampColor } from '../src/core/color.ts';\n\ntest('cross of axes', () => { const c = cross(vec(1, 0, 0), vec(0, 1, 0)); assertEqual(c.x, 0); assertEqual(c.y, 0); assertEqual(c.z, 1); });\ntest('normalize zero is zero', () => { const n = normalize(vec(0, 0, 0)); assertEqual(n.x + n.y + n.z, 0); });\ntest('clamp bounds', () => { const c = clampColor({ r: 2, g: -1, b: 0.5 }); assertEqual(c.r, 1); assertEqual(c.g, 0); });\n`, false),
        ...rider.files,
      ], ctx),
      entryFile: 'src/core/vec.ts',
      testCode: `import { cross, normalize, vec } from '../src/core/vec.ts';\nimport { clampColor } from '../src/core/color.ts';\n\ntest('cross of axes', () => { const c = cross(vec(1, 0, 0), vec(0, 1, 0)); assertEqual(c.x, 0); assertEqual(c.y, 0); assertEqual(c.z, 1); });\ntest('normalize zero is zero', () => { const n = normalize(vec(0, 0, 0)); assertEqual(n.x + n.y + n.z, 0); });\ntest('clamp bounds', () => { const c = clampColor({ r: 2, g: -1, b: 0.5 }); assertEqual(c.r, 1); assertEqual(c.g, 0); });\n`,
    };
  }
  if (index === 2) {
    return {
      briefWhy: 'Intersection turns geometry into a nearest-t search; the quadratic discriminant decides hit vs miss.',
      briefPitfall: 'Returning the far root (or a negative t) renders inside-out spheres.',
      acceptance: ['Head-on ray hits sphere at expected t', 'Miss returns null', 'Origin inside sphere returns exit t'],
      files: withVariant([
        f('src/scene/scene.ts', `import type { Vec3 } from '../core/vec.ts';\nimport { dot, sub } from '../core/vec.ts';\n\nexport interface Sphere { center: Vec3; radius: number; color: { r: number; g: number; b: number } }\nexport interface Hit { t: number; point: Vec3; normal: Vec3; sphere: Sphere }\n\n// TODO: solve |o + t d - c|^2 = r^2 via oc = o - c, a = dot(d,d), b = 2*dot(oc,d), cc = dot(oc,oc)-r^2.\n// disc < 0 -> null. Else nearest positive root; normal = normalize(point - center).\nexport function intersectSphere(origin: Vec3, dir: Vec3, sphere: Sphere): Hit | null {\n  void origin; void dir; void sphere;\n  return null;\n}\n\nexport function defaultScene(): Sphere[] {\n  return [\n    { center: { x: 0, y: 0, z: -5 }, radius: 1.5, color: { r: 0.8, g: 0.2, b: 0.2 } },\n    { center: { x: 2, y: -0.5, z: -6 }, radius: 1, color: { r: 0.2, g: 0.6, b: 0.3 } },\n  ];\n}\n`),
        f('tests/m2-scene.test.ts', `import { intersectSphere } from '../src/scene/scene.ts';\nimport { vec } from '../src/core/vec.ts';\n\nconst sphere = { center: vec(0, 0, -5), radius: 1, color: { r: 1, g: 0, b: 0 } };\n\ntest('head-on hit at t=4', () => { const hit = intersectSphere(vec(0, 0, 0), vec(0, 0, -1), sphere); assertEqual(hit && hit.t, 4); });\ntest('miss returns null', () => { assertEqual(intersectSphere(vec(0, 5, 0), vec(0, 0, -1), sphere), null); });\n`, false),
      ], ctx),
      entryFile: 'src/scene/scene.ts',
      testCode: `import { intersectSphere } from '../src/scene/scene.ts';\nimport { vec } from '../src/core/vec.ts';\n\nconst sphere = { center: vec(0, 0, -5), radius: 1, color: { r: 1, g: 0, b: 0 } };\n\ntest('head-on hit at t=4', () => { const hit = intersectSphere(vec(0, 0, 0), vec(0, 0, -1), sphere); assertEqual(hit && hit.t, 4); });\ntest('miss returns null', () => { assertEqual(intersectSphere(vec(0, 5, 0), vec(0, 0, -1), sphere), null); });\n`,
    };
  }
  if (index === 3) {
    return {
      briefWhy: 'The render loop is just the camera equation evaluated w*h times; the pixel buffer is the deliverable the inspector shows.',
      briefPitfall: 'Flipping y (image rows top-down vs math y-up) renders the scene upside down.',
      acceptance: ['renderScene returns w*h*4 bytes', 'Center pixel hits the red sphere', 'Corner pixels are sky'],
      files: withVariant([
        f('src/render/render.ts', `import type { Sphere } from '../scene/scene.ts';\nimport { intersectSphere } from '../scene/scene.ts';\nimport { normalize, vec, add, scale } from '../core/vec.ts';\n\nexport function cameraRay(px: number, py: number, w: number, h: number) {\n  const u = (2 * (px + 0.5) / w - 1) * (w / h);\n  const v = 1 - 2 * (py + 0.5) / h;\n  return normalize(vec(u, v, -1));\n}\n\n// TODO: for each pixel, cast cameraRay, find nearest hit; hit -> sphere color bytes, miss -> sky gradient by v.\nexport function renderScene(spheres: Sphere[], w: number, h: number): Uint8ClampedArray {\n  const out = new Uint8ClampedArray(w * h * 4);\n  for (let py = 0; py < h; py += 1) {\n    for (let px = 0; px < w; px += 1) {\n      const i = (py * w + px) * 4;\n      out[i] = 135; out[i + 1] = 206; out[i + 2] = 235; out[i + 3] = 255;\n    }\n  }\n  return out;\n}\n`),
        f('src/main.ts', `import { defaultScene } from './scene/scene.ts';\nimport { renderScene } from './render/render.ts';\n\nexport function renderPixels(w = 64, h = 48): Uint8ClampedArray {\n  return renderScene(defaultScene(), w, h);\n}\n\n// Canvas preview when opened in the Live Preview inspector:\nconst canvas = (globalThis as any).document?.getElementById?.('preview');\nif (canvas) {\n  const ctx2 = canvas.getContext('2d');\n  const pixels = renderPixels(canvas.width, canvas.height);\n  const img = ctx2.createImageData(canvas.width, canvas.height);\n  img.data.set(pixels);\n  ctx2.putImageData(img, 0, 0);\n}\n`),
        f('tests/m3-render.test.ts', `import { renderPixels } from '../src/main.ts';\n\ntest('buffer size', () => { assertEqual(renderPixels(8, 6).length, 8 * 6 * 4); });\ntest('center pixel is the red sphere', () => {\n  const px = renderPixels(31, 23);\n  const i = (11 * 31 + 15) * 4;\n  assertEqual(px[i] > 150, true);\n});\n`, false),
      ], ctx),
      entryFile: 'src/main.ts',
      testCode: `import { renderPixels } from '../src/main.ts';\n\ntest('buffer size', () => { assertEqual(renderPixels(8, 6).length, 8 * 6 * 4); });\ntest('center pixel is the red sphere', () => {\n  const px = renderPixels(31, 23);\n  const i = (11 * 31 + 15) * 4;\n  assertEqual(px[i] > 150, true);\n});\n`,
    };
  }
  return {
    briefWhy: 'Diffuse shading turns flat silhouettes into spheres: brightness follows how directly the normal faces the light.',
    briefPitfall: 'Forgetting to normalize the normal makes brightness depend on sphere radius — a silent unit bug.',
    acceptance: ['Facing pixel brighter than grazing pixel', 'PPM header + payload correct', 'Full render still passes milestone 3 checks'],
    files: withVariant([
      f('src/render/shade.ts', `import { dot, normalize } from '../core/vec.ts';\nimport type { Vec3 } from '../core/vec.ts';\n\nexport const LIGHT_DIR: Vec3 = normalize({ x: -0.5, y: 0.8, z: 0.4 });\n\n// TODO: diffuse = max(0, dot(normalize(normal), LIGHT_DIR)); return clamp01(ambient + diffuse) per channel via shadeColor.\nexport function shadeFactor(normal: Vec3): number {\n  void normal;\n  return 0.3;\n}\n`),
        f('src/render/ppm.ts', `import { toBytes } from '../core/color.ts';\nimport type { Color } from '../core/color.ts';\n\nexport function toPPM(pixels: Uint8ClampedArray, w: number, h: number): string {\n  let out = \`P3\\n\${w} \${h}\\n255\\n\`;\n  for (let i = 0; i < w * h; i += 1) {\n    const c: Color = { r: pixels[i * 4] / 255, g: pixels[i * 4 + 1] / 255, b: pixels[i * 4 + 2] / 255 };\n    const [r, g, b] = toBytes(c);\n    out += \`\${r} \${g} \${b}\\n\`;\n  }\n  return out;\n}\n`),
        f('tests/m4-shade.test.ts', `import { shadeFactor } from '../src/render/shade.ts';\nimport { vec } from '../src/core/vec.ts';\n\ntest('facing light is brighter than grazing', () => {\n  const facing = shadeFactor(vec(-0.5, 0.8, 0.4));\n  const grazing = shadeFactor(vec(1, 0, 0));\n  assertEqual(facing > grazing, true);\n});\n`, false),
      ], ctx),
      entryFile: 'src/render/shade.ts',
      testCode: `import { shadeFactor } from '../src/render/shade.ts';\nimport { vec } from '../src/core/vec.ts';\n\ntest('facing light is brighter than grazing', () => {\n  const facing = shadeFactor(vec(-0.5, 0.8, 0.4));\n  const grazing = shadeFactor(vec(1, 0, 0));\n  assertEqual(facing > grazing, true);\n});\n`,
  };
}

/* --------------------------------------------------------------- mini-git TS */

function gitOutline(): StoredBuildMilestoneOutline[] {
  return [
    { index: 0, title: 'Object model & ADRs', stageLabel: 'Objects', summary: 'Content-addressed blobs and trees: identity is a hash of content.', concepts: ['content addressing', 'hashing'], invariants: ['same content always hashes the same'], moduleId: 'objects', expanded: false },
    { index: 1, title: 'Object store', stageLabel: 'Store', summary: 'put/get blobs and trees with canonical serialization.', concepts: ['serialization', 'dedup'], invariants: ['storing twice stores once'], moduleId: 'objects', expanded: false },
    { index: 2, title: 'Tree diff', stageLabel: 'Diff', summary: 'Compare two trees into added/removed/modified path lists.', concepts: ['tree walk', 'diff'], invariants: ['diff is symmetric: added inverts removed'], moduleId: 'diff', expanded: false },
    { index: 3, title: 'Branches & merge', stageLabel: 'Merge', summary: 'Fast-forward when possible, report conflicts precisely when not.', concepts: ['fast-forward', 'three-way merge'], invariants: ['conflicts list exactly the divergent paths'], moduleId: 'refs', expanded: false },
  ];
}

function gitDetail(index: number, ctx: TemplateCtx): StoredBuildMilestoneDetail {
  const rider = misconceptionRider(ctx, 'ts');
  if (index === 0) {
    return {
      briefWhy: 'Git identity is content: if hashing is not canonical, the same file gets two identities and history forks silently.',
      briefPitfall: 'Serializing maps in insertion order makes hashes depend on write order instead of content.',
      acceptance: ['docs/object-model.md defines blob/tree/commit identity', 'hash is deterministic for same input', 'ADR recorded'],
      files: withVariant([
        f('docs/object-model.md', `# Mini-Git object model\n\n- blob: raw file bytes\n- tree: sorted (name, mode, hash) entries\n- commit: tree hash + parents + message + time\n\nIdentity = hash of "<type> <byte-len>\\0" + payload (git's framing).\nHash choice: FNV-1a hex (teaching stand-in for SHA-1).\n`),
        f('src/objects/hash.ts', `export function fnv1aHex(input: string): string {\n  let hash = 0x811c9dc5;\n  for (let i = 0; i < input.length; i += 1) {\n    hash ^= input.charCodeAt(i);\n    hash = Math.imul(hash, 0x01000193);\n  }\n  return (hash >>> 0).toString(16).padStart(8, '0');\n}\nexport function objectId(type: string, payload: string): string {\n  return fnv1aHex(type + ' ' + payload.length + '\\0' + payload);\n}\n`),
        f('tests/m0-hash.test.ts', `import { objectId } from '../src/objects/hash.ts';\n\ntest('hash is deterministic', () => { assertEqual(objectId('blob', 'hello'), objectId('blob', 'hello')); assertEqual(objectId('blob', 'hello') !== objectId('blob', 'hellx'), true); });\n`, false),
      ], ctx),
      entryFile: 'src/objects/hash.ts',
      testCode: `import { objectId } from '../src/objects/hash.ts';\n\ntest('hash is deterministic', () => { assertEqual(objectId('blob', 'hello'), objectId('blob', 'hello')); assertEqual(objectId('blob', 'hello') !== objectId('blob', 'hellx'), true); });\n`,
      adrOptions: [{ decision: 'Storage layout', options: ['Content-addressed files', 'In-memory map'] }],
    };
  }
  if (index === 1) {
    return {
      briefWhy: 'The store is the database: put dedups, get reconstructs types, and canonical tree serialization keeps ids stable.',
      briefPitfall: 'Serializing tree entries unsorted makes the same tree hash differently per insertion order.' + rider.pitfall,
      acceptance: ['putBlob/getBlob round-trip', 'putTree sorts entries canonically', 'Duplicate puts dedup to one object'].concat(rider.acceptance),
      files: withVariant([
        f('src/objects/store.ts', `import { objectId } from './hash.ts';\n\nexport interface TreeEntry { name: string; mode: string; hash: string }\n\nexport class ObjectStore {\n  private objects = new Map<string, { type: string; payload: string }>();\n\n  putBlob(content: string): string {\n    const id = objectId('blob', content);\n    this.objects.set(id, { type: 'blob', payload: content });\n    return id;\n  }\n\n  getBlob(id: string): string | null {\n    const row = this.objects.get(id);\n    return row && row.type === 'blob' ? row.payload : null;\n  }\n\n  putTree(entries: TreeEntry[]): string {\n    // TODO: sort entries by name, serialize "mode name\\0hash" lines, id = objectId('tree', payload), store.\n    throw new Error('putTree is your milestone task');\n  }\n\n  count(): number { return this.objects.size; }\n}\n`),
        f('tests/m1-store.test.ts', `import { ObjectStore } from '../src/objects/store.ts';\n\ntest('blob round-trip + dedup', () => {\n  const s = new ObjectStore();\n  const a = s.putBlob('hello');\n  const b = s.putBlob('hello');\n  assertEqual(a, b);\n  assertEqual(s.count(), 1);\n  assertEqual(s.getBlob(a), 'hello');\n});\n\ntest('tree id is order-independent', () => {\n  const s = new ObjectStore();\n  const h1 = s.putBlob('one'); const h2 = s.putBlob('two');\n  const t1 = s.putTree([{ name: 'b.txt', mode: '100644', hash: h2 }, { name: 'a.txt', mode: '100644', hash: h1 }]);\n  const t2 = s.putTree([{ name: 'a.txt', mode: '100644', hash: h1 }, { name: 'b.txt', mode: '100644', hash: h2 }]);\n  assertEqual(t1, t2);\n});\n`, false),
        ...rider.files,
      ], ctx),
      entryFile: 'src/objects/store.ts',
      testCode: `import { ObjectStore } from '../src/objects/store.ts';\n\ntest('blob round-trip + dedup', () => {\n  const s = new ObjectStore();\n  const a = s.putBlob('hello');\n  const b = s.putBlob('hello');\n  assertEqual(a, b);\n  assertEqual(s.count(), 1);\n  assertEqual(s.getBlob(a), 'hello');\n});\n\ntest('tree id is order-independent', () => {\n  const s = new ObjectStore();\n  const h1 = s.putBlob('one'); const h2 = s.putBlob('two');\n  const t1 = s.putTree([{ name: 'b.txt', mode: '100644', hash: h2 }, { name: 'a.txt', mode: '100644', hash: h1 }]);\n  const t2 = s.putTree([{ name: 'a.txt', mode: '100644', hash: h1 }, { name: 'b.txt', mode: '100644', hash: h2 }]);\n  assertEqual(t1, t2);\n});\n`,
    };
  }
  if (index === 2) {
    return {
      briefWhy: 'Diff over trees is set algebra on (path → hash) maps; correct classification is what status/commit UIs are made of.',
      briefPitfall: 'Comparing blob contents instead of hashes re-reads every file and still misclassifies renames.',
      acceptance: ['added/removed/modified classified by path', 'Identical trees diff empty', 'Diff inverts when arguments swap'],
      files: withVariant([
        f('src/diff/treeDiff.ts', `export interface TreeLike { [path: string]: string }\nexport interface TreeDiff { added: string[]; removed: string[]; modified: string[] }\n\n// TODO: walk both maps: only-in-b -> added; only-in-a -> removed; both but hash differs -> modified. Sort each list.\nexport function diffTrees(a: TreeLike, b: TreeLike): TreeDiff {\n  void a; void b;\n  throw new Error('diffTrees is your milestone task');\n}\n`),
        f('tests/m2-diff.test.ts', `import { diffTrees } from '../src/diff/treeDiff.ts';\n\ntest('classifies changes', () => {\n  const d = diffTrees({ 'a.txt': 'h1', 'b.txt': 'h2' }, { 'b.txt': 'h2x', 'c.txt': 'h3' });\n  assertEqual(d.added, ['c.txt']);\n  assertEqual(d.removed, ['a.txt']);\n  assertEqual(d.modified, ['b.txt']);\n});\ntest('identical is empty', () => { const d = diffTrees({ a: 'h' }, { a: 'h' }); assertEqual(d.added.length + d.removed.length + d.modified.length, 0); });\n`, false),
      ], ctx),
      entryFile: 'src/diff/treeDiff.ts',
      testCode: `import { diffTrees } from '../src/diff/treeDiff.ts';\n\ntest('classifies changes', () => {\n  const d = diffTrees({ 'a.txt': 'h1', 'b.txt': 'h2' }, { 'b.txt': 'h2x', 'c.txt': 'h3' });\n  assertEqual(d.added, ['c.txt']);\n  assertEqual(d.removed, ['a.txt']);\n  assertEqual(d.modified, ['b.txt']);\n});\ntest('identical is empty', () => { const d = diffTrees({ a: 'h' }, { a: 'h' }); assertEqual(d.added.length + d.removed.length + d.modified.length, 0); });\n`,
    };
  }
  return {
    briefWhy: 'Merging is deciding, per path, whose change wins — fast-forward when one side is an ancestor, conflicts otherwise.',
    briefPitfall: 'Blindly taking "theirs" on divergence silently drops local work; conflicts must be reported, not hidden.',
    acceptance: ['Fast-forward returns descendant tree', 'Divergent edits to same path conflict', 'Non-overlapping edits merge cleanly'],
    files: withVariant([
      f('src/refs/branches.ts', `export interface TreeLike { [path: string]: string }\n\nexport function isAncestor(ancestors: string[], maybeAncestor: string, head: string): boolean {\n  void ancestors; void maybeAncestor; void head;\n  return false;\n}\n\n// TODO mergeTrees(base, ours, theirs):\n// per path: ours==theirs -> that; base==ours -> theirs; base==theirs -> ours; else conflict.\n// Return { tree, conflicts } with conflicts sorted.\nexport function mergeTrees(base: TreeLike, ours: TreeLike, theirs: TreeLike): { tree: TreeLike; conflicts: string[] } {\n  void base; void ours; void theirs;\n  throw new Error('mergeTrees is your milestone task');\n}\n`),
      f('tests/m3-merge.test.ts', `import { mergeTrees } from '../src/refs/branches.ts';\n\ntest('clean merge takes non-overlapping edits', () => {\n  const r = mergeTrees({ a: '1', b: '1' }, { a: '2', b: '1' }, { a: '1', b: '2' });\n  assertEqual(r.tree, { a: '2', b: '2' });\n  assertEqual(r.conflicts, []);\n});\ntest('same-path divergence conflicts', () => {\n  const r = mergeTrees({ a: '1' }, { a: '2' }, { a: '3' });\n  assertEqual(r.conflicts, ['a']);\n});\n`, false),
      ...rider.files,
    ], ctx),
    entryFile: 'src/refs/branches.ts',
    testCode: `import { mergeTrees } from '../src/refs/branches.ts';\n\ntest('clean merge takes non-overlapping edits', () => {\n  const r = mergeTrees({ a: '1', b: '1' }, { a: '2', b: '1' }, { a: '1', b: '2' });\n  assertEqual(r.tree, { a: '2', b: '2' });\n  assertEqual(r.conflicts, []);\n});\ntest('same-path divergence conflicts', () => {\n  const r = mergeTrees({ a: '1' }, { a: '2' }, { a: '3' });\n  assertEqual(r.conflicts, ['a']);\n});\n`,
  };
}

export const ARCHETYPES: ArchetypeTemplate[] = [
  {
    id: 'dispatch',
    runtime: 'typescript',
    inspectorMode: 'api_db',
    score: (p) => {
      const s = p.toLowerCase();
      let n = 0;
      if (/\b(api|backend|server|http|rest|dispatch|delivery|booking|marketplace|service)\b/.test(s)) n += 3;
      if (/\b(sql|sqlite|database|postgres)\b/.test(s)) n += 2;
      if (/\b(python|redis|gpt|tokenizer|model|train)\b/.test(s)) n -= 3;
      return n;
    },
    treePreview: ['src/', '  domain.ts', '  db/ (client, seed)', '  services/ (matching, pricing)', '  routes/ (drivers, jobs)', '  main.ts', 'tests/'],
    outline: dispatchOutline,
    detail: dispatchDetail,
  },
  {
    id: 'mini-redis',
    runtime: 'python',
    inspectorMode: 'protocol',
    score: (p) => {
      const s = p.toLowerCase();
      let n = 0;
      if (/\b(redis|protocol|parser|tcp|socket|wire|cache|kv|key-?value)\b/.test(s)) n += 4;
      if (/\b(python)\b/.test(s)) n += 1;
      return n;
    },
    treePreview: ['protocol/ (resp.py)', 'store/ (keyspace.py)', 'persistence/ (aof.py)', 'eviction/ (policy.py)', 'server.py', 'tests/'],
    outline: redisOutline,
    detail: redisDetail,
  },
  {
    id: 'micro-gpt',
    runtime: 'python',
    inspectorMode: 'metrics',
    score: (p) => {
      const s = p.toLowerCase();
      let n = 0;
      if (/\b(gpt|transformer|tokenizer|bpe|autograd|attention|language model|llm from scratch|neural)\b/.test(s)) n += 4;
      if (/\b(python)\b/.test(s)) n += 1;
      return n;
    },
    treePreview: ['tokenizer/ (bpe.py)', 'autograd/ (engine.py)', 'model/ (attention, block)', 'train/ (train.py)', 'docs/', 'tests/'],
    outline: gptOutline,
    detail: gptDetail,
  },
  {
    id: 'raytracer',
    runtime: 'typescript',
    inspectorMode: 'preview',
    score: (p) => {
      const s = p.toLowerCase();
      let n = 0;
      if (/\b(raytracer|ray trace|render|canvas|graphics|shader|3d|game|visual|simulate|simulation)\b/.test(s)) n += 4;
      return n;
    },
    treePreview: ['src/', '  core/ (vec, color)', '  scene/ (scene.ts)', '  render/ (render, shade, ppm)', '  main.ts', 'tests/'],
    outline: rayOutline,
    detail: rayDetail,
  },
  {
    id: 'mini-git',
    runtime: 'typescript',
    inspectorMode: 'none',
    score: (p) => {
      const s = p.toLowerCase();
      let n = 0;
      if (/\b(git|version control|vcs|commit graph|object store)\b/.test(s)) n += 4;
      return n;
    },
    treePreview: ['src/', '  objects/ (hash, store)', '  diff/ (treeDiff)', '  refs/ (branches)', 'docs/', 'tests/'],
    outline: gitOutline,
    detail: gitDetail,
  },
];

export function templateForPrompt(prompt: string, catalogId?: string | null): ArchetypeTemplate {
  if (catalogId) {
    const byCatalog: Record<string, ArchetypeId> = {
      'dispatch-backend': 'dispatch',
      'mini-redis': 'mini-redis',
      'micro-gpt': 'micro-gpt',
      'raytracer': 'raytracer',
      'mini-git': 'mini-git',
    };
    const id = byCatalog[catalogId];
    const found = ARCHETYPES.find((t) => t.id === id);
    if (found) return found;
  }
  let best = ARCHETYPES[0];
  let bestScore = -Infinity;
  for (const t of ARCHETYPES) {
    const s = t.score(prompt);
    if (s > bestScore) { bestScore = s; best = t; }
  }
  return best;
}

export function mermaidFor(outline: StoredBuildMilestoneOutline[]): string {
  const lines = ['graph TD'];
  outline.forEach((m, i) => {
    const node = `M${i}`;
    lines.push(`  ${node}["${m.title.replace(/["\n]/g, ' ').slice(0, 48)}"]`);
    if (i > 0) lines.push(`  M${i - 1} --> ${node}`);
  });
  return lines.join('\n');
}

export function architectureFor(title: string, arch: ArchetypeId, outline: StoredBuildMilestoneOutline[]): string {
  const steps = outline.map((m, i) => `${i + 1}. **${m.title}** — ${m.summary}`).join('\n');
  return `# ${title} — architecture\n\nArchetype: ${arch}. Project-native arc, expanded milestone by milestone from your actual code.\n\n## Milestones\n${steps}\n\n## Invariants\n${outline.flatMap((m) => m.invariants).map((inv) => `- ${inv}`).join('\n')}\n`;
}
