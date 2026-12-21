/**
 * Craft Build (Part 3) pure helpers: wire normalisation, focus sentinels,
 * safe SVG cleanup and the deterministic offline fallback blueprint.
 *
 * Everything is data/config driven: compiled blueprints come from the runtime
 * (or the local fallback) and are validated against one contract here before
 * storage. The local fallback is a generic progressive project (CoreStore for
 * JS/Python, core_items schema for SQL) labelled `generatedBy: 'local'`.
 */
import { createHash } from 'node:crypto';
import {
  isValidIdempotencyKey,
  sanitizeNarrative,
  sanitizeTagList,
  sanitizeText,
  type BuildCommit,
  type BuildRuntime,
  type BuildStarterFile,
  type BuildVerificationStatus,
  type StoredBuildBlueprint,
  type StoredBuildSession,
} from './schemas.js';

export const BUILD_SENTINEL_START = '<EDUSWARM_FOCUS_START>';
export const BUILD_SENTINEL_END = '<EDUSWARM_FOCUS_END>';
export const BUILD_MIN_COMMITS = 1;
export const BUILD_MAX_COMMITS = 8;
export const BUILD_MAX_REPAIRS = 2;
export const BUILD_MAX_STARTER_FILES = 20;
export const BUILD_MAX_STARTER_BYTES = 64_000;
export const BUILD_MAX_CODE_BYTES = 40_000;
export const BUILD_MAX_TEST_BYTES = 20_000;
export const BUILD_MAX_WORKSPACE_FILES = 40;
export const BUILD_MAX_WORKSPACE_CHARS = 120_000;

export const BUILD_RUNTIMES: BuildRuntime[] = ['webworker_js', 'pyodide', 'sqljs', 'cloud_sandbox'];
const DIFFICULTIES: Array<'beginner' | 'intermediate' | 'advanced'> = ['beginner', 'intermediate', 'advanced'];

export class BuildSchemaError extends Error {
  constructor(message: string, readonly details: string[] = []) {
    super(message);
    this.name = 'BuildSchemaError';
  }
}

/* --------------------------------------------------------------- runtime */

export function normalizeBuildRuntime(value: unknown): BuildRuntime {
  const text = String(value ?? '').trim().toLowerCase().replace(/-/g, '_');
  const aliases: Record<string, BuildRuntime> = {
    js: 'webworker_js', javascript: 'webworker_js', typescript: 'webworker_js', ts: 'webworker_js',
    webworker: 'webworker_js', webworker_js: 'webworker_js',
    python: 'pyodide', py: 'pyodide', pyodide: 'pyodide',
    sql: 'sqljs', sqlite: 'sqljs', sqljs: 'sqljs',
    cloud: 'cloud_sandbox', cloud_sandbox: 'cloud_sandbox',
  };
  return aliases[text] || 'webworker_js';
}

export function languageForRuntime(runtime: BuildRuntime): string {
  switch (normalizeBuildRuntime(runtime)) {
    case 'pyodide': return 'python';
    case 'sqljs': return 'sql';
    case 'cloud_sandbox': return 'text';
    default: return 'javascript';
  }
}

export function normalizeDifficulty(value: unknown): 'beginner' | 'intermediate' | 'advanced' {
  const text = String(value ?? '').trim().toLowerCase();
  return (DIFFICULTIES as string[]).includes(text) ? (text as 'beginner' | 'intermediate' | 'advanced') : 'intermediate';
}

export function normalizeTrack(value: unknown): string {
  const text = String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  return text.slice(0, 40) || 'read_practical';
}

function defaultFocusFile(runtime: BuildRuntime): string {
  switch (runtime) {
    case 'pyodide': return 'core.py';
    case 'sqljs': return 'schema.sql';
    case 'cloud_sandbox': return 'main.txt';
    default: return 'src/core.js';
  }
}

/* --------------------------------------------------------------- cleaning */

export function cleanBuildText(value: unknown, limit = 400): string {
  let text = String(value ?? '');
  text = text.replace(/<(script|style|iframe|object|embed)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ');
  text = text.replace(/<\/?[A-Za-z][^>]*>/g, ' ');
  // eslint-disable-next-line no-control-regex
  text = text.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, ' ');
  return text.replace(/\s+/g, ' ').trim().slice(0, limit);
}

