import test from 'node:test';
import assert from 'node:assert/strict';
// Cross-workspace import: the splitter is pure TS with no DOM deps.
import { splitMath } from '../../web/src/lib/math.js';

test('math splitter separates inline and display TeX from prose', () => {
  const segments = splitMath('The bound is $O(n \\log n)$ and $$x^2 + y^2 = z^2$$ holds.');
  assert.deepEqual(segments.map((s) => s.type), ['text', 'inline', 'text', 'display', 'text']);
  assert.equal(segments[1].value, 'O(n \\log n)');
  assert.equal(segments[3].value, 'x^2 + y^2 = z^2');
});

test('math splitter leaves currency and escaped dollars alone', () => {
  const segments = splitMath('Costs $5 and $10 total, not \\$math.');
  assert.ok(segments.every((s) => s.type === 'text'));
  assert.match(segments.map((s) => s.value).join(''), /Costs \$5 and \$10 total, not \$math\./);
});

test('math splitter refuses unclosed and cross-paragraph inline math', () => {
  assert.ok(splitMath('open $x^2 never closes').every((s) => s.type === 'text'));
  const crossed = splitMath('start $x\n\ny$ end');
  assert.ok(crossed.every((s) => s.type === 'text'));
});
