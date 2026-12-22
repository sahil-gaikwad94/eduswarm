/**
 * Craft Build execution adapters (client-side only).
 *
 * Everything runs in the shared Web Worker sandbox from `lib/sandbox.ts`:
 * JavaScript in the worker with a VFS module shim, Python through Pyodide
 * WASM, SQL through sql.js. No server CPU, no `new Function` on the page
 * thread.
 *
 * `TestResult` is the normalized shape every language returns:
 * `{ id, name, passed, error?, durationMs }`.
 */
import {
  mountSandboxFiles,
  resetSandbox,
  runCode as runInWorker,
  runTests as runTestsInWorker,
  type SandboxFileMap,
  type SandboxTestResult,
  type SqlTableResult,
} from '../../../../lib/sandbox';
import { testsOwnStudentCode } from './testSource';

export interface TestResult {
  id: string;
  passed: boolean;
  name: string;
  error?: string;
  durationMs: number;
}

export interface ExecutionAdapter {
  boot(onProgress?: (msg: string) => void): Promise<void>;
  mountFiles(files: Record<string, string>): Promise<void>;
  runTests(testCode: string, opts?: { code?: string; language?: string; files?: Record<string, string>; replaceFiles?: boolean }): Promise<TestResult[]>;
  terminate(): Promise<void>;
}

export type AdapterRunResult = {
  passed: boolean;
  output: string;
  error?: string;
  durationMs: number;
  table?: SqlTableResult;
  tests?: TestResult[];
};

const BOOT_BUDGET_MS = 90_000;
const PYTHON_RUN_BUDGET_MS = 60_000;
const JS_RUN_BUDGET_MS = 35_000;
const SQL_RUN_BUDGET_MS = 20_000;

function inferLanguage(files: SandboxFileMap, explicit?: string): string {
  if (explicit) return explicit;
  const names = Object.keys(files).map((name) => name.toLowerCase());
  if (names.some((name) => name.endsWith('.sql'))) return 'sql';
  if (names.some((name) => name.endsWith('.py'))) return 'python';
  return 'javascript';
}

function defaultCode(files: SandboxFileMap, language: string): string {
  const entries = Object.entries(files);
  const pick = (...names: string[]) => {
    for (const name of names) {
      const found = entries.find(([path]) => path.toLowerCase().endsWith(name));
      if (found) return found[1];
    }
    return '';
  };
  if (language === 'sql') return pick('query.sql', 'solution.sql', 'main.sql');
  if (language === 'python') return pick('solution.py', 'main.py', 'utils.py');
  return pick('solution.js', 'main.js', 'index.js', 'solution.ts');
}

function normalizeTests(tests: SandboxTestResult[] | undefined, fallback: { passed: boolean; error?: string; durationMs: number }): TestResult[] {
  if (tests && tests.length) {
    return tests.map((entry) => ({
      id: entry.id,
      name: entry.name,
      passed: entry.passed,
      error: entry.error,
      durationMs: entry.durationMs,
    }));
  }
  return [{
    id: 'execution',
    name: 'execution',
    passed: fallback.passed,
    error: fallback.error,
    durationMs: fallback.durationMs,
  }];
}

/**
 * Unified WASM Worker adapter: JS + Python + sql.js behind one singleton.
 * Reserves a 90 s initial boot budget for Python, then per-language watchdogs.
 */
export class PyodideWorkerAdapter implements ExecutionAdapter {
  private static instance: PyodideWorkerAdapter | null = null;
  private booting: Promise<void> | null = null;
  private isBooted = false;
  private bootSeq = 0;
  private files: Record<string, string> = {};
  private warmScheduled = false;
  private warmSeq = 0;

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
      runInWorker('python', 'pass', '', BOOT_BUDGET_MS, this.files).then((result) => {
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

  /** Stage files in the worker VFS: multi-file imports resolve for real. */
  async mountFiles(files: Record<string, string>): Promise<void> {
    this.files = { ...this.files, ...files };
    mountSandboxFiles(files);
  }

  async runCode(
    code: string,
    language: string = 'python',
    onProgress?: (msg: string) => void,
    files?: Record<string, string>,
    replaceFiles = false,
  ): Promise<AdapterRunResult> {
    const lang = String(language || 'python').toLowerCase();
    const normalized = lang === 'js' ? 'javascript' : lang;
    if (normalized === 'python') {
      await this.boot(onProgress);
    }
    const budget = normalized === 'python'
      ? PYTHON_RUN_BUDGET_MS
      : normalized === 'sql' ? SQL_RUN_BUDGET_MS : JS_RUN_BUDGET_MS;
    const result = await runInWorker(normalized, code, '', budget, files ?? this.files, { replaceFiles });
    return {
      passed: result.status === 'completed',
      output: result.stdout,
      error: result.error,
      durationMs: result.durationMs,
      table: result.table,
      tests: result.tests ? normalizeTests(result.tests, { passed: result.status === 'completed', error: result.error, durationMs: result.durationMs }) : undefined,
    };
  }

  /**
   * Typed assertion runner for JS, Python and SQL. `opts.code` overrides the
   * student source; otherwise the mounted solution file is used. The language
   * is inferred from mounted extensions when not given.
   */
  async runTests(testCode: string, opts: { code?: string; language?: string; files?: Record<string, string>; replaceFiles?: boolean } = {}): Promise<TestResult[]> {
    const language = inferLanguage(this.files, opts.language);
    const code = opts.code ?? defaultCode(this.files, language);
    if (language === 'python') await this.boot();
    const budget = language === 'python'
      ? PYTHON_RUN_BUDGET_MS
      : language === 'sql' ? SQL_RUN_BUDGET_MS : JS_RUN_BUDGET_MS;
    const files = opts.files ?? this.files;
    // A JS test that imports the solution must not also receive it inline.
    const source = language === 'javascript' && testsOwnStudentCode(code, testCode, files) ? '' : code;
    const result = await runTestsInWorker(language, source, testCode, { files, timeoutMs: budget, replaceFiles: opts.replaceFiles });
    return normalizeTests(result.tests, {
      passed: result.status === 'completed' && !result.error,
      error: result.error,
      durationMs: result.durationMs,
    });
  }

  /** Warm sql.js when a SQL starter opens so the first Run is near-instant. */
  async warmSql(): Promise<void> {
    await runInWorker('sql', 'SELECT 1;', '', SQL_RUN_BUDGET_MS);
  }

  /**
   * Idle pre-warm for Python only. Step 5 call sites invoke this when a user
   * opens a Python Build project; Read/JS/SQL sessions never pay for it.
   */
  warmIdle(): void {
    if (this.isBooted || this.booting || this.warmScheduled) return;
    this.warmScheduled = true;
    const seq = this.warmSeq;
    const run = () => {
      this.warmScheduled = false;
      // A terminate() (or a newer warm) wins over this idle callback.
      if (seq !== this.warmSeq || this.isBooted || this.booting) return;
      void this.boot().catch(() => undefined);
    };
    const idle = (window as any).requestIdleCallback as ((callback: () => void, opts?: { timeout?: number }) => number) | undefined;
    if (typeof idle === 'function') idle(run, { timeout: 4_000 });
    else window.setTimeout(run, 1_500);
  }

  async terminate(): Promise<void> {
    this.bootSeq += 1;
    this.warmSeq += 1;
    resetSandbox();
    this.isBooted = false;
    this.booting = null;
    this.files = {};
    this.warmScheduled = false;
  }
}
