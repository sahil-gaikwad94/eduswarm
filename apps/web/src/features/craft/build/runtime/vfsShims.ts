/**
 * Virtual modules for the Build Studio browser runtime (Phase 2).
 *
 * `eduswarm/sqlite`, `eduswarm/http` and `eduswarm/redis` are in-memory,
 * dependency-free implementations the project templates import. They are
 * injected by the VFS bundler's plugin (source strings below) and register
 * dump hooks on `globalThis.__eduswarm` so the adaptive Inspector can show
 * live DB tables / routes / keys after a run. The SQL surface is the small,
 * honest subset the templates use: CREATE/INSERT/UPDATE/DELETE plus
 * SELECT with WHERE/ORDER/LIMIT/GROUP BY aggregates.
 */

export const SQLITE_SHIM_SOURCE = `
function __splitStatements(sql) {
  var out = []; var cur = ''; var inStr = false;
  for (var i = 0; i < sql.length; i += 1) {
    var ch = sql[i];
    if (ch === "'") inStr = !inStr;
    if (ch === ';' && !inStr) { if (cur.trim()) out.push(cur.trim()); cur = ''; }
    else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
function __literal(token, params, state) {
  token = String(token).trim();
  if (token === '?') { var v = params[state.i]; state.i += 1; return v === undefined ? null : v; }
  if (/^'.*'$/.test(token)) return token.slice(1, -1).replace(/''/g, "'");
  if (/^-?\\d+(\\.\\d+)?$/.test(token)) return Number(token);
  if (/^NULL$/i.test(token)) return null;
  return token;
}
function __splitTopLevel(text, sep) {
  var out = []; var cur = ''; var depth = 0; var inStr = false;
  for (var i = 0; i < text.length; i += 1) {
    var ch = text[i];
    if (ch === "'") inStr = !inStr;
    if (!inStr && ch === '(') depth += 1;
    if (!inStr && ch === ')') depth -= 1;
    if (!inStr && depth === 0 && text.slice(i, i + sep.length).toUpperCase() === sep.toUpperCase() && (sep !== ',' || true)) {
      if (sep === ',') { out.push(cur.trim()); cur = ''; continue; }
      var beforeOk = i === 0 || /\\s/.test(text[i - 1]);
      var afterCh = text[i + sep.length] || ' ';
      var afterOk = /[\\s(]/.test(afterCh);
      if (beforeOk && afterOk) { if (cur.trim()) out.push(cur.trim()); cur = ''; i += sep.length - 1; continue; }
    }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
function __wherePass(row, whereClause, params, state) {
  if (!whereClause) return true;
  var conds = __splitTopLevel(whereClause, ' AND ');
  for (var i = 0; i < conds.length; i += 1) {
    var m = conds[i].match(/^([A-Za-z_][A-Za-z0-9_]*)\\s*=\\s*(.+)$/);
    if (!m) throw new Error('unsupported WHERE: ' + conds[i]);
    var want = __literal(m[2], params, state);
    if (row[m[1]] !== want) return false;
  }
  return true;
}
export function createDb() {
  var tables = new Map();
  function getTable(name) {
    var t = tables.get(name);
    if (!t) throw new Error('no such table: ' + name);
    return t;
  }
  function execStatement(sql, params) {
    var state = { i: 0 };
    var create = sql.match(/^CREATE TABLE (IF NOT EXISTS )?([A-Za-z_][A-Za-z0-9_]*)\\s*\\((.*)\\)$/is);
    if (create) {
      var cols = __splitTopLevel(create[3], ',').map(function (def) {
        var parts = def.trim().split(/\\s+/);
        return { name: parts[0], type: (parts[1] || 'TEXT').toUpperCase(), primary: /PRIMARY KEY/i.test(def) };
      });
      tables.set(create[2], { columns: cols, rows: [] });
      return [];
    }
    var insert = sql.match(/^INSERT INTO ([A-Za-z_][\\w]*)\\s*(?:\\(([^)]*)\\))? VALUES\\s*\\((.*)\\)$/is);
    if (insert) {
      var table = getTable(insert[1]);
      var colNames = insert[2] ? insert[2].split(',').map(function (s) { return s.trim(); }) : table.columns.map(function (c) { return c.name; });
      var values = __splitTopLevel(insert[3], ',').map(function (tok) { return __literal(tok, params, state); });
      var row = {};
      table.columns.forEach(function (c) { row[c.name] = null; });
      colNames.forEach(function (name, idx) { row[name] = values[idx] === undefined ? null : values[idx]; });
      table.rows.push(row);
      return [];
    }
    var update = sql.match(/^UPDATE ([A-Za-z_][\\w]*) SET (.+?)(?: WHERE (.+))?$/is);
    if (update) {
      var ut = getTable(update[1]);
      var sets = __splitTopLevel(update[2], ',').map(function (part) {
        var m = part.match(/^([A-Za-z_][\\w]*)\\s*=\\s*(.+)$/);
        return { col: m[1], value: __literal(m[2], params, state) };
      });
      ut.rows.forEach(function (row) {
        if (__wherePass(row, update[3], params, state)) sets.forEach(function (s) { row[s.col] = s.value; });
      });
      return [];
    }
    var del = sql.match(/^DELETE FROM ([A-Za-z_][\\w]*)(?: WHERE (.+))?$/is);
    if (del) {
      var dt = getTable(del[1]);
      dt.rows = dt.rows.filter(function (row) { return !__wherePass(row, del[2], params, state); });
      return [];
    }
    if (/^SELECT\\b/i.test(sql)) return runSelect(sql, params);
    throw new Error('unsupported SQL: ' + sql.slice(0, 80));
  }
  function runSelect(sql, params) {
    var state = { i: 0 };
    if (/FROM\\s+sqlite_master\\b/i.test(sql)) {
      var wanted = /type\\s*=\\s*'table'/i.test(sql) ? 'table' : null;
      var names = [];
      tables.forEach(function (_t, name) { names.push({ name: name, type: 'table' }); });
      return wanted ? names : names;
    }
    var m = sql.match(/^SELECT\\s+(.+?)\\s+FROM\\s+([A-Za-z_][\\w]*)(?:\\s+WHERE\\s+(.+?))?(?:\\s+GROUP\\s+BY\\s+([A-Za-z_][\\w]*))?(?:\\s+ORDER\\s+BY\\s+([A-Za-z_][\\w]*)(\\s+(ASC|DESC))?)?(?:\\s+LIMIT\\s+(\\d+))?$/is);
    if (!m) throw new Error('unsupported SELECT: ' + sql.slice(0, 100));
    var table = getTable(m[2]);
    var rows = table.rows.filter(function (row) { return __wherePass(row, m[3], params, state); });
    var selectList = m[1].trim();
    var out;
    var countMatch = selectList.match(/^COUNT\\(\\*\\)(?:\\s+AS\\s+([A-Za-z_][\\w]*))?$/i);
    var sumMatch = selectList.match(/^(.+),\\s*SUM\\((\\w+)\\)(?:\\s+AS\\s+([A-Za-z_][\\w]*))?$/i) || selectList.match(/^SUM\\((\\w+)\\)(?:\\s+AS\\s+([A-Za-z_][\\w]*))?$/i);
    if (countMatch) {
      out = [{ [countMatch[1] || 'COUNT(*)']: rows.length }];
    } else if (sumMatch && m[4]) {
      var hasGroupCol = selectList.indexOf(',') > 0;
      var groupCol = hasGroupCol ? selectList.split(',')[0].trim() : m[4];
      var sumCol = hasGroupCol ? sumMatch[2] : sumMatch[1];
      var alias = hasGroupCol ? (sumMatch[3] || ('SUM(' + sumCol + ')')) : (sumMatch[2] || ('SUM(' + sumCol + ')'));
      var groups = new Map();
      rows.forEach(function (row) {
        var key = String(row[groupCol]);
        if (!groups.has(key)) groups.set(key, { [groupCol]: row[groupCol], [alias]: 0 });
        groups.get(key)[alias] += Number(row[sumCol] || 0);
      });
      out = Array.from(groups.values());
    } else if (selectList === '*') {
      out = rows.map(function (r) { return Object.assign({}, r); });
    } else {
      var cols = selectList.split(',').map(function (part) {
        var bits = part.trim().split(/\\s+AS\\s+/i);
        return { name: bits[0].trim(), alias: (bits[1] || bits[0]).trim() };
      });
      out = rows.map(function (r) {
        var o = {};
        cols.forEach(function (c) { o[c.alias] = r[c.name]; });
        return o;
      });
    }
    if (m[5]) {
      var col = m[5]; var desc = /DESC/i.test(m[6] || '');
      out.sort(function (a, b) {
        var av = a[col]; var bv = b[col];
        if (av === bv) return 0;
        var cmp = av < bv ? -1 : 1;
        return desc ? -cmp : cmp;
      });
    }
    if (m[8]) out = out.slice(0, Number(m[8]));
    return out;
  }
  var db = {
    exec: function (sql) { __splitStatements(String(sql)).forEach(function (s) { execStatement(s, []); }); },
    run: function (sql, params) { __splitStatements(String(sql)).forEach(function (s) { execStatement(s, params || []); }); return { changes: 1 }; },
    query: function (sql, params) { return execStatement(String(sql).trim().replace(/;$/, ''), params || []); },
    __dump: function () {
      var out = {};
      tables.forEach(function (t, name) {
        out[name] = { columns: t.columns.map(function (c) { return c.name; }), rows: t.rows.map(function (r) { return Object.assign({}, r); }) };
      });
      return out;
    },
  };
  var g = (globalThis.__eduswarm = globalThis.__eduswarm || { dbs: [], apps: [], redises: [] });
  g.dbs.push(db);
  return db;
}
`;

