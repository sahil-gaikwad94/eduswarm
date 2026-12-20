import { useMemo, useState } from 'react';
import { ArrowRight, Check, ChevronLeft, ChevronRight, GitBranch, Lock, Play, ShieldAlert, ShieldCheck, Terminal } from 'lucide-react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Pill, Seg, StatusLine, WidgetShell } from './shared';

/* ================================================================ 1. Git DAG & Internals */

type GitPreset = 'workflow' | 'internals';

const GIT_WORKFLOW_STEPS = [
  { cmd: 'git switch -c feat/checkout', head: 'feat/checkout', main: 'C2', feat: 'C2', note: 'A branch is just a 41-byte file containing a commit hash. Creating it costs zero file copies.' },
  { cmd: 'git commit -m "add idempotency key"', head: 'feat/checkout', main: 'C2', feat: 'C3', note: 'C3 points to parent C2. main stays at C2; HEAD moves with feat/checkout.' },
  { cmd: 'git switch main && git commit -m "hotfix tax"', head: 'main', main: 'C4', feat: 'C3', note: 'History diverged: C3 and C4 both have C2 as parent. Fast-forward is no longer possible.' },
  { cmd: 'git merge feat/checkout (3-way merge)', head: 'main', main: 'M5', feat: 'C3', note: 'Merge commit M5 has two parents (C4 and C3). Original hashes stay untouched — safe for shared branches.' },
  { cmd: 'git rebase main (alternative on feat)', head: 'feat/checkout', main: 'C4', feat: "C3'", note: "Rebase replays C3's diff on top of C4, creating a brand-new commit hash C3'. Never rebase commits others already pulled." },
];

const GIT_OBJECTS = [
  { sha: '9f82a1', kind: 'commit', label: 'Commit C3', detail: 'tree 4b11e0 · parent 7c02d9 · author Sahil · "add idempotency key"' },
  { sha: '4b11e0', kind: 'tree', label: 'Tree (root/)', detail: '100644 blob 3a91c4 pay.ts · 100644 blob 8e12b7 schema.sql' },
  { sha: '3a91c4', kind: 'blob', label: 'Blob pay.ts', detail: 'SHA-1("blob 148\\0" + content) — identical files anywhere share one blob.' },
  { sha: 'HEAD', kind: 'ref', label: 'ref: refs/heads/feat', detail: 'Symbolic ref → points to branch file, which holds 9f82a1. Reflog records every HEAD move for 90 days.' },
];

export function GitGraphLab({ spec }: { spec: WidgetSpec }) {
  const initial: GitPreset = spec.preset === 'internals' ? 'internals' : 'workflow';
  const [mode, setMode] = useState<GitPreset>(initial);
  const [step, setStep] = useState(0);
  const [selectedObj, setSelectedObj] = useState(0);

  const cur = GIT_WORKFLOW_STEPS[Math.min(step, GIT_WORKFLOW_STEPS.length - 1)];

  return (
    <WidgetShell
      tag="Git DAG"
      title={mode === 'workflow' ? 'Watch branches, merges, and rebases move pointers' : 'Inside .git/objects: blobs, trees, commits, and HEAD'}
      subtitle={mode === 'workflow' ? 'Step through a real divergence and compare a 3-way merge commit against replaying history with rebase.' : 'Click any Git object to inspect how content-addressed hashes link commits to snapshots.'}
      onReset={() => { setMode(initial); setStep(0); setSelectedObj(0); }}
    >
      <Seg
        label="Git lab mode"
        value={mode}
        onChange={(v) => { setMode(v); setStep(0); }}
        options={[
          { value: 'workflow', label: 'Branch · Merge · Rebase' },
          { value: 'internals', label: '.git/objects & Reflog' },
        ]}
      />

      {mode === 'workflow' ? (
        <>
          <div className="lw-fs-cmd"><Terminal size={13} /> <code>{cur.cmd}</code></div>
          <div className="lw-fs-svg-wrap">
            <svg viewBox="0 0 560 132" className="lw-fs-svg" role="img" aria-label="Git commit DAG">
              <line x1="60" y1="44" x2="170" y2="44" className="lw-fs-edge" />
              {step >= 1 && <path d="M 170 44 C 215 44, 215 92, 270 92" className="lw-fs-edge accent" fill="none" />}
              {step >= 2 && <line x1="170" y1="44" x2="290" y2="44" className="lw-fs-edge" />}
              {step === 3 && (
                <>
                  <line x1="290" y1="44" x2="415" y2="44" className="lw-fs-edge" />
                  <path d="M 270 92 C 345 92, 360 44, 415 44" className="lw-fs-edge accent" fill="none" />
                </>
              )}
              {step === 4 && <line x1="290" y1="44" x2="415" y2="44" className="lw-fs-edge accent" strokeDasharray="5 4" />}

              <g className="lw-fs-node"><circle cx="60" cy="44" r="16" /><text x="60" y="48">C1</text></g>
              <g className="lw-fs-node"><circle cx="170" cy="44" r="16" /><text x="170" y="48">C2</text></g>
              {step >= 1 && <g className={cx('lw-fs-node', step === 4 && 'muted')}><circle cx="270" cy="92" r="16" /><text x="270" y="96">C3</text></g>}
              {step >= 2 && <g className="lw-fs-node"><circle cx="290" cy="44" r="16" /><text x="290" y="48">C4</text></g>}
              {step === 3 && <g className="lw-fs-node good"><circle cx="415" cy="44" r="16" /><text x="415" y="48">M5</text></g>}
              {step === 4 && <g className="lw-fs-node accent"><circle cx="415" cy="44" r="16" /><text x="415" y="48">C3&apos;</text></g>}

              <text x="16" y="18" className="lw-fs-tag">main → {cur.main}</text>
              <text x="150" y="18" className="lw-fs-tag accent">feat/checkout → {cur.feat}</text>
              <text x="360" y="18" className="lw-fs-tag strong">HEAD → {cur.head}</text>
            </svg>
          </div>
          <div className="lw-action-row">
            <button type="button" className="lw-btn" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}><ChevronLeft size={13} /> Back</button>
            <button type="button" className="lw-btn lw-btn-primary" onClick={() => setStep((s) => Math.min(GIT_WORKFLOW_STEPS.length - 1, s + 1))} disabled={step >= GIT_WORKFLOW_STEPS.length - 1}>Next step <ChevronRight size={13} /></button>
            <span className="lw-mono-hint">step {step + 1} / {GIT_WORKFLOW_STEPS.length}</span>
          </div>
          <StatusLine tone={step === 4 ? 'warm' : 'info'}>{cur.note}</StatusLine>
        </>
      ) : (
        <>
          <div className="lw-fs-grid-4">
            {GIT_OBJECTS.map((obj, idx) => (
              <button
                key={obj.sha}
                type="button"
                className={cx('lw-fs-card-btn', selectedObj === idx && 'active')}
                onClick={() => setSelectedObj(idx)}
              >
                <span className="lw-fs-badge">{obj.kind}</span>
                <strong>{obj.label}</strong>
                <code>{obj.sha}</code>
              </button>
            ))}
          </div>
          <StatusLine tone="good">
            <strong>{GIT_OBJECTS[selectedObj].label} ({GIT_OBJECTS[selectedObj].sha}):</strong> {GIT_OBJECTS[selectedObj].detail}
          </StatusLine>
        </>
      )}
    </WidgetShell>
  );
}

