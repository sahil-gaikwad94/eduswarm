import test from 'node:test';
import assert from 'node:assert/strict';
import {
  callRuntimePlanner, normalizePlannerExpand, normalizePlannerProposal,
  proposeWithRuntimePlanner,
} from './buildPlannerClient';

const proposal = {
  title: 'Dispatch', pitch: 'p', runtime: 'typescript', inspectorMode: 'api_db',
  milestones: [
    { index: 0, title: 'A', stageLabel: 's', summary: 'x', concepts: [], invariants: [], expanded: true },
    { index: 1, title: 'B', stageLabel: 's', summary: 'y', concepts: [], invariants: [], expanded: false },
  ],
  firstMilestone: {
    briefWhy: 'w', briefPitfall: 'p', acceptance: ['a'],
    files: [{ path: 'src/main.ts', content: 'export const x = 1;' }],
    entryFile: 'src/main.ts', testCode: "test('x', () => {});",
  },
};

test('normalizePlannerProposal accepts a well-formed proposal', () => {
  const out = normalizePlannerProposal(proposal);
  assert.ok(out);
  assert.equal(out?.title, 'Dispatch');
});

test('normalizePlannerProposal rejects bad runtime / short arc / bad detail', () => {
  assert.equal(normalizePlannerProposal({ ...proposal, runtime: 'cobol' }), null);
  assert.equal(normalizePlannerProposal({ ...proposal, milestones: proposal.milestones.slice(0, 1) }), null);
  assert.equal(normalizePlannerProposal({ ...proposal, firstMilestone: { files: [] } }), null);
  assert.equal(normalizePlannerExpand({ detail: proposal.firstMilestone })?.detail.entryFile, 'src/main.ts');
  assert.equal(normalizePlannerExpand({ nope: 1 }), null);
});

test('callRuntimePlanner posts to /v1/craft/build-project and never throws', async () => {
  const seen: string[] = [];
  const fetchImpl = async (input: string) => {
    seen.push(input);
    return { ok: true, json: async () => proposal };
  };
  const out = await proposeWithRuntimePlanner('http://runtime.test/', { prompt: 'build it' }, { fetchImpl: fetchImpl as any });
  assert.equal(out?.title, 'Dispatch');
  assert.deepEqual(seen, ['http://runtime.test/v1/craft/build-project']);
  const missing = await callRuntimePlanner(null, { mode: 'propose' }, { fetchImpl: fetchImpl as any });
  assert.equal(missing, null);
  const failing = await callRuntimePlanner('http://x.test', { mode: 'propose' }, {
    fetchImpl: (async () => { throw new Error('down'); }) as any,
  });
  assert.equal(failing, null);
});
