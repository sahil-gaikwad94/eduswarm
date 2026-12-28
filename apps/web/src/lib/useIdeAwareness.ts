/**
 * Zero-LLM IDE awareness (Phase 2): watches live test runs and compile
 * errors, and drafts the commit ritual when checks go green. No model call
 * happens here — the companion is only invited (1 tap) when a high-signal
 * pattern trips: repeated identical failures or cross-file import drift.
 */
import type { TestResult } from '../features/craft/build/runtime/ExecutionAdapter';
import { extractExports } from './buildManifest';

export interface IdeRunSnapshot {
  passed: boolean;
  stdoutTail: string;
  stderrTail: string;
  failedTests: Array<{ name: string; error: string }>;
  durationMs: number;
}

export interface IdeDiagnostic {
  path: string;
  line: number;
  message: string;
}

export type IdeAwareness =
  | { kind: 'repeated-failure'; message: string; diagnostics: IdeDiagnostic[]; consecutiveSameError: number }
  | { kind: 'import-drift'; message: string; diagnostics: IdeDiagnostic[] }
  | { kind: 'none' };

function errorSignature(failed: Array<{ name: string; error: string }>): string {
  const first = failed[0];
  if (!first) return '';
  return `${first.name}:${String(first.error || '').slice(0, 160)}`;
}

const MODULE_NOT_FOUND_RE = /(?:Cannot find module|ModuleNotFoundError: No module named|ImportError.*No module named|ENOENT[^\n]*?['"]([^'"]+)['"])/;
const LINE_RE = /:(\d+)(?::\d+)?\b/;

export function analyzeIdeAwareness(input: {
  activeFile: string;
  files: Record<string, string>;
  lastRun: IdeRunSnapshot | null;
  previousRun: IdeRunSnapshot | null;
  consecutiveSameError?: number;
}): IdeAwareness {
  const { activeFile, lastRun, previousRun } = input;
  if (!lastRun || lastRun.passed) return { kind: 'none' };
  const combined = `${lastRun.stderrTail}\n${lastRun.stdoutTail}`;
  const failed = lastRun.failedTests;

  // Cross-file import drift: a module the VFS does not contain.
  const moduleMatch = combined.match(/Cannot find module ['"]([^'"]+)['"]/) || combined.match(/No module named ['"]([^'"]+)['"]/);
  if (moduleMatch) {
    const spec = moduleMatch[1];
    const base = spec.replace(/^\.\//, '').split('/').pop()?.replace(/\.(ts|tsx|js|jsx|py)$/, '') || spec;
    const known = Object.keys(input.files).some((p) => p.includes(base));
    if (!known) {
      return {
        kind: 'import-drift',
        message: `“${spec}” is not in this project — the import drifted from the file tree.`,
        diagnostics: [{ path: activeFile, line: 1, message: `Missing module: ${spec}` }],
      };
    }
  }

  const sameError = failed.length > 0 && previousRun && !previousRun.passed
    && errorSignature(failed) === errorSignature(previousRun.failedTests);
  const consecutive = input.consecutiveSameError ?? (sameError ? 2 : 1);
  if (consecutive >= 2 && failed.length) {
    const diag: IdeDiagnostic[] = failed.slice(0, 2).map((entry) => {
      const lineMatch = String(entry.error || '').match(LINE_RE);
      return { path: activeFile, line: lineMatch ? Number(lineMatch[1]) : 1, message: `${entry.name}: ${String(entry.error || '').slice(0, 160)}` };
    });
    return {
      kind: 'repeated-failure',
      message: `Same failure ${consecutive} runs in a row (${failed[0].name}). Worth a companion trace?`,
      diagnostics: diag,
      consecutiveSameError: consecutive,
    };
  }
  void MODULE_NOT_FOUND_RE;
  return { kind: 'none' };
}

export interface DraftCommit {
  message: string;
  prReview: string;
  concepts: string[];
}

export function draftCommitRitual(input: {
  milestoneTitle: string;
  stageLabel?: string;
  moduleId?: string;
  concepts: string[];
  invariants: string[];
  filesChanged: string[];
}): DraftCommit {
  const title = input.milestoneTitle.toLowerCase();
  const type = /fix|repair|bug/.test(title) ? 'fix' : /docs|model|adr|design/.test(title) ? 'docs' : 'feat';
  const scope = (input.moduleId || 'build').replace(/[^a-z0-9-]/gi, '-').toLowerCase();
  const slug = input.milestoneTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
  const message = `${type}(${scope}): ${slug}`;
  const clean = input.concepts[0] ? `Clean: ${input.concepts[0]} milestone landed with green checks across ${input.filesChanged.length} file(s).` : 'Clean milestone.';
  const edge = input.invariants[0] || 'an empty-input edge case';
  const prReview = `${clean} One production edge case to probe next: ${edge}.`;
  return { message, prReview, concepts: input.concepts };
}

/** Exports of one file (shared with the awareness packet manifest builder). */
export function fileExports(path: string, content: string): string[] {
  return extractExports(path, content);
}
