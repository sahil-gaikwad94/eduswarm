import test from 'node:test';
import assert from 'node:assert/strict';
import {
  commitPlan, planCreateFile, planSearchReplace, isSafeWorkspacePath,
} from './workspaceEdit.js';

const files = {
  'src/main.ts': "export const x = 1;\nconsole.log(x);\n",
  'src/util.ts': 'export const add = (a: number, b: number) => a + b;\n',
  'README.md': '# Demo\n',
};

test('path safety: traversal, absolute, backslash and bad extensions rejected', () => {
  assert.equal(isSafeWorkspacePath('src/a.ts'), 'src/a.ts');
  assert.equal(isSafeWorkspacePath('../etc/passwd'), null);
  assert.equal(isSafeWorkspacePath('/etc/passwd'), null);
  assert.equal(isSafeWorkspacePath('src\\a.ts'), null);
  assert.equal(isSafeWorkspacePath('src/../a.ts'), null);
  assert.equal(isSafeWorkspacePath('src/a.exe'), null);
  assert.equal(isSafeWorkspacePath('src/'), null);
});

test('exact unique replacement applies and reports revision + stats', () => {
  const plan = planSearchReplace(files, { path: 'src/main.ts', oldString: 'const x = 1;', newString: 'const x = 2;' });
  assert.equal(plan.ok, true);
  assert.equal(plan.status, 'applied');
  assert.match(plan.newContent || '', /const x = 2;/);
  assert.equal(plan.replacements, 1);
  assert.ok(plan.addedLines! >= 1 && plan.removedLines! >= 1);
  const next = commitPlan(files, plan);
  assert.match(next['src/main.ts'], /const x = 2;/);
  assert.match(files['src/main.ts'], /const x = 1;/, 'input map is not mutated');
});

test('missing match, ambiguous match and no-op are honest failures', () => {
  assert.equal(planSearchReplace(files, { path: 'src/main.ts', oldString: 'nope', newString: 'y' }).status, 'no_match');
  const amb = planSearchReplace(files, { path: 'src/main.ts', oldString: 'x', newString: 'y' });
  assert.equal(amb.status, 'ambiguous');
  assert.ok((amb.replacements || 0) > 1);
  assert.equal(planSearchReplace(files, { path: 'src/main.ts', oldString: 'x', newString: 'x' }).status, 'no_op');
  const all = planSearchReplace(files, { path: 'src/main.ts', oldString: 'x', newString: 'y', replaceAll: true });
  assert.equal(all.ok, true);
  // 'x' occurs in "export", the const binding and the log argument.
  assert.equal(all.replacements, 3);
});

test('stale expectedHash rejects the patch', () => {
  const stale = planSearchReplace(files, { path: 'src/main.ts', oldString: 'x', newString: 'y', expectedHash: 'fnv1a:deadbeef:0' });
  assert.equal(stale.status, 'stale');
});

test('unknown path and unsafe path rejected', () => {
  assert.equal(planSearchReplace(files, { path: 'src/missing.ts', oldString: 'a', newString: 'b' }).status, 'not_found');
  assert.equal(planSearchReplace(files, { path: '../x.ts', oldString: 'a', newString: 'b' }).status, 'invalid_path');
});

test('create: new file works, existing file refused, traversal refused', () => {
  const created = planCreateFile(files, { path: 'src/new.ts', content: 'export const z = 3;\n' });
  assert.equal(created.status, 'created');
  const next = commitPlan(files, created);
  assert.ok(next['src/new.ts']);
  assert.equal(planCreateFile(files, { path: 'src/main.ts', content: 'x' }).status, 'already_exists');
  assert.equal(planCreateFile(files, { path: '../evil.ts', content: 'x' }).status, 'invalid_path');
});

test('size caps reject oversized edits', () => {
  const huge = 'a'.repeat(600_000);
  const plan = planCreateFile(files, { path: 'src/big.ts', content: huge });
  assert.equal(plan.status, 'too_large');
});
