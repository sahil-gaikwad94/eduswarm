import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STARTER_BUILDS, loadStarterProgress, saveStarterProgress, starterById, starterCheckNames,
  starterFileMap, starterForWorld, starterLanguageLabel,
} from './starterBuilds';

test('one instant starter per world, each with real mounted files', () => {
  const worlds = STARTER_BUILDS.map((starter) => starter.world);
  assert.deepEqual([...worlds].sort(), ['ai-ml', 'gate-cs', 'web-dev']);
  for (const world of worlds) assert.equal(starterForWorld(world).world, world);
  assert.equal(starterForWorld('unknown').id, STARTER_BUILDS[0].id);
  for (const starter of STARTER_BUILDS) {
    assert.ok(starter.files.some((file) => file.path === starter.entryFile), `${starter.id} mounts its entry file`);
    assert.equal(new Set(starter.files.map((file) => file.path)).size, starter.files.length, `${starter.id} file paths are unique`);
    assert.ok(starter.testCode.trim().length > 0);
    assert.ok(starterCheckNames(starter).length >= 3, `${starter.id} has named checks`);
    assert.ok(starterFileMap(starter)[starter.entryFile].length > 0);
    assert.equal(starterById(starter.id)?.id, starter.id);
    assert.match(starterLanguageLabel(starter.language), /^(JS|PY|SQL)$/);
  }
});

test('SQL starter ships schema, seed and a reference-based assertion list', () => {
  const starter = starterForWorld('gate-cs');
  assert.equal(starter.language, 'sql');
  assert.ok(starter.files.find((file) => file.path === 'schema.sql')?.locked);
  assert.ok(starter.files.find((file) => file.path === 'seed.sql')?.locked);
  assert.equal(starter.files.find((file) => file.path === 'query.sql')?.locked, undefined);
  const parsed = JSON.parse(starter.testCode);
  assert.ok(Array.isArray(parsed) && parsed.every((entry) => typeof entry.sql === 'string'));
});

test('JS starters lock their test file and keep the entry editable', () => {
  for (const world of ['web-dev', 'ai-ml']) {
    const starter = starterForWorld(world);
    assert.equal(starter.language, 'javascript');
    assert.ok(starter.files.some((file) => file.locked && (file.path.endsWith('.test.js') || file.path.startsWith('test_'))));
    assert.equal(starter.files.find((file) => file.path === starter.entryFile)?.locked, undefined);
  }
});

test('saved progress can never override locked schema or test files', () => {
  const starter = starterForWorld('gate-cs');
  const files = starterFileMap(starter, { 'schema.sql': 'DROP TABLE users;', 'query.sql': 'SELECT 1;' });
  assert.match(files['schema.sql'], /CREATE TABLE users/);
  assert.equal(files['query.sql'], 'SELECT 1;');
});

test('per-account starter progress round-trips and never leaks across owners', () => {
  const memory = new Map<string, string>();
  const previous = (globalThis as any).localStorage;
  (globalThis as any).localStorage = {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => { memory.set(key, value); },
    removeItem: (key: string) => { memory.delete(key); },
  };
  try {
    const starter = STARTER_BUILDS[0];
    assert.equal(loadStarterProgress(starter.id, 'user-a'), null);
    assert.equal(saveStarterProgress(starter.id, 'user-a', { 'query.sql': 'SELECT 1;' }), true);
    assert.deepEqual(loadStarterProgress(starter.id, 'user-a'), { 'query.sql': 'SELECT 1;' });
    assert.equal(loadStarterProgress(starter.id, 'user-b'), null);
    assert.equal(saveStarterProgress(starter.id, '', {}), false);
  } finally {
    (globalThis as any).localStorage = previous;
  }
});
