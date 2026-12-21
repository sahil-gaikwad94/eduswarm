/**
 * Client-side code execution: $0 server CPU, zero RCE surface.
 *
 * A single persistent Web Worker (built from a Blob, so no extra bundle or
 * server route) runs JavaScript directly, Python via lazily-loaded Pyodide
 * WASM from a pinned CDN, SQL via sql.js WASM from a pinned CDN, and
 * TypeScript through optional esbuild-wasm from a pinned CDN (JS fallback when
 * unavailable). Calls are serialized; a watchdog terminates and recreates the
 * worker so a hung snippet or infinite loop can never wedge the page.
 *
 * Input contract:
 *  - Python: `input()` reads from the provided stdin string.
 *  - JavaScript: the stdin text is available as the `STDIN` global and via
 *    the `readStdin()` helper.
 *  - Project tests (`kind: 'project-tests'`): see `lib/projectHarness.ts`.
 */
import {
  JS_HARNESS_PRELUDE,
  PY_HARNESS_DISCOVERY,
  PY_HARNESS_PRELUDE,
  JS_RUN_BUDGET_MS,
  PYTHON_RUN_BUDGET_MS,
  SQL_RUN_BUDGET_MS,
  WORKER_BOOT_BUDGET_MS,
  type ProjectTestsOutcome,
  type ProjectTestsPayload,
  type ProjectTestResult,
} from './projectHarness';

export type SandboxLanguage = 'python' | 'javascript';
export type SandboxResult = {
  status: 'completed' | 'error' | 'timeout' | 'unavailable';
  stdout: string;
  error?: string;
  durationMs: number;
};

const PYODIDE_VERSION = '0.26.4';
const PYODIDE_CDN = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/pyodide.js`;
const SQLJS_VERSION = '1.13.0';
const SQLJS_CDN = `https://cdn.jsdelivr.net/npm/sql.js@${SQLJS_VERSION}/dist/sql-wasm.js`;
const SQLJS_BASE = `https://cdn.jsdelivr.net/npm/sql.js@${SQLJS_VERSION}/dist/`;
const ESBUILD_VERSION = '0.24.2';
const ESBUILD_CDN = `https://cdn.jsdelivr.net/npm/esbuild-wasm@${ESBUILD_VERSION}/lib/browser.js`;
const ESBUILD_WASM = `https://cdn.jsdelivr.net/npm/esbuild-wasm@${ESBUILD_VERSION}/esbuild.wasm`;
const DEFAULT_TIMEOUT_MS = 5000;