/* ================================================================ 2. Shell, UTF-8, OS & Semver */

type ShellPreset = 'pipe' | 'utf8' | 'os' | 'semver';

const UTF8_SAMPLES = [
  { ch: 'A', name: 'Latin Capital A', cp: 'U+0041', bytes: ['0x41'], bits: '01000001 (1 byte — ASCII compatible)', jsLen: 1 },
  { ch: 'é', name: 'e with acute (NFC)', cp: 'U+00E9', bytes: ['0xC3', '0xA9'], bits: '11000011 10101001 (2 bytes)', jsLen: 1 },
  { ch: '₹', name: 'Indian Rupee Sign', cp: 'U+20B9', bytes: ['0xE2', '0x82', '0xB9'], bits: '11100010 10000010 10111001 (3 bytes)', jsLen: 1 },
  { ch: '🚀', name: 'Rocket Emoji', cp: 'U+1F680', bytes: ['0xF0', '0x9F', '0x9A', '0x80'], bits: '11110000 10011111 10011010 10000000 (4 bytes)', jsLen: 2 },
];

const PIPE_STAGES = [
  { cmd: 'cat access.log', out: ['500 /api/pay', '200 /api/items', '500 /api/pay', '502 /api/auth', '500 /api/pay'], note: 'Raw stream on stdout (fd 1). Nothing is loaded into RAM all at once — Unix pipes stream chunk by chunk.' },
  { cmd: '| grep "^5"', out: ['500 /api/pay', '500 /api/pay', '502 /api/auth', '500 /api/pay'], note: 'Filters lines starting with 5xx. Non-matching lines are dropped immediately; errors still go to stderr (fd 2).' },
  { cmd: '| sort | uniq -c', out: ['  3 500 /api/pay', '  1 502 /api/auth'], note: 'sort groups identical lines so uniq -c can count adjacent duplicates. Classic 1-second incident triage.' },
];

