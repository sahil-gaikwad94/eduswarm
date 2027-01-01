import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveGuidedBuildEvidence } from './guidedBuildEvidence.js';

const steps = [
  { code: 'print(1)', language: 'python' },
  { code: 'console.log(2)', language: 'JS' },
  { code: 'plain notes', language: 'text' },
];

test('no runs: nothing is verified, no diff claimed (the old finishBuild lied here)', () => {
  const evidence = deriveGuidedBuildEvidence(steps, {}, {});
  assert.equal(evidence.checksPassed, false);
  assert.equal(evidence.diffNonEmpty, false);
  assert.equal(evidence.runnableCount, 2);
  assert.deepEqual(evidence.pendingSteps, [0, 1]);
});

test('all runnable steps passing on current code verifies; non-runnable steps ignored', () => {
  const evidence = deriveGuidedBuildEvidence(steps, {}, {
    0: { passed: true, source: 'print(1)', language: 'python' },
    1: { passed: true, source: 'console.log(2)', language: 'javascript' },
  });
  assert.equal(evidence.checksPassed, true);
  assert.equal(evidence.verifiedCount, 2);
});

test('editing after a pass invalidates it until a re-run on the new source', () => {
  const runs = {
    0: { passed: true, source: 'print(1)', language: 'python' },
    1: { passed: true, source: 'console.log(2)', language: 'js' },
  };
  const edited = deriveGuidedBuildEvidence(steps, { 0: 'print(2)' }, runs);
  assert.equal(edited.checksPassed, false);
  assert.deepEqual(edited.pendingSteps, [0]);
  assert.equal(edited.diffNonEmpty, true, 'edited source is a real diff');

  const rerun = deriveGuidedBuildEvidence(steps, { 0: 'print(2)' }, {
    0: { passed: true, source: 'print(2)', language: 'py' },
    1: runs[1],
  });
  assert.equal(rerun.checksPassed, true);
});

test('typescript steps are not counted runnable (inline sandbox cannot execute them)', () => {
  const tsSteps = [
    { code: 'const x: number = 1;', language: 'typescript' },
    { code: 'print(1)', language: 'python' },
  ];
  const evidence = deriveGuidedBuildEvidence(tsSteps, {}, {
    1: { passed: true, source: 'print(1)', language: 'python' },
  });
  assert.equal(evidence.runnableCount, 1);
  assert.equal(evidence.checksPassed, true);
});

test('codeless steps are not runnable (no block renders to run)', () => {
  const evidence = deriveGuidedBuildEvidence(
    [{ code: '', language: 'python' }, { code: 'print(1)', language: 'python' }],
    {},
    { 1: { passed: true, source: 'print(1)', language: 'python' } },
  );
  assert.equal(evidence.runnableCount, 1);
  assert.equal(evidence.checksPassed, true);
});

test('a failed run never verifies, even on unchanged code', () => {
  const evidence = deriveGuidedBuildEvidence(steps, {}, {
    0: { passed: false, source: 'print(1)', language: 'python' },
    1: { passed: true, source: 'console.log(2)', language: 'javascript' },
  });
  assert.equal(evidence.checksPassed, false);
  assert.deepEqual(evidence.pendingSteps, [0]);
});
