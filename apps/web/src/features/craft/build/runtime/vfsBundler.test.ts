import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import {
  bundleWithEsbuild,
  type EsbuildLike,
  findEntryFile,
  normalizeVfsPath,
  resolveVfsPath,
} from './vfsBundler';

const require = createRequire(import.meta.url);
// The repo root hoists esbuild (native) next to esbuild-wasm (browser).
const esbuild = require('esbuild') as unknown as EsbuildLike;

test('normalizeVfsPath collapses . and .. segments', () => {
  assert.equal(normalizeVfsPath('./src/../lib/main.ts'), 'lib/main.ts');
  assert.equal(normalizeVfsPath('a/./b'), 'a/b');
  assert.equal(normalizeVfsPath('/abs/x.ts'), 'abs/x.ts');
});

test('resolveVfsPath maps relative imports to extension/index candidates', () => {
  const files: Record<string, string> = {
    'src/main.ts': '',
    'src/util.ts': 'export const add = (a: number, b: number) => a + b;',
    'src/lib/index.ts': 'export const lib = 1;',
  };
  assert.equal(resolveVfsPath(files, './util', 'src/main.ts'), 'src/util.ts');
  assert.equal(resolveVfsPath(files, './lib', 'src/main.ts'), 'src/lib/index.ts');
  assert.equal(resolveVfsPath(files, '../util', 'src/main.ts'), null);
  assert.equal(resolveVfsPath(files, 'missing', 'src/main.ts'), null);
});

test('findEntryFile prefers src/main.ts and throws without entries', () => {
  const files: Record<string, string> = { 'index.js': 'console.log(1);' };
  assert.equal(findEntryFile(files), 'index.js');
  assert.throws(() => findEntryFile({}), /entry file/);
});

test('multi-file TS bundles with the native esbuild API', async () => {
  const files: Record<string, string> = {
    'src/main.ts': 'import { add } from "./util";\nconsole.log(add(2, 3));',
    'src/util.ts': 'export const add = (a: number, b: number) => a + b;',
  };
  const output = await bundleWithEsbuild(esbuild, { files, entryFile: 'src/main.ts' });
  assert.match(output, /add/);
  assert.match(output, /src\/util\.ts/);
});

test('eduswarm virtual shims are injected as modules', async () => {
  const files: Record<string, string> = {
    'src/main.ts': 'import { createDb } from "eduswarm/sqlite";\nconsole.log(typeof createDb());',
  };
  const output = await bundleWithEsbuild(esbuild, { files, entryFile: 'src/main.ts' });
  assert.match(output, /createDb/);
});

test('missing modules surface as a runtime throw in the bundle', async () => {
  const files: Record<string, string> = { 'src/main.ts': 'import { x } from "nope";\nconsole.log(x);' };
  const output = await bundleWithEsbuild(esbuild, { files, entryFile: 'src/main.ts' });
  assert.match(output, /Cannot find module "nope"/);
});
