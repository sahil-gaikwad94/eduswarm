/**
 * Guards the generated Web Worker source.
 *
 * `sandbox.ts` builds its worker from a template literal, so a single-escaped
 * regex (for example `\/` inside the template) can silently become invalid at
 * runtime. These tests extract the real template, evaluate it exactly like the
 * app does, and syntax-check the result. They also pin the Python module-cache
 * invalidation and the ESM shim features that have regressed before.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function rawSource(): string {
  return readFileSync(new URL('./sandbox.ts', import.meta.url), 'utf8');
}

function workerSource(): string {
  const src = rawSource();
  const match = src.match(/const WORKER_SOURCE = `([\s\S]*?)`;\n\ntype WorkerPayload/);
  assert.ok(match, 'worker template is present');
  // Interpolations are TS expressions; replace each with a harmless literal.
  const template = '`' + match[1].replace(/\$\{[^}]*\}/g, '"x"') + '`';
  return new Function('return ' + template)() as string;
}

test('worker source compiles after template escaping', () => {
  const source = workerSource();
  assert.doesNotThrow(() => new Function(source));
});

test('Python module-cache invalidation stays wired into the worker', () => {
  // Checked at source level: the setup code is a template interpolation.
  const source = rawSource();
  assert.match(source, /py\.globals\.set\('CRAFT_ROOT'/);
  assert.match(source, /sys\.modules\.pop/);
  assert.match(source, /importlib\.invalidate_caches/);
});

test('JS shim keeps dynamic import and import.meta rewrites', () => {
  const source = workerSource();
  assert.match(source, /__craftDynamicImport/);
  assert.match(source, /craft:\/\/\//);
});

test('worker runs JS modules and replaceFiles isolates the VFS', async () => {
  const source = workerSource();
  const keys = ['self', 'location', 'postMessage', 'onmessage', '__craftRequire', '__craftInterop', '__craftDynamicImport', 'STDIN', 'readStdin'] as const;
  const previous = new Map<string, unknown>();
  for (const key of keys) previous.set(key, (globalThis as any)[key]);
  (globalThis as any).self = globalThis;
  (globalThis as any).location = { origin: 'http://localhost' };
  const posts: any[] = [];
  (globalThis as any).postMessage = (message: any) => posts.push(message);
  try {
    new Function('self', source)(globalThis);
    const send = async (data: Record<string, unknown>) => {
      await (globalThis as any).onmessage({ data });
      return posts.shift();
    };
    const first = await send({
      id: 1, language: 'javascript', replaceFiles: true,
      code: 'import { x } from "./secret.js"; console.log(x);',
      files: { 'secret.js': 'export const x = 1;' },
    });
    assert.equal(first.stdout, '1');
    const second = await send({
      id: 2, language: 'javascript', replaceFiles: true,
      code: 'import { x } from "./secret.js"; console.log(x);',
      files: { 'other.js': 'export const y = 2;' },
    });
    assert.equal(second.status, 'error');
    assert.match(second.error, /Cannot find module/);
    const kept = await send({
      id: 3, language: 'javascript',
      code: 'import { y } from "./other.js"; console.log(y);',
      files: {},
    });
    assert.equal(kept.stdout, '2', 'the replaced project is still mounted');
  } finally {
    for (const key of keys) {
      if (previous.get(key) === undefined) delete (globalThis as any)[key];
      else (globalThis as any)[key] = previous.get(key);
    }
  }
});
