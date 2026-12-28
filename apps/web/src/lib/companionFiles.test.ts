import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyFile, scaledImageDimensions } from './attachmentModel';
import { formatShortcut, isApplePlatform } from './format';

test('formatShortcut is platform-aware', () => {
  assert.equal(formatShortcut('K', 'MacIntel'), '⌘K');
  assert.equal(formatShortcut('J', 'iPhone'), '⌘J');
  assert.equal(formatShortcut('K', 'Win32'), 'Ctrl+K');
  assert.equal(isApplePlatform('Macintosh'), true);
  assert.equal(isApplePlatform('Linux x86_64'), false);
});

test('image scaling caps the longest side at 1024px', () => {
  assert.deepEqual(scaledImageDimensions(2048, 1024), { width: 1024, height: 512 });
  assert.deepEqual(scaledImageDimensions(800, 600), { width: 800, height: 600 });
  assert.deepEqual(scaledImageDimensions(3000, 1000), { width: 1024, height: 341 });
});

test('PDFs classify as ingestible attachments with their own cap', () => {
  assert.deepEqual(classifyFile('paper.pdf', 'application/pdf', 1024), { ok: true, kind: 'pdf' });
  const tooBig = classifyFile('paper.pdf', 'application/pdf', 13 * 1024 * 1024);
  assert.equal(tooBig.ok, false);
});
