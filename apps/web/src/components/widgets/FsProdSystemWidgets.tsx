import { useState } from 'react';
import { Activity, AlertTriangle, Box, Flame, Layers, RotateCcw, Server, ShieldAlert } from 'lucide-react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Pill, Seg, StatusLine, WidgetShell } from './shared';

/* ================================================================ 15. Docker, Rollouts & Core Web Vitals */

type DeployPreset = 'docker' | 'rollout' | 'cwv';

export function DeployPipelineLab({ spec }: { spec: WidgetSpec }) {
  const initial: DeployPreset = spec.preset === 'rollout' || spec.preset === 'cwv' ? spec.preset : 'docker';
  const [mode, setMode] = useState<DeployPreset>(initial);
  const [goodDocker, setGoodDocker] = useState(true);
  const [canaryPct, setCanaryPct] = useState(10);
  const [errorSpike, setErrorSpike] = useState(false);

  return (
    <WidgetShell
      tag="Production & Release"
      title={mode === 'docker' ? 'Dockerfile layer cache & multi-stage size optimizer' : mode === 'rollout' ? 'Canary rollout & instant rollback drill' : 'Core Web Vitals: LCP, INP & CLS budgets'}
      subtitle="Shipping fast and safely comes down to layer caching, small blast-radius rollouts, and real-user telemetry."
      onReset={() => { setMode(initial); setGoodDocker(true); setCanaryPct(10); setErrorSpike(false); }}
    >
      <Seg
        label="Production mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'docker', label: 'Docker Layers' },
          { value: 'rollout', label: 'Canary Rollout' },
          { value: 'cwv', label: 'Core Web Vitals' },
        ]}
      />

      {mode === 'docker' && (
        <>
          <div className="lw-chip-row">
            <button type="button" className={cx('lw-chip', goodDocker && 'active')} onClick={() => setGoodDocker(true)}><Box size={12} /> Copy package.json first + Multi-stage</button>
            <button type="button" className={cx('lw-chip', !goodDocker && 'active')} onClick={() => setGoodDocker(false)}>COPY . . before npm ci (Single stage)</button>
          </div>
          <div className="lw-fs-kv-row">
            <div className="lw-fs-stat"><small>Rebuild after 1-line edit</small><strong>{goodDocker ? '4 sec (cache HIT)' : '88 sec (re-downloads npm!)'}</strong></div>
            <div className="lw-fs-stat"><small>Final Image Size</small><strong>{goodDocker ? '118 MB (distroless/alpine)' : '1.14 GB (devDeps + build tools)'}</strong></div>
          </div>
          <StatusLine tone={goodDocker ? 'good' : 'bad'}>
            {goodDocker
              ? 'Order layers from least-frequently changed (OS → lockfile → npm ci) to most-frequently changed (src/), and copy only built dist/ into a non-root runtime stage.'
              : 'Putting COPY . . before npm ci invalidates the dependency layer on every single typo fix.'}
          </StatusLine>
        </>
      )}

      {mode === 'rollout' && (
        <>
          <div className="lw-action-row">
            <label className="lw-fs-slider-label">
              Canary traffic to v2: <strong>{errorSpike ? '0% (Auto-Rolled Back!)' : `${canaryPct}%`}</strong>
              <input type="range" min={0} max={100} step={5} value={errorSpike ? 0 : canaryPct} onChange={(e) => { setErrorSpike(false); setCanaryPct(Number(e.target.value)); }} />
            </label>
            <button type="button" className="lw-btn lw-btn-sm" onClick={() => setErrorSpike((v) => !v)}>
              <Flame size={12} /> {errorSpike ? 'Clear Fault' : 'Inject 5xx Spike on v2'}
            </button>
          </div>
          <StatusLine tone={errorSpike ? 'bad' : 'good'}>
            {errorSpike
              ? `5xx error rate crossed 1% gate on canary! Traffic immediately drained back to v1 — ${100 - canaryPct}% of users never noticed.`
              : `Routing ${canaryPct}% traffic to v2 and ${100 - canaryPct}% to v1. Only promote when p95 latency and 5xx rate stay green across a full observation window.`}
          </StatusLine>
        </>
      )}

      {mode === 'cwv' && (
        <div className="lw-fs-kv-row">
          <div className="lw-fs-stat"><small>LCP (Loading)</small><strong>≤ 2.5 s (p75)</strong></div>
          <div className="lw-fs-stat"><small>INP (Responsiveness)</small><strong>≤ 200 ms (p75)</strong></div>
          <div className="lw-fs-stat"><small>CLS (Stability)</small><strong>≤ 0.10 (p75)</strong></div>
          <StatusLine tone="info">Lighthouse is a synthetic lab snapshot on one machine. CrUX and Real-User Monitoring (RUM) measure the 75th percentile of real devices and networks — optimize field p75 first.</StatusLine>
        </div>
      )}
    </WidgetShell>
  );
}