const WORKER_SOURCE = String.raw`
let pyodide = null;
let pyodideLoading = null;
let sqlJsPromise = null;
let esbuildPromise = null;
let currentSqlDb = null;
const PYODIDE_URL = ${JSON.stringify(PYODIDE_CDN)};
const SQLJS_URL = ${JSON.stringify(SQLJS_CDN)};
const SQLJS_BASE = ${JSON.stringify(SQLJS_BASE)};
const ESBUILD_URL = ${JSON.stringify(ESBUILD_CDN)};
const ESBUILD_WASM_URL = ${JSON.stringify(ESBUILD_WASM)};
const JS_PRELUDE = ${JSON.stringify(JS_HARNESS_PRELUDE)};
const PY_PRELUDE = ${JSON.stringify(PY_HARNESS_PRELUDE)};
const PY_DISCOVERY = ${JSON.stringify(PY_HARNESS_DISCOVERY)};

async function loadPyodideOnce() {
  if (pyodide) return pyodide;
  if (!pyodideLoading) {
    pyodideLoading = (async () => {
      try {
        importScripts(PYODIDE_URL);
        pyodide = await self.loadPyodide();
        return pyodide;
      } catch (err) {
        pyodideLoading = null; // a CDN blip must not poison every later run
        throw err;
      }
    })();
  }
  return pyodideLoading;
}

async function loadSqlJsOnce() {
  if (!sqlJsPromise) {
    sqlJsPromise = (async () => {
      try {
        importScripts(SQLJS_URL);
        if (typeof self.initSqlJs !== 'function') throw new Error('sql.js did not load from the CDN');
        return await self.initSqlJs({ locateFile: function (file) { return SQLJS_BASE + file; } });
      } catch (err) {
        sqlJsPromise = null;
        throw err;
      }
    })();
  }
  return sqlJsPromise;
}

async function loadEsbuildOnce() {
  if (!esbuildPromise) {
    esbuildPromise = (async () => {
      try {
        importScripts(ESBUILD_URL);
        var api = self.esbuild || self.Esbuild;
        if (!api || typeof api.initialize !== 'function' || typeof api.transform !== 'function') {
          throw new Error('esbuild-wasm did not load');
        }
        await api.initialize({ wasmURL: ESBUILD_WASM_URL, worker: false });
        return api;
      } catch (err) {
        esbuildPromise = null;
        var detail = err && err.message ? err.message : String(err);
        throw new Error('TypeScript transpiler could not load: ' + detail.slice(0, 160));
      }
    })();
  }
  return esbuildPromise;
}

async function transpileTypeScript(code, filename) {
  var api = await loadEsbuildOnce();
  var transformed = await api.transform(String(code || ''), {
    loader: 'ts',
    format: 'esm',
    target: 'es2020',
    sourcefile: String(filename || 'focus.ts'),
  });
  var out = transformed && transformed.code ? String(transformed.code) : String(code || '');
  // Focus files share one eval scope, so top-level export keywords are removed.
  return out
    .replace(/^\s*export\s+(?=(async\s+)?(function|class|const|let|var)\b)/gm, '')
    .replace(/^\s*export\s+default\s+/gm, '');
}

// SQL test helpers: async functions whose rejections become test failures.
self.sql = async function (query) {
  if (!currentSqlDb) throw new Error('No SQL database is loaded');
  var stmt = currentSqlDb.prepare(String(query == null ? '' : query));
  var rows = [];
  try {
    while (stmt.step()) rows.push(stmt.getAsObject());
  } finally {
    stmt.free();
  }
  return rows;
};

self.exec = async function (text) {
  if (!currentSqlDb) throw new Error('No SQL database is loaded');
  currentSqlDb.exec(String(text == null ? '' : text));
  return true;
};

async function runProjectTestsMessage(data) {
  var id = data.id;
  var runtime = data.runtime;
  var started = Date.now();
  var stdoutParts = [];
  try {
    if (runtime === 'pyodide') {
      var py = await loadPyodideOnce();
      self.postMessage({ id: id, status: 'progress', stage: 'runtime-ready' });
      py.setStdout({ batched: function (s) { stdoutParts.push(String(s)); } });
      py.setStderr({ batched: function (s) { stdoutParts.push(String(s)); } });
      var dictFactory = py.globals.get('dict');
      var ns = dictFactory ? dictFactory() : py.runPython('{}');
      var pythonResults = [];
      try {
        var script = PY_PRELUDE + '\n' + String(data.focusCode || '') + '\n' + String(data.testCode || '') + '\n'
          + String(data.chaosCode || '') + '\n' + PY_DISCOVERY;
        await py.runPythonAsync(script, { globals: ns });
        var raw = ns.get('__craft_results_json');
        var parsed = JSON.parse(String(raw || '[]'));
        if (Array.isArray(parsed)) {
          pythonResults = parsed.map(function (entry) {
            return {
              passed: Boolean(entry && entry.passed),
              name: String((entry && entry.name) || 'test'),
              error: entry && entry.error ? String(entry.error) : undefined,
            };
          });
        }
      } finally {
        try { ns.destroy(); } catch (err) { /* proxy already gone */ }
      }
      self.postMessage({
        id: id, status: 'completed', results: pythonResults,
        stdout: stdoutParts.join('\n'), durationMs: Date.now() - started,
      });
      return;
    }
    if (runtime === 'sqljs') {
      var SQL = await loadSqlJsOnce();
      self.postMessage({ id: id, status: 'progress', stage: 'runtime-ready' });
      currentSqlDb = new SQL.Database();
      try {
        var schema = String(data.focusCode || '').trim();
        if (schema) currentSqlDb.exec(schema);
        var sqlBody = JS_PRELUDE + '\n' + String(data.testCode || '') + '\n' + String(data.chaosCode || '')
          + '\nreturn await __craftRunAll();';
        var sqlResults = await (0, eval)('(async () => {\n' + sqlBody + '\n})()');
        self.postMessage({
          id: id, status: 'completed', results: Array.isArray(sqlResults) ? sqlResults : [],
          stdout: '', durationMs: Date.now() - started,
        });
      } finally {
        try { currentSqlDb.close(); } catch (err) { /* already closed */ }
        currentSqlDb = null;
      }
      return;
    }
    var code = String(data.focusCode || '');
    if (/\.(ts|tsx|mts|cts)$/i.test(String(data.focusFile || ''))) {
      code = await transpileTypeScript(code, data.focusFile);
    }
    self.postMessage({ id: id, status: 'progress', stage: 'runtime-ready' });
    var body = JS_PRELUDE + '\n' + code + '\n' + String(data.testCode || '') + '\n' + String(data.chaosCode || '')
      + '\nreturn await __craftRunAll();';
    var jsResults = await (0, eval)('(async () => {\n' + body + '\n})()');
    self.postMessage({
      id: id, status: 'completed', results: Array.isArray(jsResults) ? jsResults : [],
      stdout: '', durationMs: Date.now() - started,
    });
  } catch (err) {
    var message = err && err.message ? String(err.message) : String(err);
    self.postMessage({
      id: id, status: 'error', results: [], stdout: stdoutParts.join('\n'),
      error: message.split('\n').slice(0, 6).join('\n').slice(0, 1200),
      durationMs: Date.now() - started,
    });
  }
}

self.onmessage = async (event) => {
  const data = event.data || {};
  if (data.kind === 'project-tests') {
    await runProjectTestsMessage(data);
    return;
  }
  const { id, language, code, stdin } = data;
  const lines = [];
  const originalLog = console.log;
  const originalError = console.error;
  const capture = (...args) => { try { lines.push(args.map((a) => {
    if (typeof a === 'string') return a;
    try { return JSON.stringify(a); } catch { return String(a); }
  }).join(' ')); } catch { /* ignore */ } };
  console.log = capture; console.info = capture; console.warn = capture; console.error = capture;
  try {
    if (language === 'python') {
      const py = await loadPyodideOnce();
      const out = [];
      py.setStdout({ batched: (s) => out.push(s) });
      py.setStderr({ batched: (s) => out.push(s) });
      py.globals.set('STDIN', stdin || '');
      await py.runPythonAsync(
        'import sys, io\n' +
        'sys.stdin = io.StringIO(STDIN)\n'
      );
      await py.runPythonAsync(code);
      lines.push(...out);
    } else {
      self.STDIN = stdin || '';
      self.readStdin = () => self.STDIN;
      // Indirect eval: user code runs in worker global scope, completion value ignored.
      (0, eval)(code);
    }
    self.postMessage({ id, status: 'completed', stdout: lines.join('\n') });
  } catch (err) {
    const message = err && err.message ? String(err.message) : String(err);
    self.postMessage({
      id, status: 'error',
      stdout: lines.join('\n'),
      error: message.split('\n').slice(0, 6).join('\n').slice(0, 1500),
    });
  } finally {
    console.log = originalLog;
    console.error = originalError;
  }
};
`;

