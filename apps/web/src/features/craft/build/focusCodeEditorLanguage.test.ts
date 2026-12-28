import test from 'node:test';
import assert from 'node:assert/strict';
import { languageExtensionFor } from './FocusCodeEditor';
import { shimSourceFor } from './runtime/vfsShims';

test('languageExtensionFor dispatches by file extension', () => {
  assert.equal(languageExtensionFor('src/main.ts'), 'ts');
  assert.equal(languageExtensionFor('src/App.tsx'), 'tsx');
  assert.equal(languageExtensionFor('src/app.js'), 'js');
  assert.equal(languageExtensionFor('src/app.py'), 'py');
  assert.equal(languageExtensionFor('q.sql'), 'sql');
  assert.equal(languageExtensionFor('README'), '');
});

test('vfsShims exposes sqlite/http/redis shim sources', () => {
  assert.ok(shimSourceFor('eduswarm/sqlite'));
  assert.ok(shimSourceFor('eduswarm/http'));
  assert.ok(shimSourceFor('eduswarm/redis'));
  assert.equal(shimSourceFor('eduswarm/unknown'), null);
});