/* ================================================================ 16. Observability, Traces & SLO Budget */

type ObsPreset = 'trace' | 'slo' | 'cost';

const TRACE_SPANS = [
  { name: 'edge-gateway GET /orders', start: 0, dur: 420, note: 'Total request wall time: 420 ms. Propagates W3C traceparent header downstream.' },
  { name: 'auth.verifySession (Redis)', start: 12, dur: 8, note: 'Fast 8 ms Redis GET. Auth is NOT the bottleneck.' },
  { name: 'orders.list (Postgres)', start: 26, dur: 374, note: 'BOTTLENECK! 89% of request time spent waiting on a missing index or lock in Postgres.' },
  { name: 'json.serialize', start: 402, dur: 14, note: 'Normal 14 ms response serialization.' },
];

export function ObservabilityLab({ spec }: { spec: WidgetSpec }) {
  const initial: ObsPreset = spec.preset === 'slo' || spec.preset === 'cost' ? spec.preset : 'trace';
  const [mode, setMode] = useState<ObsPreset>(initial);
  const [spanIdx, setSpanIdx] = useState(2);
  const [sloNines, setSloNines] = useState<'99.9' | '99.95' | '99.99'>('99.9');
  const [outageMin, setOutageMin] = useState(18);

  const budgetMin = sloNines === '99.9' ? 43.2 : sloNines === '99.95' ? 21.6 : 4.32;
  const remaining = Math.max(0, Number((budgetMin - outageMin).toFixed(2)));
  const exhausted = outageMin >= budgetMin;

  return (
    <WidgetShell
      tag="Observability & SRE"
      title={mode === 'trace' ? 'Click any distributed trace span to find the real bottleneck' : mode === 'slo' ? 'SLO Error Budget calculator (30-day window)' : 'Cloud unit economics & cost levers'}
      subtitle="Metrics tell you THAT something is slow; logs tell you WHAT errored; traces show you WHERE time went."
      onReset={() => { setMode(initial); setSpanIdx(2); setSloNines('99.9'); setOutageMin(18); }}
    >
      <Seg
        label="Observability mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'trace', label: 'Trace Waterfall' },
          { value: 'slo', label: 'SLO Error Budget' },
          { value: 'cost', label: 'Cloud Cost' },
        ]}
      />

      {mode === 'trace' && (
        <>
          <div className="lw-fs-bars">
            {TRACE_SPANS.map((sp, i) => (
              <button key={sp.name} type="button" className={cx('lw-fs-bar-row btn', spanIdx === i && 'active')} onClick={() => setSpanIdx(i)}>
                <span className="lw-fs-bar-label">{sp.name}</span>
                <div className="lw-fs-bar-track">
                  <div className={cx('lw-fs-bar-fill', i === 2 ? 'bad' : 'good')} style={{ left: `${(sp.start / 420) * 100}%`, width: `${Math.max(3, (sp.dur / 420) * 100)}%` }} />
                </div>
                <span className="lw-fs-bar-val">{sp.dur} ms</span>
              </button>
            ))}
          </div>
          <StatusLine tone={spanIdx === 2 ? 'bad' : 'info'}>
            <Activity size={13} /> <strong>{TRACE_SPANS[spanIdx].name}:</strong> {TRACE_SPANS[spanIdx].note}
          </StatusLine>
        </>
      )}

      {mode === 'slo' && (
        <>
          <div className="lw-chip-row">
            {(['99.9', '99.95', '99.99'] as const).map((n) => (
              <button key={n} type="button" className={cx('lw-chip', sloNines === n && 'active')} onClick={() => setSloNines(n)}>
                {n}% SLO ({n === '99.9' ? '43.2m' : n === '99.95' ? '21.6m' : '4.3m'} budget)
              </button>
            ))}
          </div>
          <label className="lw-fs-slider-label">
            Monthly incident downtime: <strong>{outageMin} min</strong>
            <input type="range" min={0} max={60} step={1} value={outageMin} onChange={(e) => setOutageMin(Number(e.target.value))} />
          </label>
          <StatusLine tone={exhausted ? 'bad' : 'good'}>
            {exhausted
              ? `Error budget EXHAUSTED (${outageMin}m > ${budgetMin}m)! Freeze risky feature launches and prioritize reliability fixes.`
              : `Remaining error budget: ${remaining} min. Each extra "nine" costs ~10× in redundancy and operational complexity — never chase 99.99% unless users truly pay for it.`}
          </StatusLine>
        </>
      )}

      {mode === 'cost' && (
        <StatusLine tone="info">
          <strong>Top 3 real cloud bills:</strong> (1) Cross-AZ / NAT Gateway / Egress bandwidth (serve static assets from CDN/R2!), (2) Over-provisioned idle DB/compute (right-size p95 CPU), (3) Unbounded log/metric cardinality (never put userId in a Prometheus label!).
        </StatusLine>
      )}
    </WidgetShell>
  );
}