export const HTTP_SHIM_SOURCE = `
export function createHttpApp() {
  var routes = []; var middlewares = [];
  function add(method, path, handler) { routes.push({ method: method, path: path, handler: handler }); return app; }
  function match(pattern, path) {
    var pSegs = pattern.split('/').filter(Boolean); var aSegs = path.split('/').filter(Boolean);
    if (pSegs.length !== aSegs.length) return null;
    var params = {};
    for (var i = 0; i < pSegs.length; i += 1) {
      if (pSegs[i].charAt(0) === ':') params[pSegs[i].slice(1)] = decodeURIComponent(aSegs[i]);
      else if (pSegs[i] !== aSegs[i]) return null;
    }
    return params;
  }
  var app = {
    routes: routes,
    get: function (path, h) { return add('GET', path, h); },
    post: function (path, h) { return add('POST', path, h); },
    put: function (path, h) { return add('PUT', path, h); },
    patch: function (path, h) { return add('PATCH', path, h); },
    delete: function (path, h) { return add('DELETE', path, h); },
    use: function (mw) { middlewares.push(mw); return app; },
    handle: function (method, rawPath, body) {
      var verb = String(method || 'GET').toUpperCase();
      var qIndex = String(rawPath || '/').indexOf('?');
      var path = qIndex >= 0 ? String(rawPath).slice(0, qIndex) : String(rawPath || '/');
      var query = {};
      if (qIndex >= 0) { new URLSearchParams(String(rawPath).slice(qIndex + 1)).forEach(function (v, k) { query[k] = v; }); }
      var req = { method: verb, path: path, params: {}, query: query, body: body === undefined ? {} : body, headers: {} };
      for (var i = 0; i < middlewares.length; i += 1) {
        var blocked = middlewares[i](req);
        if (blocked && typeof blocked.status === 'number') return blocked;
      }
      for (var r = 0; r < routes.length; r += 1) {
        if (routes[r].method !== verb) continue;
        var params = match(routes[r].path, path);
        if (!params) continue;
        req.params = params;
        try {
          var result = routes[r].handler(req);
          if (result && typeof result.status === 'number') return { status: result.status, body: result.body === undefined ? {} : result.body };
          return { status: 200, body: result === undefined ? {} : result };
        } catch (error) {
          return { status: 500, body: { error: String((error && error.message) || error) } };
        }
      }
      return { status: 404, body: { error: 'not found' } };
    },
  };
  var g = (globalThis.__eduswarm = globalThis.__eduswarm || { dbs: [], apps: [], redises: [] });
  g.apps.push(app);
  return app;
}
export function createApp() { return createHttpApp(); }
`;

