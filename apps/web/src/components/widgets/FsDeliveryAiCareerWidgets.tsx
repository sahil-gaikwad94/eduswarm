import { useState } from 'react';
import { ChevronRight, Cpu, Flag, Gauge, GitCommit, Sparkles, Target, CheckCircle2 } from 'lucide-react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Pill, Seg, StatusLine, WidgetShell } from './shared';

/* ================================================================ 19. Testing, Git Bisect, k6 Load & Feature Flags */

type TestPreset = 'doubles' | 'bisect' | 'load' | 'flags';

export function TestingLab({ spec }: { spec: WidgetSpec }) {
  const initial: TestPreset =
    spec.preset === 'bisect' || spec.preset === 'load' || spec.preset === 'flags' ? spec.preset : 'doubles';
  const [mode, setMode] = useState<TestPreset>(initial);
  const [doubleType, setDoubleType] = useState<'fake' | 'mock'>('fake');
  const [lo, setLo] = useState(1);
  const [hi, setHi] = useState(16);
  const [steps, setSteps] = useState(0);
  const badCommit = 11;
  const [vus, setVus] = useState(150);
  const [killSwitch, setKillSwitch] = useState(false);

  const mid = Math.floor((lo + hi) / 2);
  const bisectStep = () => {
    if (lo >= hi) return;
    setSteps((s) => s + 1);
    if (mid >= badCommit) setHi(mid); else setLo(mid + 1);
  };

  const rps = vus <= 300 ? vus * 4 : Math.max(900, 1200 - Math.round((vus - 300) * 0.4));
  const p95 = vus <= 300 ? Math.round(25 + vus * 0.18) : Math.round(80 + Math.pow((vus - 300) / 18, 2));

  return (
    <WidgetShell
      tag="Testing & Delivery"
      title={
        mode === 'doubles' ? 'Why Fakes survive refactors while strict Mocks shatter'
          : mode === 'bisect' ? 'Find the exact breaking commit in log2(16) = 4 steps'
            : mode === 'load' ? 'k6 Load Test knee-curve: find saturation before prod does'
              : 'Feature flags & instant kill-switch decoupling'
      }
      subtitle="Deploy confidence comes from behavioral tests, binary-search debugging, load ceilings, and progressive rollouts."
      onReset={() => { setMode(initial); setDoubleType('fake'); setLo(1); setHi(16); setSteps(0); setVus(150); setKillSwitch(false); }}
    >
      <Seg
        label="Testing lab mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'doubles', label: 'Fake vs Mock' },
          { value: 'bisect', label: 'git bisect' },
          { value: 'load', label: 'k6 Knee Curve' },
          { value: 'flags', label: 'Feature Flags' },
        ]}
      />

      {mode === 'doubles' && (
        <>
          <div className="lw-chip-row">
            <button type="button" className={cx('lw-chip', doubleType === 'fake' && 'active')} onClick={() => setDoubleType('fake')}>In-Memory Fake Repo (tests behavior)</button>
            <button type="button" className={cx('lw-chip', doubleType === 'mock' && 'active')} onClick={() => setDoubleType('mock')}>Strict Mock (asserts call order)</button>
          </div>
          <StatusLine tone={doubleType === 'fake' ? 'good' : 'bad'}>
            {doubleType === 'fake'
              ? 'You refactor saveOrder() to batch 2 writes into 1 transaction → Fake test STAYS GREEN because observable state is identical!'
              : 'Mock asserted expect(repo.insert).toHaveBeenCalledTimes(2) → FALSE RED! Your test was coupled to implementation details, not behavior.'}
          </StatusLine>
        </>
      )}

      {mode === 'bisect' && (
        <>
          <div className="lw-fs-kv-row">
            <Pill tone="info"><GitCommit size={12} /> Search window: C{lo} .. C{hi}</Pill>
            <Pill tone={lo === hi ? 'good' : 'warm'}>{lo === hi ? `FOUND culprit: C${lo}!` : `Testing midpoint C${mid}`}</Pill>
            <Pill tone="neutral">Steps: {steps} / 4</Pill>
          </div>
          <div className="lw-action-row">
            <button type="button" className="lw-btn lw-btn-primary" onClick={bisectStep} disabled={lo >= hi}>
              Test C{mid} ({mid >= badCommit ? 'fails → mark bad' : 'passes → mark good'}) <ChevronRight size={13} />
            </button>
          </div>
          <StatusLine tone={lo === hi ? 'good' : 'info'}>
            Even across 1,000 commits, <code>git bisect run npm test</code> isolates the exact culprit commit in just 10 automated runs.
          </StatusLine>
        </>
      )}

      {mode === 'load' && (
        <>
          <label className="lw-fs-slider-label">
            k6 Virtual Users (VUs): <strong>{vus}</strong>
            <input type="range" min={20} max={700} step={20} value={vus} onChange={(e) => setVus(Number(e.target.value))} />
          </label>
          <div className="lw-fs-kv-row">
            <div className="lw-fs-stat"><small><Gauge size={12} /> Throughput</small><strong>{rps} req/s</strong></div>
            <div className="lw-fs-stat"><small>p95 Latency</small><strong>{p95} ms</strong></div>
          </div>
          <StatusLine tone={p95 > 400 ? 'bad' : 'good'}>
            {p95 > 400
              ? 'PAST THE KNEE! Throughput stopped climbing while queues exploded — p95 latency went exponential. Scale or shed load before 300 VUs.'
              : 'Healthy linear region: throughput scales with VUs while p95 stays comfortably below SLO.'}
          </StatusLine>
        </>
      )}

      {mode === 'flags' && (
        <>
          <div className="lw-action-row">
            <button type="button" className={cx('lw-btn', killSwitch ? 'lw-btn-primary' : '')} onClick={() => setKillSwitch((v) => !v)}>
              <Flag size={13} /> {killSwitch ? 'Kill Switch ENGAGED (new checkout OFF in 200ms)' : 'Engage Kill Switch (no redeploy needed)'}
            </button>
          </div>
          <StatusLine tone={killSwitch ? 'warm' : 'good'}>
            Decoupling <strong>deploy</strong> (shipping dark code to prod) from <strong>release</strong> (turning the flag on for 5% → 100%) turns scary Friday deploys into boring toggles.
          </StatusLine>
        </>
      )}
    </WidgetShell>
  );
}

