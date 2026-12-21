/**
 * Craft Build execution adapters (client-side only).
 *
 * Part 2's surfaces (`PyodideWorkerAdapter.getInstance().boot()` + `.runCode`)
 * stay intact for Ask the Dean and inline sandboxes. Part 3 adds the full
 * multi-language project-test surface behind the same worker from
 * `lib/sandbox.ts`:
 *   - `webworker_js`: JS/TS in the Web Worker (TS via CDN esbuild-wasm)
 *   - `pyodide`: Python in Pyodide WASM (90s boot allowance, 60s watchdog)
 *   - `sqljs`: SQLite WASM via sql.js (45s watchdog)
 *
 * No server CPU, no `new Function` on the page thread.
 */
import { resetSandbox, runCode as runInWorker, runProjectTests as runProjectTestsInWorker } from '../../../../lib/sandbox';
import {
  WORKER_BOOT_BUDGET_MS,
  type ProjectTestsOutcome,
  type ProjectTestsPayload,
} from '../../../../lib/projectHarness';

export type { ProjectTestsOutcome, ProjectTestsPayload, ProjectTestResult } from '../../../../lib/projectHarness';

export interface TestResult {
  passed: boolean;
  name: string;
  error?: string;
  durationMs: number;
}

export interface ExecutionAdapter {
  boot(onProgress?: (msg: string) => void): Promise<void>;
  mountFiles(files: Record<string, string>): Promise<void>;
  runTests(testCode: string): Promise<TestResult[]>;
  terminate(): Promise<void>;
}

export type AdapterRunResult = {
  passed: boolean;
  output: string;
  error?: string;
  durationMs: number;
};

const BOOT_BUDGET_MS = 90_000;
const PYTHON_RUN_BUDGET_MS = 60_000;
const JS_RUN_BUDGET_MS = 35_000;
const SQL_RUN_BUDGET_MS = 45_000;

function normalizeRuntimeId(value: unknown): 'webworker_js' | 'pyodide' | 'sqljs' | 'cloud_sandbox' {
  const text = String(value ?? '').trim().toLowerCase().replace(/-/g, '_');
  if (text === 'pyodide' || text === 'python' || text === 'py') return 'pyodide';
  if (text === 'sqljs' || text === 'sql' || text === 'sqlite') return 'sqljs';
  if (text === 'cloud_sandbox' || text === 'cloud') return 'cloud_sandbox';
  return 'webworker_js';
}

/** Blueprint budgets: a 90s boot allowance (CDN + WASM download) for every
 *  runtime, then the per-runtime execution watchdog (35s JS, 60s Python,
 *  45s SQL) once the worker reports the runtime is ready. */
function budgetsFor(runtime: string): { bootTimeoutMs: number; runTimeoutMs: number } {
  const id = normalizeRuntimeId(runtime);
  if (id === 'pyodide') return { bootTimeoutMs: BOOT_BUDGET_MS, runTimeoutMs: PYTHON_RUN_BUDGET_MS };
  if (id === 'sqljs') return { bootTimeoutMs: BOOT_BUDGET_MS, runTimeoutMs: SQL_RUN_BUDGET_MS };
  return { bootTimeoutMs: BOOT_BUDGET_MS, runTimeoutMs: JS_RUN_BUDGET_MS };
}

function toTestResults(outcome: ProjectTestsOutcome): TestResult[] {
  const fallbackDuration = outcome.durationMs;
  if (outcome.status === 'timeout' || outcome.status === 'unavailable') {
    return [{
      passed: false,
      name: outcome.status === 'timeout' ? 'watchdog' : 'runtime',
      error: outcome.error || 'Execution could not start.',
      durationMs: fallbackDuration,
    }];
  }
  if (outcome.status === 'error' && !outcome.results.length) {
    return [{
      passed: false,
      name: 'runtime',
      error: outcome.error || 'Execution failed.',
      durationMs: fallbackDuration,
    }];
  }
  return outcome.results.map((entry) => ({
    passed: Boolean(entry.passed),
    name: String(entry.name || 'test'),
    error: entry.error ? String(entry.error) : undefined,
    durationMs: typeof entry.durationMs === 'number' ? entry.durationMs : fallbackDuration,
  }));
}

