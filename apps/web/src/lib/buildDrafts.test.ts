import test from 'node:test';
import assert from 'node:assert/strict';
import { preferNewerDraft } from './buildDrafts';

test('preferNewerDraft picks the newer copy', () => {
  const local = { projectId: 'p', files: { 'a.ts': '1' }, activeFile: null, updatedAt: '2026-01-02T00:00:00Z' };
  const server = { projectId: 'p', files: { 'a.ts': '0' }, activeFile: null, updatedAt: '2026-01-01T00:00:00Z' };
  assert.equal(preferNewerDraft(server.updatedAt, local, 1), 'local');
  assert.equal(preferNewerDraft(null, local, 1), 'local');
  assert.equal(preferNewerDraft(server.updatedAt, null, 1), 'server');
  assert.equal(preferNewerDraft(null, null, 0), 'server');
});

test('preferNewerDraft keeps the server when the local copy is older', () => {
  const local = { projectId: 'p', files: { 'a.ts': '1' }, activeFile: null, updatedAt: '2026-01-01T00:00:00Z' };
  const server = { projectId: 'p', files: { 'a.ts': '0' }, activeFile: null, updatedAt: '2026-01-02T00:00:00Z' };
  assert.equal(preferNewerDraft(server.updatedAt, local, 1), 'server');
});