/* ================================================================ 17. Rate Limiter, Consistent Hashing & Fanout */

type SystemPreset = 'limiter' | 'hashring' | 'fanout';

export function RateLimiterLab({ spec }: { spec: WidgetSpec }) {
  const initial: SystemPreset = spec.preset === 'hashring' || spec.preset === 'fanout' ? spec.preset : 'limiter';
  const [mode, setMode] = useState<SystemPreset>(initial);
  const [tokens, setTokens] = useState(5);
  const [sent, setSent] = useState(0);
  const [rejected, setRejected] = useState(0);
  const [nodes, setNodes] = useState(3);
  const [followers, setFollowers] = useState(500);

  const fire = (n: number) => {
    let ok = 0;
    let bad = 0;
    let rem = tokens;
    for (let i = 0; i < n; i += 1) {
      if (rem > 0) { rem -= 1; ok += 1; } else { bad += 1; }
    }
    setTokens(rem);
    setSent((s) => s + ok);
    setRejected((r) => r + bad);
  };

  const moduloMoved = Math.round((1 - 1 / (nodes + 1)) * 100);
  const chMoved = Math.round((1 / (nodes + 1)) * 100);
  const isCeleb = followers >= 100000;

  return (
    <WidgetShell
      tag="System Design"
      title={mode === 'limiter' ? 'Fire traffic bursts at a Token Bucket rate limiter' : mode === 'hashring' ? 'Adding 1 server: Modulo Hashing vs Consistent Hashing' : 'Social Feed Fan-out on Write vs Read (Celebrity Problem)'}
      subtitle="See the exact math behind rate limiting, shard rebalancing, and social feed architectures."
      onReset={() => { setMode(initial); setTokens(5); setSent(0); setRejected(0); setNodes(3); setFollowers(500); }}
    >
      <Seg
        label="System design mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'limiter', label: 'Token Bucket' },
          { value: 'hashring', label: 'Consistent Hash' },
          { value: 'fanout', label: 'Feed Fan-out' },
        ]}
      />

      {mode === 'limiter' && (
        <>
          <div className="lw-action-row">
            <button type="button" className="lw-btn lw-btn-primary" onClick={() => fire(1)}>Send 1 req</button>
            <button type="button" className="lw-btn" onClick={() => fire(4)}>Send Burst (4 reqs)</button>
            <button type="button" className="lw-btn lw-btn-ghost" onClick={() => setTokens((t) => Math.min(5, t + 2))}><RotateCcw size={12} /> Refill +2 tokens</button>
          </div>
          <div className="lw-fs-kv-row">
            <Pill tone="info">Bucket tokens: {tokens} / 5</Pill>
            <Pill tone="good">200 Allowed: {sent}</Pill>
            <Pill tone={rejected > 0 ? 'bad' : 'neutral'}>429 Rejected: {rejected}</Pill>
          </div>
          <StatusLine tone={rejected > 0 ? 'warm' : 'good'}>
            Token Bucket allows controlled bursts up to bucket capacity while enforcing a steady refill rate — avoiding Fixed Window&apos;s classic 2× boundary spike. Always return <code>Retry-After</code> on 429.
          </StatusLine>
        </>
      )}

      {mode === 'hashring' && (
        <>
          <label className="lw-fs-slider-label">
            Cluster size: <strong>{nodes} → {nodes + 1} cache nodes</strong>
            <input type="range" min={2} max={12} step={1} value={nodes} onChange={(e) => setNodes(Number(e.target.value))} />
          </label>
          <div className="lw-fs-kv-row">
            <div className="lw-fs-stat"><small>hash(k) % N remap</small><strong>~{moduloMoved}% cache misses!</strong></div>
            <div className="lw-fs-stat"><small>Consistent Hashing remap</small><strong>~{chMoved}% (only 1/{nodes + 1})</strong></div>
          </div>
          <StatusLine tone="good">Adding virtual nodes (100–200 vnodes per physical server) smooths ring variance so no single server gets a hot arc.</StatusLine>
        </>
      )}

      {mode === 'fanout' && (
        <>
          <div className="lw-chip-row">
            <button type="button" className={cx('lw-chip', followers === 500 && 'active')} onClick={() => setFollowers(500)}>Normal User (500 followers)</button>
            <button type="button" className={cx('lw-chip', followers === 5000000 && 'active')} onClick={() => setFollowers(5000000)}>Celebrity (5,000,000 followers)</button>
          </div>
          <StatusLine tone={isCeleb ? 'warm' : 'good'}>
            {isCeleb
              ? 'Hybrid Fan-out on READ! Pushing 5M Redis timeline writes on a single post causes massive queue lag. Instead, merge celebrity posts into the follower feed at read time.'
              : 'Fan-out on WRITE! Pre-pushing post ID to 500 followers takes ~15 ms in background workers, making home-timeline reads an O(1) Redis LRANGE.'}
          </StatusLine>
        </>
      )}
    </WidgetShell>
  );
}