export function cleanBuildProse(value: unknown, limit = 4000): string {
  let text = String(value ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  text = text.replace(/<(script|style|iframe|object|embed)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ');
  // eslint-disable-next-line no-control-regex
  text = text.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, ' ');
  const lines = text.split('\n').map((line) => line.replace(/[ \t]+/g, ' ').trim()).filter(Boolean);
  return lines.join('\n').trim().slice(0, limit);
}

export function cleanBuildCode(value: unknown, limit = BUILD_MAX_CODE_BYTES): string {
  // eslint-disable-next-line no-control-regex
  return String(value ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\x00/g, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '').replace(/^\n+|\n+$/g, '').slice(0, limit);
}

/** Allow only inert inline SVG: no scripts, handlers, foreignObject or URLs. */
export function sanitizeBuildSvg(value: unknown, limit = 20_000): string {
  let text = String(value ?? '').replace(/\x00/g, '').trim();
  if (!text || !/<svg/i.test(text)) return '';
  text = text.replace(/<!--[\s\S]*?-->/g, '');
  for (const tag of ['script', 'foreignObject', 'iframe', 'object', 'embed', 'style', 'image', 'use']) {
    text = text.replace(new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}\\s*>`, 'gi'), '');
    text = text.replace(new RegExp(`<${tag}\\b[^>]*\\/?>`, 'gi'), '');
  }
  text = text.replace(/\son[a-z0-9_-]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  text = text.replace(/(javascript|data\s*:\s*text\/html)\s*:/gi, 'blocked:');
  text = text.replace(/\b((?:xlink:)?href)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi, (match, _attr, dq, sq, uq) => {
    const ref = String(dq ?? sq ?? uq ?? '').trim();
    return ref.startsWith('#') ? match : '';
  });
  return text.slice(0, limit);
}

export function sanitizeBuildPath(value: unknown, fallback = ''): string {
  let text = String(value ?? '').trim().replace(/\\/g, '/').replace(/^\.\/+/, '');
  if (!text || text.length > 160 || text.startsWith('/')) return fallback;
  const parts = text.split('/').filter((part) => part !== '' && part !== '.');
  if (!parts.length || parts.some((part) => part === '..')) return fallback;
  const cleaned = parts.map((part) => part.replace(/[^A-Za-z0-9._-]/g, '_'));
  return cleaned.join('/').slice(0, 160) || fallback;
}

function sanitizeFocusFile(value: unknown, runtime: BuildRuntime): string {
  const fallback = defaultFocusFile(runtime);
  let path = sanitizeBuildPath(value, fallback);
  if (!path) path = fallback;
  const expected: Partial<Record<BuildRuntime, string[]>> = {
    webworker_js: ['.js', '.ts', '.mjs', '.cjs'],
    pyodide: ['.py'],
    sqljs: ['.sql'],
  };
  const suffixes = expected[runtime];
  if (suffixes && !suffixes.some((suffix) => path.toLowerCase().endsWith(suffix))) {
    path = `${path}${suffixes[0]}`;
  }
  return path;
}

/* ------------------------------------------------------------- sentinels */

export function splitFocusZone(code: string): { start: number; end: number } | null {
  const start = code.indexOf(BUILD_SENTINEL_START);
  const end = code.indexOf(BUILD_SENTINEL_END);
  if (start < 0 || end < 0 || end <= start) return null;
  return { start, end };
}

/** Text between the sentinel lines (null when the sentinels are missing). */
export function focusZoneText(code: string): string | null {
  const zone = splitFocusZone(code);
  if (!zone) return null;
  const startLineEnd = code.indexOf('\n', zone.start);
  const bodyStart = startLineEnd >= 0 ? startLineEnd + 1 : zone.start + BUILD_SENTINEL_START.length;
  const endLineStart = code.lastIndexOf('\n', zone.end) + 1;
  if (endLineStart <= bodyStart) return '';
  return code.slice(bodyStart, endLineStart);
}

/** Remove sentinel markers while keeping the surrounding code valid. */
export function stripBuildSentinels(code: string): string {
  const out: string[] = [];
  for (const line of String(code || '').split('\n')) {
    if (!line.includes(BUILD_SENTINEL_START) && !line.includes(BUILD_SENTINEL_END)) {
      out.push(line);
      continue;
    }
    const residual = line.replace(BUILD_SENTINEL_START, '').replace(BUILD_SENTINEL_END, '').trim();
    const bare = residual.replace(/^(\/\/|#|--|\/\*|\*\/|;|\s)+/, '').trim();
    if (residual && bare) {
      out.push(line.replace(BUILD_SENTINEL_START, '').replace(BUILD_SENTINEL_END, ''));
    }
  }
  return out.join('\n');
}

/** Build a learner seed from a solved focus file by stubbing the focus zone. */
export function seedFromReference(reference: string, runtime: BuildRuntime, commitTitle = 'this focus zone'): string {
  const zone = splitFocusZone(reference);
  if (!zone) return reference;
  const startLineStart = reference.lastIndexOf('\n', zone.start) + 1;
  const endOfStartLine = reference.indexOf('\n', zone.start);
  const endLineStart = reference.lastIndexOf('\n', zone.end) + 1;
  const before = endOfStartLine >= 0 ? reference.slice(0, endOfStartLine + 1) : `${reference.slice(0, startLineStart)}\n`;
  const after = reference.slice(endLineStart);
  const startIndent = reference.slice(startLineStart, zone.start).match(/^\s*/)?.[0] || '';
  const endIndent = reference.slice(endLineStart, zone.end).match(/^\s*/)?.[0] || '';
  if (runtime === 'pyodide') {
    return `${before}${startIndent}pass\n${after}`;
  }
  if (runtime === 'sqljs') {
    return `${before}${startIndent}-- TODO: implement ${commitTitle}\n${endIndent}${after}`;
  }
  const comment = runtime === 'cloud_sandbox' ? '--' : '//';
  return `${before}${startIndent}${comment} TODO: implement ${commitTitle}\n${after}`;
}

/* --------------------------------------------------------------- hashing */

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function compiledBlueprintSlug(ownerId: string, cacheKey: string): string {
  return `compiled-${sha256Hex(`${ownerId}|${cacheKey}`).slice(0, 40)}`;
}

export function compiledCommitHash(runtime: string, title: string, index: number, commitTitle: string, contract: string): string {
  return sha256Hex(`${runtime}:${title}:${index}:${commitTitle}:${contract.slice(0, 120)}`).slice(0, 7);
}

/* ---------------------------------------------------------- normalization */

export type CompiledBlueprintDraft = {
  title: string;
  subtitle: string;
  track: string;
  runtime: BuildRuntime;
  language: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  estimatedMins: number;
  conceptTags: string[];
  sourceCardId: string | null;
  verificationStatus: BuildVerificationStatus;
  verificationErrors: string[];
  repairAttempts: number;
  verifiedAt: string | null;
  starterFiles: BuildStarterFile[];
  commits: BuildCommit[];
  generatedBy: string;
};

export type NormalizeCompiledOptions = {
  runtime?: BuildRuntime;
  track?: string;
  difficulty?: string;
  title?: string;
  sourceCardId?: string | null;
  generatedBy?: string;
  nowIso?: string;
};

function normalizeStatus(value: unknown): BuildVerificationStatus {
  const text = String(value ?? '').trim();
  if (text === 'verified' || text === 'failed' || text === 'pending_client_verify') return text;
  return 'pending_client_verify';
}

/**
 * Validate + sanitize a blueprint returned by the runtime (or local builder).
 * Throws BuildSchemaError when the contract is violated (missing commits,
 * broken focus sentinels, invalid paths, bad test payloads...).
 */
export function normalizeCompiledBlueprint(raw: unknown, opts: NormalizeCompiledOptions = {}): CompiledBlueprintDraft {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new BuildSchemaError('Blueprint must be a JSON object.');
  }
  const input = raw as Record<string, unknown>;
  const runtime = normalizeBuildRuntime(input.runtime ?? opts.runtime);
  const errors: string[] = [];
  const rawCommits = Array.isArray(input.commits) ? input.commits : [];
  if (rawCommits.length < BUILD_MIN_COMMITS) errors.push('Blueprint has no commits.');
  if (rawCommits.length > BUILD_MAX_COMMITS + 2) errors.push('Blueprint has too many commits.');
  const title = cleanBuildText(input.title ?? opts.title, 200) || cleanBuildText(opts.title, 200) || 'Build project';
  const commits: BuildCommit[] = [];
  const seenFocusTitles = new Set<string>();
  for (let i = 0; i < rawCommits.length && commits.length < BUILD_MAX_COMMITS; i += 1) {
    const entry = rawCommits[i];
    if (!entry || typeof entry !== 'object') continue;
    const c = entry as Record<string, unknown>;
    const rawRef = cleanBuildCode(c.referenceSolution ?? c.reference_solution, BUILD_MAX_CODE_BYTES);
    const rawSeed = cleanBuildCode(c.seedCode ?? c.seed_code, BUILD_MAX_CODE_BYTES);
    const testCode = cleanBuildCode(c.testCode ?? c.test_code, BUILD_MAX_TEST_BYTES);
    const chaosTestCode = cleanBuildCode(c.chaosTestCode ?? c.chaos_test_code, BUILD_MAX_TEST_BYTES);
    const focusFile = sanitizeFocusFile(c.focusFile ?? c.focus_file, runtime);
    const commitTitle = cleanBuildText(c.title, 160) || `Commit ${i + 1}`;
    const mentalModel = cleanBuildProse(c.mentalModel ?? c.mental_model, 1400);
    const productionReality = cleanBuildProse(c.productionReality ?? c.production_reality, 2000);
    const contractSpec = cleanBuildProse(c.contractSpec ?? c.contract_spec, 2200);
    const diagramSvg = sanitizeBuildSvg(c.diagramSvg ?? c.diagram_svg);

    if (!rawRef) {
      errors.push(`Commit ${i} is missing referenceSolution.`);
      continue;
    }
    const refZone = splitFocusZone(rawRef);
    if (!refZone) {
      errors.push(`Commit ${i} referenceSolution is missing focus sentinels.`);
      continue;
    }
    const referenceSolution = rawRef;
    let referenceSeed = rawSeed;
    if (!referenceSeed) {
      referenceSeed = seedFromReference(referenceSolution, runtime, commitTitle);
    } else if (!splitFocusZone(referenceSeed)) {
      errors.push(`Commit ${i} seedCode is missing focus sentinels.`);
      continue;
    }
    const refZoneText = focusZoneText(referenceSolution);
    const seedZoneText = focusZoneText(referenceSeed);
    if (refZoneText !== null && seedZoneText !== null && refZoneText.trim() === seedZoneText.trim()) {
      errors.push(`Commit ${i} seedCode has the same focus zone as referenceSolution (no task for the learner).`);
      continue;
    }
    if (!testCode.trim()) {
      errors.push(`Commit ${i} is missing testCode.`);
      continue;
    }
    if (referenceSolution.length > BUILD_MAX_CODE_BYTES * 1.5) errors.push(`Commit ${i} referenceSolution is too large.`);
    if (testCode.length > BUILD_MAX_TEST_BYTES * 1.5) errors.push(`Commit ${i} testCode is too large.`);
    const key = `${focusFile}:${commitTitle}`;
    if (seenFocusTitles.has(key)) continue;
    seenFocusTitles.add(key);
    commits.push({
      index: commits.length,
      hash: cleanBuildText(c.hash, 40) || compiledCommitHash(runtime, title, i, commitTitle, contractSpec),
      title: commitTitle,
      mentalModel: mentalModel || `${commitTitle}: focus on the contract for ${focusFile}.`,
      diagramSvg,
      productionReality,
      contractSpec: contractSpec || `Implement ${commitTitle} in ${focusFile} so the shipped tests pass.`,
      focusFile,
      seedCode: referenceSeed,
      testCode,
      chaosTestCode,
      referenceSolution,
    });
  }
  if (!commits.length) errors.push('Blueprint has no usable commits.');

  const starterFiles: BuildStarterFile[] = [];
  const seenPaths = new Set<string>();
  const focusPaths = new Set(commits.map((commit) => commit.focusFile));
  const rawStarter = input.starterFiles ?? input.starter_files;
  const rawFiles = Array.isArray(rawStarter) ? rawStarter : [];
  for (const file of rawFiles.slice(0, BUILD_MAX_STARTER_FILES)) {
    if (!file || typeof file !== 'object') continue;
    const f = file as Record<string, unknown>;
    const path = sanitizeBuildPath(f.path, '');
    if (!path || seenPaths.has(path) || focusPaths.has(path)) continue;
    const content = cleanBuildCode(f.content, BUILD_MAX_STARTER_BYTES);
    if (!content) continue;
    seenPaths.add(path);
    starterFiles.push({ path, content, locked: f.locked !== false });
  }

  if (errors.length) throw new BuildSchemaError('Blueprint failed validation.', errors.slice(0, 20));

  const status = normalizeStatus(input.verificationStatus ?? input.verification_status);
  const rawErrors = Array.isArray(input.verificationErrors ?? input.verification_errors)
    ? (input.verificationErrors ?? input.verification_errors) as unknown[] : [];
  const verificationErrors = rawErrors.map((entry) => cleanBuildText(entry, 400)).filter(Boolean).slice(0, 20);
  const estimated = Math.round(Number(input.estimatedMins ?? input.estimated_mins) || 0);
  const tags = sanitizeTagList(input.conceptTags ?? input.concept_tags ?? [], 12);
  const cardId = input.sourceCardId ?? input.source_card_id ?? opts.sourceCardId ?? null;
  return {
    title,
    subtitle: cleanBuildText(input.subtitle, 240),
    track: normalizeTrack(opts.track ?? input.track),
    runtime,
    language: languageForRuntime(runtime),
    difficulty: normalizeDifficulty(input.difficulty ?? opts.difficulty),
    estimatedMins: estimated ? Math.max(15, Math.min(600, estimated)) : 60,
    conceptTags: tags,
    sourceCardId: typeof cardId === 'string' && cardId ? cardId.slice(0, 128) : null,
    // Runtime output can never claim 'verified': only the browser report does.
    verificationStatus: status === 'failed' ? 'failed' : 'pending_client_verify',
    verificationErrors,
    repairAttempts: Math.max(0, Math.min(10, Math.trunc(Number(input.repairAttempts ?? input.repair_attempts) || 0))),
    verifiedAt: typeof (input.verifiedAt ?? input.verified_at) === 'string' ? String(input.verifiedAt ?? input.verified_at) : null,
    starterFiles,
    commits,
    generatedBy: cleanBuildText(input.generatedBy ?? input.generated_by ?? opts.generatedBy, 40) || 'runtime',
  };
}

/* -------------------------------------------------------------- local build */

type LocalCommitSpec = {
  title: string;
  mentalModel: string;
  productionReality: string;
  contractSpec: string;
  focusFile: string;
  lockedPrefix: string;
  lockedSuffix: string;
  seedZone: string;
  refZone: string;
  testCode: string;
  chaosTestCode: string;
};

function commentFor(runtime: BuildRuntime): string {
  if (runtime === 'pyodide') return '#';
  if (runtime === 'sqljs' || runtime === 'cloud_sandbox') return '--';
  return '//';
}

function withZone(runtime: BuildRuntime, prefix: string, zone: string, suffix: string): string {
  const marker = commentFor(runtime);
  const indent = runtime === 'pyodide' ? '    ' : runtime === 'sqljs' ? '' : '  ';
  return `${prefix}${indent}${marker} ${BUILD_SENTINEL_START}\n${zone}\n${indent}${marker} ${BUILD_SENTINEL_END}\n${suffix}`;
}

function jsCommitSpecs(): LocalCommitSpec[] {
  const c1Ref = `  constructor(capacity = 8) {
    const numeric = Number(capacity);
    this.capacity = Number.isFinite(numeric) && numeric >= 1 ? Math.floor(numeric) : 1;
    this.items = [];
  }

  add(item) {
    if (item === undefined || item === null) throw new Error('item is required');
    if (this.items.includes(item)) return false;
    this.items.push(item);
    return true;
  }

  list() {
    return [...this.items];
  }

  size() {
    return this.items.length;
  }`;
  const c1All = c1Ref;
  const c2Zone = `  has(item) {
    return this.items.includes(item);
  }

  remove(item) {
    const index = this.items.indexOf(item);
    if (index < 0) return false;
    this.items.splice(index, 1);
    return true;
  }`;
  const c2All = `${c1All}\n\n${c2Zone}`;
  const c3Zone = `  addBounded(item) {
    if (item === undefined || item === null) throw new Error('item is required');
    if (this.items.includes(item)) return false;
    if (this.items.length >= this.capacity) this.items.shift();
    this.items.push(item);
    return true;
  }

  stats() {
    return {
      capacity: this.capacity,
      size: this.items.length,
      oldest: this.items.length ? this.items[0] : null,
    };
  }`;
  const c3All = `${c2All}\n\n${c3Zone}`;
  const c4Zone = `  snapshot() {
    return { capacity: this.capacity, items: [...this.items] };
  }

  restore(state) {
    if (!state || !Array.isArray(state.items)) throw new Error('invalid snapshot');
    const numeric = Number(state.capacity);
    this.capacity = Number.isFinite(numeric) && numeric >= 1 ? Math.floor(numeric) : this.capacity;
    this.items = state.items.slice(0, this.capacity);
    return this.size();
  }

  clear() {
    this.items = [];
    return this.size();
  }`;
  const c4All = `${c3All}\n\n${c4Zone}`;
  const suffix = '}\n';
  return [
    {
      title: 'Skeleton store with unique adds',
      mentalModel: 'A store is an ordered, duplicate-free list behind one class. Every later capability builds on these three invariants: capacity is a positive integer, add returns a boolean, and list returns a copy.',
      productionReality: 'Unvalidated capacity turns into NaN and breaks bounds checks. Returning the internal array leaks state. Duplicate inserts silently corrupt counts.',
      contractSpec: 'class CoreStore — constructor(capacity = 8) rounds/validates capacity to an integer >= 1; add(item) rejects null/undefined with an Error, returns false for duplicates, true otherwise; list() returns a fresh array in insertion order; size() returns the count.',
      focusFile: 'src/core.js',
      lockedPrefix: '// CoreStore — commit 01\nclass CoreStore {\n',
      lockedSuffix: suffix,
      seedZone: '  // TODO: implement constructor(capacity), add(item), list() and size()',
      refZone: c1Ref,
      testCode: `test('constructor stores capacity with a safe minimum', () => {
  assertEqual(new CoreStore().capacity, 8);
  assertEqual(new CoreStore(3).capacity, 3);
  assertEqual(new CoreStore(0).capacity, 1);
});

test('add rejects duplicates and keeps insertion order', () => {
  const store = new CoreStore(4);
  assertEqual(store.add('a'), true);
  assertEqual(store.add('a'), false);
  assertEqual(store.add('b'), true);
  assertEqual(store.size(), 2);
  assertEqual(store.list(), ['a', 'b']);
});

test('add rejects missing items', () => {
  const store = new CoreStore();
  assertThrows(() => store.add(null));
  assertThrows(() => store.add(undefined));
});`,
      chaosTestCode: `test('chaos: repeated inserts keep the store consistent', () => {
  const store = new CoreStore(5);
  for (let i = 0; i < 20; i += 1) store.add(i % 3 === 0 ? 'repeat' : i);
  assertEqual(store.size(), store.list().length);
  assertEqual(store.list()[0], 'repeat');
  assertEqual(new Set(store.list()).size, store.size());
});`,
    },
    {
      title: 'Membership and removal',
      mentalModel: 'Removal is a two-step decision: locate the item, then splice only the first match. has() answers the same membership question add() uses to reject duplicates.',
      productionReality: 'Splice with an index of -1 removes the last element. Removing a missing value must be a no-op that returns false rather than throwing.',
      contractSpec: 'has(item) returns a boolean for membership without mutating state; remove(item) deletes only the first matching value, returns true when removed and false when absent; size() and list() stay consistent.',
      focusFile: 'src/core.js',
      lockedPrefix: `// CoreStore — commit 02\nclass CoreStore {\n${c1All}\n\n`,
      lockedSuffix: suffix,
      seedZone: '  // TODO: implement has(item) and remove(item)',
      refZone: c2Zone,
      testCode: `test('has reports membership without changing the store', () => {
  const store = new CoreStore(4);
  store.add('a');
  assertEqual(store.has('a'), true);
  assertEqual(store.has('missing'), false);
  assertEqual(store.size(), 1);
});

test('remove deletes only the first matching value', () => {
  const store = new CoreStore(4);
  store.add('a');
  store.add('b');
  store.add('c');
  assertEqual(store.remove('b'), true);
  assertEqual(store.remove('missing'), false);
  assertEqual(store.list(), ['a', 'c']);
  assertEqual(store.size(), 2);
});`,
      chaosTestCode: `test('chaos: removing everything leaves a reusable empty store', () => {
  const store = new CoreStore(6);
  ['a', 'b', 'c'].forEach((value) => store.add(value));
  assertEqual(store.remove('a'), true);
  assertEqual(store.remove('a'), false);
  assertEqual(store.remove('b'), true);
  assertEqual(store.remove('c'), true);
  assertEqual(store.list(), []);
  assertEqual(store.size(), 0);
  assertEqual(store.add('a'), true);
});`,
    },
    {
      title: 'Bounded adds and stats',
      mentalModel: 'A bounded store is a sliding window: evict the oldest item before inserting when full, while duplicates never trigger eviction.',
      productionReality: 'Off-by-one capacity checks let the array grow to capacity + 1. Checking duplicates after eviction drops unrelated data. Empty stores need a null oldest value.',
      contractSpec: 'addBounded(item) throws on null/undefined, returns false for duplicates without evicting, evicts the oldest item when at capacity, then appends and returns true; stats() returns {capacity, size, oldest} where oldest is null when empty.',
      focusFile: 'src/core.js',
      lockedPrefix: `// CoreStore — commit 03\nclass CoreStore {\n${c2All}\n\n`,
      lockedSuffix: suffix,
      seedZone: '  // TODO: implement addBounded(item) and stats()',
      refZone: c3Zone,
      testCode: `test('addBounded evicts the oldest item at capacity', () => {
  const store = new CoreStore(2);
  assertEqual(store.addBounded('a'), true);
  assertEqual(store.addBounded('b'), true);
  assertEqual(store.addBounded('c'), true);
  assertEqual(store.list(), ['b', 'c']);
  assertEqual(store.addBounded('c'), false);
});

test('stats reports capacity, size and oldest item', () => {
  const store = new CoreStore(3);
  assertEqual(store.stats().oldest, null);
  store.add('a');
  store.add('b');
  assertEqual(store.stats(), { capacity: 3, size: 2, oldest: 'a' });
});`,
      chaosTestCode: `test('chaos: bounded inserts never exceed capacity', () => {
  const store = new CoreStore(3);
  for (let i = 0; i < 30; i += 1) store.addBounded(i % 5);
  assert(store.size() <= store.capacity, 'size stays within capacity');
  assertEqual(store.size(), 3);
  assertEqual(store.stats().oldest, store.list()[0]);
});`,
    },
    {
      title: 'Snapshot, restore and clear',
      mentalModel: 'A snapshot is a value, not a reference: copying the items array makes later mutations invisible to earlier snapshots. Restore is the inverse and must validate its input before touching state.',
      productionReality: 'Storing the live array makes snapshots mutate in place. Trusting an unvalidated payload lets a malformed snapshot wipe the store. Restoring more items than capacity must truncate instead of overflowing.',
      contractSpec: 'snapshot() returns {capacity, items} with a copied items array; restore(state) throws on null or non-array items, clamps capacity to a positive integer (falling back to the current capacity), replaces items with a truncated copy of state.items and returns the new size; clear() empties the store and returns 0.',
      focusFile: 'src/core.js',
      lockedPrefix: `// CoreStore — commit 04\nclass CoreStore {\n${c3All}\n\n`,
      lockedSuffix: suffix,
      seedZone: '  // TODO: implement snapshot(), restore(state) and clear()',
      refZone: c4Zone,
      testCode: `test('snapshot returns an independent copy', () => {
  const store = new CoreStore(4);
  store.add('a');
  const snap = store.snapshot();
  store.add('b');
  assertEqual(snap.items, ['a']);
  assertEqual(store.list(), ['a', 'b']);
});

test('restore validates and truncates to capacity', () => {
  const store = new CoreStore(2);
  store.add('a');
  store.add('b');
  const saved = store.snapshot();
  assertEqual(store.clear(), 0);
  assertEqual(store.size(), 0);
  assertEqual(store.restore({ capacity: 2, items: ['x', 'y', 'z'] }), 2);
  assertEqual(store.list(), ['x', 'y']);
  assertEqual(store.restore(saved), 2);
  assertEqual(store.list(), ['a', 'b']);
  assertThrows(() => store.restore({ items: 'nope' }));
  assertThrows(() => store.restore(null));
});`,
      chaosTestCode: `test('chaos: malformed restores leave the store untouched', () => {
  const store = new CoreStore(3);
  store.add('keep');
  assertThrows(() => store.restore({ capacity: 3 }));
  assertThrows(() => store.restore(undefined));
  assertEqual(store.list(), ['keep']);
  assertEqual(store.stats().size, 1);
});`,
    },
  ];
}

