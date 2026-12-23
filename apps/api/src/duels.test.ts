import test from 'node:test';
import assert from 'node:assert/strict';
import {
  duelOgHtml,
  duelPreview,
  duelTargetUrl,
  escapeHtml,
  isPreviewCrawler,
  normalizeDuelSeed,
  parseDuelLink,
  sanitizeDuelName,
  validateDuelRunInput,
  type DuelRunInput,
} from './duels.js';
import type { StoredDuelRun } from './store.js';

const goodRun: DuelRunInput = {
  seed: 'k9m2', w: 'web-dev', f: 'mixed', p: 'blitz', name: 'Sahil',
  score: 4, ms: 108_000, t: [12_000, 30_000, 58_000, 80_000, 108_000], ok: [1, 1, 0, 1, 1],
};

test('validateDuelRunInput accepts a consistent run and normalizes the seed', () => {
  const parsed = validateDuelRunInput(goodRun);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.value.seed, 'K9M2');
  assert.equal(parsed.value.score, 4);
  assert.deepEqual(parsed.value.ok, [1, 1, 0, 1, 1]);
});

test('validateDuelRunInput rejects inflated or malformed benchmarks', () => {
  assert.equal(validateDuelRunInput({ ...goodRun, score: 5 }).ok, false, 'score must equal sum(ok)');
  assert.equal(validateDuelRunInput({ ...goodRun, w: 'gate' }).ok, false, 'aliases are never accepted');
  assert.equal(validateDuelRunInput({ ...goodRun, t: [12_000, 9_000, 58_000, 80_000, 108_000] }).ok, false, 'cumulative times must not decrease');
  assert.equal(validateDuelRunInput({ ...goodRun, ok: [1, 1, 1] }).ok, false, 'exactly 5 rounds');
  assert.equal(validateDuelRunInput({ ...goodRun, ok: [2, 1, 0, 1, 1] }).ok, false, 'flags are 0/1');
  assert.equal(validateDuelRunInput({ ...goodRun, ms: -1 }).ok, false);
  assert.equal(validateDuelRunInput(null).ok, false);
});

test('sanitizeDuelName strips markup and controls, caps at 20 chars', () => {
  assert.equal(sanitizeDuelName('<img src=x onerror=alert(1)>Ada'), 'img src=x onerror=al');
  assert.equal(sanitizeDuelName('   '), 'Player');
  assert.equal(sanitizeDuelName('a\u0000b\u0007c'), 'abc');
  assert.equal(sanitizeDuelName('x'.repeat(50)).length, 20);
});

test('normalizeDuelSeed accepts 4-6 alphanumerics only', () => {
  assert.equal(normalizeDuelSeed('ab12'), 'AB12');
  assert.equal(normalizeDuelSeed('abc-123'), 'ABC123');
  assert.equal(normalizeDuelSeed('abc'), null);
  assert.equal(normalizeDuelSeed('abcdefg'), 'ABCDEF');
  assert.equal(normalizeDuelSeed('!!!!'), null);
});

test('parseDuelLink allowlists every query value and drops unknown ones', () => {
  assert.deepEqual(parseDuelLink('K9M2', { w: 'ai-ml', f: 'trace', p: 'chill', b: 'Run_1-x' }), { seed: 'K9M2', w: 'ai-ml', f: 'trace', p: 'chill', b: 'Run_1-x' });
  assert.deepEqual(parseDuelLink('K9M2', { w: '<script>', f: 'nope', p: 'fast', b: '"><script>' }), { seed: 'K9M2', w: 'gate-cs', f: 'mixed', p: 'blitz' });
  assert.equal(parseDuelLink('no!', {}), null);
});

test('duelTargetUrl points at the SPA duel intercept', () => {
  assert.equal(
    duelTargetUrl('https://eduswarm-web.onrender.com/', { seed: 'K9M2', w: 'web-dev', f: 'mixed', p: 'blitz', b: 'abc' }),
    'https://eduswarm-web.onrender.com/?duel=K9M2&w=web-dev&f=mixed&p=blitz&b=abc',
  );
});

test('duelPreview uses a benchmark only when it matches the invite', () => {
  const link = { seed: 'K9M2', w: 'web-dev' as const, f: 'mixed' as const, p: 'blitz' as const };
  const run: StoredDuelRun = {
    id: 'Ab12Cd34', ...goodRun, seed: 'K9M2', createdAt: new Date().toISOString(), expiresAt: new Date(),
  };
  const withBench = duelPreview(run, link);
  assert.match(withBench.title, /^Sahil challenged you · 4\/5 in Full-stack Duel$/);
  assert.match(withBench.description, /^Beat 4\/5 in 1:48 · Blitz 45s · No signup needed on EduSwarm$/);
  const mismatched = duelPreview({ ...run, seed: 'ZZZZ' }, link);
  assert.equal(mismatched.title, 'Friendly Duel · 5 Quick Rounds');
  assert.match(mismatched.description, /^Full-stack · Mixed 5 · Blitz 45s/);
});

test('duelOgHtml is script-free and escapes every dynamic value', () => {
  const link = { seed: 'K9M2', w: 'web-dev' as const, f: 'mixed' as const, p: 'blitz' as const, b: 'abc' };
  const run: StoredDuelRun = {
    id: 'Ab12Cd34', ...goodRun, name: '<script>alert(1)</script>', seed: 'K9M2',
    createdAt: new Date().toISOString(), expiresAt: new Date(),
  };
  const html = duelOgHtml(run, link, 'https://api.test/d/K9M2?w=web-dev', 'https://web.test/?duel=K9M2&w=web-dev');
  assert.equal(html.includes('<script>alert'), false, 'raw payload never lands in the document');
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /http-equiv="refresh"/);
  assert.match(html, /og:title/);
  assert.equal(escapeHtml(`<&>"'`), '&lt;&amp;&gt;&quot;&#39;');
});

test('isPreviewCrawler recognizes WhatsApp and friends', () => {
  assert.equal(isPreviewCrawler('WhatsApp/2.23 A'), true);
  assert.equal(isPreviewCrawler('facebookexternalhit/1.1'), true);
  assert.equal(isPreviewCrawler('Mozilla/5.0 (iPhone)'), false);
  assert.equal(isPreviewCrawler(undefined), false);
});
