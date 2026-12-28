/**
 * Client-side code execution: $0 server CPU, zero RCE surface.
 *
 * One persistent Web Worker (built from a Blob, so no extra server route) runs:
 *  - JavaScript directly, with a tiny CommonJS/ESM shim over the mounted VFS;
 *  - Python through lazily-loaded Pyodide WASM from a pinned CDN, mirroring the
 *    same VFS into the Emscripten FS so multi-file imports work;
 *  - SQL through lazily-loaded sql.js (SQLite WASM), executing mounted
 *    schema.sql / seed.sql into a fresh database per query.
 *
 * Calls are serialized; a timeout terminates and recreates the worker so a
 * hung snippet can't wedge the lab. PyProxy values are always destroyed in
 * `finally`, and every sql.js database is closed in `finally`.
 *
 * Input contract:
 *  - Python: `input()` reads from the provided stdin string.
 *  - JavaScript: stdin is available as the `STDIN` global and `readStdin()`.
 */
import sqlJsUrl from 'sql.js/dist/sql-wasm.js?url';
import sqlWasmUrl from 'sql.js/dist/sql-wasm.wasm?url';

export type SandboxLanguage = 'javascript' | 'python' | 'sql';

export type SqlTableResult = {
  columns: string[];
  rows: Array<Array<string | number | null>>;
  rowCount: number;
};

export type SandboxTestResult = {
  id: string;
  name: string;
  passed: boolean;
  error?: string;
  durationMs: number;
};

export type SandboxResult = {
  status: 'completed' | 'error' | 'timeout' | 'unavailable';
  stdout: string;
  error?: string;
  durationMs: number;
  /** Structured SQL output for the Table tab. */
  table?: SqlTableResult;
  /** Normalized assertion results for the Checks tab. */
  tests?: SandboxTestResult[];
};

export type SandboxFileMap = Record<string, string>;