/* ================================================================ 20. AI-Assisted Engineering (SSE, RAG & Eval) */

type AiPreset = 'streaming' | 'rag' | 'eval';

export function AiEngLab({ spec }: { spec: WidgetSpec }) {
  const initial: AiPreset = spec.preset === 'rag' || spec.preset === 'eval' ? spec.preset : 'streaming';
  const [mode, setMode] = useState<AiPreset>(initial);
  const [chunkSize, setChunkSize] = useState(400);
  const [hybrid, setHybrid] = useState(true);
  const [routed, setRouted] = useState(true);

  const retrievalRecall = hybrid ? (chunkSize <= 500 ? '94%' : '82%') : '71%';

  return (
    <WidgetShell
      tag="AI Engineering"
      title={mode === 'streaming' ? 'SSE token streaming: TTFT vs total latency' : mode === 'rag' ? 'RAG chunking & hybrid BM25 + Vector retrieval' : 'Model routing, prompt caching & token unit economics'}
      subtitle="Ship production AI features with grounded citations, fast first tokens, and predictable spend."
      onReset={() => { setMode(initial); setChunkSize(400); setHybrid(true); setRouted(true); }}
    >
      <Seg
        label="AI engineering mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'streaming', label: 'SSE Streaming' },
          { value: 'rag', label: 'Hybrid RAG' },
          { value: 'eval', label: 'Routing & Evals' },
        ]}
      />

      {mode === 'streaming' && (
        <div className="lw-fs-kv-row">
          <div className="lw-fs-stat"><small>Buffered JSON</small><strong>6.4 s blank spinner</strong></div>
          <div className="lw-fs-stat"><small><Sparkles size={12} /> SSE Streaming</small><strong>0.35 s TTFT (instant feel)</strong></div>
          <StatusLine tone="good">Always wire an <code>AbortController</code> on the client AND listen to <code>req.on(&apos;close&apos;)</code> on the backend so clicking Stop aborts the upstream model call and stops billing tokens immediately.</StatusLine>
        </div>
      )}

      {mode === 'rag' && (
        <>
          <div className="lw-action-row">
            <label className="lw-fs-slider-label">
              Chunk size: <strong>{chunkSize} tokens</strong>
              <input type="range" min={150} max={1000} step={50} value={chunkSize} onChange={(e) => setChunkSize(Number(e.target.value))} />
            </label>
            <button type="button" className={cx('lw-chip', hybrid && 'active')} onClick={() => setHybrid((v) => !v)}>
              {hybrid ? 'Hybrid (BM25 + Vector + Rerank)' : 'Vector-only search'}
            </button>
          </div>
          <StatusLine tone={hybrid ? 'good' : 'warm'}>
            <strong>Recall@5: {retrievalRecall}.</strong> {hybrid ? 'BM25 catches exact error codes, function names, and SKUs that dense embeddings blur; vector search catches semantic paraphrases.' : 'Vector-only misses exact identifiers like ERR_SSL_PROTO or SKU-9021!'}
          </StatusLine>
        </>
      )}

      {mode === 'eval' && (
        <>
          <div className="lw-chip-row">
            <button type="button" className={cx('lw-chip', routed && 'active')} onClick={() => setRouted(true)}><Cpu size={12} /> Tiered Routing (80% fast model + 20% frontier)</button>
            <button type="button" className={cx('lw-chip', !routed && 'active')} onClick={() => setRouted(false)}>Send 100% traffic to frontier model</button>
          </div>
          <div className="lw-fs-kv-row">
            <div className="lw-fs-stat"><small>Cost / 100k queries</small><strong>{routed ? '$42' : '$190'}</strong></div>
            <div className="lw-fs-stat"><small>Median Latency</small><strong>{routed ? '0.6 s' : '2.4 s'}</strong></div>
          </div>
          <StatusLine tone="good">Gate every prompt change against a versioned golden eval dataset (50–200 real edge cases) in CI — never ship prompt edits on vibes.</StatusLine>
        </>
      )}
    </WidgetShell>
  );
}

