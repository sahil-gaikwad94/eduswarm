import test from 'node:test';
import assert from 'node:assert/strict';
import { flashcardsOf, selectedFlashcards } from '../lib/flashcards';

const widget = {
  type: 'flashcards',
  cards: [
    { topicId: 'algo-complexity', question: 'Why sorted?', answer: 'Halving needs order.' },
    { topicId: 'algo-complexity', question: 'Invariant?', answer: 'Target stays in range.', cardKey: 'custom-key' },
    { topicId: 'algo-complexity', question: '', answer: 'dropped' },
  ],
};

test('flashcardsOf normalizes drafts and drops incomplete cards', () => {
  const cards = flashcardsOf(widget as never);
  assert.equal(cards.length, 2);
  assert.equal(cards[0].cardKey, 'algo-complexity:Why sorted?');
  assert.equal(cards[1].cardKey, 'custom-key');
});

test('selectedFlashcards honors per-card checkboxes', () => {
  const all = new Set(flashcardsOf(widget as never).map((c) => c.cardKey));
  assert.equal(selectedFlashcards(widget as never, all).length, 2);
  const one = new Set(['algo-complexity:Why sorted?']);
  const picked = selectedFlashcards(widget as never, one);
  assert.equal(picked.length, 1);
  assert.equal(picked[0].question, 'Why sorted?');
  assert.equal(selectedFlashcards(widget as never, new Set()).length, 0);
});
