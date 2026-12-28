/**
 * Client-side CodeAct verifier (Phase 1): executes the runtime's silent
 * check in the existing Blob Web Worker sandbox (Pyodide / JS / sql.js) and
 * reports a proof the UI can expand. Nothing runs on the server.
 */
import { apiPost } from './api';
import { runCode, type SandboxLanguage } from './sandbox';

export type BrowserVerificationRequest = {
  callId: string;
  language: SandboxLanguage;
  code: string;
};

export type BrowserVerificationResult = {
  callId: string;
  passed: boolean;
  stdout: string;
  stderr: string;
  durationMs: number;
  checksPassed: number;
  checksTotal: number;
};

const TIMEOUT_BY_LANGUAGE: Record<SandboxLanguage, number> = {
  python: 10_000,
  javascript: 5_000,
  sql: 5_000,
};

function inferChecks(code: string, passed: boolean, testCount?: number): { checksPassed: number; checksTotal: number } {
  if (typeof testCount === 'number' && testCount > 0) {
    return { checksTotal: testCount, checksPassed: passed ? testCount : Math.max(0, testCount - 1) };
  }
  const asserts = (String(code || '').match(/^\s*(assert\b|test\s*\()/gm) || []).length;
  const total = Math.max(1, asserts);
  return { checksTotal: total, checksPassed: passed ? total : 0 };
}

/** Run one verification script silently in the browser sandbox. */
export async function runBrowserVerification(request: BrowserVerificationRequest): Promise<BrowserVerificationResult> {
  const started = Date.now();
  try {
    const result = await runCode(request.language, request.code, '', TIMEOUT_BY_LANGUAGE[request.language] ?? 5_000);
    const passed = result.status === 'completed';
    const checks = inferChecks(request.code, passed, result.tests?.length);
    return {
      callId: request.callId,
      passed,
      stdout: (result.stdout || '').slice(0, 8000),
      stderr: (result.error || '').slice(0, 4000),
      durationMs: result.durationMs || Date.now() - started,
      ...checks,
    };
  } catch (error) {
    return {
      callId: request.callId,
      passed: false,
      stdout: '',
      stderr: String((error as Error)?.message || error).slice(0, 4000),
      durationMs: Date.now() - started,
      checksPassed: 0,
      checksTotal: 1,
    };
  }
}

/** Run + relay the outcome to the API (resolves the paused runtime stream). */
export async function verifyAndReport(
  sessionId: string,
  request: BrowserVerificationRequest,
): Promise<BrowserVerificationResult> {
  const result = await runBrowserVerification(request);
  try {
    await apiPost(`/api/chat/sessions/${encodeURIComponent(sessionId)}/tool-result`, result);
  } catch {
    // The runtime's own 12s Redis wait will time out and self-repair/answer
    // without a proof chip; the learner's answer is never blocked on this.
  }
  return result;
}