export const REDIS_SHIM_SOURCE = `
export function createRedis(options) {
  var clock = (options && options.clock) || function () { return Date.now(); };
  var store = new Map();
  function live(key) {
    var entry = store.get(key);
    if (!entry) return null;
    if (entry.expiresAt !== null && entry.expiresAt <= clock()) { store.delete(key); return null; }
    return entry;
  }
  var api = {
    get: function (key) { var e = live(key); return e ? e.value : null; },
    set: function (key, value, opts) {
      var ttl = null;
      if (opts && typeof opts.px === 'number') ttl = opts.px;
      if (opts && typeof opts.ex === 'number') ttl = opts.ex * 1000;
      store.set(key, { value: String(value), expiresAt: ttl === null ? null : clock() + ttl });
      return 'OK';
    },
    setnx: function (key, value) { if (live(key)) return 0; api.set(key, value); return 1; },
    del: function (key) { if (!live(key)) return 0; store.delete(key); return 1; },
    incr: function (key) { return api.incrby(key, 1); },
    incrby: function (key, delta) {
      var e = live(key);
      var current = e ? parseInt(e.value, 10) : 0;
      if (Number.isNaN(current)) throw new Error('value is not an integer');
      var next = current + Number(delta);
      store.set(key, { value: String(next), expiresAt: e ? e.expiresAt : null });
      return next;
    },
    expire: function (key, seconds) { var e = live(key); if (!e) return 0; e.expiresAt = clock() + Number(seconds) * 1000; return 1; },
    ttl: function (key) { var e = live(key); if (!e) return -2; if (e.expiresAt === null) return -1; return Math.round((e.expiresAt - clock()) / 1000); },
    keys: function () { var out = []; store.forEach(function (_v, k) { if (live(k)) out.push(k); }); return out; },
    __dump: function () {
      var out = {};
      store.forEach(function (e, k) { var l = live(k); if (l) out[k] = l.value; });
      return out;
    },
  };
  var g = (globalThis.__eduswarm = globalThis.__eduswarm || { dbs: [], apps: [], redises: [] });
  g.redises.push(api);
  return api;
}
`;