const PYODIDE_VERSION = '0.26.4';
const PYODIDE_CDN = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/pyodide.js`;
const DEFAULT_TIMEOUT_MS = 5000;

/** Python setup: stdin from the run, prompt flush before blocking input(). */
const PY_SETUP_SOURCE = [
  'import sys, io, importlib',
  'sys.stdin = io.StringIO(STDIN)',
  '_craft_original_readline = sys.stdin.readline',
  'def _craft_readline(*args, **kwargs):',
  '    sys.stdout.flush()',
  '    return _craft_original_readline(*args, **kwargs)',
  'sys.stdin.readline = _craft_readline',
  '# Drop every module loaded from the sandbox root: edited, moved or removed',
  '# files must re-import instead of serving a stale sys.modules entry.',
  'for _craft_name, _craft_module in list(sys.modules.items()):',
  '    if _craft_name in ("__main__", "builtins"): continue',
  '    _craft_file = getattr(_craft_module, "__file__", "") or ""',
  '    if _craft_file.startswith(CRAFT_ROOT):',
  '        sys.modules.pop(_craft_name, None)',
  'importlib.invalidate_caches()',
].join('\n');

/** Per-test harness prepended to the student's code. */
const PY_TEST_PRELUDE = [
  'import json, time, traceback',
  '__craft_results = []',
  'def test(name, fn):',
  '    __craft_started = time.time()',
  '    __craft_id = "test-" + str(len(__craft_results) + 1)',
  '    try:',
  '        fn()',
  '        __craft_results.append({"id": __craft_id, "name": str(name), "passed": True, "durationMs": int((time.time() - __craft_started) * 1000)})',
  '    except AssertionError as __craft_error:',
  '        __craft_results.append({"id": __craft_id, "name": str(name), "passed": False, "error": (str(__craft_error) or "AssertionError") + "\\n" + traceback.format_exc(limit=4), "durationMs": int((time.time() - __craft_started) * 1000)})',
  '    except Exception as __craft_error:',
  '        __craft_results.append({"id": __craft_id, "name": str(name), "passed": False, "error": type(__craft_error).__name__ + ": " + str(__craft_error), "durationMs": int((time.time() - __craft_started) * 1000)})',
  'import builtins',
  'builtins.test = test',
].join('\n');

const PY_TEST_EPILOGUE = [
  'print("__CRAFT_TEST_RESULTS__" + json.dumps(__craft_results))',
].join('\n');

/** JS assertion harness: test(), assertEqual(), expect().toBe/toEqual/toContain. */
const JS_TEST_PRELUDE = [
  'const __craftResults = [];',
  'function __craftFmt(value) {',
  '  if (typeof value === "string") return value;',
  '  try { return JSON.stringify(value); } catch (error) { return String(value); }',
  '}',
  'function __craftDeepEqual(a, b) {',
  '  try { return JSON.stringify(a) === JSON.stringify(b); } catch (error) { return a === b; }',
  '}',
  'function assert(condition, message) {',
  '  if (!condition) throw new Error(message || "Assertion failed");',
  '  return true;',
  '}',
  'function assertEqual(actual, expected, message) {',
  '  if (!__craftDeepEqual(actual, expected)) throw new Error(message || ("Expected " + __craftFmt(expected) + " but received " + __craftFmt(actual)));',
  '  return true;',
  '}',
  'function expect(actual) {',
  '  return {',
  '    toBe(expected) { return assertEqual(actual, expected); },',
  '    toEqual(expected) { return assertEqual(actual, expected); },',
  '    toBeTruthy() { return assert(Boolean(actual), "Expected a truthy value"); },',
  '    toBeFalsy() { return assert(!actual, "Expected a falsy value"); },',
  '    toContain(part) { return assert(String(actual).includes(String(part)), "Expected output to contain " + __craftFmt(part)); },',
  '  };',
  '}',
  'function test(name, fn) {',
  '  const started = Date.now();',
  '  const id = "test-" + (__craftResults.length + 1);',
  '  try {',
  '    fn();',
  '    __craftResults.push({ id: id, name: String(name || id), passed: true, durationMs: Date.now() - started });',
  '  } catch (error) {',
  '    __craftResults.push({ id: id, name: String(name || id), passed: false, error: error && error.stack ? String(error.stack).split("\\n").slice(0, 6).join("\\n") : (error && error.message ? String(error.message) : String(error)), durationMs: Date.now() - started });',
  '  }',
  '}',
  'self.test = test;',
  'self.assertEqual = assertEqual;',
  'self.expect = expect;',
].join('\n');

const JS_TEST_EPILOGUE = [
  'if (!__craftResults.length) __craftResults.push({ id: "test-1", name: "snippet", passed: true, durationMs: 0 });',
  'console.log("__CRAFT_TEST_RESULTS__" + JSON.stringify(__craftResults));',
].join('\n');

const WORKER_SOURCE = `
let vfs = Object.create(null);
let pyodide = null;
let pyodideLoading = null;
let sqlDb = null;
let sqlLoading = null;
const PYODIDE_URL = ${JSON.stringify(PYODIDE_CDN)};
const SQL_JS_URL = ${JSON.stringify(sqlJsUrl)};
const SQL_WASM_URL = ${JSON.stringify(sqlWasmUrl)};
const PY_ROOT = '/home/pyodide';

async function loadPyodideOnce() {
  if (pyodide) return pyodide;
  if (!pyodideLoading) {
    pyodideLoading = (async () => {
      try {
        importScripts(PYODIDE_URL);
        pyodide = await self.loadPyodide();
        return pyodide;
      } catch (err) {
        pyodideLoading = null;
        throw err;
      }
    })();
  }
  return pyodideLoading;
}

async function loadSqlOnce() {
  if (sqlDb) return sqlDb;
  if (!sqlLoading) {
    sqlLoading = (async () => {
      try {
        importScripts(new URL(SQL_JS_URL, self.location.origin).toString());
        sqlDb = await self.initSqlJs({ locateFile: () => new URL(SQL_WASM_URL, self.location.origin).toString() });
        return sqlDb;
      } catch (err) {
        sqlLoading = null;
        throw err;
      }
    })();
  }
  return sqlLoading;
}

function normalizePath(path) {
  var raw = String(path == null ? '' : path).replace(/\\\\/g, '/').trim();
  var parts = [];
  raw.split('/').forEach(function (part) {
    if (!part || part === '.') return;
    if (part === '..') { parts.pop(); return; }
    parts.push(part);
  });
  return parts.join('/');
}

function mountFiles(files) {
  if (!files || typeof files !== 'object') return;
  Object.keys(files).forEach(function (path) {
    var clean = normalizePath(path);
    if (clean) vfs[clean] = String(files[path] == null ? '' : files[path]);
  });
}