export function ShellPipeLab({ spec }: { spec: WidgetSpec }) {
  const initial: ShellPreset =
    spec.preset === 'utf8' || spec.preset === 'os' || spec.preset === 'semver' ? spec.preset : 'pipe';
  const [mode, setMode] = useState<ShellPreset>(initial);
  const [pipeStage, setPipeStage] = useState(0);
  const [utfIdx, setUtfIdx] = useState(2);
  const [perm, setPerm] = useState({ uR: true, uW: true, uX: true, gR: true, gW: false, gX: true, oR: true, oW: false, oX: false });
  const [rangeKind, setRangeKind] = useState<'caret' | 'tilde' | 'exact'>('caret');

  const octal = useMemo(() => {
    const u = (perm.uR ? 4 : 0) + (perm.uW ? 2 : 0) + (perm.uX ? 1 : 0);
    const g = (perm.gR ? 4 : 0) + (perm.gW ? 2 : 0) + (perm.gX ? 1 : 0);
    const o = (perm.oR ? 4 : 0) + (perm.oW ? 2 : 0) + (perm.oX ? 1 : 0);
    return `${u}${g}${o}`;
  }, [perm]);

  const sample = UTF8_SAMPLES[utfIdx];

  return (
    <WidgetShell
      tag="Foundations"
      title={
        mode === 'pipe' ? 'Step through a Unix pipeline stream'
          : mode === 'utf8' ? 'Inspect Unicode code points and UTF-8 bytes'
            : mode === 'os' ? 'Interactive Unix permission bitmask (chmod)'
              : 'SemVer ranges vs lockfile determinism'
      }
      subtitle="Switch tabs to explore how shells stream bytes, how UTF-8 encodes characters, how chmod octal bits work, and what ^ vs ~ allows."
      onReset={() => { setMode(initial); setPipeStage(0); setUtfIdx(2); setRangeKind('caret'); }}
    >
      <Seg
        label="Foundation lab"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'pipe', label: 'Unix Pipes' },
          { value: 'utf8', label: 'UTF-8 Bytes' },
          { value: 'os', label: 'chmod Bits' },
          { value: 'semver', label: 'SemVer' },
        ]}
      />

      {mode === 'pipe' && (
        <>
          <div className="lw-chip-row">
            {PIPE_STAGES.map((st, idx) => (
              <button key={st.cmd} type="button" className={cx('lw-chip', pipeStage === idx && 'active')} onClick={() => setPipeStage(idx)}>
                {idx + 1}. <code>{st.cmd}</code>
              </button>
            ))}
          </div>
          <div className="lw-fs-terminal">
            {PIPE_STAGES[pipeStage].out.map((line, i) => <div key={i}>{line}</div>)}
          </div>
          <StatusLine tone="info">{PIPE_STAGES[pipeStage].note}</StatusLine>
        </>
      )}

      {mode === 'utf8' && (
        <>
          <div className="lw-chip-row">
            {UTF8_SAMPLES.map((s, idx) => (
              <button key={s.cp} type="button" className={cx('lw-chip', utfIdx === idx && 'active')} onClick={() => setUtfIdx(idx)}>
                {s.ch} · {s.cp}
              </button>
            ))}
          </div>
          <div className="lw-fs-kv-row">
            <div className="lw-fs-stat"><small>Code Point</small><strong>{sample.cp}</strong></div>
            <div className="lw-fs-stat"><small>UTF-8 Bytes</small><strong>{sample.bytes.length} B</strong></div>
            <div className="lw-fs-stat"><small>JS .length (UTF-16)</small><strong>{sample.jsLen}</strong></div>
          </div>
          <div className="lw-fs-byte-row">
            {sample.bytes.map((b, i) => <span key={i} className="lw-fs-byte">{b}</span>)}
          </div>
          <StatusLine tone={sample.jsLen > 1 ? 'warm' : 'good'}>
            <strong>{sample.name}:</strong> <code>{sample.bits}</code>. {sample.jsLen > 1 ? 'JavaScript strings count UTF-16 code units, so "🚀".length === 2 — use Array.from(str).length or Intl.Segmenter for user-perceived characters.' : 'Fits in a single UTF-16 code unit.'}
          </StatusLine>
        </>
      )}

      {mode === 'os' && (
        <>
          <div className="lw-fs-grid-3">
            {(['u', 'g', 'o'] as const).map((who) => (
              <div key={who} className="lw-fs-box">
                <strong>{who === 'u' ? 'Owner (u)' : who === 'g' ? 'Group (g)' : 'Others (o)'}</strong>
                <div className="lw-chip-row">
                  {(['R', 'W', 'X'] as const).map((bit) => {
                    const key = `${who}${bit}` as keyof typeof perm;
                    return (
                      <button key={key} type="button" className={cx('lw-chip', perm[key] && 'active')} onClick={() => setPerm((p) => ({ ...p, [key]: !p[key] }))}>
                        {bit.toLowerCase()} ({bit === 'R' ? 4 : bit === 'W' ? 2 : 1})
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <StatusLine tone={perm.oW ? 'bad' : 'good'}>
            <code>chmod {octal} deploy.sh</code> — {perm.oW ? 'World-writable (others have w)! Never ship 777 or 666 on servers or SSH keys (SSH rejects private keys looser than 600).' : 'Safe permission mask. Use 600 for private keys/secrets and 755 for executable scripts.'}
          </StatusLine>
        </>
      )}

      {mode === 'semver' && (
        <>
          <div className="lw-chip-row">
            <button type="button" className={cx('lw-chip', rangeKind === 'caret' && 'active')} onClick={() => setRangeKind('caret')}>^2.4.1 (Caret)</button>
            <button type="button" className={cx('lw-chip', rangeKind === 'tilde' && 'active')} onClick={() => setRangeKind('tilde')}>~2.4.1 (Tilde)</button>
            <button type="button" className={cx('lw-chip', rangeKind === 'exact' && 'active')} onClick={() => setRangeKind('exact')}>2.4.1 (Pinned)</button>
          </div>
          <div className="lw-fs-kv-row">
            {['2.4.1', '2.4.9', '2.9.0', '3.0.0'].map((ver) => {
              const ok = rangeKind === 'caret' ? ver.startsWith('2.') : rangeKind === 'tilde' ? ver.startsWith('2.4.') : ver === '2.4.1';
              return <Pill key={ver} tone={ok ? 'good' : 'bad'}>{ver}: {ok ? 'allowed' : 'blocked'}</Pill>;
            })}
          </div>
          <StatusLine tone="info">
            In CI and production builds, always run <code>npm ci</code> so every machine installs the exact versions and SHA-512 integrity hashes locked in <code>package-lock.json</code>.
          </StatusLine>
        </>
      )}
    </WidgetShell>
  );
}

/* ================================================================ 3. HTTP Lifecycle & Seams */

type HttpPreset = 'waterfall' | 'seams' | 'fetch';

const SEAM_FAULTS = [
  { id: 'dns', label: 'Break DNS', code: 'NXDOMAIN', owner: 'DNS / Domain registrar', symptom: 'No TCP socket ever opens. dig returns NXDOMAIN or SERVFAIL.' },
  { id: 'port', label: 'Stop App Process', code: '502 Bad Gateway', owner: 'Origin app process', symptom: 'Reverse proxy is up on 443, but upstream on :3000 refused connection.' },
  { id: 'db', label: 'Hang Database', code: '504 Gateway Timeout', owner: 'DB lock / upstream latency', symptom: 'Proxy waited past its upstream timeout. Liveness (/healthz) still 200 if DB-free.' },
  { id: 'cors', label: 'Strip CORS Header', code: 'Browser CORS Error', owner: 'API response headers', symptom: 'curl returns 200 JSON, but browser blocks JS from reading the response.' },
  { id: 'overload', label: 'Drain / Overload', code: '503 Service Unavailable', owner: 'Load balancer / capacity', symptom: 'No healthy instances or shedding load intentionally — safe to retry with backoff.' },
];

export function HttpLifecycleLab({ spec }: { spec: WidgetSpec }) {
  const initial: HttpPreset = spec.preset === 'seams' || spec.preset === 'fetch' ? spec.preset : 'waterfall';
  const [mode, setMode] = useState<HttpPreset>(initial);
  const [rtt, setRtt] = useState(80);
  const [tls13, setTls13] = useState(true);
  const [faultId, setFaultId] = useState('port');
  const [aborted, setAborted] = useState(false);

  const dnsMs = rtt;
  const tcpMs = rtt;
  const tlsMs = tls13 ? rtt : rtt * 2;
  const httpMs = rtt + 35;
  const totalMs = dnsMs + tcpMs + tlsMs + httpMs;
  const fault = SEAM_FAULTS.find((f) => f.id === faultId) ?? SEAM_FAULTS[0];

  return (
    <WidgetShell
      tag="Network & HTTP"
      title={mode === 'waterfall' ? 'Price a cold HTTPS request in round trips' : mode === 'seams' ? 'Break one layer and name the failing seam' : 'Fetch streaming & AbortController budget'}
      subtitle={mode === 'waterfall' ? 'Drag the network RTT slider to compare fiber broadband (20 ms) against 4G mobile (240 ms).' : 'Every error code tells you which boundary broke — before you open a single log file.'}
      onReset={() => { setMode(initial); setRtt(80); setTls13(true); setFaultId('port'); setAborted(false); }}
    >
      <Seg
        label="HTTP lab mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'waterfall', label: 'RTT Waterfall' },
          { value: 'seams', label: 'Fault Seam Lab' },
          { value: 'fetch', label: 'Abort & Stream' },
        ]}
      />

      {mode === 'waterfall' && (
        <>
          <div className="lw-action-row">
            <label className="lw-fs-slider-label">
              Network RTT: <strong>{rtt} ms</strong>
              <input type="range" min={15} max={300} step={5} value={rtt} onChange={(e) => setRtt(Number(e.target.value))} />
            </label>
            <button type="button" className={cx('lw-chip', tls13 && 'active')} onClick={() => setTls13((v) => !v)}>
              {tls13 ? 'TLS 1.3 (1 RTT)' : 'TLS 1.2 (2 RTT)'}
            </button>
          </div>
          <div className="lw-fs-bars">
            {[
              { name: '1. DNS lookup', start: 0, dur: dnsMs, tone: 'info' },
              { name: '2. TCP SYN/ACK', start: dnsMs, dur: tcpMs, tone: 'warm' },
              { name: tls13 ? '3. TLS 1.3' : '3. TLS 1.2', start: dnsMs + tcpMs, dur: tlsMs, tone: 'accent' },
              { name: '4. HTTP TTFB', start: dnsMs + tcpMs + tlsMs, dur: httpMs, tone: 'good' },
            ].map((bar) => (
              <div key={bar.name} className="lw-fs-bar-row">
                <span className="lw-fs-bar-label">{bar.name}</span>
                <div className="lw-fs-bar-track">
                  <div
                    className={cx('lw-fs-bar-fill', bar.tone)}
                    style={{ left: `${(bar.start / totalMs) * 100}%`, width: `${Math.max(4, (bar.dur / totalMs) * 100)}%` }}
                  />
                </div>
                <span className="lw-fs-bar-val">{bar.dur} ms</span>
              </div>
            ))}
          </div>
          <StatusLine tone={totalMs > 700 ? 'warm' : 'good'}>
            <strong>Total TTFB: {totalMs} ms</strong> before HTML even starts parsing. Keep-Alive reuse and HTTP/2 multiplexing amortize steps 1–3 to 0 ms on subsequent requests.
          </StatusLine>
        </>
      )}

      {mode === 'seams' && (
        <>
          <div className="lw-chip-row">
            {SEAM_FAULTS.map((f) => (
              <button key={f.id} type="button" className={cx('lw-chip', faultId === f.id && 'active')} onClick={() => setFaultId(f.id)}>
                {f.label}
              </button>
            ))}
          </div>
          <div className="lw-fs-kv-row">
            <div className="lw-fs-stat"><small>Observed Error</small><strong>{fault.code}</strong></div>
            <div className="lw-fs-stat"><small>True Owner</small><strong>{fault.owner}</strong></div>
          </div>
          <StatusLine tone="bad">{fault.symptom}</StatusLine>
        </>
      )}

      {mode === 'fetch' && (
        <>
          <div className="lw-action-row">
            <button type="button" className={cx('lw-btn', !aborted && 'lw-btn-primary')} onClick={() => setAborted(false)}>
              <Play size={13} /> Stream Response (200)
            </button>
            <button type="button" className={cx('lw-btn', aborted && 'lw-btn-primary')} onClick={() => setAborted(true)}>
              <ShieldAlert size={13} /> Fire AbortController.abort()
            </button>
          </div>
          <div className="lw-fs-terminal">
            <div>&gt; fetch(&quot;/api/search?q=react&quot;, &#123; signal: AbortSignal.timeout(3000) &#125;)</div>
            <div>{aborted ? '✖ AbortError: previous in-flight request cancelled — stale response cannot overwrite newer search results!' : '✓ Chunk 1 (12 ms) → Chunk 2 (28 ms) → Chunk 3 (44 ms) · reader.read() done: true'}</div>
          </div>
          <StatusLine tone={aborted ? 'warm' : 'good'}>
            {aborted ? 'Cancelling superseded fetches eliminates out-of-order race conditions and frees the browser connection slot immediately.' : 'Streaming with response.body.getReader() lets the UI render partial results as bytes arrive instead of buffering megabytes in RAM.'}
          </StatusLine>
        </>
      )}
    </WidgetShell>
  );
}

/* ================================================================ 4. HTTP Cache, CSP & Storage */

type CachePreset = 'caching' | 'csp' | 'storage';

export function HttpCacheLab({ spec }: { spec: WidgetSpec }) {
  const initial: CachePreset = spec.preset === 'csp' || spec.preset === 'storage' ? spec.preset : 'caching';
  const [mode, setMode] = useState<CachePreset>(initial);
  const [age, setAge] = useState(45);
  const [etagMatch, setEtagMatch] = useState(true);
  const [cspNonce, setCspNonce] = useState(true);
  const [frameDeny, setFrameDeny] = useState(true);

  const maxAge = 60;
  const swr = 120;
  const cacheVerdict =
    age <= maxAge
      ? { label: 'FRESH HIT (0 ms origin)', tone: 'good' as const, note: `Age ${age}s ≤ max-age=${maxAge}s. Browser/CDN serves immediately without contacting origin.` }
      : age <= maxAge + swr
        ? { label: 'STALE-WHILE-REVALIDATE (instant + bg refresh)', tone: 'warm' as const, note: `Age ${age}s is inside the ${swr}s SWR window: user gets instant cached response while CDN refreshes asynchronously.` }
        : etagMatch
          ? { label: '304 NOT MODIFIED (body skipped)', tone: 'info' as const, note: `Expired (${age}s), so client sends If-None-Match. ETag matched → origin sends tiny 304 with 0-byte body.` }
          : { label: '200 MISS (full origin fetch)', tone: 'bad' as const, note: `Expired and ETag changed → origin computes and ships full payload with new ETag.` };

  return (
    <WidgetShell
      tag="Web Caching & Security"
      title={mode === 'caching' ? 'Simulate Cache-Control, SWR & ETag revalidation' : mode === 'csp' ? 'Test CSP & security headers against real attacks' : 'Choose the right browser storage mechanism'}
      subtitle="See exactly when a request hits cache, revalidates with 304, blocks injected XSS scripts, or leaks credentials."
      onReset={() => { setMode(initial); setAge(45); setEtagMatch(true); setCspNonce(true); setFrameDeny(true); }}
    >
      <Seg
        label="Cache and security mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'caching', label: 'HTTP Cache' },
          { value: 'csp', label: 'CSP Headers' },
          { value: 'storage', label: 'Browser Storage' },
        ]}
      />

      {mode === 'caching' && (
        <>
          <div className="lw-fs-cmd"><code>Cache-Control: public, max-age=60, stale-while-revalidate=120</code></div>
          <div className="lw-action-row">
            <label className="lw-fs-slider-label">
              Cached object age: <strong>{age}s</strong>
              <input type="range" min={0} max={240} step={5} value={age} onChange={(e) => setAge(Number(e.target.value))} />
            </label>
            <button type="button" className={cx('lw-chip', etagMatch && 'active')} onClick={() => setEtagMatch((v) => !v)}>
              ETag matches origin: {etagMatch ? 'Yes' : 'No'}
            </button>
          </div>
          <StatusLine tone={cacheVerdict.tone}><strong>{cacheVerdict.label}:</strong> {cacheVerdict.note}</StatusLine>
        </>
      )}

      {mode === 'csp' && (
        <>
          <div className="lw-chip-row">
            <button type="button" className={cx('lw-chip', cspNonce && 'active')} onClick={() => setCspNonce((v) => !v)}>
              <Lock size={12} /> script-src &apos;nonce-a9f2&apos; {cspNonce ? 'ON' : 'OFF (unsafe-inline)'}
            </button>
            <button type="button" className={cx('lw-chip', frameDeny && 'active')} onClick={() => setFrameDeny((v) => !v)}>
              <ShieldCheck size={12} /> frame-ancestors &apos;none&apos; {frameDeny ? 'ON' : 'OFF'}
            </button>
          </div>
          <div className="lw-fs-kv-row">
            <Pill tone={cspNonce ? 'good' : 'bad'}>Injected &lt;script&gt;alert(1)&lt;/script&gt;: {cspNonce ? 'BLOCKED by CSP' : 'EXECUTED (XSS!)'}</Pill>
            <Pill tone={frameDeny ? 'good' : 'bad'}>Hidden iframe Clickjacking: {frameDeny ? 'BLOCKED' : 'VULNERABLE'}</Pill>
          </div>
          <StatusLine tone={cspNonce && frameDeny ? 'good' : 'bad'}>
            <code>Content-Security-Policy: default-src &apos;self&apos;; script-src {cspNonce ? "&apos;nonce-a9f2&apos; &apos;strict-dynamic&apos;" : "&apos;unsafe-inline&apos;"}; frame-ancestors {frameDeny ? "&apos;none&apos;" : "*"}</code>
          </StatusLine>
        </>
      )}

      {mode === 'storage' && (
        <div className="lw-fs-table-wrap">
          <table className="lw-fs-table">
            <thead>
              <tr><th>Store</th><th>Capacity</th><th>Sent on HTTP?</th><th>JS / XSS readable?</th><th>Best for</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>HttpOnly Cookie</strong></td><td>~4 KB</td><td>Yes (auto)</td><td>No (HttpOnly)</td><td>Session IDs (with SameSite=Lax + Secure)</td></tr>
              <tr><td><strong>localStorage</strong></td><td>~5 MB</td><td>No</td><td>Yes (sync)</td><td>Non-sensitive UI prefs (theme, sidebar)</td></tr>
              <tr><td><strong>IndexedDB</strong></td><td>100s MB+</td><td>No</td><td>Yes (async)</td><td>Offline-first docs, blobs, sync queues</td></tr>
            </tbody>
          </table>
        </div>
      )}
    </WidgetShell>
  );
}

/* ================================================================ 5. CSS Layout, Render Pipeline & A11y */

type CssPreset = 'layout' | 'pipeline' | 'a11y' | 'media';

export function CssLayoutLab({ spec }: { spec: WidgetSpec }) {
  const initial: CssPreset =
    spec.preset === 'pipeline' || spec.preset === 'a11y' || spec.preset === 'media' ? spec.preset : 'layout';
  const [mode, setMode] = useState<CssPreset>(initial);
  const [justify, setJustify] = useState<'flex-start' | 'space-between' | 'center'>('space-between');
  const [animProp, setAnimProp] = useState<'transform' | 'left'>('transform');
  const [semanticBtn, setSemanticBtn] = useState(true);
  const [viewportW, setViewportW] = useState(768);

  const pickedImg = viewportW <= 480 ? 'hero-480.avif (22 KB)' : viewportW <= 960 ? 'hero-960.avif (54 KB)' : 'hero-1600.avif (118 KB)';

  return (
    <WidgetShell
      tag="Browser UI & Rendering"
      title={
        mode === 'layout' ? 'Flexbox alignment & intrinsic sizing'
          : mode === 'pipeline' ? 'Why transform hits 60fps while animating left janks'
            : mode === 'a11y' ? 'Compare <button> vs <div onClick> in the accessibility tree'
              : 'Responsive srcset + sizes image picker'
      }
      subtitle="See how the browser lays out boxes, schedules composite frames, and exposes semantics to assistive tech."
      onReset={() => { setMode(initial); setJustify('space-between'); setAnimProp('transform'); setSemanticBtn(true); setViewportW(768); }}
    >
      <Seg
        label="CSS and browser mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'layout', label: 'Flexbox / Grid' },
          { value: 'pipeline', label: 'Render Pipeline' },
          { value: 'a11y', label: 'A11y Tree' },
          { value: 'media', label: 'Responsive Media' },
        ]}
      />

      {mode === 'layout' && (
        <>
          <div className="lw-chip-row">
            {(['flex-start', 'center', 'space-between'] as const).map((j) => (
              <button key={j} type="button" className={cx('lw-chip', justify === j && 'active')} onClick={() => setJustify(j)}>
                justify-content: {j}
              </button>
            ))}
          </div>
          <div className="lw-fs-flex-stage" style={{ justifyContent: justify }}>
            <div className="lw-fs-flex-item">Nav</div>
            <div className="lw-fs-flex-item accent">Search</div>
            <div className="lw-fs-flex-item">Profile</div>
          </div>
          <StatusLine tone="info">Flexbox distributes free space along one axis (main axis); reach for CSS Grid when rows and columns must align simultaneously.</StatusLine>
        </>
      )}

      {mode === 'pipeline' && (
        <>
          <div className="lw-chip-row">
            <button type="button" className={cx('lw-chip', animProp === 'transform' && 'active')} onClick={() => setAnimProp('transform')}>Animate transform: translateX()</button>
            <button type="button" className={cx('lw-chip', animProp === 'left' && 'active')} onClick={() => setAnimProp('left')}>Animate left / width</button>
          </div>
          <div className="lw-fs-pipe-steps">
            <Pill tone="info">Style</Pill>
            <ArrowRight size={13} />
            <Pill tone={animProp === 'left' ? 'bad' : 'neutral'}>Layout {animProp === 'left' ? '(REFLOW!)' : '(skipped)'}</Pill>
            <ArrowRight size={13} />
            <Pill tone={animProp === 'left' ? 'bad' : 'neutral'}>Paint {animProp === 'left' ? '(REPAINT!)' : '(skipped)'}</Pill>
            <ArrowRight size={13} />
            <Pill tone="good">GPU Composite</Pill>
          </div>
          <StatusLine tone={animProp === 'transform' ? 'good' : 'bad'}>
            {animProp === 'transform'
              ? 'Compositor-only: runs off the main thread on the GPU, holding 60fps (16.6 ms budget) even when JS is busy.'
              : 'Layout thrashing: mutating geometry forces the browser to recompute every affected box and repaint pixels every single frame.'}
          </StatusLine>
        </>
      )}

      {mode === 'a11y' && (
        <>
          <div className="lw-chip-row">
            <button type="button" className={cx('lw-chip', semanticBtn && 'active')} onClick={() => setSemanticBtn(true)}>&lt;button type=&quot;button&quot;&gt;Save&lt;/button&gt;</button>
            <button type="button" className={cx('lw-chip', !semanticBtn && 'active')} onClick={() => setSemanticBtn(false)}>&lt;div onClick=&#123;save&#125;&gt;Save&lt;/div&gt;</button>
          </div>
          <div className="lw-fs-kv-row">
            <Pill tone={semanticBtn ? 'good' : 'bad'}>Role: {semanticBtn ? 'button' : 'generic (none)'}</Pill>
            <Pill tone={semanticBtn ? 'good' : 'bad'}>Tab Focusable: {semanticBtn ? 'Yes' : 'No'}</Pill>
            <Pill tone={semanticBtn ? 'good' : 'bad'}>Enter / Space: {semanticBtn ? 'Native' : 'Broken'}</Pill>
          </div>
          <StatusLine tone={semanticBtn ? 'good' : 'bad'}>
            {semanticBtn ? 'Screen reader announces: "Save, button". Keyboard, voice control, and focus rings work automatically.' : 'Invisible to keyboard-only users and announced as static text. Native HTML elements beat hand-rolled ARIA every time.'}
          </StatusLine>
        </>
      )}

      {mode === 'media' && (
        <>
          <label className="lw-fs-slider-label">
            Viewport width: <strong>{viewportW}px</strong>
            <input type="range" min={360} max={1440} step={40} value={viewportW} onChange={(e) => setViewportW(Number(e.target.value))} />
          </label>
          <StatusLine tone="good">
            Browser downloads <strong>{pickedImg}</strong> — always set explicit <code>width</code> &amp; <code>height</code> (or <code>aspect-ratio</code>) so CLS stays at 0.00.
          </StatusLine>
        </>
      )}
    </WidgetShell>
  );
}