function normalizeProjectRuntime(runtime: string): 'webworker_js' | 'pyodide' | 'sqljs' {
  const text = String(runtime || '').trim().toLowerCase().replace(/-/g, '_');
  if (text === 'pyodide' || text === 'python' || text === 'py') return 'pyodide';
  if (text === 'sqljs' || text === 'sql' || text === 'sqlite') return 'sqljs';
  return 'webworker_js';
}

class Sandbox {
  private worker: Worker | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private seq = 0;
  private active = new Map<number, (result: SandboxResult) => void>();

  private spawn(): Worker | null {
    try {
      const blob = new Blob([WORKER_SOURCE], { type: 'text/javascript' });
      const url = URL.createObjectURL(blob);
      const worker = new Worker(url);
      worker.addEventListener('error', () => URL.revokeObjectURL(url));
      return worker;
    } catch {
      return null;
    }
  }

  private runOnce(language: SandboxLanguage, code: string, stdin: string, timeoutMs: number): Promise<SandboxResult> {
    const started = Date.now();
    if (!this.worker) this.worker = this.spawn();
    const worker = this.worker;
    if (!worker) {
      return Promise.resolve({ status: 'unavailable', stdout: '', error: 'Web Workers are unavailable in this browser.', durationMs: 0 });
    }
    const id = ++this.seq;
    return new Promise((resolve) => {
      let settled = false;
      const finish = (result: SandboxResult) => {
        if (settled) return;
        settled = true;
        this.active.delete(id);
        worker.removeEventListener('message', onMessage);
        worker.removeEventListener('error', onError);
        window.clearTimeout(timer);
        resolve(result);
      };
      this.active.set(id, finish);
      const onMessage = (event: MessageEvent) => {
        const data = event.data || {};
        if (data.id !== id) return;
        finish({
          status: data.status === 'error' ? 'error' : 'completed',
          stdout: String(data.stdout || ''),
          error: data.error ? String(data.error) : undefined,
          durationMs: Date.now() - started,
        });
      };
      const onError = () => {
        // Worker-level crash (uncaught error outside our handlers): fail fast.
        try { worker.terminate(); } catch { /* already gone */ }
        if (this.worker === worker) this.worker = null;
        finish({ status: 'error', stdout: '', error: 'The browser worker crashed.', durationMs: Date.now() - started });
      };
      const timer = window.setTimeout(() => {
        // Kill and recreate: a wedged snippet must not poison later runs.
        try { worker.terminate(); } catch { /* already gone */ }
        if (this.worker === worker) this.worker = null;
        finish({ status: 'timeout', stdout: '', error: `Timed out after ${Math.round(timeoutMs / 1000)}s — the lab killed it.`, durationMs: Date.now() - started });
      }, timeoutMs);
      worker.addEventListener('message', onMessage);
      worker.addEventListener('error', onError);
      try {
        worker.postMessage({ id, language, code, stdin });
      } catch {
        finish({ status: 'error', stdout: '', error: 'The snippet could not be sent to the worker.', durationMs: 0 });
      }
    });
  }

