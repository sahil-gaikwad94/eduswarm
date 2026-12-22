import test from 'node:test';
import assert from 'node:assert/strict';
import { mobileKeysFor } from './MobileSymbolBar';

const labels = (language: string) => mobileKeysFor(language).map((key) => key.label);

test('the symbol bar is language-adaptive and always offers undo/redo', () => {
  const js = labels('javascript');
  for (const key of ['Tab', '{', '}', '(', ')', '[', ']', '=>', ':', '=', ';', "'", '"', '_', 'Undo', 'Redo']) {
    assert.ok(js.includes(key), `JS missing ${key}`);
  }
  const py = labels('python');
  for (const key of ['Tab', '⏎', ':', '(', ')', '[', ']', '_', '=', '->', "'", '"', ',', '#', 'Undo', 'Redo']) {
    assert.ok(py.includes(key), `Python missing ${key}`);
  }
  const sql = labels('sql');
  for (const key of ['*', '=', ',', ';', '(', ')', "'", '!=', '<', '>', '_', 'Undo', 'Redo']) {
    assert.ok(sql.includes(key), `SQL missing ${key}`);
  }
  assert.deepEqual(labels('unknown'), js, 'unknown languages fall back to JavaScript');
});
