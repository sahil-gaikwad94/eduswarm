import test from 'node:test';
import assert from 'node:assert/strict';
import { diffLines, diffStats } from './diff';

test('identical files diff to unchanged lines', () => {
  const lines = diffLines('a\nb', 'a\nb');
  assert.deepEqual(lines.map((line) => line.kind), ['same', 'same']);
  assert.deepEqual(diffStats(lines), { added: 0, removed: 0 });
});

test('added, removed and changed lines are marked', () => {
  const lines = diffLines('keep\nremove me\nchange', 'keep\nchange\nadd me');
  assert.deepEqual(diffStats(lines), { added: 1, removed: 1 });
  assert.ok(lines.some((line) => line.kind === 'add' && line.text === 'add me'));
  assert.ok(lines.some((line) => line.kind === 'remove' && line.text === 'remove me'));
  assert.ok(lines.every((line) => line.kind === 'same' || line.newLine !== undefined || line.oldLine !== undefined));
});

test('a huge file falls back without stalling', () => {
  const before = Array.from({ length: 1200 }, (_, index) => `line ${index}`).join('\n');
  const after = `${before}\nextra`;
  const lines = diffLines(before, after);
  assert.deepEqual(diffStats(lines), { added: 1, removed: 0 });
});