/** Run one project commit's tests through the shared worker with runtime budgets. */
export async function runProjectSuite(
  runtime: string,
  payload: Omit<ProjectTestsPayload, 'runtime'>,
  onProgress?: (msg: string) => void,
): Promise<ProjectTestsOutcome> {
  const id = normalizeRuntimeId(runtime);
  if (id === 'cloud_sandbox') {
    return {
      status: 'unavailable', results: [], stdout: '',
      error: 'This blueprint needs a cloud sandbox, which is not enabled in this browser build.',
      durationMs: 0,
    };
  }
  if (id === 'pyodide') onProgress?.('Initializing Python WASM runtime…');
  if (id === 'sqljs') onProgress?.('Initializing SQLite WASM runtime…');
  const budgets = budgetsFor(id);
  const outcome = await runProjectTestsInWorker({ ...payload, runtime: id }, budgets);
  if (outcome.status === 'completed') onProgress?.('Tests finished.');
  return outcome;
}

/** Minimal JS/TS assertion harness executed inside the worker (legacy snippet surface). */
const JS_TEST_PRELUDE = `
const __craftResults = [];
function __craftFmt(value) {
  if (typeof value === 'string') return value;
  try { return JSON.stringify(value); } catch { return String(value); }
}
function __craftAssert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
  return true;
}
function __craftDeepEqual(a, b) {
  try { return JSON.stringify(a) === JSON.stringify(b); } catch { return a === b; }
}
function assert(condition, message) { return __craftAssert(condition, message); }
function assertEqual(actual, expected, message) {
  if (!__craftDeepEqual(actual, expected)) {
    throw new Error(message || ('Expected ' + __craftFmt(expected) + ' but received ' + __craftFmt(actual)));
  }
  return true;
}
function expect(actual) {
  return {
    toBe(expected) { return assertEqual(actual, expected); },
    toEqual(expected) { return assertEqual(actual, expected); },
    toBeTruthy() { return __craftAssert(Boolean(actual), 'Expected a truthy value'); },
    toBeFalsy() { return __craftAssert(!actual, 'Expected a falsy value'); },
    toContain(part) { return __craftAssert(String(actual).includes(String(part)), 'Expected output to contain ' + __craftFmt(part)); },
  };
}
function test(name, fn) {
  try {
    fn();
    __craftResults.push({ passed: true, name: String(name || 'test') });
  } catch (error) {
    __craftResults.push({ passed: false, name: String(name || 'test'), error: error && error.message ? String(error.message) : String(error) });
  }
}
`;

const JS_TEST_EPILOGUE = `
if (!__craftResults.length) __craftResults.push({ passed: true, name: 'snippet' });
console.log('__CRAFT_TEST_RESULTS__' + JSON.stringify(__craftResults));
`;

/**
 * Tier 0B: Pyodide WASM Web Worker singleton, backed by `lib/sandbox.ts`.
 * Reserves a 90 s initial boot budget (Python + Pyodide load), then a 60 s
 * Python execution watchdog (35 s for JavaScript runs).
 */
export class PyodideWorkerAdapter implements ExecutionAdapter {
  private static instance: PyodideWorkerAdapter | null = null;
  private booting: Promise<void> | null = null;
  private isBooted = false;
  private bootSeq = 0;
  private files: Record<string, string> = {};

  static getInstance(): PyodideWorkerAdapter {
    if (!this.instance) this.instance = new PyodideWorkerAdapter();
    return this.instance;
  }

  get booted(): boolean {
    return this.isBooted;
  }

  get mountedFiles(): Record<string, string> {
    return { ...this.files };
  }

