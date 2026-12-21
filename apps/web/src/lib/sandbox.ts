/**
 * Client-side code execution (Sprint 3): $0 server CPU, zero RCE surface.
 *
 * A single persistent Web Worker (built from a Blob, so no extra bundle or
 * server route) runs JavaScript directly and Python via lazily-loaded
 * Pyodide WASM from a pinned CDN. Calls are serialized log-style; a timeout
 * terminates and recreates the worker so a hung snippet can't wedge the lab.
 *
 * Input contract:
 *  - Python: `input()` reads from the provided stdin string.
 *  - JavaScript: the stdin text is available as the `STDIN` global and via
 *    the `readStdin()` helper.
 */

export type SandboxLanguage = 'python' | 'javascript';
export type SandboxResult = {
  status: 'completed' | 'error' | 'timeout' | 'unavailable';
  stdout: string;
  error?: string;
  durationMs: number;
};

const PYODIDE_VERSION = '0.26.4';
const PYODIDE_CDN = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/pyodide.js`;
const DEFAULT_TIMEOUT_MS = 5000;

const WORKER_SOURCE = `
let pyodide = null;
let pyodideLoading = null;
const PYODIDE_URL = ${JSON.stringify(PYODIDE_CDN)};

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

self.onmessage = async (event) => {
  const { id, language, code, stdin } = event.data || {};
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
        'import sys, io\\n' +
        'sys.stdin = io.StringIO(STDIN)\\n'
      );
      await py.runPythonAsync(code);
      lines.push(...out);
    } else {
      self.STDIN = stdin || '';
      self.readStdin = () => self.STDIN;
      // Indirect eval: user code runs in worker global scope, completion value ignored.
      (0, eval)(code);
    }
    self.postMessage({ id, status: 'completed', stdout: lines.join('\\n') });
  } catch (err) {
    const message = err && err.message ? String(err.message) : String(err);
    self.postMessage({
      id, status: 'error',
      stdout: lines.join('\\n'),
      error: message.split('\\n').slice(0, 6).join('\\n').slice(0, 1500),
    });
  } finally {
    console.log = originalLog;
    console.error = originalError;
  }
};
`;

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
      const timer = window.setTimeout(() => {
        // Kill and recreate: a wedged snippet must not poison later runs.
        try { worker.terminate(); } catch { /* already gone */ }
        if (this.worker === worker) this.worker = null;
        finish({ status: 'timeout', stdout: '', error: `Timed out after ${Math.round(timeoutMs / 1000)}s — the lab killed it.`, durationMs: Date.now() - started });
      }, timeoutMs);
      worker.addEventListener('message', onMessage);
      worker.postMessage({ id, language, code, stdin });
    });
  }

  /** Serialize runs: one snippet at a time, Pyodide loads once per worker. */
  run(language: SandboxLanguage, code: string, stdin = '', timeoutMs = DEFAULT_TIMEOUT_MS): Promise<SandboxResult> {
    const task = this.queue.then(() => this.runOnce(language, code, stdin, timeoutMs));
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

/** Terminate the singleton worker; the next run boots a fresh one. */
export function resetSandbox(): void {
  sandbox.reset();
}

export function isRunnableLanguage(language?: string): boolean {
  const lang = String(language || '').toLowerCase();
  return lang === 'python' || lang === 'javascript' || lang === 'js';
}
