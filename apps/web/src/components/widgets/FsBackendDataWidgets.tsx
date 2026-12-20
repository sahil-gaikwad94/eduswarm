import { useState } from 'react';
import { ArrowRight, Database, KeyRound, Lock, ShieldCheck, Zap } from 'lucide-react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Pill, Seg, StatusLine, WidgetShell } from './shared';

/* ================================================================ 11. Node Middleware & Streams */

type PipePreset = 'onion' | 'streams' | 'api';

const MIDDLEWARE_STAGES = [
  { id: 'cors', label: '1. CORS & Security' },
  { id: 'rate', label: '2. Rate Limiter' },
  { id: 'auth', label: '3. Auth Verify' },
  { id: 'zod', label: '4. Zod Validate' },
  { id: 'handler', label: '5. Route Handler' },
  { id: 'err', label: '6. Error Middleware (4 args)' },
];

export function MiddlewarePipeLab({ spec }: { spec: WidgetSpec }) {
  const initial: PipePreset = spec.preset === 'streams' || spec.preset === 'api' ? spec.preset : 'onion';
  const [mode, setMode] = useState<PipePreset>(initial);
  const [failAt, setFailAt] = useState<'none' | 'rate' | 'auth' | 'zod'>('none');
  const [backpressure, setBackpressure] = useState(true);
  const [dataloader, setDataloader] = useState(true);

  const shortCircuitIdx = failAt === 'none' ? 5 : MIDDLEWARE_STAGES.findIndex((s) => s.id === failAt);

  return (
    <WidgetShell
      tag="Node.js Backend"
      title={mode === 'onion' ? 'Trace Express/Fastify middleware short-circuiting' : mode === 'streams' ? 'Why Node.js streams need backpressure (pipeline)' : 'REST N+1 vs GraphQL DataLoader batching'}
      subtitle="Inject a failure at any layer or toggle backpressure to see how production Node.js servers stay upright under load."
      onReset={() => { setMode(initial); setFailAt('none'); setBackpressure(true); setDataloader(true); }}
    >
      <Seg
        label="Node backend mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'onion', label: 'Middleware Pipeline' },
          { value: 'streams', label: 'Stream Backpressure' },
          { value: 'api', label: 'REST / GraphQL' },
        ]}
      />

      {mode === 'onion' && (
        <>
          <div className="lw-chip-row">
            {([
              ['none', 'Happy path (200)'],
              ['rate', 'Exceed rate limit (429)'],
              ['auth', 'Invalid token (401)'],
              ['zod', 'Bad payload (400)'],
            ] as const).map(([id, label]) => (
              <button key={id} type="button" className={cx('lw-chip', failAt === id && 'active')} onClick={() => setFailAt(id)}>
                {label}
              </button>
            ))}
          </div>
          <div className="lw-fs-pipe-steps">
            {MIDDLEWARE_STAGES.map((st, idx) => {
              const isFail = failAt !== 'none' && idx === shortCircuitIdx;
              const isSkipped = failAt !== 'none' && idx > shortCircuitIdx && idx < 5;
              const isErrHandler = idx === 5 && failAt !== 'none';
              return (
                <Pill key={st.id} tone={isFail ? 'bad' : isErrHandler ? 'warm' : isSkipped ? 'neutral' : 'good'}>
                  {st.label}{isSkipped ? ' (skipped)' : ''}
                </Pill>
              );
            })}
          </div>
          <StatusLine tone={failAt === 'none' ? 'good' : 'warm'}>
            {failAt === 'none'
              ? 'Request passes every guard, runs the route handler, and returns 200 without invoking error middleware.'
              : `Short-circuited at ${MIDDLEWARE_STAGES[shortCircuitIdx].label}: calling next(err) skips all downstream route handlers and jumps straight to the 4-argument (err, req, res, next) error handler.`}
          </StatusLine>
        </>
      )}

      {mode === 'streams' && (
        <>
          <div className="lw-chip-row">
            <button type="button" className={cx('lw-chip', backpressure && 'active')} onClick={() => setBackpressure(true)}>stream.pipeline() (Backpressure ON)</button>
            <button type="button" className={cx('lw-chip', !backpressure && 'active')} onClick={() => setBackpressure(false)}>Naive on(&apos;data&apos;) → res.write() (OFF)</button>
          </div>
          <div className="lw-fs-kv-row">
            <div className="lw-fs-stat"><small>Source speed</small><strong>400 MB/s disk</strong></div>
            <div className="lw-fs-stat"><small>Slow client socket</small><strong>5 MB/s 3G</strong></div>
            <div className="lw-fs-stat"><small>Node Heap RAM</small><strong>{backpressure ? '64 KB (flat)' : '1.8 GB → OOM Crash!'}</strong></div>
          </div>
          <StatusLine tone={backpressure ? 'good' : 'bad'}>
            {backpressure
              ? 'When writable.write() returns false (highWaterMark full), pipeline() pauses the readable stream until the drain event fires.'
              : 'Ignoring write() return value buffers 395 MB/s inside Node RAM until V8 hits heap limit and kills the whole process.'}
          </StatusLine>
        </>
      )}

      {mode === 'api' && (
        <>
          <div className="lw-chip-row">
            <button type="button" className={cx('lw-chip', dataloader && 'active')} onClick={() => setDataloader(true)}>DataLoader batching ON</button>
            <button type="button" className={cx('lw-chip', !dataloader && 'active')} onClick={() => setDataloader(false)}>Naive resolver per row</button>
          </div>
          <div className="lw-fs-terminal">
            {dataloader
              ? '2 SQL queries total: SELECT * FROM posts LIMIT 50; → SELECT * FROM users WHERE id = ANY($1);'
              : '51 SQL queries (N+1)! 1 query for 50 posts + 50 separate SELECT * FROM users WHERE id = $1.'}
          </div>
          <StatusLine tone={dataloader ? 'good' : 'bad'}>
            DataLoader collects all IDs requested within a single event-loop tick and dispatches one batched query per resource type.
          </StatusLine>
        </>
      )}
    </WidgetShell>
  );
}

