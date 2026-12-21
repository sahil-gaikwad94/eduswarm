import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILD_SENTINEL_END,
  BUILD_SENTINEL_START,
  allCommitsPassed,
  buildLineDiff,
  clampCommitIndex,
  commitFocusDiff,
  composeFocusCode,
  defaultRepoName,
  extractZoneText,
  failureText,
  formatTestName,
  initialWorkspaceFromBlueprint,
  replaceWorkspaceFile,
  runtimeLabel,
  runtimeShortLabel,
  sanitizeSvgForDisplay,
  seedForCommit,
  splitFocusLines,
  stripBuildSentinels,
  verificationLabel,
  workspaceContent,
  type BuildBlueprint,
} from './model';

function sampleBlueprint(): BuildBlueprint {
  return {
    id: 'bp-1',
    title: 'Tiny bounded store',
    runtime: 'webworker_js',
    language: 'javascript',
    generatedBy: 'local',
    starterFiles: [{ path: 'README.md', content: '# Store' }],
    commits: [
      {
        index: 0,
        hash: 'abc1234',
        title: 'Skeleton',
        mentalModel: 'Think in invariants.',
        diagramSvg: '',
        productionReality: 'Validate input.',
        contractSpec: 'add(item) rejects duplicates.',
        focusFile: 'src/core.js',
        seedCode: `// seed\nclass CoreStore {\n  // ${BUILD_SENTINEL_START}\n  // TODO\n  // ${BUILD_SENTINEL_END}\n}\n`,
        testCode: `test('a', () => assert(true));`,
        chaosTestCode: '',
        referenceSolution: `// ref\nclass CoreStore {\n  // ${BUILD_SENTINEL_START}\n  add() { return true; }\n  // ${BUILD_SENTINEL_END}\n}\n`,
      },
      {
        index: 1,
        hash: 'def5678',
        title: 'Grow',
        mentalModel: 'Second commit.',
        diagramSvg: '',
        productionReality: 'Second reality.',
        contractSpec: 'resize().',
        focusFile: 'src/core.js',
        seedCode: `// seed 2\n// ${BUILD_SENTINEL_START}\n// TODO 2\n// ${BUILD_SENTINEL_END}\n`,
        testCode: `test('b', () => assert(true));`,
        chaosTestCode: '',
        referenceSolution: `// ref 2\n// ${BUILD_SENTINEL_START}\nresize() {}\n// ${BUILD_SENTINEL_END}\n`,
      },
    ],
  };
}

test('focus zone split hides sentinels, marks editable lines and round-trips edits', () => {
  const code = `// locked top\nclass CoreStore {\n  // ${BUILD_SENTINEL_START}\n  // TODO\n  // ${BUILD_SENTINEL_END}\n}\n// locked bottom`;
  const split = splitFocusLines(code);
  assert.equal(split.hasZone, true);
  assert.equal(split.zoneLines.join('\n'), '  // TODO');
  assert.ok(split.lines.every((line) => !line.text.includes('EDUSWARM_FOCUS')));
  assert.deepEqual(split.lines.map((line) => line.editable), [false, false, true, false, false]);
  assert.equal(extractZoneText(code), '  // TODO');

  const nextZone = '  constructor(capacity = 4) {\n    this.capacity = capacity;\n  }';
  const edited = composeFocusCode(code, nextZone);
  assert.ok(edited.includes(BUILD_SENTINEL_START));
  assert.ok(edited.includes(BUILD_SENTINEL_END));
  assert.ok(edited.includes('// locked top'));
  assert.ok(edited.includes('// locked bottom'));
  assert.equal(extractZoneText(edited), nextZone);
  assert.ok(!stripBuildSentinels(edited).includes('EDUSWARM_FOCUS'));
  assert.ok(stripBuildSentinels(edited).includes('this.capacity = capacity;'));
});

test('code without sentinels is fully editable and strip keeps inline code', () => {
  const plain = 'const answer = 42;';
  const split = splitFocusLines(plain);
  assert.equal(split.hasZone, false);
  assert.equal(split.lines.length, 1);
  assert.equal(split.lines[0].editable, true);
  assert.equal(composeFocusCode(plain, 'const answer = 43;'), 'const answer = 43;');
  assert.equal(stripBuildSentinels('const a = 1; // <EDUSWARM_FOCUS_START>'), 'const a = 1; // ');
});