function pythonCommitSpecs(): LocalCommitSpec[] {
  const c1Ref = `    def __init__(self, capacity=8):
        try:
            numeric = int(capacity)
        except (TypeError, ValueError):
            numeric = 1
        self.capacity = numeric if numeric >= 1 else 1
        self.items = []

    def add(self, item):
        if item is None:
            raise ValueError("item is required")
        if item in self.items:
            return False
        self.items.append(item)
        return True

    def list(self):
        return list(self.items)

    def size(self):
        return len(self.items)`;
  const c2Zone = `    def has(self, item):
        return item in self.items

    def remove(self, item):
        if item not in self.items:
            return False
        self.items.remove(item)
        return True`;
  const c3Zone = `    def add_bounded(self, item):
        if item is None:
            raise ValueError("item is required")
        if item in self.items:
            return False
        if len(self.items) >= self.capacity:
            self.items.pop(0)
        self.items.append(item)
        return True

    def stats(self):
        return {
            "capacity": self.capacity,
            "size": len(self.items),
            "oldest": self.items[0] if self.items else None,
        }`;
  const c4Zone = `    def snapshot(self):
        return {"capacity": self.capacity, "items": list(self.items)}

    def restore(self, state):
        if not isinstance(state, dict) or not isinstance(state.get("items"), list):
            raise ValueError("invalid snapshot")
        try:
            numeric = int(state.get("capacity", self.capacity))
        except (TypeError, ValueError):
            numeric = self.capacity
        self.capacity = numeric if numeric >= 1 else self.capacity
        self.items = list(state["items"])[: self.capacity]
        return self.size()

    def clear(self):
        self.items = []
        return self.size()`;
  const base = (index: number) => `# CoreStore — commit 0${index}\nclass CoreStore:\n`;
  const c2All = `${c1Ref}\n\n${c2Zone}`;
  const c3All = `${c2All}\n\n${c3Zone}`;
  const c4All = `${c3All}\n\n${c4Zone}`;
  return [
    {
      title: 'Skeleton store with unique adds',
      mentalModel: 'A store is an ordered, duplicate-free list behind one class. Every later capability builds on three invariants: capacity is a positive integer, add returns a boolean, and list returns a copy.',
      productionReality: 'Unvalidated capacity raises TypeError deep in bounds checks. Returning the internal list leaks state. Duplicate inserts silently corrupt counts.',
      contractSpec: 'CoreStore — __init__(capacity=8) validates capacity to an integer >= 1; add(item) raises ValueError for None, returns False for duplicates and True otherwise; list() returns a fresh list in insertion order; size() returns the count.',
      focusFile: 'core.py',
      lockedPrefix: base(1),
      lockedSuffix: '',
      seedZone: '    def __init__(self, capacity=8):\n        raise NotImplementedError("TODO: implement CoreStore")',
      refZone: c1Ref,
      testCode: `def test_constructor_capacity():
    assert CoreStore().capacity == 8
    assert CoreStore(3).capacity == 3
    assert CoreStore(0).capacity == 1

def test_add_rejects_duplicates():
    store = CoreStore(4)
    assert store.add("a") is True
    assert store.add("a") is False
    assert store.add("b") is True
    assert store.list() == ["a", "b"]
    assert store.size() == 2

def test_add_rejects_missing():
    store = CoreStore()
    assert_raises(lambda: store.add(None), ValueError)`,
      chaosTestCode: `def test_chaos_repeated_inserts():
    store = CoreStore(5)
    for i in range(20):
        store.add("repeat" if i % 3 == 0 else i)
    assert store.size() == len(store.list())
    assert store.list()[0] == "repeat"
    assert len(set(store.list())) == store.size()`,
    },
    {
      title: 'Membership and removal',
      mentalModel: 'Removal is a two-step decision: check membership, then remove only one match. has() answers the same question add() uses to reject duplicates.',
      productionReality: 'list.remove raises ValueError for missing values unless guarded. Removing a missing value must be a no-op returning False.',
      contractSpec: 'has(item) returns a boolean for membership without mutating state; remove(item) removes only one matching value, returns True when removed and False when absent; size() and list() stay consistent.',
      focusFile: 'core.py',
      lockedPrefix: `${base(2)}${c1Ref}\n\n`,
      lockedSuffix: '',
      seedZone: '    def has(self, item):\n        raise NotImplementedError("TODO: implement has")\n\n    def remove(self, item):\n        raise NotImplementedError("TODO: implement remove")',
      refZone: c2Zone,
      testCode: `def test_has_reports_membership():
    store = CoreStore(4)
    store.add("a")
    assert store.has("a") is True
    assert store.has("missing") is False
    assert store.size() == 1

def test_remove_first_match():
    store = CoreStore(4)
    store.add("a")
    store.add("b")
    store.add("c")
    assert store.remove("b") is True
    assert store.remove("missing") is False
    assert store.list() == ["a", "c"]
    assert store.size() == 2`,
      chaosTestCode: `def test_chaos_remove_everything():
    store = CoreStore(6)
    for value in ("a", "b", "c"):
        store.add(value)
    assert store.remove("a") is True
    assert store.remove("a") is False
    assert store.remove("b") is True
    assert store.remove("c") is True
    assert store.list() == []
    assert store.size() == 0
    assert store.add("a") is True`,
    },
    {
      title: 'Bounded adds and stats',
      mentalModel: 'A bounded store is a sliding window: evict the oldest item before inserting when full, while duplicates never trigger eviction.',
      productionReality: 'Off-by-one capacity checks let the list grow past capacity. Checking duplicates after eviction drops unrelated data. Empty stores need a None oldest value.',
      contractSpec: 'add_bounded(item) raises ValueError for None, returns False for duplicates without evicting, evicts the oldest item when at capacity, then appends and returns True; stats() returns {"capacity", "size", "oldest"} where oldest is None when empty.',
      focusFile: 'core.py',
      lockedPrefix: `${base(3)}${c2All}\n\n`,
      lockedSuffix: '',
      seedZone: '    def add_bounded(self, item):\n        raise NotImplementedError("TODO: implement add_bounded")\n\n    def stats(self):\n        raise NotImplementedError("TODO: implement stats")',
      refZone: c3Zone,
      testCode: `def test_add_bounded_evicts_oldest():
    store = CoreStore(2)
    assert store.add_bounded("a") is True
    assert store.add_bounded("b") is True
    assert store.add_bounded("c") is True
    assert store.list() == ["b", "c"]
    assert store.add_bounded("c") is False

def test_stats_reports_state():
    store = CoreStore(3)
    assert store.stats()["oldest"] is None
    store.add("a")
    store.add("b")
    assert store.stats() == {"capacity": 3, "size": 2, "oldest": "a"}`,
      chaosTestCode: `def test_chaos_bounded_never_exceeds_capacity():
    store = CoreStore(3)
    for i in range(30):
        store.add_bounded(i % 5)
    assert store.size() <= store.capacity
    assert store.size() == 3
    assert store.stats()["oldest"] == store.list()[0]`,
    },
    {
      title: 'Snapshot, restore and clear',
      mentalModel: 'A snapshot is a value, not a reference: copying the items list makes later mutations invisible to earlier snapshots. Restore is the inverse and must validate input before touching state.',
      productionReality: 'Storing the live list makes snapshots mutate in place. Trusting an unvalidated payload lets a malformed snapshot wipe the store. Restoring more items than capacity must truncate instead of overflowing.',
      contractSpec: 'snapshot() returns {"capacity", "items"} with a copied items list; restore(state) raises ValueError on non-dict or non-list items, clamps capacity to a positive integer (falling back to the current capacity), replaces items with a truncated copy and returns the new size; clear() empties the store and returns 0.',
      focusFile: 'core.py',
      lockedPrefix: `${base(4)}${c3All}\n\n`,
      lockedSuffix: '',
      seedZone: '    def snapshot(self):\n        raise NotImplementedError("TODO: implement snapshot")\n\n    def restore(self, state):\n        raise NotImplementedError("TODO: implement restore")\n\n    def clear(self):\n        raise NotImplementedError("TODO: implement clear")',
      refZone: c4Zone,
      testCode: `def test_snapshot_is_independent():
    store = CoreStore(4)
    store.add("a")
    snap = store.snapshot()
    store.add("b")
    assert snap["items"] == ["a"]
    assert store.list() == ["a", "b"]

def test_restore_validates_and_truncates():
    store = CoreStore(2)
    store.add("a")
    store.add("b")
    saved = store.snapshot()
    assert store.clear() == 0
    assert store.size() == 0
    assert store.restore({"capacity": 2, "items": ["x", "y", "z"]}) == 2
    assert store.list() == ["x", "y"]
    assert store.restore(saved) == 2
    assert store.list() == ["a", "b"]
    assert_raises(lambda: store.restore({"items": "nope"}), ValueError)
    assert_raises(lambda: store.restore(None), ValueError)`,
      chaosTestCode: `def test_chaos_malformed_restore_keeps_state():
    store = CoreStore(3)
    store.add("keep")
    assert_raises(lambda: store.restore({"capacity": 3}), ValueError)
    assert_raises(lambda: store.restore(None), ValueError)
    assert store.list() == ["keep"]
    assert store.stats()["size"] == 1`,
    },
  ];
}

