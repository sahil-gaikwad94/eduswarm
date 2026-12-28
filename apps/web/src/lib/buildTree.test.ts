import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFileTree, flattenTree } from './buildTree';

test('buildFileTree nests dirs before files and badges new/modified', () => {
  const files = { 'src/main.ts': 'a', 'src/util.ts': 'b2', 'tests/x.test.ts': 'c', 'README.md': 'r' };
  const baseline = { 'src/main.ts': 'a', 'src/util.ts': 'b1', 'tests/x.test.ts': 'c' };
  const tree = buildFileTree(Object.keys(files), { baseline, files, activeFile: 'src/util.ts' });
  const flat = flattenTree(tree, new Set());
  assert.equal(flat[0].kind, 'dir');
  const util = flat.find((n) => n.path === 'src/util.ts');
  assert.equal(util?.badge, 'M');
  assert.equal(util?.active, true);
  const readme = flat.find((n) => n.path === 'README.md');
  assert.equal(readme?.badge, '+');
});

test('flattenTree honors collapsed dirs', () => {
  const tree = buildFileTree(['src/main.ts', 'src/lib/a.ts']);
  const flat = flattenTree(tree, new Set(['src/lib']));
  assert.ok(!flat.some((n) => n.path === 'src/lib/a.ts'));
  assert.ok(flat.some((n) => n.path === 'src/main.ts'));
});