/* ================================================================ 18. Capacity Estimator, Sharding, CRDT & Trie */

type DistPreset = 'capacity' | 'sharding' | 'crdt' | 'trie';

export function DistributedSimLab({ spec }: { spec: WidgetSpec }) {
  const initial: DistPreset =
    spec.preset === 'sharding' || spec.preset === 'crdt' || spec.preset === 'trie' ? spec.preset : 'capacity';
  const [mode, setMode] = useState<DistPreset>(initial);
  const [dauM, setDauM] = useState(10);
  const [crdtMode, setCrdtMode] = useState<'lww' | 'crdt'>('crdt');
  const [prefix, setPrefix] = useState('re');

  const avgQps = Math.round((dauM * 1_000_000 * 5) / 86400);
  const peakQps = avgQps * 3;
  const trieSuggestions = ['react', 'redis', 'rest-api', 'regex', 'render', 'redux'].filter((w) => w.startsWith(prefix.toLowerCase()));

  return (
    <WidgetShell
      tag="Distributed Systems"
      title={
        mode === 'capacity' ? 'Back-of-the-envelope QPS & peak traffic estimator'
          : mode === 'sharding' ? 'Replication lag & shard key selection'
            : mode === 'crdt' ? 'Two offline users edit concurrently: LWW vs CRDT'
              : 'Prefix Trie autocomplete lookup'
      }
      subtitle="Estimate scale in 30 seconds, spot replication anomalies, and see how collaborative editors converge."
      onReset={() => { setMode(initial); setDauM(10); setCrdtMode('crdt'); setPrefix('re'); }}
    >
      <Seg
        label="Distributed systems mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'capacity', label: 'Capacity Math' },
          { value: 'sharding', label: 'Sharding / Lag' },
          { value: 'crdt', label: 'CRDT Merge' },
          { value: 'trie', label: 'Trie Search' },
        ]}
      />

      {mode === 'capacity' && (
        <>
          <label className="lw-fs-slider-label">
            Daily Active Users (DAU): <strong>{dauM}M</strong> (5 req/user/day)
            <input type="range" min={1} max={100} step={1} value={dauM} onChange={(e) => setDauM(Number(e.target.value))} />
          </label>
          <div className="lw-fs-kv-row">
            <div className="lw-fs-stat"><small>Average QPS</small><strong>{avgQps.toLocaleString()} req/s</strong></div>
            <div className="lw-fs-stat"><small>Peak QPS (3×)</small><strong>{peakQps.toLocaleString()} req/s</strong></div>
            <div className="lw-fs-stat"><small>Rule of thumb</small><strong>1 day ≈ 10⁵ sec (86,400)</strong></div>
          </div>
        </>
      )}

      {mode === 'sharding' && (
        <StatusLine tone="warm">
          <Server size={13} /> <strong>Read-your-own-writes fix:</strong> After a user submits a post, route that user&apos;s reads to the Primary (or carry a replication LSN token) for the next 5 seconds so async replica lag never makes their own post vanish on refresh.
        </StatusLine>
      )}

      {mode === 'crdt' && (
        <>
          <div className="lw-chip-row">
            <button type="button" className={cx('lw-chip', crdtMode === 'crdt' && 'active')} onClick={() => setCrdtMode('crdt')}>CRDT (RGA / Yjs)</button>
            <button type="button" className={cx('lw-chip', crdtMode === 'lww' && 'active')} onClick={() => setCrdtMode('lww')}>Naive Last-Write-Wins</button>
          </div>
          <div className="lw-fs-terminal">
            <div>Base doc: &quot;CAT&quot; · Alice offline inserts &quot;S&quot; at end · Bob offline inserts &quot;B&quot; at start</div>
            <div>Synced result: <strong>{crdtMode === 'crdt' ? '"BCATS" (both edits preserved, deterministic on every peer!)' : '"CATS" (Bob\'s edit silently lost!)'}</strong></div>
          </div>
        </>
      )}

      {mode === 'trie' && (
        <>
          <div className="lw-chip-row">
            {['r', 're', 'red', 'rea'].map((p) => (
              <button key={p} type="button" className={cx('lw-chip', prefix === p && 'active')} onClick={() => setPrefix(p)}>prefix: &quot;{p}&quot;</button>
            ))}
          </div>
          <div className="lw-fs-kv-row">
            {trieSuggestions.map((w) => <Pill key={w} tone="good">{w}</Pill>)}
          </div>
          <StatusLine tone="info">Caching Top-K ranked suggestions directly at each Trie node makes autocomplete O(prefix_length) instead of scanning the entire subtree.</StatusLine>
        </>
      )}
    </WidgetShell>
  );
}