function sqlCommitSpecs(): LocalCommitSpec[] {
  const c1Ref = `CREATE TABLE core_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  label TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);`;
  const c2Zone = `CREATE INDEX idx_core_items_created ON core_items (created_at);
CREATE VIEW recent_items AS
  SELECT label, created_at FROM core_items ORDER BY created_at DESC, id DESC LIMIT 10;`;
  const c3Zone = `CREATE TABLE core_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('add', 'remove'))
);
CREATE TRIGGER core_items_after_insert
AFTER INSERT ON core_items
BEGIN
  INSERT INTO core_events (item_id, kind) VALUES (NEW.id, 'add');
END;`;
  const c4Zone = `CREATE TRIGGER core_items_after_delete
AFTER DELETE ON core_items
BEGIN
  INSERT INTO core_events (item_id, kind) VALUES (OLD.id, 'remove');
END;
CREATE VIEW item_stats AS
  SELECT (SELECT COUNT(*) FROM core_items) AS total, (SELECT COUNT(*) FROM core_events) AS events;`;
  const all1 = c1Ref;
  const all2 = `${all1}\n\n${c2Zone}`;
  const all3 = `${all2}\n\n${c3Zone}`;
  const all4 = `${all3}\n\n${c4Zone}`;
  const marker = commentFor('sqljs');
  return [
    {
      title: 'Items table with unique labels',
      mentalModel: 'A table is the schema contract: every row has an identity, a required unique label and a creation timestamp. Constraints encode invariants the database enforces for every writer.',
      productionReality: 'Without UNIQUE, duplicate labels slip in and reporting double-counts. Without NOT NULL, rows lose their identity. Relying on caller-side checks is not enough under concurrency.',
      contractSpec: 'Table core_items with id INTEGER PRIMARY KEY AUTOINCREMENT, label TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL DEFAULT (datetime(\'now\')). Duplicate labels must fail at the database.',
      focusFile: 'schema.sql',
      lockedPrefix: '',
      lockedSuffix: '',
      seedZone: `${marker} TODO: create table core_items with id, unique label and created_at`,
      refZone: c1Ref,
      testCode: `test('schema creates core_items with a unique label', async () => {
  const cols = await sql("PRAGMA table_info('core_items')");
  const names = cols.map((row) => row.name);
  assert(names.includes('id'), 'id column exists');
  assert(names.includes('label'), 'label column exists');
  assert(names.includes('created_at'), 'created_at column exists');
  await exec("INSERT INTO core_items (label) VALUES ('alpha')");
  await assertRejects(() => exec("INSERT INTO core_items (label) VALUES ('alpha')"));
});`,
      chaosTestCode: `test('chaos: labels stay unique under repeated inserts', async () => {
  await exec("DELETE FROM core_items");
  await exec("INSERT INTO core_items (label) VALUES ('repeat')");
  await assertRejects(() => exec("INSERT INTO core_items (label) VALUES ('repeat')"));
  const rows = await sql("SELECT label FROM core_items");
  assertEqual(rows.length, 1);
});`,
    },
    {
      title: 'Index and recent_items view',
      mentalModel: 'An index is a lookup shortcut; a view is a named query that keeps consumers from duplicating filtering rules. Together they make the read path cheap and consistent.',
      productionReality: 'Unindexed ORDER BY scans the whole table. A view without a LIMIT can leak unbounded result sets to callers.',
      contractSpec: 'Index idx_core_items_created on core_items(created_at); view recent_items exposing label and created_at ordered by created_at DESC, id DESC capped at 10 rows.',
      focusFile: 'schema.sql',
      lockedPrefix: `${all1}\n\n`,
      lockedSuffix: '',
      seedZone: `${marker} TODO: add idx_core_items_created and the recent_items view`,
      refZone: c2Zone,
      testCode: `test('index and recent_items view exist', async () => {
  const indexes = await sql("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'core_items'");
  assert(indexes.some((row) => row.name === 'idx_core_items_created'), 'index exists');
  await exec("DELETE FROM core_items");
  await exec("INSERT INTO core_items (label) VALUES ('one')");
  await exec("INSERT INTO core_items (label) VALUES ('two')");
  const recent = await sql("SELECT label FROM recent_items LIMIT 2");
  assertEqual(recent.length, 2);
  assert(recent.map((row) => row.label).includes('one'), 'view exposes inserted labels');
});`,
      chaosTestCode: `test('chaos: recent_items caps its result set', async () => {
  await exec("DELETE FROM core_items");
  for (let i = 0; i < 15; i += 1) {
    await exec("INSERT INTO core_items (label) VALUES ('item-" + i + "')");
  }
  const recent = await sql("SELECT label FROM recent_items");
  assert(recent.length <= 10, 'view caps rows');
});`,
    },
    {
      title: 'Audit table and insert trigger',
      mentalModel: 'Triggers move invariants next to the data: every insert writes an audit row in the same transaction, so no writer can forget it.',
      productionReality: 'Audit tables without CHECK constraints accept typos and poison downstream analytics. Triggers that fire outside the transaction lose history on rollback.',
      contractSpec: 'Table core_events with id INTEGER PRIMARY KEY AUTOINCREMENT, item_id INTEGER NOT NULL, kind TEXT NOT NULL CHECK (kind IN (\'add\', \'remove\')); trigger core_items_after_insert inserts (NEW.id, \'add\') after each insert on core_items.',
      focusFile: 'schema.sql',
      lockedPrefix: `${all2}\n\n`,
      lockedSuffix: '',
      seedZone: `${marker} TODO: add the core_events table and core_items_after_insert trigger`,
      refZone: c3Zone,
      testCode: `test('insert trigger records an add event', async () => {
  await exec("DELETE FROM core_items");
  await exec("DELETE FROM core_events");
  await exec("INSERT INTO core_items (label) VALUES ('logged')");
  const events = await sql("SELECT kind FROM core_events");
  assertEqual(events.length, 1);
  assertEqual(events[0].kind, 'add');
});

test('core_events rejects unknown kinds', async () => {
  await assertRejects(() => exec("INSERT INTO core_events (item_id, kind) VALUES (1, 'bogus')"));
});`,
      chaosTestCode: `test('chaos: malformed events are rejected', async () => {
  await assertRejects(() => exec("INSERT INTO core_events (item_id, kind) VALUES (1, 'drop')"));
  await exec("DELETE FROM core_items");
  await exec("INSERT INTO core_items (label) VALUES ('x')");
  const events = await sql("SELECT kind FROM core_events WHERE item_id = (SELECT id FROM core_items WHERE label = 'x')");
  assertEqual(events[0].kind, 'add');
});`,
    },
    {
      title: 'Delete trigger and item_stats view',
      mentalModel: 'Removal must be as observable as insertion. A second trigger plus an aggregate view turns the event log into an audit summary.',
      productionReality: 'Deleting from an empty table must log nothing. Counting inside the same view keeps totals consistent with the event log at read time.',
      contractSpec: 'Trigger core_items_after_delete inserts (OLD.id, \'remove\') after each delete on core_items; view item_stats exposes total (count of core_items) and events (count of core_events).',
      focusFile: 'schema.sql',
      lockedPrefix: `${all3}\n\n`,
      lockedSuffix: '',
      seedZone: `${marker} TODO: add the core_items_after_delete trigger and item_stats view`,
      refZone: c4Zone,
      testCode: `test('delete trigger logs remove and item_stats counts rows', async () => {
  await exec("DELETE FROM core_items");
  await exec("DELETE FROM core_events");
  await exec("INSERT INTO core_items (label) VALUES ('keep')");
  await exec("INSERT INTO core_items (label) VALUES ('drop')");
  await exec("DELETE FROM core_items WHERE label = 'drop'");
  const events = await sql("SELECT kind FROM core_events");
  assertEqual(events.map((row) => row.kind).sort(), ['add', 'add', 'remove']);
  const stats = await sql("SELECT total, events FROM item_stats");
  assertEqual(stats[0].total, 1);
  assertEqual(stats[0].events, 3);
});`,
      chaosTestCode: `test('chaos: deleting from an empty table logs nothing', async () => {
  await exec("DELETE FROM core_items");
  await exec("DELETE FROM core_events");
  await exec("DELETE FROM core_items");
  const events = await sql("SELECT kind FROM core_events");
  assertEqual(events.length, 0);
});`,
    },
  ];
}

