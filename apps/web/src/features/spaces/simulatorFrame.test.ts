import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { wrapSimulatorDocument } from './SimulatorFrame';

test('wrapSimulatorDocument emits strict CSP and theme listener, no same-origin', () => {
  const doc = wrapSimulatorDocument({ html: '<button>Go</button>', css: 'body{color:red}', js: 'void 0' });
  assert.match(doc, /default-src 'none'/);
  assert.match(doc, /eduswarm:theme/);
  assert.ok(!doc.includes('allow-same-origin'));
  assert.match(doc, /<button>Go<\/button>/);
});

test('WIDGET_CATALOG covers the native lab kinds (90+)', () => {
  const src = readFileSync(new URL('../../components/widgets/LessonWidget.tsx', import.meta.url), 'utf8');
  const kinds = new Set([...src.matchAll(/case '([a-z0-9-]+)':/g)].map((m) => m[1]));
  assert.ok(kinds.size >= 90, `expected >=90 lab kinds, got ${kinds.size}`);
  const catalogBlock = src.slice(src.indexOf('export const WIDGET_CATALOG'));
  for (const kind of ['tcp', 'cache', 'attention', 'ragpipeline', 'agentsloop']) {
    assert.ok(catalogBlock.includes(`kind: '${kind}'`), `catalog missing ${kind}`);
    assert.ok(kinds.has(kind), `switch missing ${kind}`);
  }
});