  async boot(onProgress?: (msg: string) => void): Promise<void> {
    if (this.isBooted) return;
    if (this.booting) return this.booting;
    onProgress?.('Initializing Python WASM runtime…');
    const seq = ++this.bootSeq;
    this.booting = new Promise<void>((resolve, reject) => {
      let settled = false;
      const finish = (error?: Error) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        // A terminate() during boot wins: never mark a torn-down worker ready.
        if (seq !== this.bootSeq) { reject(new Error('Execution terminated.')); return; }
        this.booting = null;
        if (error) {
          this.isBooted = false;
          reject(error);
        } else {
          this.isBooted = true;
          resolve();
        }
      };
      const timer = window.setTimeout(() => {
        resetSandbox();
        finish(new Error('PyodideBootTimeout: initial WASM/NumPy load exceeded 90s.'));
      }, BOOT_BUDGET_MS);
      // Booting by executing an empty Python snippet warms the exact worker
      // that subsequent runs reuse, so Pyodide only downloads once.
      runInWorker('python', 'pass', '', BOOT_BUDGET_MS).then((result) => {
        if (result.status === 'completed') {
          onProgress?.('Python runtime ready.');
          finish();
        } else {
          finish(new Error(result.error || 'Python runtime could not start.'));
        }
      }).catch((error: unknown) => finish(error instanceof Error ? error : new Error(String(error))));
    });
    return this.booting;
  }

  /** Part 2 stages files for the Build engine. */
  async mountFiles(files: Record<string, string>): Promise<void> {
    this.files = { ...this.files, ...files };
  }

  async runCode(
    code: string,
    language: string = 'python',
    onProgress?: (msg: string) => void,
  ): Promise<AdapterRunResult> {
    const lang = String(language || 'python').toLowerCase();
    const normalized = lang === 'js' ? 'javascript' : lang;
    if (normalized === 'python') {
      await this.boot(onProgress);
    }
    const budget = normalized === 'python' ? PYTHON_RUN_BUDGET_MS : JS_RUN_BUDGET_MS;
    const result = await runInWorker(normalized, code, '', budget);
    return {
      passed: result.status === 'completed',
      output: result.stdout,
      error: result.error,
      durationMs: result.durationMs,
    };
  }

  /** JS assertion harness in the worker (Python test code is not run here). */
  async runTests(testCode: string): Promise<TestResult[]> {
    const started = Date.now();
    const wrapped = `${JS_TEST_PRELUDE}\n${testCode}\n${JS_TEST_EPILOGUE}`;
    const result = await runInWorker('javascript', wrapped, '', JS_RUN_BUDGET_MS);
    const elapsed = Date.now() - started;
    const output = result.status === 'completed' ? result.stdout : `${result.stdout || ''}\n${result.error || ''}`;
    const marker = '__CRAFT_TEST_RESULTS__';
    const line = output.split('\n').reverse().find((entry) => entry.startsWith(marker));
    if (line) {
      try {
        const parsed = JSON.parse(line.slice(marker.length));
        if (Array.isArray(parsed)) {
          return parsed.map((entry: any, index: number) => ({
            passed: Boolean(entry?.passed),
            name: String(entry?.name || `test ${index + 1}`),
            error: entry?.error ? String(entry.error) : undefined,
            durationMs: elapsed,
          }));
        }
      } catch {
        // Fall through to the single-result shape below.
      }
    }
    return [{
      passed: result.status === 'completed',
      name: 'snippet',
      error: result.status === 'completed' ? undefined : (result.error || 'Execution failed'),
      durationMs: elapsed,
    }];
  }

  /** Run a full project commit (JS, Python or SQL) in the shared worker. */
  async runProjectTests(payload: ProjectTestsPayload, onProgress?: (msg: string) => void): Promise<ProjectTestsOutcome> {
    return runProjectSuite(payload.runtime, payload, onProgress);
  }

  async terminate(): Promise<void> {
    this.bootSeq += 1;
    resetSandbox();
    this.isBooted = false;
    this.booting = null;
    this.files = {};
  }
}