export function shimSourceFor(specifier: string): string | null {
  if (specifier === 'eduswarm/sqlite') return SQLITE_SHIM_SOURCE;
  if (specifier === 'eduswarm/http') return HTTP_SHIM_SOURCE;
  if (specifier === 'eduswarm/redis') return REDIS_SHIM_SOURCE;
  return null;
}

/** Appended after a bundled entry so the runner can read inspector state. */
export const STATE_DUMP_SNIPPET = `
;(function () {
  try {
    var g = globalThis.__eduswarm || { dbs: [], apps: [], redises: [] };
    var tables = {};
    (g.dbs || []).forEach(function (db) { Object.assign(tables, db.__dump ? db.__dump() : {}); });
    var routes = [];
    (g.apps || []).forEach(function (app) { (app.routes || []).forEach(function (r) { routes.push(r.method + ' ' + r.path); }); });
    var entries = {};
    (g.redises || []).forEach(function (r) { Object.assign(entries, r.__dump ? r.__dump() : {}); });
    console.log('__EDUSWARM_STATE__' + JSON.stringify({ sqlite: { tables: tables }, http: { routes: routes }, redis: { entries: entries } }));
  } catch (e) { /* inspector is best-effort */ }
})();
`;

export const PYTHON_STATE_DUMP_SNIPPET = `
try:
    import json as _eduswarm_json
    print("__EDUSWARM_STATE__" + _eduswarm_json.dumps(globals().get("__eduswarm_state", {})))
except Exception:
    pass
`;