function buildLocalCommits(runtime: BuildRuntime): BuildCommit[] {
  const specs = runtime === 'pyodide' ? pythonCommitSpecs()
    : runtime === 'sqljs' ? sqlCommitSpecs()
      : jsCommitSpecs();
  const effectiveRuntime: BuildRuntime = runtime === 'cloud_sandbox' ? 'webworker_js' : runtime;
  return specs.map((spec, index) => {
    const referenceSolution = withZone(effectiveRuntime, spec.lockedPrefix, spec.refZone, spec.lockedSuffix).replace(/\n+$/, '');
    const seedCode = withZone(effectiveRuntime, spec.lockedPrefix, spec.seedZone, spec.lockedSuffix).replace(/\n+$/, '');
    return {
      index,
      hash: compiledCommitHash(effectiveRuntime, 'CoreStore', index, spec.title, spec.contractSpec),
      title: spec.title,
      mentalModel: spec.mentalModel,
      diagramSvg: '',
      productionReality: spec.productionReality,
      contractSpec: spec.contractSpec,
      focusFile: spec.focusFile,
      seedCode,
      testCode: spec.testCode,
      chaosTestCode: spec.chaosTestCode,
      referenceSolution,
    };
  });
}

export type LocalBlueprintInput = {
  title?: string;
  subtitle?: string;
  track?: string;
  runtime?: BuildRuntime | string;
  difficulty?: string;
  sourceCardId?: string | null;
};

