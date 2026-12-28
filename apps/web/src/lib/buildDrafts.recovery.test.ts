import test from 'node:test';
import assert from 'node:assert/strict';
import { loadBuildDraft, mergeDraftFiles, saveBuildDraft, deleteBuildDraft } from './buildDrafts';

test('draft save/load round-trips through the store (memory fallback in Node)', async () => {
  await deleteBuildDraft('recover-1');
  await saveBuildDraft({ projectId: 'recover-1', files: { 'src/main.ts': 'export const x = 1;' }, activeFile: 'src/main.ts', updatedAt: '2026-01-02T00:00:00Z' });
  const loaded = await loadBuildDraft('recover-1');
  assert.deepEqual(loaded?.files, { 'src/main.ts': 'export const x = 1;' });
  await deleteBuildDraft('recover-1');
  assert.equal(await loadBuildDraft('recover-1'), null);
});

test('mergeDraftFiles: newer local draft wins per-file, server fills the rest', () => {
  const server = { 'a.ts': 'server-a', 'b.ts': 'server-b' };
  const draft = { projectId: 'p', files: { 'a.ts': 'local-a', 'c.ts': 'local-c' }, activeFile: null, updatedAt: '2026-01-02T00:00:00Z' };
  const merged = mergeDraftFiles(server, '2026-01-01T00:00:00Z', draft);
  assert.equal(merged['a.ts'], 'local-a');
  assert.equal(merged['b.ts'], 'server-b');
  assert.equal(merged['c.ts'], 'local-c');
});

test('mergeDraftFiles: older local draft never clobbers the server copy', () => {
  const server = { 'a.ts': 'server-a' };
  const draft = { projectId: 'p', files: { 'a.ts': 'stale-a' }, activeFile: null, updatedAt: '2026-01-01T00:00:00Z' };
  assert.equal(mergeDraftFiles(server, '2026-01-02T00:00:00Z', draft)['a.ts'], 'server-a');
  assert.deepEqual(mergeDraftFiles(server, '2026-01-02T00:00:00Z', null), server);
});

test('mergeDraftFiles: local draft recovers a project with no server files', () => {
  const draft = { projectId: 'p', files: { 'only.ts': 'x' }, activeFile: null, updatedAt: '2026-01-01T00:00:00Z' };
  assert.deepEqual(mergeDraftFiles({}, null, draft), { 'only.ts': 'x' });
});
