/**
 * Craft Build (Part 3) client model: blueprint/session types, focus-zone
 * editing helpers, safe SVG display sanitiser and a compact line diff for the
 * diff-aware co-pilot. Everything here is pure and unit-tested.
 */

export const BUILD_SENTINEL_START = '<EDUSWARM_FOCUS_START>';
export const BUILD_SENTINEL_END = '<EDUSWARM_FOCUS_END>';
export const MAX_REPAIR_ATTEMPTS = 2;

export type BuildRuntimeId = 'webworker_js' | 'pyodide' | 'sqljs' | 'cloud_sandbox';
export type BuildVerificationStatus = 'pending_client_verify' | 'verified' | 'failed';
export type BuildDifficulty = 'beginner' | 'intermediate' | 'advanced';

export type BuildStarterFile = { path: string; content: string; locked?: boolean };

export type BuildCommit = {
  index: number;
  hash: string;
  title: string;
  mentalModel: string;
  diagramSvg: string;
  productionReality: string;
  contractSpec: string;
  focusFile: string;
  seedCode: string;
  testCode: string;
  chaosTestCode: string;
  referenceSolution: string;
};

export type BuildBlueprint = {
  id: string;
  slug?: string;
  kind?: string;
  title: string;
  subtitle?: string;
  goal?: string;
  summary?: string;
  track?: string;
  runtime?: string;
  language?: string;
  difficulty?: string;
  estimatedMins?: number;
  conceptTags?: string[];
  sourceCardId?: string | null;
  verificationStatus?: BuildVerificationStatus;
  verificationErrors?: string[];
  repairAttempts?: number;
  verifiedAt?: string | null;
  starterFiles?: BuildStarterFile[];
  commits?: BuildCommit[];
  generatedBy?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type WorkspaceFile = { path: string; content: string };

export type BuildSession = {
  id: string;
  blueprintId: string;
  title?: string;
  status?: string;
  currentStep?: number;
  currentCommitIndex?: number;
  workspaceFiles?: WorkspaceFile[];
  passedCommits?: number[];
  chaosPassed?: boolean;
  hintLevelByCommit?: Record<string, number>;
  githubRepoUrl?: string | null;
  updatedAt?: string;
};

export type TestRow = {
  passed: boolean;
  name: string;
  error?: string;
  durationMs?: number;
};

export const RUNTIME_OPTIONS: Array<{ id: BuildRuntimeId; label: string; short: string }> = [
  { id: 'webworker_js', label: 'JavaScript / TypeScript', short: 'JS/TS' },
  { id: 'pyodide', label: 'Python (Pyodide WASM)', short: 'Python' },
  { id: 'sqljs', label: 'SQL (SQLite WASM)', short: 'SQL' },
];

export function normalizeRuntime(value: unknown): BuildRuntimeId {
  const text = String(value ?? '').trim().toLowerCase().replace(/-/g, '_');
  const aliases: Record<string, BuildRuntimeId> = {
    js: 'webworker_js', javascript: 'webworker_js', typescript: 'webworker_js', ts: 'webworker_js',
    webworker: 'webworker_js', webworker_js: 'webworker_js',
    python: 'pyodide', py: 'pyodide', pyodide: 'pyodide',
    sql: 'sqljs', sqlite: 'sqljs', sqljs: 'sqljs',
    cloud: 'cloud_sandbox', cloud_sandbox: 'cloud_sandbox',
  };
  return aliases[text] || 'webworker_js';
}

export function runtimeLabel(value: unknown): string {
  const runtime = normalizeRuntime(value);
  return RUNTIME_OPTIONS.find((entry) => entry.id === runtime)?.label || 'JavaScript / TypeScript';
}

export function runtimeShortLabel(value: unknown): string {
  const runtime = normalizeRuntime(value);
  if (runtime === 'cloud_sandbox') return 'Cloud';
  return RUNTIME_OPTIONS.find((entry) => entry.id === runtime)?.short || 'JS/TS';
}

export function isBrowserRuntime(value: unknown): boolean {
  return normalizeRuntime(value) !== 'cloud_sandbox';
}

export function verificationLabel(status: unknown): string {
  const value = String(status || '');
  if (value === 'verified') return 'Verified in browser';
  if (value === 'failed') return 'Verification failed';
  return 'Pending browser check';
}

export function difficultyLabel(value: unknown): string {
  const text = String(value || 'intermediate').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/* ------------------------------------------------------------- sentinels */

function lineHasStart(line: string): boolean { return line.includes(BUILD_SENTINEL_START); }
function lineHasEnd(line: string): boolean { return line.includes(BUILD_SENTINEL_END); }

function zoneBounds(lines: string[]): { start: number; end: number } | null {
  const start = lines.findIndex(lineHasStart);
  if (start < 0) return null;
  for (let index = start + 1; index < lines.length; index += 1) {
    if (lineHasEnd(lines[index])) return { start, end: index };
  }
  return null;
}

export type FocusEditorLine = { text: string; editable: boolean; number: number };

export type FocusZoneSplit = {
  /** Display lines (sentinel marker lines hidden) with editability + real line numbers. */
  lines: FocusEditorLine[];
  /** Lines between the sentinels (editable text), or the whole code when no zone exists. */
  zoneLines: string[];
  hasZone: boolean;
};

/** Split focus-file code into locked/editable editor lines. */
export function splitFocusLines(code: string): FocusZoneSplit {
  const lines = String(code ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const bounds = zoneBounds(lines);
  if (!bounds) {
    return {
      lines: lines.map((text, index) => ({ text, editable: true, number: index + 1 })),
      zoneLines: lines,
      hasZone: false,
    };
  }
  const display: FocusEditorLine[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    if (index === bounds.start || index === bounds.end) continue;
    display.push({
      text: lines[index],
      editable: index > bounds.start && index < bounds.end,
      number: index + 1,
    });
  }
  return { lines: display, zoneLines: lines.slice(bounds.start + 1, bounds.end), hasZone: true };
}

/** Editable focus-zone text of a focus file. */
export function extractZoneText(code: string): string {
  return splitFocusLines(code).zoneLines.join('\n');
}

/** Replace the focus-zone lines while preserving locked code and sentinels. */
export function composeFocusCode(originalCode: string, zoneText: string): string {
  const lines = String(originalCode ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const bounds = zoneBounds(lines);
  const nextZone = String(zoneText ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  if (!bounds) return nextZone.join('\n');
  return [
    ...lines.slice(0, bounds.start + 1),
    ...nextZone,
    ...lines.slice(bounds.end),
  ].join('\n');
}

/** Remove focus sentinel markers (and marker lines) before sending code to a worker. */
export function stripBuildSentinels(code: string): string {
  const out: string[] = [];
  for (const line of String(code ?? '').split('\n')) {
    if (!lineHasStart(line) && !lineHasEnd(line)) {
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

/* ------------------------------------------------------------- workspace */

export function clampCommitIndex(blueprint: BuildBlueprint, value: unknown): number {
  const total = Math.max(1, (blueprint.commits || []).length);
  const index = Math.trunc(Number(value));
  if (!Number.isFinite(index)) return 0;
  return Math.max(0, Math.min(total - 1, index));
}

export function commitAt(blueprint: BuildBlueprint, index: number): BuildCommit | null {
  const commits = blueprint.commits || [];
  if (!commits.length) return null;
  return commits[clampCommitIndex(blueprint, index)] || null;
}

export function seedForCommit(blueprint: BuildBlueprint, index: number): string {
  return commitAt(blueprint, index)?.seedCode || '';
}

/** Starter files first, then the first seed for each focus file. */
export function initialWorkspaceFromBlueprint(blueprint: BuildBlueprint): WorkspaceFile[] {
  const files = new Map<string, string>();
  for (const file of blueprint.starterFiles || []) {
    if (file?.path) files.set(file.path, String(file.content ?? ''));
  }
  for (const commit of blueprint.commits || []) {
    if (commit?.focusFile && !files.has(commit.focusFile)) files.set(commit.focusFile, String(commit.seedCode ?? ''));
  }
  return [...files.entries()].map(([path, content]) => ({ path, content }));
}

export function workspaceContent(files: WorkspaceFile[], path: string, fallback: string): string {
  return files.find((file) => file.path === path)?.content ?? fallback;
}

export function replaceWorkspaceFile(files: WorkspaceFile[], path: string, content: string): WorkspaceFile[] {
  const existing = files.some((file) => file.path === path);
  return existing
    ? files.map((file) => (file.path === path ? { path, content } : file))
    : [...files, { path, content }];
}

export function passedCommitSet(session: BuildSession | null | undefined): Set<number> {
  return new Set((session?.passedCommits || []).filter((value) => Number.isFinite(value)));
}

export function allCommitsPassed(blueprint: BuildBlueprint, passed: Iterable<number>): boolean {
  const set = new Set(passed);
  const commits = blueprint.commits || [];
  return commits.length > 0 && commits.every((commit) => set.has(commit.index));
}

export function defaultRepoName(title: string): string {
  const base = String(title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  const name = base || 'eduswarm-build';
  return /^[a-z0-9]/.test(name) ? name : `build-${name}`;
}

/* ------------------------------------------------------------------- SVG */

/** Defence-in-depth sanitiser for a commit's inline SVG diagram. */
export function sanitizeSvgForDisplay(value: unknown): string | null {
  let text = String(value ?? '').replace(/\x00/g, '').trim();
  if (!text || !/<svg/i.test(text)) return null;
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
  return /<svg/i.test(text) ? text.slice(0, 20_000) : null;
}

/* ------------------------------------------------------------------ diff */

/** Compact unified-style diff (LCS on lines, bounded for the hint payload). */
export function buildLineDiff(before: string, after: string): string {
  const beforeText = String(before ?? '').replace(/\r\n/g, '\n');
  const afterText = String(after ?? '').replace(/\r\n/g, '\n');
  if (!beforeText.trim() && !afterText.trim()) return '';
  const a = beforeText === '' ? [] : beforeText.split('\n').slice(0, 160);
  const b = afterText === '' ? [] : afterText.split('\n').slice(0, 160);
  if (!a.length && !b.length) return '';
  const truncated = a.length * b.length > 40_000;
  const out: string[] = [];
  if (!truncated) {
    const n = a.length;
    const m = b.length;
    const table: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i -= 1) {
      for (let j = m - 1; j >= 0; j -= 1) {
        table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    let unchangedRun = 0;
    const pushUnchanged = (line: string) => {
      unchangedRun += 1;
      if (unchangedRun <= 2) out.push(` ${line}`);
      else if (unchangedRun === 3) out.push(' …');
    };
    while (i < n && j < m) {
      if (a[i] === b[j]) {
        pushUnchanged(a[i]);
        i += 1;
        j += 1;
      } else if (table[i + 1][j] >= table[i][j + 1]) {
        unchangedRun = 0;
        out.push(`-${a[i]}`);
        i += 1;
      } else {
        unchangedRun = 0;
        out.push(`+${b[j]}`);
        j += 1;
      }
    }
    while (i < n) { unchangedRun = 0; out.push(`-${a[i]}`); i += 1; }
    while (j < m) { unchangedRun = 0; out.push(`+${b[j]}`); j += 1; }
  } else {
    for (const line of a) out.push(`-${line}`);
    for (const line of b) out.push(`+${line}`);
  }
  return out.join('\n').slice(0, 6000);
}

/** Diff of the focus zone only (seed zone vs the learner's current zone). */
export function commitFocusDiff(seedCode: string, currentCode: string): string {
  const before = stripBuildSentinels(seedCode);
  const after = stripBuildSentinels(currentCode);
  const beforeZone = splitFocusLines(seedCode).hasZone ? extractZoneText(seedCode) : before;
  const afterZone = splitFocusLines(currentCode).hasZone ? extractZoneText(currentCode) : after;
  return buildLineDiff(beforeZone.trim(), afterZone.trim());
}

/* ------------------------------------------------------------- failures */

export function failureText(results: TestRow[]): string {
  return results
    .filter((row) => !row.passed)
    .map((row) => `${row.name}: ${row.error || 'failed'}`)
    .join('\n')
    .slice(0, 1500);
}

export function formatTestName(name: string): string {
  return /^test_/.test(name) ? name.replace(/^test_/, '').replace(/_/g, ' ') : name;
}
