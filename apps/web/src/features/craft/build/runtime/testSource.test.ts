import test from 'node:test';
import assert from 'node:assert/strict';
import { testsOwnStudentCode } from './testSource';

const SOLUTION = 'export function add(a, b) { return a + b; }';

test('a test importing the mounted solution suppresses the duplicated entry code', () => {
  const files = { 'utils.js': SOLUTION, 'test_utils.js': '' };
  assert.equal(testsOwnStudentCode(SOLUTION, "import { add } from './utils.js';", files), true);
  assert.equal(testsOwnStudentCode(SOLUTION, "const { add } = require('./utils');", files), true);
  assert.equal(testsOwnStudentCode(SOLUTION, "import { add } from './other.js';", files), false);
  assert.equal(testsOwnStudentCode(SOLUTION, "import './utils.js';", files), true);
  assert.equal(testsOwnStudentCode(SOLUTION, 'assertEqual(add(1, 2), 3);', files), false);
  assert.equal(testsOwnStudentCode('', "import { add } from './utils.js';", files), false);
});