/** Deterministic offline blueprint used when the runtime is unreachable. */
export function localCompiledBlueprint(input: LocalBlueprintInput = {}): CompiledBlueprintDraft {
  const runtime = normalizeBuildRuntime(input.runtime);
  const effectiveRuntime: BuildRuntime = runtime === 'cloud_sandbox' ? 'webworker_js' : runtime;
  const title = cleanBuildText(input.title, 200) || 'CoreStore: a progressive store build';
  return {
    title,
    subtitle: cleanBuildText(input.subtitle, 240) || 'Offline practice blueprint. Runs fully in your browser, no server needed.',
    track: normalizeTrack(input.track),
    runtime: effectiveRuntime,
    language: languageForRuntime(effectiveRuntime),
    difficulty: normalizeDifficulty(input.difficulty),
    estimatedMins: 45,
    conceptTags: ['offline', effectiveRuntime === 'sqljs' ? 'sql' : effectiveRuntime === 'pyodide' ? 'python' : 'javascript', 'fundamentals'],
    sourceCardId: input.sourceCardId ? String(input.sourceCardId).slice(0, 128) : null,
    verificationStatus: 'pending_client_verify',
    verificationErrors: [],
    repairAttempts: 0,
    verifiedAt: null,
    starterFiles: [],
    commits: buildLocalCommits(effectiveRuntime),
    generatedBy: 'local',
  };
}

