import test from 'node:test';
import assert from 'node:assert/strict';
import { shelfCoverIdentities } from './SubjectShelf';

test('every sibling book gets a distinct cover identity', () => {
  const subjects = Array.from({ length: 20 }, (_, index) => ({ module: `Module ${index}` }));
  const identities = shelfCoverIdentities(subjects);
  const pairs = new Set(identities.map((identity) => `${identity.motif}:${identity.edition}`));
  assert.equal(identities.length, subjects.length);
  assert.equal(pairs.size, subjects.length, 'no two books on one shelf share art + stock');
});

test('a lone book keeps its stable base identity', () => {
  const [identity] = shelfCoverIdentities([{ module: 'Operating Systems' }]);
  assert.ok(Number.isInteger(identity.motif));
  assert.ok(Number.isInteger(identity.edition));
});
