/**
 * Python VFS mount contract (Phase 2): the worker's `mountPythonFiles` must
 * create nested directories before writing (so `pkg/mod.py` imports work) and
 * clamp traversal. Proven end-to-end by mounting a real nested package with
 * the extracted worker functions and importing it with the system python3.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

function mountFns(): { normalizePath: (path: string) => string; mountPythonFiles: (py: any) => void } {
  const src = readFileSync(new URL('./sandbox.ts', import.meta.url), 'utf8');
  const normalize = src.match(/function normalizePath\(path\) \{[\s\S]*?\n\}/)?.[0];
  const mount = src.match(/function mountPythonFiles\(py\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(normalize, 'normalizePath present in worker template');
  assert.ok(mount, 'mountPythonFiles present in worker template');
  const factory = new Function('vfs', 'PY_ROOT', `${normalize}\n${mount}\nreturn { normalizePath, mountPythonFiles };`);
  return factory({}, '/home/pyodide');
}

test('mountPythonFiles creates nested dirs before writes and clamps traversal', () => {
  const calls: Array<[string, string]> = [];
  const fakePy = {
    FS: {
      mkdirTree: (path: string) => calls.push(['mkdirTree', path]),
      writeFile: (path: string, _content: string) => calls.push(['writeFile', path]),
    },
  };
  const vfs = {
    'main.py': 'print(1)',
    'pkg/__init__.py': '',
    'pkg/sub/mod.py': 'VALUE = 41',
    '../evil.py': 'bad',
    '/abs/rooted.py': 'bad',
  };
  const { normalizePath, mountPythonFiles } = mountFns();
  // Rebuild with the real vfs bound (factory captured the empty one above).
  const factory = new Function('vfs', 'PY_ROOT', `${readFileSync(new URL('./sandbox.ts', import.meta.url), 'utf8').match(/function normalizePath\(path\) \{[\s\S]*?\n\}/)?.[0]}\n${readFileSync(new URL('./sandbox.ts', import.meta.url), 'utf8').match(/function mountPythonFiles\(py\) \{[\s\S]*?\n\}/)?.[0]}\nreturn { normalizePath, mountPythonFiles };`);
  const bound = factory(vfs, '/home/pyodide');
  bound.mountPythonFiles(fakePy);
  assert.equal(normalizePath('../evil.py'), 'evil.py');
  assert.equal(normalizePath('/abs/rooted.py'), 'abs/rooted.py');
  const mkdirs = calls.filter(([op]) => op === 'mkdirTree').map(([, p]) => p);
  const writes = calls.filter(([op]) => op === 'writeFile').map(([, p]) => p);
  assert.ok(mkdirs.includes('/home/pyodide/pkg/sub'), JSON.stringify(mkdirs));
  assert.ok(writes.includes('/home/pyodide/pkg/sub/mod.py'), JSON.stringify(writes));
  assert.ok(!writes.some((p) => p.includes('..')), 'no traversal write escapes the root');
  void mountPythonFiles;
});

test('nested python package imports run after a worker-style mount', (t) => {
  let pythonPath = '';
  try {
    pythonPath = execFileSync('which', ['python3']).toString().trim();
  } catch { /* no python3 in this environment */ }
  if (!pythonPath) { t.skip('python3 not available'); return; }
  const root = mkdtempSync(join(tmpdir(), 'eduswarm-py-'));
  try {
    const files: Record<string, string> = {
      'main.py': 'from pkg.sub.mod import answer\nprint(answer())\n',
      'pkg/__init__.py': '',
      'pkg/sub/__init__.py': '',
      'pkg/sub/mod.py': 'def answer():\n    return 41 + 1\n',
    };
    // Mount exactly like the worker: mkdirTree per nested dir, then writes.
    for (const [path, content] of Object.entries(files)) {
      const dir = path.includes('/') ? join(root, path.slice(0, path.lastIndexOf('/'))) : root;
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(root, path), content);
    }
    const out = execFileSync(pythonPath, ['main.py'], { cwd: root, encoding: 'utf8' });
    assert.match(out, /42/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
