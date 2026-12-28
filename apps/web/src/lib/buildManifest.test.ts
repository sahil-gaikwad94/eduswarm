import test from 'node:test';
import assert from 'node:assert/strict';
import { buildVfsManifest, extractExports } from './buildManifest';

test('extractExports finds TS export forms', () => {
  const code = 'export const a = 1;\nexport function b() {}\nexport class C {}\nexport { d as e };';
  assert.deepEqual(extractExports('x.ts', code), ['a', 'b', 'C', 'd']);
});

test('extractExports finds Python defs and classes', () => {
  const code = 'def run():\n  pass\nclass Widget:\n  pass';
  assert.deepEqual(extractExports('server.py', code), ['run', 'Widget']);
});

test('buildVfsManifest marks statuses and counts lines', () => {
  const files = { 'a.ts': 'export const a = 1;\nexport const b = 2;', 'b.py': 'def go():\n    pass' };
  const manifest = buildVfsManifest(files);
  assert.equal(manifest.length, 2);
  assert.equal(manifest.find((e) => e.path === 'a.ts')?.status, 'added');
  assert.equal(manifest.find((e) => e.path === 'a.ts')?.lines, 2);
  assert.ok(manifest.find((e) => e.path === 'b.py')?.exports.includes('go'));
  const withBaseline = buildVfsManifest({ 'a.ts': 'export const a = 1;\nexport const b = 2;' }, { 'a.ts': 'export const a = 1;\nexport const b = 2;' });
  assert.equal(withBaseline[0].status, 'clean');
});