/* ================================================================ 12. Auth, OAuth PKCE & Webhooks */

type AuthPreset = 'session' | 'pkce' | 'webhooks' | 'security';

export function AuthFlowLab({ spec }: { spec: WidgetSpec }) {
  const initial: AuthPreset =
    spec.preset === 'pkce' || spec.preset === 'webhooks' || spec.preset === 'security' ? spec.preset : 'session';
  const [mode, setMode] = useState<AuthPreset>(initial);
  const [authType, setAuthType] = useState<'session' | 'jwt'>('session');
  const [attackerHasVerifier, setAttackerHasVerifier] = useState(false);
  const [idemRetry, setIdemRetry] = useState(false);

  return (
    <WidgetShell
      tag="Auth & API Security"
      title={
        mode === 'session' ? 'Revoke a compromised login: Stateful Session vs Stateless JWT'
          : mode === 'pkce' ? 'Why OAuth 2.0 PKCE stops stolen authorization codes'
            : mode === 'webhooks' ? 'Idempotency keys, HMAC signatures & retry safety'
              : 'Defense in depth: SSRF, SQLi & signed uploads'
      }
      subtitle="See why modern production systems combine short-lived tokens, PKCE, HMAC verification, and idempotency keys."
      onReset={() => { setMode(initial); setAuthType('session'); setAttackerHasVerifier(false); setIdemRetry(false); }}
    >
      <Seg
        label="Auth and security mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'session', label: 'Session vs JWT' },
          { value: 'pkce', label: 'OAuth PKCE' },
          { value: 'webhooks', label: 'Webhooks & Idem' },
          { value: 'security', label: 'API Guards' },
        ]}
      />

      {mode === 'session' && (
        <>
          <div className="lw-chip-row">
            <button type="button" className={cx('lw-chip', authType === 'session' && 'active')} onClick={() => setAuthType('session')}><Lock size={12} /> HttpOnly Session Cookie (Redis)</button>
            <button type="button" className={cx('lw-chip', authType === 'jwt' && 'active')} onClick={() => setAuthType('jwt')}><KeyRound size={12} /> Stateless JWT (24h expiry)</button>
          </div>
          <StatusLine tone={authType === 'session' ? 'good' : 'warm'}>
            {authType === 'session'
              ? 'User clicks "Log out all devices" → DEL session:abc in Redis → stolen cookie is dead in 1 ms.'
              : 'Stateless JWT stays valid until exp! That is why production JWT architectures keep access tokens tiny (5–15 min) paired with revocable rotating refresh tokens.'}
          </StatusLine>
        </>
      )}

      {mode === 'pkce' && (
        <>
          <div className="lw-action-row">
            <button type="button" className={cx('lw-chip', !attackerHasVerifier && 'active')} onClick={() => setAttackerHasVerifier(false)}>Attacker steals ?code=xyz from redirect URL</button>
            <button type="button" className={cx('lw-chip', attackerHasVerifier && 'active')} onClick={() => setAttackerHasVerifier(true)}>Legitimate app sends code + code_verifier</button>
          </div>
          <StatusLine tone={attackerHasVerifier ? 'good' : 'bad'}>
            {attackerHasVerifier
              ? 'Auth server hashes SHA-256(code_verifier) === stored code_challenge → issues tokens safely!'
              : 'REJECTED (400 invalid_grant)! The attacker intercepted the authorization code, but never saw the secret code_verifier kept in client memory.'}
          </StatusLine>
        </>
      )}

      {mode === 'webhooks' && (
        <>
          <div className="lw-action-row">
            <button type="button" className="lw-btn lw-btn-primary" onClick={() => setIdemRetry((v) => !v)}>
              <Zap size={13} /> {idemRetry ? 'Simulate 1st Payment Attempt' : 'Network dropped → Retry with SAME Idempotency-Key'}
            </button>
          </div>
          <div className="lw-fs-terminal">
            <div>POST /v1/charges · Idempotency-Key: ord_9841 · X-Signature: hmac_sha256(ts + body)</div>
            <div>{idemRetry ? '✓ Duplicate key hit in Postgres UNIQUE index → replayed stored 200 receipt (NO double charge!)' : '✓ New key locked → charged ₹999 once → saved receipt in idempotency_keys table.'}</div>
          </div>
          <StatusLine tone="good">Always verify HMAC with <code>crypto.timingSafeEqual</code> on the raw request bytes, check timestamp skew (&lt; 5 min), and deduplicate by event/idempotency ID.</StatusLine>
        </>
      )}

      {mode === 'security' && (
        <div className="lw-fs-kv-row">
          <Pill tone="good"><ShieldCheck size={12} /> Parameterized SQL ($1)</Pill>
          <Pill tone="good"><ShieldCheck size={12} /> SSRF: block 169.254.169.254 &amp; RFC1918</Pill>
          <Pill tone="good"><ShieldCheck size={12} /> Direct-to-S3 Presigned PUT URLs</Pill>
          <StatusLine tone="info">Never proxy 500 MB file uploads through your API memory — mint a short-lived presigned S3 URL with content-length and MIME constraints.</StatusLine>
        </div>
      )}
    </WidgetShell>
  );
}