/* ================================================================ 21. DSA Patterns, Resume Impact & STAR */

type CareerPreset = 'dsa' | 'resume' | 'star';

const SW_ARR = [2, 1, 5, 1, 3, 2];

export function InterviewLab({ spec }: { spec: WidgetSpec }) {
  const initial: CareerPreset = spec.preset === 'resume' || spec.preset === 'star' ? spec.preset : 'dsa';
  const [mode, setMode] = useState<CareerPreset>(initial);
  const [winIdx, setWinIdx] = useState(0);
  const [strongBullet, setStrongBullet] = useState(true);

  const k = 3;
  const maxStart = SW_ARR.length - k;
  const sum = SW_ARR.slice(winIdx, winIdx + k).reduce((a, b) => a + b, 0);

  return (
    <WidgetShell
      tag="Interviews & Career"
      title={mode === 'dsa' ? 'Sliding Window in O(n): add right, subtract left' : mode === 'resume' ? 'Weak duty bullet vs Measurable XYZ Impact bullet' : 'STAR behavioral signal checklist'}
      subtitle="Turn interview prep and career assets into repeatable, high-signal engineering systems."
      onReset={() => { setMode(initial); setWinIdx(0); setStrongBullet(true); }}
    >
      <Seg
        label="Interview and career mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'dsa', label: 'Sliding Window' },
          { value: 'resume', label: 'Resume XYZ' },
          { value: 'star', label: 'STAR Signals' },
        ]}
      />

      {mode === 'dsa' && (
        <>
          <div className="lw-fs-byte-row">
            {SW_ARR.map((val, idx) => {
              const inside = idx >= winIdx && idx < winIdx + k;
              return <span key={idx} className={cx('lw-fs-byte', inside && 'active')}>{val}</span>;
            })}
          </div>
          <div className="lw-action-row">
            <button type="button" className="lw-btn lw-btn-primary" onClick={() => setWinIdx((i) => (i >= maxStart ? 0 : i + 1))}>
              Slide Window → (L={winIdx}, R={winIdx + k - 1})
            </button>
            <Pill tone={sum === 9 ? 'good' : 'info'}>Window sum = {sum} {sum === 9 ? '(MAX!)' : ''}</Pill>
          </div>
          <StatusLine tone="good">Instead of re-summing k elements per position (O(n·k)), slide by <code>sum += arr[R] - arr[L-1]</code> → strict O(n) time, O(1) space.</StatusLine>
        </>
      )}

      {mode === 'resume' && (
        <>
          <div className="lw-chip-row">
            <button type="button" className={cx('lw-chip', !strongBullet && 'active')} onClick={() => setStrongBullet(false)}>Task-based (Weak)</button>
            <button type="button" className={cx('lw-chip', strongBullet && 'active')} onClick={() => setStrongBullet(true)}><Target size={12} /> XYZ Impact-led (Strong)</button>
          </div>
          <StatusLine tone={strongBullet ? 'good' : 'bad'}>
            {strongBullet
              ? '"Cut checkout API p95 latency 68% (420ms → 134ms) across 120k daily requests by replacing N+1 ORM lookups with a covering PostgreSQL composite index."'
              : '"Worked on backend APIs and improved database performance using PostgreSQL and Node.js." (Zero scope, zero mechanism, zero measurable result.)'}
          </StatusLine>
        </>
      )}

      {mode === 'star' && (
        <div className="lw-fs-kv-row">
          <Pill tone="info"><CheckCircle2 size={12} /> S/T: 20% (concise stakes)</Pill>
          <Pill tone="good"><CheckCircle2 size={12} /> Action: 60% (your decisions &amp; tradeoffs)</Pill>
          <Pill tone="warm"><CheckCircle2 size={12} /> Result: 20% (metric + what you changed permanently)</Pill>
          <StatusLine tone="info">Interviewers hire for ownership, calm tradeoff reasoning, and blameless learning — always use &quot;I&quot; for what you personally drove, never hiding behind &quot;we&quot;.</StatusLine>
        </div>
      )}
    </WidgetShell>
  );
}