/* ================================================================ 6. Design Tokens, Contrast & Motion */

type DesignPreset = 'hierarchy' | 'tokens' | 'motion' | 'density';

export function DesignTokensLab({ spec }: { spec: WidgetSpec }) {
  const initial: DesignPreset =
    spec.preset === 'tokens' || spec.preset === 'motion' || spec.preset === 'density' ? spec.preset : 'hierarchy';
  const [mode, setMode] = useState<DesignPreset>(initial);
  const [brand, setBrand] = useState<'paper' | 'emerald' | 'slate'>('emerald');
  const [density, setDensity] = useState<'comfortable' | 'compact'>('comfortable');
  const [easing, setEasing] = useState<'ease-out' | 'linear'>('ease-out');
  const [puckRight, setPuckRight] = useState(false);

  const tokenMap = {
    paper: { bg: '#F4F4F2', ink: '#0A0A09', accent: '#8A6414', ratio: '18.2:1 (AAA)' },
    emerald: { bg: '#E3EFE6', ink: '#06231B', accent: '#14705A', ratio: '14.1:1 (AAA)' },
    slate: { bg: '#16181D', ink: '#F1F0EA', accent: '#4FBF9F', ratio: '15.8:1 (AAA)' },
  }[brand];

  return (
    <WidgetShell
      tag="Design Engineering"
      title={mode === 'tokens' ? 'Primitive → Semantic token cascade & WCAG contrast' : mode === 'motion' ? 'Compare ease-out deceleration vs robotic linear motion' : mode === 'density' ? 'Switch table density & tabular numerals' : 'Spacing scale & visual hierarchy'}
      subtitle="Good engineering UI is measurable: contrast ratios, token indirection, tabular numbers, and purposeful motion."
      onReset={() => { setMode(initial); setBrand('emerald'); setDensity('comfortable'); setEasing('ease-out'); setPuckRight(false); }}
    >
      <Seg
        label="Design engineering mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'hierarchy', label: 'Hierarchy' },
          { value: 'tokens', label: 'Tokens & Contrast' },
          { value: 'motion', label: 'Motion Easing' },
          { value: 'density', label: 'Data Density' },
        ]}
      />

      {mode === 'tokens' && (
        <>
          <div className="lw-chip-row">
            {(['paper', 'emerald', 'slate'] as const).map((b) => (
              <button key={b} type="button" className={cx('lw-chip', brand === b && 'active')} onClick={() => setBrand(b)}>Theme: {b}</button>
            ))}
          </div>
          <div className="lw-fs-token-preview" style={{ background: tokenMap.bg, color: tokenMap.ink, borderColor: tokenMap.accent }}>
            <span style={{ color: tokenMap.accent, fontWeight: 700, fontSize: '0.78rem' }}>--accent-strong: {tokenMap.accent}</span>
            <strong>Component reads semantic tokens, never raw hex</strong>
            <small>Contrast ratio: {tokenMap.ratio} (WCAG AA requires ≥ 4.5:1)</small>
          </div>
        </>
      )}

      {mode === 'motion' && (
        <>
          <div className="lw-chip-row">
            <button type="button" className={cx('lw-chip', easing === 'ease-out' && 'active')} onClick={() => setEasing('ease-out')}>cubic-bezier(0.22, 1, 0.36, 1) (snappy)</button>
            <button type="button" className={cx('lw-chip', easing === 'linear' && 'active')} onClick={() => setEasing('linear')}>linear (robotic)</button>
            <button type="button" className="lw-btn lw-btn-primary lw-btn-sm" onClick={() => setPuckRight((v) => !v)}>Trigger 240ms transition</button>
          </div>
          <div className="lw-fs-motion-track">
            <div
              className="lw-fs-motion-puck"
              style={{
                transform: puckRight ? 'translateX(220px)' : 'translateX(0px)',
                transitionTimingFunction: easing === 'ease-out' ? 'cubic-bezier(0.22, 1, 0.36, 1)' : 'linear',
              }}
            />
          </div>
          <StatusLine tone="info">UI entrances should decelerate (ease-out, 150–260ms) so the interface feels immediately responsive, and always honor <code>prefers-reduced-motion</code>.</StatusLine>
        </>
      )}

      {mode === 'density' && (
        <>
          <div className="lw-chip-row">
            <button type="button" className={cx('lw-chip', density === 'comfortable' && 'active')} onClick={() => setDensity('comfortable')}>Comfortable (44px rows)</button>
            <button type="button" className={cx('lw-chip', density === 'compact' && 'active')} onClick={() => setDensity('compact')}>Compact (32px rows)</button>
          </div>
          <div className="lw-fs-table-wrap">
            <table className={cx('lw-fs-table', density === 'compact' && 'compact')}>
              <thead><tr><th>Service</th><th>Status</th><th className="num">p95 (ms)</th><th className="num">Req/s</th></tr></thead>
              <tbody>
                <tr><td>checkout-api</td><td><Pill tone="good">Healthy</Pill></td><td className="num">42.1</td><td className="num">1,284</td></tr>
                <tr><td>ledger-worker</td><td><Pill tone="warm">Lagging</Pill></td><td className="num">189.4</td><td className="num">412</td></tr>
              </tbody>
            </table>
          </div>
          <StatusLine tone="good">Right-align numeric columns and apply <code>font-variant-numeric: tabular-nums</code> so decimal points stack vertically for instant scanning.</StatusLine>
        </>
      )}

      {mode === 'hierarchy' && (
        <div className="lw-fs-kv-row">
          <div className="lw-fs-stat"><small>Spacing Base</small><strong>4px / 8px grid</strong></div>
          <div className="lw-fs-stat"><small>Inner Gap &lt; Outer Gap</small><strong>Proximity rule</strong></div>
          <div className="lw-fs-stat"><small>Readable Measure</small><strong>60–75 ch</strong></div>
          <StatusLine tone="info">When every element is bold and large, nothing stands out. Establish hierarchy with size, weight, ink opacity (3 levels), and whitespace before adding borders.</StatusLine>
        </div>
      )}
    </WidgetShell>
  );
}
