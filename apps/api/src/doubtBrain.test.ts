/**
 * Item 8h: doubt-brain routing — bank-match threshold 0.8 without pasted
 * options, exact option-set equality when options are pasted, and
 * code-in-prose routing to the code review path.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { matchBankQuestion, localDoubtReply, looksLikeCode } from './doubtBrain.js';
import { questionById } from './questionBank.js';

const BANK_Q = questionById('gate-cse-2021-algo-complexity')!;
const PASTED_OPTIONS = BANK_Q.options.map((o, i) => `${'ABCD'[i]}. ${o}`).join('\n');

test('bank match: exact pasted question + option set matches', () => {
  const text = `${BANK_Q.question}\n${PASTED_OPTIONS}`;
  const matched = matchBankQuestion(text, 'gate-cs');
  assert.ok(matched, 'exact paste must match');
  assert.equal(matched.question.id, BANK_Q.id);
});

test('bank match: pasted options with a DIFFERENT option set never matches', () => {
  // Same stem, foreign options: option-set equality must reject it even
  // though token overlap is high.
  const text = `${BANK_Q.question}\nA. Red\nB. Green\nC. Blue\nD. Violet`;
  assert.equal(matchBankQuestion(text, 'gate-cs'), null);
});

test('bank match: threshold 0.8 without options rejects loose paraphrases', () => {
  const loose = 'tell me about eating pizza on friday evening with my friends please';
  assert.equal(matchBankQuestion(loose, 'gate-cs'), null);
  const exactNoOptions = BANK_Q.question;
  const matched = matchBankQuestion(exactNoOptions, 'gate-cs');
  assert.ok(matched && matched.question.id === BANK_Q.id, 'exact stem alone clears 0.8');
});

test('code in prose routes to code review, not a bank answer', () => {
  const prose = 'hey, why does this loop never stop?\n```js\nwhile (true) { console.log(1); }\n```';
  assert.ok(looksLikeCode(prose));
  const reply = localDoubtReply({ learnerName: 'T', skillLevel: 'beginner', goal: 'gate-cs', goalTitle: 'GATE CS', topic: null }, prose);
  assert.match(reply, /\*\*Review:\*\*/);
  assert.ok(!reply.includes('Matched from the EduSwarm'), 'must not claim a bank match');
});