test('commitFocusDiff reports removed and added zone lines', () => {
  const blueprint = sampleBlueprint();
  const commit = blueprint.commits![0];
  const edited = composeFocusCode(commit.seedCode, '  // TODO: add duplicate check');
  const diff = commitFocusDiff(commit.seedCode, edited);
  assert.match(diff, /-.*TODO/);
  assert.match(diff, /\+.*duplicate check/);
  assert.equal(commitFocusDiff(commit.seedCode, commit.seedCode).includes('+  // TODO'), false);
});

test('inline SVG sanitiser strips active content and keeps inert fragments', () => {
  const clean = sanitizeSvgForDisplay(
    '<svg viewBox="0 0 10 10" onload="alert(1)">'
    + '<script>alert(1)</script>'
    + '<a xlink:href="javascript:alert(1)"><rect width="4" height="4"/></a>'
    + '<a href="#node"><circle r="2"/></a>'
    + '<foreignObject><div>x</div></foreignObject>'
    + '</svg>',
  );
  assert.ok(clean);
  assert.ok(!/<script/i.test(clean!));
  assert.ok(!/onload/i.test(clean!));
  assert.ok(!/foreignObject/i.test(clean!));
  assert.ok(!/javascript:/i.test(clean!));
  assert.ok(clean!.includes('href="#node"'));
  const unquoted = sanitizeSvgForDisplay(
    '<svg><a href=javascript:alert(1)><rect/></a><a xlink:href=https://evil.example/x><rect/></a><a href=#ok><circle r="1"/></a></svg>',
  );
  assert.ok(unquoted);
  assert.ok(!/javascript:/i.test(unquoted!));
  assert.ok(!/evil\.example/i.test(unquoted!));
  assert.ok(unquoted!.includes('href=#ok'));
  assert.equal(sanitizeSvgForDisplay('<div>not svg</div>'), null);
  assert.equal(sanitizeSvgForDisplay(''), null);
});

test('workspace seeds, starter files, commit clamping and file replacement', () => {
  const blueprint = sampleBlueprint();
  const files = initialWorkspaceFromBlueprint(blueprint);
  assert.deepEqual(files.map((file) => file.path), ['README.md', 'src/core.js']);
  assert.equal(files[0].content, '# Store');
  assert.equal(files[1].content, seedForCommit(blueprint, 0));
  assert.equal(clampCommitIndex(blueprint, 99), 1);
  assert.equal(clampCommitIndex(blueprint, -5), 0);
  assert.equal(clampCommitIndex(blueprint, 'nope'), 0);

  const updated = replaceWorkspaceFile(files, 'src/core.js', 'class CoreStore { add() { return true; } }');
  assert.equal(workspaceContent(updated, 'src/core.js', 'fallback'), 'class CoreStore { add() { return true; } }');
  assert.equal(updated.length, 2);
  assert.equal(files[1].content, seedForCommit(blueprint, 0), 'original array is not mutated');
  const added = replaceWorkspaceFile(updated, 'notes.txt', 'hello');
  assert.equal(added.length, 3);
  assert.equal(workspaceContent(added, 'missing.txt', 'fallback'), 'fallback');
});

test('line diff is compact and includes changes', () => {
  const diff = buildLineDiff('a\nb\nc', 'a\nB\nc\nd');
  assert.ok(diff.includes('-b'));
  assert.ok(diff.includes('+B'));
  assert.ok(diff.includes('+d'));
  assert.equal(buildLineDiff('', ''), '');
});

test('labels, completion, failures and repo names', () => {
  const blueprint = sampleBlueprint();
  assert.equal(runtimeLabel('python'), 'Python (Pyodide WASM)');
  assert.equal(runtimeShortLabel('sqlite'), 'SQL');
  assert.equal(runtimeShortLabel('typescript'), 'JS/TS');
  assert.equal(verificationLabel('verified'), 'Verified in browser');
  assert.equal(verificationLabel('failed'), 'Verification failed');
  assert.equal(allCommitsPassed(blueprint, [0, 1]), true);
  assert.equal(allCommitsPassed(blueprint, [0]), false);
  assert.equal(allCommitsPassed(blueprint, []), false);
  assert.equal(defaultRepoName('Tiny Bounded Store!'), 'tiny-bounded-store');
  assert.equal(defaultRepoName('!!!'), 'eduswarm-build');
  assert.equal(defaultRepoName('9lives'), '9lives');
  assert.equal(formatTestName('test_add_rejects_duplicates'), 'add rejects duplicates');
  assert.equal(formatTestName('step 1 works'), 'step 1 works');
  const text = failureText([
    { passed: true, name: 'ok' },
    { passed: false, name: 'bad', error: 'expected 2' },
  ]);
  assert.equal(text, 'bad: expected 2');
});