// ------------------------------------------------------------ JS modules
var moduleCache = Object.create(null);

function resolveVfsModule(spec, fromFile) {
  var raw = String(spec == null ? '' : spec);
  if (!raw) return null;
  var base;
  if (raw.charAt(0) === '.') {
    var dir = fromFile && fromFile.indexOf('/') >= 0 ? fromFile.slice(0, fromFile.lastIndexOf('/')) : '';
    base = normalizePath(dir + '/' + raw);
  } else {
    base = normalizePath(raw);
  }
  var tries = [base];
  ['.js', '.mjs', '.cjs', '.json'].forEach(function (ext) { tries.push(base + ext); });
  tries.push(base + '/index.js');
  for (var i = 0; i < tries.length; i += 1) {
    var candidate = tries[i];
    if (candidate && Object.prototype.hasOwnProperty.call(vfs, candidate)) return candidate;
  }
  return null;
}

function __craftInterop(value) {
  return value && Object.prototype.hasOwnProperty.call(value, 'default') ? value.default : value;
}

function rewriteEsm(source, filename) {
  var named = [];
  var code = String(source == null ? '' : source);
  // Side-effect import first: the other import forms don't start with a quote.
  code = code.replace(/^\\s*import\\s+(['"])(.+?)\\1\\s*;?/gm, function (_m, _q, spec) {
    return '__craftRequire(' + JSON.stringify(spec) + ', ' + JSON.stringify(filename) + ');';
  });
  // Default + named in one statement must run before the two single forms.
  code = code.replace(/^\\s*import\\s+([\\w$]+)\\s*,\\s*\\{([^}]+)\\}\\s*from\\s*(['"])(.+?)\\3\\s*;?/gm, function (_m, name, names, _q, spec) {
    return 'const __craft_mod = __craftRequire(' + JSON.stringify(spec) + ', ' + JSON.stringify(filename) + ');\\nconst ' + name + ' = __craftInterop(__craft_mod);\\nconst {' + names + '} = __craft_mod;';
  });
  code = code.replace(/^\\s*import\\s+([\\w$]+)\\s+from\\s+(['"])(.+?)\\2\\s*;?/gm, function (_m, name, _q, spec) {
    return 'const ' + name + ' = __craftInterop(__craftRequire(' + JSON.stringify(spec) + ', ' + JSON.stringify(filename) + '));';
  });
  code = code.replace(/^\\s*import\\s*\\{([^}]+)\\}\\s*from\\s*(['"])(.+?)\\2\\s*;?/gm, function (_m, names, _q, spec) {
    return 'const {' + names + '} = __craftRequire(' + JSON.stringify(spec) + ', ' + JSON.stringify(filename) + ');';
  });
  code = code.replace(/^\\s*import\\s*\\*\\s+as\\s+([\\w$]+)\\s+from\\s*(['"])(.+?)\\2\\s*;?/gm, function (_m, name, _q, spec) {
    return 'const ' + name + ' = __craftRequire(' + JSON.stringify(spec) + ', ' + JSON.stringify(filename) + ');';
  });
  // Exports may follow a rewritten import on the same line, so anchor on a
  // statement boundary instead of only the start of a line.
  code = code.replace(/(^|[;}\\n])\\s*export\\s+default\\s+/gm, '$1module.exports.default = ');
  code = code.replace(/(^|[;}\\n])\\s*export\\s+(const|let|var|function|class)\\s+([\\w$]+)/gm, function (_m, lead, kind, name) {
    named.push(name);
    return lead + kind + ' ' + name;
  });
  // Re-exports from another VFS module.
  code = code.replace(/(^|[;}\\n])\\s*export\\s*\\*\\s*from\\s*(['"])(.+?)\\2\\s*;?/gm, function (_m, lead, _q, spec) {
    return lead + 'Object.assign(module.exports, __craftRequire(' + JSON.stringify(spec) + ', ' + JSON.stringify(filename) + '));';
  });
  code = code.replace(/(^|[;}\\n])\\s*export\\s*\\{([^}]+)\\}\\s*from\\s*(['"])(.+?)\\3\\s*;?/gm, function (_m, lead, names, _q, spec) {
    var lines = names.split(',').map(function (part) {
      var bits = part.trim().split(/\\s+as\\s+/);
      var local = bits[0];
      var exported = bits[1] || local;
      return 'module.exports[' + JSON.stringify(exported) + '] = __craft_reexport[' + JSON.stringify(local) + '];';
    });
    return lead + 'var __craft_reexport = __craftRequire(' + JSON.stringify(spec) + ', ' + JSON.stringify(filename) + ');\\n' + lines.join('\\n');
  });
  code = code.replace(/(^|[;}\\n])\\s*export\\s*\\{([^}]+)\\}\\s*;?/gm, function (_m, lead, names) {
    return names.split(',').map(function (part) {
      var bits = part.trim().split(/\\s+as\\s+/);
      var local = bits[0];
      var exported = bits[1] || local;
      return lead + 'module.exports[' + JSON.stringify(exported) + '] = ' + local + ';';
    }).join('\\n');
  });
  if (named.length) {
    code += '\\n' + named.map(function (name) {
      return 'module.exports[' + JSON.stringify(name) + '] = ' + name + ';';
    }).join('\\n');
  }
  // Dynamic import and import.meta do not exist inside new Function.
  code = code.replace(/\\bimport\\s*\\(\\s*(['"])(.+?)\\1\\s*\\)/g, function (_m, _q, spec) {
    return '__craftDynamicImport(' + JSON.stringify(spec) + ', ' + JSON.stringify(filename) + ')';
  });
  code = code.replace(/\\bimport\\.meta\\.url\\b/g, JSON.stringify('craft:///' + filename));
  code = code.replace(/\\bimport\\.meta\\b/g, '({ url: ' + JSON.stringify('craft:///' + filename) + ' })');
  return code;
}

function __craftDynamicImport(spec, fromFile) {
  try { return Promise.resolve(__craftRequire(spec, fromFile)); }
  catch (error) { return Promise.reject(error); }
}

function __craftRequire(spec, fromFile) {
  var resolved = resolveVfsModule(spec, fromFile);
  if (!resolved) throw new Error('Cannot find module "' + spec + '"' + (fromFile ? ' from ' + fromFile : ''));
  if (moduleCache[resolved]) return moduleCache[resolved].exports;
  var module = { exports: {} };
  moduleCache[resolved] = module;
  var source = String(vfs[resolved] || '');
  if (/\\.json$/i.test(resolved)) {
    try { module.exports = JSON.parse(source); } catch (error) { module.exports = {}; }
    return module.exports;
  }
  var dir = resolved.indexOf('/') >= 0 ? resolved.slice(0, resolved.lastIndexOf('/')) : '';
  var fn = new Function('module', 'exports', 'require', '__filename', '__dirname', rewriteEsm(source, resolved));
  fn(module, module.exports, function (next) { return __craftRequire(next, resolved); }, resolved, dir);
  return module.exports;
}

function runJavaScript(code) {
  Object.keys(moduleCache).forEach(function (key) { delete moduleCache[key]; });
  self.__craftRequire = __craftRequire;
  self.__craftInterop = __craftInterop;
  self.__craftDynamicImport = __craftDynamicImport;
  var rewritten = rewriteEsm(code, '__entry__.js');
  // The entry is a module too: give exports a home instead of leaking
  // module.exports references into the worker global scope.
  var entry = { exports: {} };
  var fn = new Function('module', 'exports', 'require', '__filename', '__dirname', rewritten);
  fn(entry, entry.exports, function (spec) { return __craftRequire(spec, '__entry__.js'); }, '__entry__.js', '');
}

// ---------------------------------------------------------------- Python
function mountPythonFiles(py) {
  Object.keys(vfs).forEach(function (path) {
    var clean = normalizePath(path);
    if (!clean) return;
    var dir = clean.indexOf('/') >= 0 ? clean.slice(0, clean.lastIndexOf('/')) : '';
    if (dir) { try { py.FS.mkdirTree(PY_ROOT + '/' + dir); } catch (e) { /* exists already on remount */ } }
    py.FS.writeFile(PY_ROOT + '/' + clean, String(vfs[path]));
  });
}

async function preparePython(py, stdin) {
  mountPythonFiles(py);
  py.globals.set('STDIN', stdin || '');
  py.globals.set('CRAFT_ROOT', PY_ROOT);
  var proxies = [];
  try {
    proxies.push(await py.runPythonAsync(${JSON.stringify(PY_SETUP_SOURCE)}));
    proxies.push(await py.runPythonAsync("import os, sys\\nos.chdir('" + PY_ROOT + "')\\nif '.' not in sys.path: sys.path.insert(0, '.')"));
  } finally {
    proxies.forEach(function (proxy) { try { proxy && proxy.destroy && proxy.destroy(); } catch (error) {} });
  }
}

async function runPython(code, stdin) {
  var py = await loadPyodideOnce();
  await preparePython(py, stdin);
  var out = [];
  py.setStdout({ batched: function (line) { out.push(line); } });
  py.setStderr({ batched: function (line) { out.push(line); } });
  var proxies = [];
  try {
    proxies.push(await py.runPythonAsync(code));
  } finally {
    proxies.forEach(function (proxy) { try { proxy && proxy.destroy && proxy.destroy(); } catch (error) {} });
  }
  return out.join('\\n');
}

async function runPythonTests(code, testCode, stdin) {
  var py = await loadPyodideOnce();
  await preparePython(py, stdin);
  var out = [];
  py.setStdout({ batched: function (line) { out.push(line); } });
  py.setStderr({ batched: function (line) { out.push(line); } });
  var combined = ${JSON.stringify(PY_TEST_PRELUDE)} + '\\n' + code + '\\n' + testCode + '\\n' + ${JSON.stringify(PY_TEST_EPILOGUE)};
  var proxies = [];
  try {
    proxies.push(await py.runPythonAsync(combined));
  } finally {
    proxies.forEach(function (proxy) { try { proxy && proxy.destroy && proxy.destroy(); } catch (error) {} });
  }
  return out.join('\\n');
}

// ------------------------------------------------------------------- SQL
function openSqlDatabase(SQL) {
  var db = new SQL.Database();
  try {
    if (vfs['schema.sql']) db.run(String(vfs['schema.sql']));
    if (vfs['seed.sql']) db.run(String(vfs['seed.sql']));
  } catch (error) {
    db.close();
    throw error;
  }
  return db;
}

function querySql(SQL, query) {
  var db = openSqlDatabase(SQL);
  try {
    var sets = db.exec(String(query || ''));
    var chosen = null;
    for (var i = sets.length - 1; i >= 0; i -= 1) {
      if (sets[i] && sets[i].columns && sets[i].columns.length) { chosen = sets[i]; break; }
    }
    var rows = chosen ? chosen.values.map(function (row) {
      return row.map(function (value) {
        if (value === undefined) return null;
        // SQLite BLOBs arrive as Uint8Array; keep the result JSON-displayable.
        if (value instanceof Uint8Array) return '[blob ' + value.length + ' bytes]';
        return value;
      });
    }) : [];
    return {
      columns: chosen ? chosen.columns.map(String) : [],
      rows: rows,
      rowCount: rows.length,
    };
  } finally {
    db.close();
  }
}

function sameTable(actual, expected, ordered) {
  if (actual.columns.length !== expected.columns.length) return 'Expected ' + expected.columns.length + ' columns but received ' + actual.columns.length;
  var headers = function (table) { return table.columns.map(function (column) { return String(column).toLowerCase(); }); };
  var aHeaders = headers(actual);
  var eHeaders = headers(expected);
  for (var i = 0; i < eHeaders.length; i += 1) {
    if (aHeaders[i] !== eHeaders[i]) return 'Column ' + (i + 1) + ' should be "' + expected.columns[i] + '" but is "' + actual.columns[i] + '"';
  }
  var canonical = function (rows) {
    var mapped = rows.map(function (row) { return JSON.stringify(row); });
    return ordered ? mapped : mapped.slice().sort();
  };
  var actualRows = canonical(actual.rows);
  var expectedRows = canonical(expected.rows);
  if (actualRows.length !== expectedRows.length) return 'Expected ' + expectedRows.length + ' rows but received ' + actualRows.length;
  for (var j = 0; j < expectedRows.length; j += 1) {
    if (actualRows[j] !== expectedRows[j]) return 'Row ' + (j + 1) + ' differs: expected ' + expectedRows[j] + ' but received ' + actualRows[j];
  }
  return '';
}

function sqlTestSpecs(testCode) {
  var raw = String(testCode || '').trim();
  if (!raw) return [];
  try {
    var parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map(function (entry, index) {
        if (typeof entry === 'string') return { name: 'query ' + (index + 1), sql: entry };
        return { name: String(entry && entry.name || 'query ' + (index + 1)), sql: String(entry && (entry.sql || entry.reference) || '') };
      }).filter(function (entry) { return entry.sql; });
    }
    if (parsed && typeof parsed === 'object') {
      if (Array.isArray(parsed.tests)) return sqlTestSpecs(JSON.stringify(parsed.tests));
      var reference = String(parsed.reference || parsed.expected || parsed.sql || '');
      return reference ? [{ name: String(parsed.name || 'query'), sql: reference }] : [];
    }
  } catch (error) { /* raw SQL below */ }
  return [{ name: 'query', sql: raw }];
}