  /** Serialize runs: one snippet at a time, Pyodide loads once per worker. */
  run(language: SandboxLanguage, code: string, stdin = '', timeoutMs = DEFAULT_TIMEOUT_MS): Promise<SandboxResult> {
    const task = this.queue.then(() => this.runOnce(language, code, stdin, timeoutMs));
    this.queue = task.catch(() => undefined);
    return task;
  }

  private runProjectTestsOnce(
    payload: ProjectTestsPayload,
    opts: { bootTimeoutMs?: number; runTimeoutMs?: number } = {},
  ): Promise<ProjectTestsOutcome> {
    const started = Date.now();
    const runtime = normalizeProjectRuntime(payload.runtime);
    if (!this.worker) this.worker = this.spawn();
    const worker = this.worker;
    if (!worker) {
      return Promise.resolve({
        status: 'unavailable', results: [], stdout: '',
        error: 'Web Workers are unavailable in this browser.', durationMs: 0,
      });
    }
    const bootBudget = Math.max(500, opts.bootTimeoutMs ?? WORKER_BOOT_BUDGET_MS);
    const runBudget = Math.max(500, opts.runTimeoutMs ?? (
      runtime === 'pyodide' ? PYTHON_RUN_BUDGET_MS : runtime === 'sqljs' ? SQL_RUN_BUDGET_MS : JS_RUN_BUDGET_MS
    ));
    const id = ++this.seq;
    return new Promise((resolve) => {
      let settled = false;
      let phaseTimer: number | undefined;
      const onWorkerError = () => {
        // A worker crash must settle immediately, not wait for the watchdog.
        try { worker.terminate(); } catch { /* already gone */ }
        if (this.worker === worker) this.worker = null;
        finish({
          status: 'error', results: [], stdout: '',
          error: 'The browser worker crashed while running the tests.',
          durationMs: Date.now() - started,
        });
      };
      const onMessage = (event: MessageEvent) => {
        const data = event.data || {};
        if (data.id !== id) return;
        if (data.status === 'progress') {
          // Runtime booted: swap the 90s boot allowance for the execution watchdog.
          arm(runBudget);
          return;
        }
        const status: ProjectTestsOutcome['status'] = data.status === 'error' ? 'error' : 'completed';
        const results: ProjectTestResult[] = Array.isArray(data.results)
          ? data.results.map((entry: any, index: number) => ({
            passed: Boolean(entry?.passed),
            name: String(entry?.name || `test ${index + 1}`),
            error: entry?.error ? String(entry.error) : undefined,
            durationMs: typeof entry?.durationMs === 'number' ? entry.durationMs : undefined,
          }))
          : [];
        finish({
          status,
          results,
          stdout: String(data.stdout || ''),
          error: data.error ? String(data.error) : undefined,
          durationMs: typeof data.durationMs === 'number' ? data.durationMs : Date.now() - started,
        });
      };
      const finish = (outcome: ProjectTestsOutcome) => {
        if (settled) return;
        settled = true;
        this.active.delete(id);
        worker.removeEventListener('message', onMessage);
        worker.removeEventListener('error', onWorkerError);
        window.clearTimeout(phaseTimer);
        resolve(outcome);
      };
      const arm = (ms: number) => {
        window.clearTimeout(phaseTimer);
        phaseTimer = window.setTimeout(() => {
          // Infinite loop or wedged WASM: kill the worker, keep the UI alive.
          try { worker.terminate(); } catch { /* already gone */ }
          if (this.worker === worker) this.worker = null;
          finish({
            status: 'timeout', results: [], stdout: '',
            error: `Timed out after ${Math.round(ms / 1000)}s — the build runner killed it.`,
            durationMs: Date.now() - started,
          });
        }, ms);
      };
      this.active.set(id, () => finish({
        status: 'unavailable', results: [], stdout: '', error: 'Execution terminated.', durationMs: 0,
      }));
      arm(bootBudget);
      worker.addEventListener('message', onMessage);
      worker.addEventListener('error', onWorkerError);
      const payloadForWorker = {
        id,
        kind: 'project-tests',
        runtime,
        focusFile: payload.focusFile || '',
        focusCode: payload.focusCode || '',
        testCode: payload.testCode || '',
        chaosCode: payload.chaosCode || '',
      };
      try {
        worker.postMessage(payloadForWorker);
      } catch {
        finish({
          status: 'unavailable', results: [], stdout: '',
          error: 'The test payload could not be sent to the worker.', durationMs: 0,
        });
      }
    });
  }