/* ================================================================ 13. SQL EXPLAIN, Indexes & N+1 */

type SqlPreset = 'explain' | 'joins' | 'nplus1';

export function SqlExplainLab({ spec }: { spec: WidgetSpec }) {
  const initial: SqlPreset = spec.preset === 'joins' || spec.preset === 'nplus1' ? spec.preset : 'explain';
  const [mode, setMode] = useState<SqlPreset>(initial);
  const [indexKind, setIndexKind] = useState<'none' | 'composite' | 'covering'>('composite');
  const [joinKind, setJoinKind] = useState<'inner' | 'left' | 'anti'>('left');

  const plan = {
    none: { op: 'Seq Scan on orders', rows: '2,000,000 rows scanned', time: '412.6 ms', tone: 'bad' as const, note: 'No usable index: Postgres reads every 8 KB heap page sequentially.' },
    composite: { op: 'Index Scan using idx_orders_tenant_created', rows: '42 index entries → 42 heap fetches', time: '0.84 ms', tone: 'good' as const, note: 'Equality column (tenant_id) FIRST, range/sort column (created_at DESC) SECOND — the leftmost-prefix rule!' },
    covering: { op: 'Index Only Scan using idx_orders_cov INCLUDE (total)', rows: '42 index entries → 0 heap fetches', time: '0.21 ms', tone: 'good' as const, note: 'All selected columns live in the B-Tree leaf + visibility map is clean → zero random heap I/O.' },
  }[indexKind];

  return (
    <WidgetShell
      tag="SQL & PostgreSQL"
      title={mode === 'explain' ? 'PostgreSQL Query Planner: Seq Scan vs Index Scan vs Index Only Scan' : mode === 'joins' ? 'Compare INNER, LEFT, and LEFT ANTI-JOIN results' : 'Spot and eliminate the ORM N+1 query trap'}
      subtitle="Reading EXPLAIN (ANALYZE, BUFFERS) turns slow database mysteries into 10-second mechanical fixes."
      onReset={() => { setMode(initial); setIndexKind('composite'); setJoinKind('left'); }}
    >
      <Seg
        label="SQL lab mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'explain', label: 'EXPLAIN & B-Tree' },
          { value: 'joins', label: 'Joins & Windows' },
          { value: 'nplus1', label: 'ORM N+1' },
        ]}
      />

      {mode === 'explain' && (
        <>
          <div className="lw-fs-cmd"><Database size={13} /> <code>SELECT id, total FROM orders WHERE tenant_id = 7 ORDER BY created_at DESC LIMIT 20;</code></div>
          <div className="lw-chip-row">
            <button type="button" className={cx('lw-chip', indexKind === 'none' && 'active')} onClick={() => setIndexKind('none')}>No Index</button>
            <button type="button" className={cx('lw-chip', indexKind === 'composite' && 'active')} onClick={() => setIndexKind('composite')}>INDEX (tenant_id, created_at DESC)</button>
            <button type="button" className={cx('lw-chip', indexKind === 'covering' && 'active')} onClick={() => setIndexKind('covering')}>+ INCLUDE (total)</button>
          </div>
          <div className="lw-fs-kv-row">
            <div className="lw-fs-stat"><small>Plan Node</small><strong>{plan.op}</strong></div>
            <div className="lw-fs-stat"><small>Work Done</small><strong>{plan.rows}</strong></div>
            <div className="lw-fs-stat"><small>Execution Time</small><strong>{plan.time}</strong></div>
          </div>
          <StatusLine tone={plan.tone}>{plan.note}</StatusLine>
        </>
      )}

      {mode === 'joins' && (
        <>
          <div className="lw-chip-row">
            <button type="button" className={cx('lw-chip', joinKind === 'inner' && 'active')} onClick={() => setJoinKind('inner')}>INNER JOIN</button>
            <button type="button" className={cx('lw-chip', joinKind === 'left' && 'active')} onClick={() => setJoinKind('left')}>LEFT JOIN</button>
            <button type="button" className={cx('lw-chip', joinKind === 'anti' && 'active')} onClick={() => setJoinKind('anti')}>LEFT JOIN ... WHERE o.id IS NULL (Anti-Join)</button>
          </div>
          <StatusLine tone="info">
            {joinKind === 'inner' && 'Returns only users who have at least one order. Users with zero orders disappear.'}
            {joinKind === 'left' && 'Keeps ALL users; users with zero orders appear with NULL order columns. Put right-table filters in ON, not WHERE, or you silently convert it back to INNER JOIN!'}
            {joinKind === 'anti' && 'Finds all users who have NEVER placed an order — safer than NOT IN (subquery), which silently returns 0 rows if any subquery value is NULL.'}
          </StatusLine>
        </>
      )}

      {mode === 'nplus1' && (
        <StatusLine tone="warm">
          <strong>Rule of thumb:</strong> Never run an <code>await db.findUnique(...)</code> inside a <code>for</code> loop or <code>Promise.all(rows.map(...))</code>. Use <code>include</code> / <code>with</code> joins or a single <code>WHERE user_id IN (...)</code> batch query.
        </StatusLine>
      )}
    </WidgetShell>
  );
}

