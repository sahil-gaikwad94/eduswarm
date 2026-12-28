import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeIdeAwareness, draftCommitRitual, fileExports } from './useIdeAwareness';

test('analyzeIdeAwareness reports import drift for a missing module', () => {
  const result = analyzeIdeAwareness({
    activeFile: 'src/main.ts',
    files: { 'src/main.ts': 'import { missing } from "./missing";' },
    lastRun: { passed: false, stdoutTail: '', stderrTail: 'Error: Cannot find module "./missing";', failedTests: [], durationMs: 1 },
    previousRun: null,
  });
  assert.equal(result.kind, 'import-drift');
});

test('analyzeIdeAwareness ignores clean runs', () => {
  const result = analyzeIdeAwareness({
    activeFile: 'a.ts',
    files: { 'a.ts': 'export const a = 1;' },
    lastRun: { passed: true, stdoutTail: '', stderrTail: '', failedTests: [], durationMs: 1 },
    previousRun: null,
  });
  assert.equal(result.kind, 'none');
});

test('draftCommitRitual derives a conventional commit message', () => {
  const commit = draftCommitRitual({
    milestoneTitle: 'Fix the parser edge case',
    moduleId: 'parser',
    concepts: ['parser'],
    invariants: ['empty input'],
    filesChanged: ['src/parser.ts', 'src/parser.test.ts'],
  });
  assert.match(commit.message, /fix\(parser\):/);
  assert.ok(commit.prReview.includes('parser milestone landed'));
  assert.ok(commit.prReview.includes('empty input'));
});

test('fileExports reuses the manifest extractor', () => {
  assert.ok(fileExports('a.ts', 'export const a = 1;').includes('a'));
});