async function runSqlTests(code, testCode) {
  var SQL = await loadSqlOnce();
  var specs = sqlTestSpecs(testCode);
  if (!specs.length) specs = [{ name: 'query', sql: code }];
  var ordered = /\\border\\s+by\\b/i.test(String(code)) || specs.some(function (spec) { return /\\border\\s+by\\b/i.test(spec.sql); });
  return specs.map(function (spec, index) {
    var started = Date.now();
    try {
      var actual = querySql(SQL, code);
      var expected = querySql(SQL, spec.sql);
      var mismatch = sameTable(actual, expected, ordered);
      return { id: 'sql-' + (index + 1), name: spec.name, passed: !mismatch, error: mismatch || undefined, durationMs: Date.now() - started };
    } catch (error) {
      return { id: 'sql-' + (index + 1), name: spec.name, passed: false, error: error && error.message ? String(error.message) : String(error), durationMs: Date.now() - started };
    }
  });
}

// ------------------------------------------------------------------ tests
function takeTestResults(lines) {
  var marker = '__CRAFT_TEST_RESULTS__';
  for (var i = lines.length - 1; i >= 0; i -= 1) {
    var line = String(lines[i] || '');
    var at = line.indexOf(marker);
    if (at < 0) continue;
    try {
      var parsed = JSON.parse(line.slice(at + marker.length));
      var prefix = line.slice(0, at);
      if (prefix) lines[i] = prefix; else lines.splice(i, 1);
      if (!Array.isArray(parsed)) return null;
      return parsed.map(function (entry, index) {
        return {
          id: String(entry && entry.id || 'test-' + (index + 1)),
          name: String(entry && entry.name || 'test ' + (index + 1)),
          passed: Boolean(entry && entry.passed),
          error: entry && entry.error ? String(entry.error) : undefined,
          durationMs: Number(entry && entry.durationMs) || 0,
        };
      });
    } catch (error) { return null; }
  }
  return null;
}

