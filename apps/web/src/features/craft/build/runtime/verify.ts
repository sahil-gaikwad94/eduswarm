/**
 * Client-side blueprint verification (Craft Part 3).
 *
 * Runs each commit's referenceSolution against its test_code + chaos_test_code
 * inside the learner's Web Worker. No network code execution happens on the
 * server; the returned trace feeds the API repair route (max two cycles).
 */
import { runProjectSuite } from './ExecutionAdapter';
import {
  isBrowserRuntime,
  stripBuildSentinels,
  type BuildBlueprint,
  type BuildCommit,
} from '../model';

export type VerificationTraceEntry = {
  commitIndex: number;
  testName: string;
  error: string;
  chaos?: boolean;
};

export type CommitVerification = {
  passed: boolean;
  errors: string[];
  trace: VerificationTraceEntry[];
};

export type VerificationOutcome = {
  status: 'verified' | 'failed';
  errors: string[];
  trace: VerificationTraceEntry[];
  ranCommits: number;
};

export function isChaosTestName(name: string): boolean {
  return /chaos/i.test(String(name || ''));
}

/** Verify one commit's reference solution in the worker. */
export async function verifyCommitReference(
  blueprint: BuildBlueprint,
  commit: BuildCommit,
  onProgress?: (message: string) => void,
): Promise<CommitVerification> {
  const runtime = blueprint.runtime || 'webworker_js';
  if (!isBrowserRuntime(runtime)) {
    const message = 'This blueprint needs the cloud sandbox, which is not available in this browser.';
    return {
      passed: false,
      errors: [`Commit ${commit.index} · runtime: ${message}`],
      trace: [{ commitIndex: commit.index, testName: 'runtime', error: message }],
    };
  }
  const outcome = await runProjectSuite(runtime, {
    focusFile: commit.focusFile,
    focusCode: stripBuildSentinels(commit.referenceSolution),
    testCode: commit.testCode,
    chaosCode: commit.chaosTestCode || '',
  }, onProgress);
  if (outcome.status !== 'completed') {
    const message = outcome.error || 'The browser verification runner failed.';
    const isTimeout = outcome.status === 'timeout';
    return {
      passed: false,
      errors: [`Commit ${commit.index} · ${isTimeout ? 'watchdog' : 'runtime'}: ${message}`],
      trace: [{ commitIndex: commit.index, testName: isTimeout ? 'watchdog' : 'runtime', error: message.slice(0, 500) }],
    };
  }
  const failures = outcome.results.filter((entry) => !entry.passed);
  if (!failures.length) return { passed: true, errors: [], trace: [] };
  const errors = failures
    .slice(0, 20)
    .map((entry) => `Commit ${commit.index} · ${entry.name}: ${entry.error || 'failed'}`);
  const trace: VerificationTraceEntry[] = failures.slice(0, 20).map((entry) => ({
    commitIndex: commit.index,
    testName: entry.name,
    error: String(entry.error || 'failed').slice(0, 500),
    ...(isChaosTestName(entry.name) ? { chaos: true } : {}),
  }));
  return { passed: false, errors, trace };
}

/** Silently verify every commit's reference solution; stop at the first failure. */
export async function verifyBlueprintReference(
  blueprint: BuildBlueprint,
  opts: { onProgress?: (message: string) => void; signal?: AbortSignal } = {},
): Promise<VerificationOutcome> {
  const commits = blueprint.commits || [];
  if (!commits.length) {
    return { status: 'failed', errors: ['This blueprint has no commits to verify.'], trace: [], ranCommits: 0 };
  }
  const errors: string[] = [];
  const trace: VerificationTraceEntry[] = [];
  let ranCommits = 0;
  for (const commit of commits) {
    if (opts.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    opts.onProgress?.(`Verifying commit ${commit.index + 1} of ${commits.length} in your browser…`);
    const outcome = await verifyCommitReference(blueprint, commit, opts.onProgress);
    ranCommits += 1;
    if (!outcome.passed) {
      errors.push(...outcome.errors);
      trace.push(...outcome.trace);
      break;
    }
  }
  return {
    status: errors.length ? 'failed' : 'verified',
    errors: errors.slice(0, 20),
    trace: trace.slice(0, 20),
    ranCommits,
  };
}
