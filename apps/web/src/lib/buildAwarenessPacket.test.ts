import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBuildContextPacket, buildWorkspaceContext } from './buildAwarenessPacket';
import { buildSpaceContextPacket, normalizeWidgetKeys, spaceWorkspaceContext } from './spaceAwarenessPacket';

test('build packet carries milestone, manifest, active file and ADRs', () => {
  const packet = buildBuildContextPacket({
    project: {
      id: 'p1', title: 'Dispatch', runtime: 'typescript', inspectorMode: 'api_db',
      currentMilestone: 1,
      milestones: [
        { index: 0, title: 'Schema', stageLabel: 'data', status: 'completed', expanded: true },
        { index: 1, title: 'Matching', stageLabel: 'engine', status: 'active' },
      ],
      adrs: [{ decision: 'DB', choice: 'SQLite' }, { decision: 'API', choice: 'REST' }],
    },
    files: { 'src/main.ts': 'export const main = 1;\n' },
    activeFile: 'src/main.ts',
    cursorLine: 1,
  });
  assert.equal(packet.projectId, 'p1');
  assert.equal(packet.currentMilestoneIndex, 1);
  assert.equal(packet.milestoneTitle, 'Matching');
  assert.equal(packet.inspectorMode, 'api_db');
  assert.deepEqual(packet.chosenAdrs, [{ decision: 'DB', choice: 'SQLite' }, { decision: 'API', choice: 'REST' }]);
  assert.ok(packet.vfsManifest.some((m) => m.path === 'src/main.ts' && m.exports.includes('main')));
  assert.equal(packet.checkpoints[0].passed, true);
  const ctx = buildWorkspaceContext(packet);
  assert.equal(ctx.surface, 'build');
  assert.equal((ctx.build as any).projectId, 'p1');
});

test('build packet caps active-file content at 4000 chars', () => {
  const long = 'x'.repeat(9000);
  const packet = buildBuildContextPacket({
    project: { id: 'p', title: 'T' },
    files: { 'a.ts': long },
    activeFile: 'a.ts',
  });
  assert.equal(packet.activeFile.content.length, 4000);
  assert.equal(packet.runtime, 'typescript');
  assert.equal(packet.inspectorMode, 'none');
});

test('space packet normalizes kind, widgets and preset', () => {
  const board = buildSpaceContextPacket({ id: 's1', title: 'Gate', kind: 'widget_board', version: 3, studioWidgets: ['due', 'bogus', 'goal'] });
  assert.equal(board.kind, 'widget_board');
  assert.deepEqual(board.widgets, ['due', 'goal']);
  assert.equal(board.version, 3);
  const sim = buildSpaceContextPacket({ id: 's2', title: 'Lab', kind: 'live_simulator', version: 1, simulatorPreset: 'sorting' });
  assert.equal(sim.simulatorPreset, 'sorting');
  assert.equal(sim.widgets, undefined);
  const fallback = buildSpaceContextPacket({ id: 's3', title: 'X', kind: 'nope' });
  assert.equal(fallback.kind, 'widget_board');
  assert.equal(normalizeWidgetKeys(undefined).length, 6);
  assert.equal(spaceWorkspaceContext(board).surface, 'space');
});