/* ------------------------------------------------------------------ views */

export function buildBlueprintView(blueprint: StoredBuildBlueprint) {
  const commits = Array.isArray(blueprint.commits) ? blueprint.commits : [];
  const starterFiles = Array.isArray(blueprint.starterFiles) ? blueprint.starterFiles : [];
  const runtime = blueprint.runtime || 'webworker_js';
  const isCompiled = blueprint.kind === 'compiled' || commits.length > 0;
  return {
    id: blueprint.id,
    slug: blueprint.slug,
    kind: isCompiled ? 'compiled' : 'plan',
    title: blueprint.title,
    subtitle: blueprint.subtitle || '',
    goal: blueprint.goal,
    summary: blueprint.summary,
    track: blueprint.track || 'read_practical',
    runtime,
    language: blueprint.language || languageForRuntime(runtime),
    difficulty: blueprint.difficulty || 'intermediate',
    estimatedMins: blueprint.estimatedMins || 45,
    conceptTags: blueprint.conceptTags || [],
    sourceCardId: blueprint.sourceCardId ?? null,
    verificationStatus: blueprint.verificationStatus || 'pending_client_verify',
    verificationErrors: blueprint.verificationErrors || [],
    repairAttempts: blueprint.repairAttempts || 0,
    verifiedAt: blueprint.verifiedAt || null,
    starterFiles,
    commits,
    steps: Array.isArray(blueprint.steps) ? blueprint.steps : [],
    generatedBy: blueprint.generatedBy || String((blueprint.config as Record<string, unknown> | undefined)?.generatedBy || 'local'),
    createdAt: blueprint.createdAt,
    updatedAt: blueprint.updatedAt,
  };
}

