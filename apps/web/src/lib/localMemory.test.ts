import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bm25Score, expandDagNeighbors, retrieveMemories, tokenizeMemoryText, type AgentMemory,
} from './localMemory';

function memory(partial: Partial<AgentMemory>): AgentMemory {
  return {
    id: 'mem_x', ownerId: 'u1', kind: 'misconception', summary: '', relatedTopics: [],
    causedByIds: [], confidence: 0.6, occurrences: 1, pinned: false,
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
    ...partial,
  };
}

const corpus: AgentMemory[] = [
  memory({ id: 'm_order', summary: 'Binary search needs sorted order to halve the range', relatedTopics: ['algo-complexity'] }),
  memory({ id: 'm_weak', summary: 'Weak prerequisite: Arrays (30% mastery)', relatedTopics: ['ds-arrays'], causedByIds: [] }),
  memory({ id: 'm_child', summary: 'Confuses halving with splitting in half by count', relatedTopics: ['algo-complexity'], causedByIds: ['m_weak'] }),
  memory({ id: 'm_cooking', kind: 'preference', summary: 'Prefers cooking analogies for everything', relatedTopics: [] }),
];

test('tokenize drops stop words and short tokens', () => {
  assert.deepEqual(tokenizeMemoryText('Why does the binary search need sorted order?'), ['binary', 'search', 'need', 'sorted', 'order']);
});

test('BM25 ranks the on-topic memory first', () => {
  const scores = corpus.map((m) => bm25Score('binary search sorted order', m, corpus));
  const best = corpus[scores.indexOf(Math.max(...scores))];
  assert.equal(best.id, 'm_order');
  assert.ok(bm25Score('binary search sorted order', corpus[0], corpus) > bm25Score('binary search sorted order', corpus[3], corpus));
});

test('topic match boosts retrieval', () => {
  const hits = retrieveMemories(corpus, { topicId: 'ds-arrays', limit: 2 });
  assert.equal(hits[0].id, 'm_weak');
});

test('DAG expansion pulls 1-hop parents and children', () => {
  const hits = retrieveMemories(corpus, { query: 'halving splitting count', limit: 1 });
  const ids = hits.map((m) => m.id);
  assert.ok(ids.includes('m_child'), 'seed memory retrieved');
  assert.ok(ids.includes('m_weak'), 'causal parent pulled in by 1-hop DAG traversal');
  const neighbors = expandDagNeighbors([corpus[1]], corpus).map((m) => m.id);
  assert.ok(neighbors.includes('m_child'), 'child pulled via reverse edge');
});

test('detached memories are excluded for the turn', () => {
  const hits = retrieveMemories(corpus, { query: 'binary search sorted order', excludeIds: ['m_order'] });
  assert.equal(hits.some((m) => m.id === 'm_order'), false);
});
