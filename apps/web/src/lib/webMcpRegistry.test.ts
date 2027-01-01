import test from 'node:test';
import assert from 'node:assert/strict';
import { workspaceContentHash } from './webMcpRegistry.js';

test('workspaceContentHash is deterministic and content-sensitive', () => {
  const a = workspaceContentHash('export const x = 1;\n');
  assert.equal(a, workspaceContentHash('export const x = 1;\n'));
  assert.notEqual(a, workspaceContentHash('export const x = 2;\n'));
  assert.notEqual(a, workspaceContentHash('export const x = 1;'));
  assert.match(a, /^fnv1a:[0-9a-f]{8}:\d+$/);
  assert.equal(workspaceContentHash(''), workspaceContentHash(''));
});