export function buildSessionView(session: StoredBuildSession) {
  return {
    id: session.id,
    blueprintId: session.blueprintId,
    title: session.title,
    status: session.status,
    currentStep: Number(session.currentStep || 0),
    currentCommitIndex: Number(session.currentCommitIndex || 0),
    workspaceFiles: Array.isArray(session.workspaceFiles) ? session.workspaceFiles : [],
    passedCommits: Array.isArray(session.passedCommits) ? session.passedCommits : [],
    chaosPassed: Boolean(session.chaosPassed),
    hintLevelByCommit: session.hintLevelByCommit && typeof session.hintLevelByCommit === 'object' ? session.hintLevelByCommit : {},
    githubRepoUrl: session.githubRepoUrl || null,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
  };
}

/** Initial workspace = starter files plus every commit's focus seed (last wins per path). */
export function initialWorkspaceFiles(blueprint: Pick<StoredBuildBlueprint, 'starterFiles' | 'commits'>): Array<{ path: string; content: string }> {
  const files = new Map<string, string>();
  for (const file of blueprint.starterFiles || []) files.set(file.path, file.content);
  for (const commit of blueprint.commits || []) {
    if (!files.has(commit.focusFile)) files.set(commit.focusFile, commit.seedCode);
  }
  return [...files.entries()].map(([path, content]) => ({ path, content }));
}

export function sanitizeWorkspaceFiles(value: unknown): Array<{ path: string; content: string }> {
  if (!Array.isArray(value)) return [];
  const out: Array<{ path: string; content: string }> = [];
  let total = 0;
  for (const entry of value.slice(0, BUILD_MAX_WORKSPACE_FILES)) {
    if (!entry || typeof entry !== 'object') continue;
    const record = entry as Record<string, unknown>;
    const path = sanitizeBuildPath(record.path, '');
    if (!path || out.some((file) => file.path === path)) continue;
    const content = cleanBuildCode(record.content, BUILD_MAX_WORKSPACE_CHARS);
    if (total + content.length > BUILD_MAX_WORKSPACE_CHARS * 2) break;
    total += content.length;
    out.push({ path, content });
  }
  return out;
}

export function sanitizePassedCommits(value: unknown, maxCommitIndex: number): number[] {
  if (!Array.isArray(value)) return [];
  const out = new Set<number>();
  for (const entry of value.slice(0, 64)) {
    const index = Math.trunc(Number(entry));
    if (Number.isFinite(index) && index >= 0 && index <= Math.max(0, maxCommitIndex)) out.add(index);
  }
  return [...out].sort((a, b) => a - b);
}

export function sanitizeHintLevels(value: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return out;
  for (const [key, raw] of Object.entries(value as Record<string, unknown>).slice(0, 64)) {
    if (!/^\d{1,2}$/.test(key)) continue;
    const level = Math.trunc(Number(raw));
    if (level >= 1 && level <= 3) out[key] = level;
  }
  return out;
}

export function readIdempotencyKey(req: { headers?: Record<string, unknown>; body?: unknown }): { key?: string; invalid: boolean } {
  const header = req.headers?.['idempotency-key'];
  const headerStr = Array.isArray(header) ? String(header[0]) : typeof header === 'string' ? header : undefined;
  const bodyKey = req.body && typeof req.body === 'object' && !Array.isArray(req.body)
    ? (req.body as Record<string, unknown>).idempotencyKey
    : undefined;
  const raw = headerStr && headerStr.length > 0 ? headerStr : bodyKey;
  if (raw === undefined || raw === null || raw === '') return { invalid: false };
  if (typeof raw !== 'string' || !isValidIdempotencyKey(raw)) return { invalid: true };
  return { key: raw, invalid: false };
}

/** Trim any prompt/source text stored for repair context. */
export function sanitizeBuildSourceContext(value: unknown): string {
  return sanitizeNarrative(String(value ?? ''), 16000);
}

export function sanitizeBuildTitle(value: unknown, maxLength = 200): string {
  return sanitizeText(value, maxLength);
}