/** JavaScript / TypeScript adapter in the Web Worker (TS via CDN esbuild-wasm). */
export class EsbuildWorkerAdapter implements ExecutionAdapter {
  private static instance: EsbuildWorkerAdapter | null = null;
  private files: Record<string, string> = {};
  private isBooted = false;

  static getInstance(): EsbuildWorkerAdapter {
    if (!this.instance) this.instance = new EsbuildWorkerAdapter();
    return this.instance;
  }

  get booted(): boolean { return this.isBooted; }
  get mountedFiles(): Record<string, string> { return { ...this.files }; }

  async boot(onProgress?: (msg: string) => void): Promise<void> {
    onProgress?.('Starting Web Worker…');
    this.isBooted = true;
  }

  async mountFiles(files: Record<string, string>): Promise<void> {
    this.files = { ...this.files, ...files };
  }

  async runTests(testCode: string): Promise<TestResult[]> {
    const outcome = await this.runProjectTests({
      runtime: 'webworker_js', focusFile: 'src/snippet.js', focusCode: '', testCode,
    });
    return toTestResults(outcome);
  }

  async runProjectTests(payload: ProjectTestsPayload, onProgress?: (msg: string) => void): Promise<ProjectTestsOutcome> {
    return runProjectSuite(normalizeRuntimeId(payload.runtime) === 'webworker_js' ? 'webworker_js' : payload.runtime, payload, onProgress);
  }

  async terminate(): Promise<void> {
    this.isBooted = false;
    this.files = {};
    resetSandbox();
  }
}

/** SQLite WASM adapter (sql.js from CDN) in the shared worker. */
export class SqlJsWorkerAdapter implements ExecutionAdapter {
  private static instance: SqlJsWorkerAdapter | null = null;
  private files: Record<string, string> = {};
  private isBooted = false;

  static getInstance(): SqlJsWorkerAdapter {
    if (!this.instance) this.instance = new SqlJsWorkerAdapter();
    return this.instance;
  }

  get booted(): boolean { return this.isBooted; }
  get mountedFiles(): Record<string, string> { return { ...this.files }; }

  async boot(onProgress?: (msg: string) => void): Promise<void> {
    onProgress?.('SQLite runtime starts on the first test run.');
    this.isBooted = true;
  }

  async mountFiles(files: Record<string, string>): Promise<void> {
    this.files = { ...this.files, ...files };
  }

  async runTests(testCode: string): Promise<TestResult[]> {
    const outcome = await this.runProjectTests({
      runtime: 'sqljs', focusFile: 'schema.sql', focusCode: '', testCode,
    });
    return toTestResults(outcome);
  }

  async runProjectTests(payload: ProjectTestsPayload, onProgress?: (msg: string) => void): Promise<ProjectTestsOutcome> {
    return runProjectSuite('sqljs', payload, onProgress);
  }

  async terminate(): Promise<void> {
    this.isBooted = false;
    this.files = {};
    resetSandbox();
  }
}

/** Runtime factory behind the ExecutionAdapter interface. */
export function getExecutionAdapter(runtime: string): ExecutionAdapter {
  const id = normalizeRuntimeId(runtime);
  if (id === 'pyodide') return PyodideWorkerAdapter.getInstance();
  if (id === 'sqljs') return SqlJsWorkerAdapter.getInstance();
  return EsbuildWorkerAdapter.getInstance();
}

/** Exposed budget constants for callers/tests. */
export const EXECUTION_BUDGETS = {
  bootMs: WORKER_BOOT_BUDGET_MS,
  jsMs: JS_RUN_BUDGET_MS,
  pythonMs: PYTHON_RUN_BUDGET_MS,
  sqlMs: SQL_RUN_BUDGET_MS,
};
