/**
 * In-worker test harness source for Craft Build (Part 3).
 *
 * These strings are evaluated ONLY inside the Web Worker (Blob worker in
 * `lib/sandbox.ts`). The page thread never evals learner code. Each runtime
 * shares the same `test` / `assert` contract:
 *   - JS/TS: `test(name, fn)` with sync or async fns + assert/assertEqual/
 *     expect/assertThrows/assertRejects; focus code and tests share one scope.
 *   - Python: discover `test_*` functions after exec'ing focus code in an
 *     isolated namespace; bare `assert` + `assert_raises(fn, Exc)`.
 *   - SQL: JS tests calling `await sql(query)` and `await exec(sqlText)` after
 *     the focus SQL script runs; same JS harness assertions.
 */

export type ProjectTestRuntime = 'webworker_js' | 'pyodide' | 'sqljs';

export type ProjectTestResult = {
  passed: boolean;
  name: string;
  error?: string;
  durationMs?: number;
};

export type ProjectTestsPayload = {
  runtime: ProjectTestRuntime | string;
  focusFile: string;
  focusCode: string;
  testCode: string;
  chaosCode?: string;
  starterFiles?: Array<{ path: string; content: string }>;
};

export type ProjectTestsOutcome = {
  status: 'completed' | 'error' | 'timeout' | 'unavailable';
  results: ProjectTestResult[];
  stdout: string;
  error?: string;
  durationMs: number;
};

/** Budgets from the blueprint: 90s boot allowance, then per-runtime watchdogs. */
export const WORKER_BOOT_BUDGET_MS = 90_000;
export const JS_RUN_BUDGET_MS = 35_000;
export const PYTHON_RUN_BUDGET_MS = 60_000;
export const SQL_RUN_BUDGET_MS = 45_000;

/** Shared JS assertion harness evaluated inside the worker. */
export const JS_HARNESS_PRELUDE = `
const __craftTests = [];
function __craftFormat(value) {
  if (typeof value === 'string') return value;
  try { return JSON.stringify(value); } catch (error) { return String(value); }
}
function test(name, fn) {
  if (typeof fn !== 'function') throw new Error('test(name, fn) needs a function');
  __craftTests.push({ name: String(name || ('test ' + (__craftTests.length + 1))), fn: fn });
}
function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
  return true;
}
function __craftEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b) return false;
  if (a === null || b === null || typeof a !== 'object') return false;
  try { return JSON.stringify(a) === JSON.stringify(b); } catch (error) { return false; }
}
function assertEqual(actual, expected, message) {
  if (!__craftEqual(actual, expected)) {
    throw new Error(message || ('Expected ' + __craftFormat(expected) + ' but received ' + __craftFormat(actual)));
  }
  return true;
}
function assertThrows(fn, expected) {
  var threw = false;
  var caught = null;
  try { fn(); } catch (error) { threw = true; caught = error; }
  if (!threw) throw new Error('Expected the function to throw');
  if (typeof expected === 'string') {
    var text = caught && caught.message ? String(caught.message) : String(caught);
    if (text.indexOf(expected) < 0) throw new Error('Error did not include "' + expected + '": ' + text);
  }
  return caught;
}
async function assertRejects(fn) {
  var rejected = false;
  var caught = null;
  try { await fn(); } catch (error) { rejected = true; caught = error; }
  if (!rejected) throw new Error('Expected the promise to reject');
  return caught;
}
function expect(actual) {
  return {
    toBe: function (expected) {
      if (!Object.is(actual, expected)) throw new Error('Expected ' + __craftFormat(expected) + ' but received ' + __craftFormat(actual));
    },
    toEqual: function (expected) { assertEqual(actual, expected); },
    toContain: function (part) {
      var ok = Array.isArray(actual) ? actual.indexOf(part) >= 0 : String(actual).indexOf(String(part)) >= 0;
      if (!ok) throw new Error('Expected ' + __craftFormat(actual) + ' to contain ' + __craftFormat(part));
    },
    toBeTruthy: function () { assert(Boolean(actual), 'Expected a truthy value'); },
    toBeFalsy: function () { assert(!actual, 'Expected a falsy value'); },
    toThrow: function (expected) { return assertThrows(actual, expected); }
  };
}
async function __craftRunAll() {
  var results = [];
  for (var i = 0; i < __craftTests.length; i += 1) {
    var entry = __craftTests[i];
    var started = Date.now();
    try {
      await entry.fn();
      results.push({ passed: true, name: entry.name, durationMs: Date.now() - started });
    } catch (error) {
      var message = error && error.message ? String(error.message) : String(error);
      results.push({ passed: false, name: entry.name, error: message.slice(0, 800), durationMs: Date.now() - started });
    }
  }
  if (!results.length) {
    results.push({ passed: false, name: 'no tests found', error: 'No test(name, fn) calls were registered.', durationMs: 0 });
  }
  return results;
}
`;

/** Python preamble + discovery runner (executed in an isolated Pyodide namespace). */
export const PY_HARNESS_PRELUDE = `
def assert_raises(fn, expected):
    try:
        fn()
    except expected:
        return
    raise AssertionError("Expected " + getattr(expected, "__name__", str(expected)) + " to be raised")
`;

export const PY_HARNESS_DISCOVERY = `
import json as __craft_json

def __craft_run_all():
    results = []
    names = []
    for name in list(globals().keys()):
        if name.startswith("test_") and callable(globals()[name]):
            names.append(name)
    names.sort(key=lambda item: (1 if item.startswith("test_chaos") else 0, item))
    for name in names:
        fn = globals()[name]
        try:
            fn()
            results.append({"passed": True, "name": name})
        except BaseException as exc:
            message = type(exc).__name__ + ": " + str(exc)
            results.append({"passed": False, "name": name, "error": message[:800]})
    if not results:
        results.append({"passed": False, "name": "no tests found", "error": "No test_* functions were defined."})
    return results

__craft_results_json = __craft_json.dumps(__craft_run_all())
`;