  /** Run a project's focus file + tests for one commit (serialized with other runs). */
  runProjectTests(
    payload: ProjectTestsPayload,
    opts: { bootTimeoutMs?: number; runTimeoutMs?: number } = {},
  ): Promise<ProjectTestsOutcome> {
    const task = this.queue.then(() => this.runProjectTestsOnce(payload, opts));
    this.queue = task.catch(() => undefined);
    return task;
  }

  /** Tear down the worker and settle any in-flight run (used by the
   *  ExecutionAdapter when a blueprint session is terminated). */
  reset(): void {
    try { this.worker?.terminate(); } catch { /* already gone */ }
    this.worker = null;
    for (const finish of [...this.active.values()]) {
      finish({ status: 'unavailable', stdout: '', error: 'Execution terminated.', durationMs: 0 });
    }
    this.active.clear();
    this.queue = Promise.resolve();
  }
}

const sandbox = new Sandbox();

export function runCode(language: string, code: string, stdin = '', timeoutMs?: number): Promise<SandboxResult> {
  const lang = language.toLowerCase();
  if (lang !== 'python' && lang !== 'javascript' && lang !== 'js') {
    return Promise.resolve({ status: 'unavailable', stdout: '', error: `The lab runs Python and JavaScript only (not ${language}).`, durationMs: 0 });
  }
  return sandbox.run(lang === 'js' ? 'javascript' : (lang as SandboxLanguage), code, stdin, timeoutMs);
}

/** Run one commit's focus code + tests in the Web Worker. */
export function runProjectTests(
  payload: ProjectTestsPayload,
  opts: { bootTimeoutMs?: number; runTimeoutMs?: number } = {},
): Promise<ProjectTestsOutcome> {
  return sandbox.runProjectTests(payload, opts);
}

/** Terminate the singleton worker; the next run boots a fresh one. */
export function resetSandbox(): void {
  sandbox.reset();
}

export function isRunnableLanguage(language?: string): boolean {
  const lang = String(language || '').toLowerCase();
  return lang === 'python' || lang === 'javascript' || lang === 'js';
}
