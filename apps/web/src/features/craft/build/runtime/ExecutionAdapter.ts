/**
 * Craft Build execution adapters (client-side only).
 *
 * Part 2 wires the minimal adapter surface that Ask the Dean and the inline
 * sandbox need. The full multi-language Part 3 build runtime can grow behind
 * this same interface without touching the chat/feed surfaces.
 *
 * Everything runs in the existing Web Worker sandbox from `lib/sandbox.ts`:
 * JavaScript executes directly in the worker and Python boots Pyodide WASM
 * from the pinned CDN once per worker. No server CPU, no `new Function` on the
 * page thread.
 */
import { resetSandbox, runCode as runInWorker } from '../../../../lib/sandbox';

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

/** Minimal JS assertion harness executed inside the worker (never the page). */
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

  /** Part 2 stages files only: the shared worker has no virtual FS yet, so
   *  `mountedFiles` is exposed for the Build engine without pretending the
   *  running snippet can import them. */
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

  /** JS assertion harness in the worker (Python test code is not run here;
   *  the Build engine will route per-language suites). */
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

  async terminate(): Promise<void> {
    this.bootSeq += 1;
    resetSandbox();
    this.isBooted = false;
    this.booting = null;
    this.files = {};
  }
}