/* ================================================================ 14. ACID Isolation, Redis Stampede & Migrations */

type TxPreset = 'isolation' | 'stampede' | 'migration' | 'mongo';

export function TxIsolationLab({ spec }: { spec: WidgetSpec }) {
  const initial: TxPreset =
    spec.preset === 'stampede' || spec.preset === 'migration' || spec.preset === 'mongo' ? spec.preset : 'isolation';
  const [mode, setMode] = useState<TxPreset>(initial);
  const [iso, setIso] = useState<'rc' | 'rr' | 'ser'>('rc');
  const [singleflight, setSingleflight] = useState(true);
  const [migStep, setMigStep] = useState(0);

  const migSteps = [
    'Phase 1 (Expand): ADD COLUMN full_name TEXT NULL (instant metadata-only lock in Postgres). Old & new app pods both work.',
    'Phase 2 (Dual-Write): App writes both name and full_name, reads COALESCE(full_name, name).',
    'Phase 3 (Backfill): Throttled batched worker updates historical rows in 1,000-row chunks so table locks and replication lag stay tiny.',
    'Phase 4 (Contract): Verify 0 nulls, add NOT NULL via NOT VALID + VALIDATE CONSTRAINT, then DROP old column in a later deploy.',
  ];

  return (
    <WidgetShell
      tag="Data & Consistency"
      title={
        mode === 'isolation' ? 'Concurrent transactions: what each ACID isolation level prevents'
          : mode === 'stampede' ? 'Cache stampede (Thundering Herd) vs Singleflight mutex'
            : mode === 'migration' ? 'Zero-downtime Expand-Contract schema migration'
              : 'MongoDB Embed vs Reference & Hybrid Vector Search'
      }
      subtitle="Data corruption happens in concurrency edge cases and careless schema deploys — simulate them safely here."
      onReset={() => { setMode(initial); setIso('rc'); setSingleflight(true); setMigStep(0); }}
    >
      <Seg
        label="Data consistency mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'isolation', label: 'ACID Isolation' },
          { value: 'stampede', label: 'Cache Stampede' },
          { value: 'migration', label: 'Zero-Downtime Mig' },
          { value: 'mongo', label: 'Doc & Vector' },
        ]}
      />

      {mode === 'isolation' && (
        <>
          <div className="lw-chip-row">
            <button type="button" className={cx('lw-chip', iso === 'rc' && 'active')} onClick={() => setIso('rc')}>Read Committed (PG Default)</button>
            <button type="button" className={cx('lw-chip', iso === 'rr' && 'active')} onClick={() => setIso('rr')}>Repeatable Read (Snapshot)</button>
            <button type="button" className={cx('lw-chip', iso === 'ser' && 'active')} onClick={() => setIso('ser')}>Serializable (SSI)</button>
          </div>
          <div className="lw-fs-kv-row">
            <Pill tone="good">Dirty Read: Blocked</Pill>
            <Pill tone={iso === 'rc' ? 'bad' : 'good'}>Non-Repeatable Read: {iso === 'rc' ? 'Possible' : 'Blocked'}</Pill>
            <Pill tone={iso === 'ser' ? 'good' : 'bad'}>Write Skew: {iso === 'ser' ? 'Blocked (retry 40001)' : 'Possible unless FOR UPDATE'}</Pill>
          </div>
          <StatusLine tone={iso === 'ser' ? 'good' : 'warm'}>
            {iso === 'rc' && 'Each statement sees the latest committed snapshot. For balance deductions, use atomic UPDATE accounts SET bal = bal - $1 WHERE id = $2 AND bal >= $1 or SELECT ... FOR UPDATE.'}
            {iso === 'rr' && 'Whole transaction sees one frozen MVCC snapshot. Concurrent updates to the same row abort with serialization error — always wrap in a retry loop!'}
            {iso === 'ser' && 'Tracks predicate read-write dependencies (SSI) to block write skew (e.g., two doctors going off-call simultaneously). App must retry SQLSTATE 40001.'}
          </StatusLine>
        </>
      )}

      {mode === 'stampede' && (
        <>
          <div className="lw-chip-row">
            <button type="button" className={cx('lw-chip', !singleflight && 'active')} onClick={() => setSingleflight(false)}>Plain Cache-Aside (hot key expires)</button>
            <button type="button" className={cx('lw-chip', singleflight && 'active')} onClick={() => setSingleflight(true)}>Singleflight Lock + TTL Jitter</button>
          </div>
          <div className="lw-fs-kv-row">
            <div className="lw-fs-stat"><small>Concurrent Requests</small><strong>500 req/s</strong></div>
            <div className="lw-fs-stat"><small>DB Queries Fired</small><strong>{singleflight ? '1 query' : '500 identical queries!'}</strong></div>
          </div>
          <StatusLine tone={singleflight ? 'good' : 'bad'}>
            {singleflight
              ? 'One leader request recomputes the value and populates Redis while 499 waiters coalesce on the shared promise/lock. Adding ±15% TTL jitter prevents synchronized expiry waves.'
              : 'When a hot key expires, all 500 concurrent requests miss Redis simultaneously and hammer Postgres, causing connection-pool exhaustion and cascading 504s.'}
          </StatusLine>
        </>
      )}

      {mode === 'migration' && (
        <>
          <div className="lw-chip-row">
            {[0, 1, 2, 3].map((i) => (
              <button key={i} type="button" className={cx('lw-chip', migStep === i && 'active')} onClick={() => setMigStep(i)}>
                Phase {i + 1}
              </button>
            ))}
          </div>
          <StatusLine tone="good">{migSteps[migStep]}</StatusLine>
        </>
      )}

      {mode === 'mongo' && (
        <StatusLine tone="info">
          <strong>Document rule:</strong> Embed bounded 1-to-few data read together (order line items, shipping address). Reference unbounded 1-to-many data (comments, audit logs) so documents never breach the 16 MB limit. For AI search, fuse BM25 keyword rank + vector cosine rank with Reciprocal Rank Fusion (RRF).
        </StatusLine>
      )}
    </WidgetShell>
  );
}