self.onmessage = async (event) => {
  const data = event.data || {};
  if (data.type === 'mount') {
    mountFiles(data.files);
    return;
  }
  const { id, language, code, testCode, stdin, files, mode } = data;
  if (data.replaceFiles) vfs = Object.create(null);
  mountFiles(files);
  const lines = [];
  const originalLog = console.log;
  const originalError = console.error;
  const capture = (...args) => {
    try {
      lines.push(args.map((arg) => {
        if (typeof arg === 'string') return arg;
        try { return JSON.stringify(arg); } catch (error) { return String(arg); }
      }).join(' '));
    } catch (error) {}
  };
  console.log = capture;
  console.info = capture;
  console.warn = capture;
  console.error = capture;
  let table;
  let tests;
  try {
    if (mode === 'tests') {
      if (language === 'python') {
        const output = await runPythonTests(code, testCode, stdin);
        lines.push(...output.split('\\n'));
        tests = takeTestResults(lines);
        if (!tests) tests = [{ id: 'execution', name: 'execution', passed: false, error: lines.join('\\n').slice(0, 1500) || 'No test results were produced.', durationMs: 0 }];
      } else if (language === 'sql') {
        tests = await runSqlTests(code, testCode);
      } else {
        self.STDIN = stdin || '';
        self.readStdin = () => self.STDIN;
        runJavaScript(${JSON.stringify(JS_TEST_PRELUDE)} + '\\n' + code + '\\n' + testCode + '\\n' + ${JSON.stringify(JS_TEST_EPILOGUE)});
        tests = takeTestResults(lines);
        if (!tests) tests = [{ id: 'execution', name: 'execution', passed: false, error: lines.join('\\n').slice(0, 1500) || 'No test results were produced.', durationMs: 0 }];
      }
    } else if (language === 'python') {
      const output = await runPython(code, stdin);
      lines.push(...output.split('\\n'));
    } else if (language === 'sql') {
      const SQL = await loadSqlOnce();
      table = querySql(SQL, code);
    } else {
      self.STDIN = stdin || '';
      self.readStdin = () => self.STDIN;
      runJavaScript(code);
    }
    self.postMessage({ id, status: 'completed', stdout: lines.filter((line) => line !== '').join('\\n'), table, tests });
  } catch (error) {
    const message = error && error.message ? String(error.message) : String(error);
    const detail = language === 'python' ? message : (error && error.stack ? String(error.stack) : message);
    self.postMessage({
      id,
      status: 'error',
      stdout: lines.join('\\n'),
      error: detail.split('\\n').slice(0, 8).join('\\n').slice(0, 1500),
      table,
      tests: tests || (mode === 'tests' ? [{ id: 'execution', name: 'execution', passed: false, error: message.slice(0, 1500), durationMs: 0 }] : undefined),
    });
  } finally {
    console.log = originalLog;
    console.error = originalError;
  }
};
`;

type WorkerPayload = {
  id: number;
  type?: 'run';
  language: SandboxLanguage;
  code: string;
  testCode?: string;
  stdin: string;
  files: SandboxFileMap;
  mode?: 'run' | 'tests';
  replaceFiles?: boolean;
};

class Sandbox {
  private worker: Worker | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private seq = 0;
  private active = new Map<number, (result: SandboxResult) => void>();
  private files: SandboxFileMap = {};
  private generation = 0;

  /** Stage files in the shared VFS. The message is ordered before any run. */
  mountFiles(files: SandboxFileMap, replace = false): void {
    if (!files || typeof files !== 'object') return;
    this.files = replace ? { ...files } : { ...this.files, ...files };
    if (this.worker) {
      try { this.worker.postMessage({ type: 'mount', files, replace }); } catch { /* worker gone */ }
    }
  }

  get mountedFiles(): SandboxFileMap {
    return { ...this.files };
  }

  private spawn(): Worker | null {
    try {
      const blob = new Blob([WORKER_SOURCE], { type: 'text/javascript' });
      const url = URL.createObjectURL(blob);
      const worker = new Worker(url);
      worker.addEventListener('error', () => URL.revokeObjectURL(url));
      return worker;
    } catch {
      return null;
    }
  }

  private runOnce(payload: Omit<WorkerPayload, 'id'>, timeoutMs: number): Promise<SandboxResult> {
    const started = Date.now();
    if (!this.worker) this.worker = this.spawn();
    const worker = this.worker;
    if (!worker) {
      return Promise.resolve({ status: 'unavailable', stdout: '', error: 'Web Workers are unavailable in this browser.', durationMs: 0 });
    }
    const id = ++this.seq;
    return new Promise((resolve) => {
      let settled = false;
      const finish = (result: SandboxResult) => {
        if (settled) return;
        settled = true;
        this.active.delete(id);
        worker.removeEventListener('message', onMessage);
        window.clearTimeout(timer);
        resolve(result);
      };
      this.active.set(id, finish);
      const onMessage = (event: MessageEvent) => {
        const data = event.data || {};
        if (data.id !== id) return;
        finish({
          status: data.status === 'error' ? 'error' : 'completed',
          stdout: String(data.stdout || ''),
          error: data.error ? String(data.error) : undefined,
          durationMs: Date.now() - started,
          table: data.table && typeof data.table === 'object'
            ? {
              columns: Array.isArray(data.table.columns) ? data.table.columns.map(String) : [],
              rows: Array.isArray(data.table.rows) ? data.table.rows : [],
              rowCount: Number(data.table.rowCount) || 0,
            }
            : undefined,
          tests: Array.isArray(data.tests) ? data.tests.map((entry: any, index: number) => ({
            id: String(entry?.id || `test-${index + 1}`),
            name: String(entry?.name || `test ${index + 1}`),
            passed: Boolean(entry?.passed),
            error: entry?.error ? String(entry.error) : undefined,
            durationMs: Number(entry?.durationMs) || 0,
          })) : undefined,
        });
      };
      const timer = window.setTimeout(() => {
        // Kill and recreate: a wedged snippet must not poison later runs.
        try { worker.terminate(); } catch { /* already gone */ }
        if (this.worker === worker) this.worker = null;
        finish({ status: 'timeout', stdout: '', error: `Timed out after ${Math.round(timeoutMs / 1000)}s — the lab killed it.`, durationMs: Date.now() - started });
      }, timeoutMs);
      worker.addEventListener('message', onMessage);
      worker.postMessage({ ...payload, id, type: 'run', files: this.files });
    });
  }

  /** Serialize runs: one snippet at a time, WASM loads once per worker. */
  run(payload: Omit<WorkerPayload, 'id'>, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<SandboxResult> {
    const generation = this.generation;
    const task = this.queue.then(() => (
      generation !== this.generation
        ? { status: 'unavailable' as const, stdout: '', error: 'Execution terminated.', durationMs: 0 }
        : this.runOnce(payload, timeoutMs)
    ));
    this.queue = task.catch(() => undefined);
    return task;
  }

  /** Tear down the worker and settle any in-flight run. */
  reset(): void {
    this.generation += 1;
    try { this.worker?.terminate(); } catch { /* already gone */ }
    this.worker = null;
    this.files = {};
    for (const finish of [...this.active.values()]) {
      finish({ status: 'unavailable', stdout: '', error: 'Execution terminated.', durationMs: 0 });
    }
    this.active.clear();
    this.queue = Promise.resolve();
  }
}

const sandbox = new Sandbox();

export function normalizeSandboxLanguage(language: string): SandboxLanguage | null {
  const lang = String(language || '').toLowerCase().trim();
  // Only languages the worker executes as-is: TypeScript/JSX would need a
  // transpiler, so they are not advertised as runnable.
  if (lang === 'js' || lang === 'javascript') return 'javascript';
  if (lang === 'py' || lang === 'python' || lang === 'python3') return 'python';
  if (lang === 'sql' || lang === 'sqlite' || lang === 'sqlite3') return 'sql';
  return null;
}

export function runCode(
  language: string,
  code: string,
  stdin = '',
  timeoutMs?: number,
  files?: SandboxFileMap,
  options: { replaceFiles?: boolean } = {},
): Promise<SandboxResult> {
  const lang = normalizeSandboxLanguage(language);
  if (!lang) {
    return Promise.resolve({ status: 'unavailable', stdout: '', error: `The lab runs JavaScript, Python and SQL only (not ${language}).`, durationMs: 0 });
  }
  if (files) sandbox.mountFiles(files, Boolean(options.replaceFiles));
  return sandbox.run({ language: lang, code, stdin, files: sandbox.mountedFiles, replaceFiles: options.replaceFiles }, timeoutMs);
}

/** Typed assertion runner for JS/Python/SQL: always resolves to TestResult[]. */
export function runTests(
  language: string,
  code: string,
  testCode: string,
  opts: { files?: SandboxFileMap; timeoutMs?: number; replaceFiles?: boolean } = {},
): Promise<SandboxResult> {
  const lang = normalizeSandboxLanguage(language);
  if (!lang) {
    return Promise.resolve({ status: 'unavailable', stdout: '', error: `Tests run for JavaScript, Python and SQL only (not ${language}).`, durationMs: 0 });
  }
  if (opts.files) sandbox.mountFiles(opts.files, Boolean(opts.replaceFiles));
  return sandbox.run({ language: lang, code, testCode, stdin: '', files: sandbox.mountedFiles, mode: 'tests', replaceFiles: opts.replaceFiles }, opts.timeoutMs ?? DEFAULT_TIMEOUT_MS);
}

/** Stage files in the shared VFS for the next run (mount message). */
export function mountSandboxFiles(files: SandboxFileMap, replace = false): void {
  sandbox.mountFiles(files, replace);
}

/** Terminate the singleton worker; the next run boots a fresh one. */
export function resetSandbox(): void {
  sandbox.reset();
}

export function isRunnableLanguage(language?: string): boolean {
  return normalizeSandboxLanguage(String(language || '')) !== null;
}
