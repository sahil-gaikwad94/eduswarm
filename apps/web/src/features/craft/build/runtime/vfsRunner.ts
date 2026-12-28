/**
 * Project runner for Build Studio workspaces (Phase 2).
 *
 * TypeScript projects are bundled multi-file (esbuild-wasm + VFS plugin +
 * virtual shims) and executed in the shared sandbox worker; Python projects
 * run through the Pyodide adapter with the full VFS mounted (nested package
 * imports work). Every run ends with a state-dump marker the adaptive
 * Inspector parses for DB tables, routes, redis keys, or metric history.
 */
import { runCode as runInWorker, runTests as runTestsInWorker } from '../../../../lib/sandbox';
import { PyodideWorkerAdapter, type TestResult } from './ExecutionAdapter';
import { bundleProject, findEntryFile, type VfsFileMap } from './vfsBundler';
import { PYTHON_STATE_DUMP_SNIPPET, STATE_DUMP_SNIPPET } from './vfsShims';

export interface ProjectRunResult {
  passed: boolean;
  stdout: string;
  stderr?: string;
  durationMs: number;
  tests?: TestResult[];
  stateDump?: Record<string, unknown>;
}

const TS_TIMEOUT_MS = 15_000;
const PY_TIMEOUT_MS = 30_000;

export function parseStateDump(stdout: string): Record<string, unknown> | undefined {
  const lines = String(stdout || '').split('\n');
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    if (lines[i].startsWith('__EDUSWARM_STATE__')) {
      try { return JSON.parse(lines[i].slice('__EDUSWARM_STATE__'.length)); } catch { return undefined; }
    }
  }
  return undefined;
}

function stripStateLine(stdout: string): string {
  return stdout.split('\n').filter((line) => !line.startsWith('__EDUSWARM_STATE__')).join('\n');
}

export interface RunProjectOptions {
  files: VfsFileMap;
  runtime: 'typescript' | 'python';
  entryFile?: string;
  testCode?: string;
  mode?: 'run' | 'tests';
}

/** Run (entry) or run checks (entry + testCode) for a Build project VFS. */
export async function runBuildProject(options: RunProjectOptions): Promise<ProjectRunResult> {
  const { files, runtime } = options;
  const mode = options.mode || (options.testCode ? 'tests' : 'run');
  if (runtime === 'python') {
    const entryFile = options.entryFile || Object.keys(files).find((p) => p.endsWith('.py') && !pathIsTest(p)) || 'server.py';
    const entryCode = files[entryFile] || '';
    const adapter = PyodideWorkerAdapter.getInstance();
    if (mode === 'tests' && options.testCode) {
      const tests = await adapter.runTests(options.testCode, { code: entryCode, language: 'python', files, replaceFiles: true });
      const allPassed = tests.length > 0 && tests.every((t) => t.passed);
      return {
        passed: allPassed,
        stdout: '',
        durationMs: tests.reduce((sum, t) => sum + (t.durationMs || 0), 0),
        tests,
      };
    }
    const code = `${entryCode}\n${PYTHON_STATE_DUMP_SNIPPET}`;
    const result = await adapter.runCode(code, 'python', undefined, files, true);
    return {
      passed: result.passed,
      stdout: stripStateLine(result.output || ''),
      stderr: result.error,
      durationMs: result.durationMs,
      stateDump: parseStateDump(result.output || ''),
    };
  }

  // TypeScript: bundle then execute the single-file output in the JS worker.
  const entryFile = options.entryFile || findEntryFile(files);
  try {
    const bundled = await bundleProject({
      files,
      entryFile,
      ...(mode === 'tests' && options.testCode ? { testCode: options.testCode } : {}),
    });
    const withDump = `${bundled}\n${STATE_DUMP_SNIPPET}`;
    if (mode === 'tests') {
      const result = await runTestsInWorker('javascript', withDump, '', { files: {}, timeoutMs: TS_TIMEOUT_MS, replaceFiles: true });
      const tests = (result.tests || []).map((t) => ({ id: t.id, name: t.name, passed: t.passed, error: t.error, durationMs: t.durationMs }));
      return {
        passed: result.status === 'completed' && tests.length > 0 && tests.every((t) => t.passed),
        stdout: stripStateLine(result.stdout || ''),
        stderr: result.error,
        durationMs: result.durationMs,
        tests,
        stateDump: parseStateDump(result.stdout || ''),
      };
    }
    const result = await runInWorker('javascript', withDump, '', TS_TIMEOUT_MS, {}, { replaceFiles: true });
    return {
      passed: result.status === 'completed',
      stdout: stripStateLine(result.stdout || ''),
      stderr: result.error,
      durationMs: result.durationMs,
      stateDump: parseStateDump(result.stdout || ''),
    };
  } catch (error: any) {
    return {
      passed: false,
      stdout: '',
      stderr: String(error?.message || error).slice(0, 4000),
      durationMs: 0,
      tests: mode === 'tests' ? [{ id: 'bundle', name: 'bundle', passed: false, error: String(error?.message || error), durationMs: 0 }] : undefined,
    };
  }
}

function pathIsTest(path: string): boolean {
  return /(^|\/)(test_|tests?\/|.*\.test\.)/.test(path);
}

export { PY_TIMEOUT_MS, TS_TIMEOUT_MS };