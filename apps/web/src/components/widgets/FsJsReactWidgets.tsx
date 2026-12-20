import { useState } from 'react';
import { ChevronLeft, ChevronRight, Cpu, Layers, RefreshCw, Zap } from 'lucide-react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Pill, Seg, StatusLine, WidgetShell } from './shared';

/* ================================================================ 7. JS Event Loop, Closures & Prototypes */

type LoopPreset = 'loop' | 'closure' | 'proto';

const LOOP_STEPS = [
  { line: 0, stack: ['main()'], micro: [], macro: [], log: ['1: sync start'], note: 'Synchronous code runs straight on the Call Stack.' },
  { line: 1, stack: ['main()', 'setTimeout(cb, 0)'], micro: [], macro: ['timeout cb'], log: ['1: sync start'], note: 'setTimeout hands the timer to the host; its callback enters the Macrotask Queue.' },
  { line: 2, stack: ['main()', 'Promise.resolve().then(cb)'], micro: ['promise cb'], macro: ['timeout cb'], log: ['1: sync start'], note: 'Promise callbacks enter the Microtask Queue — which always drains BEFORE the next macrotask.' },
  { line: 3, stack: [], micro: ['promise cb'], macro: ['timeout cb'], log: ['1: sync start', '4: sync end'], note: 'Call Stack is now empty. Before painting or taking a macrotask, the runtime drains ALL microtasks.' },
  { line: 4, stack: ['promise cb()'], micro: [], macro: ['timeout cb'], log: ['1: sync start', '4: sync end', '3: microtask'], note: 'Microtask runs first! Infinite microtasks (recursive queueMicrotask) will starve rendering and timers.' },
  { line: 5, stack: ['timeout cb()'], micro: [], macro: [], log: ['1: sync start', '4: sync end', '3: microtask', '2: macrotask'], note: 'Only after the Microtask Queue is completely empty does the Event Loop pop the Macrotask.' },
];

export function EventLoopLab({ spec }: { spec: WidgetSpec }) {
  const initial: LoopPreset = spec.preset === 'closure' || spec.preset === 'proto' ? spec.preset : 'loop';
  const [mode, setMode] = useState<LoopPreset>(initial);
  const [step, setStep] = useState(0);
  const [loopVar, setLoopVar] = useState<'let' | 'var'>('let');
  const [callStyle, setCallStyle] = useState<'method' | 'detached' | 'bound' | 'arrow'>('method');

  const cur = LOOP_STEPS[Math.min(step, LOOP_STEPS.length - 1)];

  const thisOutcome = {
    method: { val: 'user.name ("Asha")', tone: 'good' as const, note: 'Implicit binding: called as user.greet(), so this is the object left of the dot.' },
    detached: { val: 'undefined (TypeError in strict mode!)', tone: 'bad' as const, note: 'const fn = user.greet; fn() loses the dot — this becomes undefined in ES modules / strict mode.' },
    bound: { val: 'user.name ("Asha")', tone: 'good' as const, note: 'Explicit binding via .bind(user) or .call(user) locks this regardless of how fn is later invoked.' },
    arrow: { val: 'Enclosing lexical this', tone: 'info' as const, note: 'Arrow functions have no own this; they capture this from the surrounding lexical scope at definition time.' },
  }[callStyle];

  return (
    <WidgetShell
      tag="JavaScript Runtime"
      title={mode === 'loop' ? 'Step through the Event Loop: Stack, Microtasks & Macrotasks' : mode === 'closure' ? 'Why var breaks loop callbacks while let creates fresh closure cells' : 'How this binding actually resolves at call time'}
      subtitle="JavaScript execution order and scope are deterministic once you see the queues and lexical environments."
      onReset={() => { setMode(initial); setStep(0); setLoopVar('let'); setCallStyle('method'); }}
    >
      <Seg
        label="JS runtime mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'loop', label: 'Event Loop' },
          { value: 'closure', label: 'Closures (var vs let)' },
          { value: 'proto', label: 'this & Prototypes' },
        ]}
      />

      {mode === 'loop' && (
        <>
          <div className="lw-fs-grid-3">
            <div className="lw-fs-box">
              <strong>Call Stack</strong>
              {cur.stack.length ? cur.stack.map((s) => <Pill key={s} tone="info">{s}</Pill>) : <small>(empty)</small>}
            </div>
            <div className="lw-fs-box">
              <strong>Microtask Queue</strong>
              {cur.micro.length ? cur.micro.map((s) => <Pill key={s} tone="good">{s}</Pill>) : <small>(empty)</small>}
            </div>
            <div className="lw-fs-box">
              <strong>Macrotask Queue</strong>
              {cur.macro.length ? cur.macro.map((s) => <Pill key={s} tone="warm">{s}</Pill>) : <small>(empty)</small>}
            </div>
          </div>
          <div className="lw-fs-terminal">Console: {cur.log.join('  →  ')}</div>
          <div className="lw-action-row">
            <button type="button" className="lw-btn" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}><ChevronLeft size={13} /> Back</button>
            <button type="button" className="lw-btn lw-btn-primary" onClick={() => setStep((s) => Math.min(LOOP_STEPS.length - 1, s + 1))} disabled={step >= LOOP_STEPS.length - 1}>Step <ChevronRight size={13} /></button>
            <span className="lw-mono-hint">step {step + 1} / {LOOP_STEPS.length}</span>
          </div>
          <StatusLine tone="info">{cur.note}</StatusLine>
        </>
      )}

      {mode === 'closure' && (
        <>
          <div className="lw-chip-row">
            <button type="button" className={cx('lw-chip', loopVar === 'let' && 'active')} onClick={() => setLoopVar('let')}>for (let i = 0; i &lt; 3; i++)</button>
            <button type="button" className={cx('lw-chip', loopVar === 'var' && 'active')} onClick={() => setLoopVar('var')}>for (var i = 0; i &lt; 3; i++)</button>
          </div>
          <div className="lw-fs-terminal">
            <div>Callbacks log after 10ms: <strong>{loopVar === 'let' ? '0, 1, 2' : '3, 3, 3'}</strong></div>
          </div>
          <StatusLine tone={loopVar === 'let' ? 'good' : 'bad'}>
            {loopVar === 'let'
              ? 'let is block-scoped: JavaScript allocates a fresh lexical binding cell for each iteration, so each callback closes over its own i.'
              : 'var is function-scoped: all three callbacks close over the exact same single cell, which already holds 3 when timers fire.'}
          </StatusLine>
        </>
      )}

      {mode === 'proto' && (
        <>
          <div className="lw-chip-row">
            {(['method', 'detached', 'bound', 'arrow'] as const).map((st) => (
              <button key={st} type="button" className={cx('lw-chip', callStyle === st && 'active')} onClick={() => setCallStyle(st)}>
                {st === 'method' ? 'user.greet()' : st === 'detached' ? 'const f = user.greet; f()' : st === 'bound' ? 'user.greet.bind(user)()' : '() => this.name'}
              </button>
            ))}
          </div>
          <StatusLine tone={thisOutcome.tone}><strong>Resolved this:</strong> {thisOutcome.val} — {thisOutcome.note}</StatusLine>
        </>
      )}
    </WidgetShell>
  );
}

/* ================================================================ 8. TypeScript Narrowing, GC, Regex & TZ */

type TsPreset = 'narrowing' | 'gc' | 'regex' | 'tz';

export function TsNarrowingLab({ spec }: { spec: WidgetSpec }) {
  const initial: TsPreset =
    spec.preset === 'gc' || spec.preset === 'regex' || spec.preset === 'tz' ? spec.preset : 'narrowing';
  const [mode, setMode] = useState<TsPreset>(initial);
  const [branch, setBranch] = useState<'ok' | 'err' | 'loading'>('ok');
  const [leakListener, setLeakListener] = useState(true);
  const [greedy, setGreedy] = useState(true);

  const regexStr = '<b>one</b> and <b>two</b>';
  const regexMatch = greedy ? '<b>one</b> and <b>two</b>' : '<b>one</b>';

  return (
    <WidgetShell
      tag="TypeScript & Runtime"
      title={
        mode === 'narrowing' ? 'Discriminated union control-flow narrowing'
          : mode === 'gc' ? 'Mark-and-sweep GC reachability & listener leaks'
            : mode === 'regex' ? 'Greedy (.*) vs Lazy (.*?) matching'
              : 'UTC epoch vs local timezone & DST traps'
      }
      subtitle="Catch entire classes of production bugs before deploy by understanding narrowing, reachability, and time."
      onReset={() => { setMode(initial); setBranch('ok'); setLeakListener(true); setGreedy(true); }}
    >
      <Seg
        label="TS and JS craft mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'narrowing', label: 'TS Narrowing' },
          { value: 'gc', label: 'GC & Leaks' },
          { value: 'regex', label: 'Regex Greedy' },
          { value: 'tz', label: 'Timezones' },
        ]}
      />

      {mode === 'narrowing' && (
        <>
          <div className="lw-chip-row">
            {(['ok', 'err', 'loading'] as const).map((b) => (
              <button key={b} type="button" className={cx('lw-chip', branch === b && 'active')} onClick={() => setBranch(b)}>
                state.status === &apos;{b}&apos;
              </button>
            ))}
          </div>
          <div className="lw-fs-terminal">
            {branch === 'ok' && 'Narrowed type: { status: "ok"; data: User[] } — state.data is guaranteed defined!'}
            {branch === 'err' && 'Narrowed type: { status: "err"; message: string } — state.data is a compile-time error.'}
            {branch === 'loading' && 'Narrowed type: { status: "loading" } — adding a 4th status breaks assertNever(state) at compile time.'}
          </div>
          <StatusLine tone="good">Discriminated unions replace bags of optional booleans (<code>isLoading?</code>, <code>error?</code>, <code>data?</code>) so impossible states cannot compile.</StatusLine>
        </>
      )}

      {mode === 'gc' && (
        <>
          <div className="lw-chip-row">
            <button type="button" className={cx('lw-chip', leakListener && 'active')} onClick={() => setLeakListener(true)}>window.addEventListener (forgot cleanup)</button>
            <button type="button" className={cx('lw-chip', !leakListener && 'active')} onClick={() => setLeakListener(false)}>AbortController / removeEventListener</button>
          </div>
          <StatusLine tone={leakListener ? 'bad' : 'good'}>
            {leakListener
              ? 'ROOT (window) → listener closure → detached DOM subtree (4 MB). GC cannot sweep it because a root still holds a strong reference!'
              : 'Reference severed on unmount → detached subtree is unreachable from GC roots and reclaimed on the next sweep.'}
          </StatusLine>
        </>
      )}

      {mode === 'regex' && (
        <>
          <div className="lw-chip-row">
            <button type="button" className={cx('lw-chip', greedy && 'active')} onClick={() => setGreedy(true)}>/&lt;b&gt;.*&lt;\/b&gt;/ (Greedy)</button>
            <button type="button" className={cx('lw-chip', !greedy && 'active')} onClick={() => setGreedy(false)}>/&lt;b&gt;.*?&lt;\/b&gt;/ (Lazy)</button>
          </div>
          <div className="lw-fs-terminal">Input: {regexStr}<br />First match: <strong>{regexMatch}</strong></div>
          <StatusLine tone={greedy ? 'warm' : 'good'}>
            {greedy ? 'Greedy .* swallows everything to the LAST </b> on the line. Nested quantifiers like (a+)+ can trigger catastrophic backtracking (ReDoS).' : 'Lazy .*? stops at the FIRST </b>. Always prefer negated character classes like /<b>[^<]*<\\/b>/ for predictable linear-time matching.'}
          </StatusLine>
        </>
      )}

      {mode === 'tz' && (
        <div className="lw-fs-kv-row">
          <div className="lw-fs-stat"><small>Store in DB</small><strong>UTC ISO / Epoch ms</strong></div>
          <div className="lw-fs-stat"><small>Future local meetings</small><strong>Wall time + IANA TZ</strong></div>
          <div className="lw-fs-stat"><small>Format for user</small><strong>Intl.DateTimeFormat</strong></div>
          <StatusLine tone="info">Never assume a day is 86,400,000 ms (DST days are 23h or 25h). Store past instants in UTC, and store future user-scheduled events with their IANA zone (e.g., <code>Asia/Kolkata</code>).</StatusLine>
        </div>
      )}
    </WidgetShell>
  );
}

/* ================================================================ 9. React Reconciliation, Hooks & RSC */

type ReactPreset = 'reconcile' | 'hooks' | 'rsc' | 'suspense' | 'query';

export function ReactRenderLab({ spec }: { spec: WidgetSpec }) {
  const initial: ReactPreset =
    spec.preset === 'hooks' || spec.preset === 'rsc' || spec.preset === 'suspense' || spec.preset === 'query'
      ? spec.preset
      : 'reconcile';
  const [mode, setMode] = useState<ReactPreset>(initial);
  const [memoChild, setMemoChild] = useState(false);
  const [inlineObj, setInlineObj] = useState(true);
  const [renders, setRenders] = useState(1);
  const [clientBoundary, setClientBoundary] = useState<'page' | 'leaf'>('leaf');
  const [useTrans, setUseTrans] = useState(true);

  const childSkips = memoChild && !inlineObj;

  return (
    <WidgetShell
      tag="React Architecture"
      title={
        mode === 'reconcile' ? 'Watch why React re-renders child components'
          : mode === 'rsc' ? 'Server vs Client boundary: where does your JS bundle go?'
            : mode === 'hooks' ? 'Effect cleanup & stale closure detector'
              : mode === 'suspense' ? 'Blocking render vs useTransition + Suspense'
                : 'Server-state cache lifecycle (staleTime vs gcTime)'
      }
      subtitle="Master React by predicting renders, bundle boundaries, and async state before touching DevTools."
      onReset={() => { setMode(initial); setMemoChild(false); setInlineObj(true); setRenders(1); setClientBoundary('leaf'); setUseTrans(true); }}
    >
      <Seg
        label="React lab mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'reconcile', label: 'Re-renders' },
          { value: 'rsc', label: 'RSC Boundary' },
          { value: 'hooks', label: 'Hooks' },
          { value: 'suspense', label: 'Suspense' },
          { value: 'query', label: 'Server Cache' },
        ]}
      />

      {mode === 'reconcile' && (
        <>
          <div className="lw-action-row">
            <button type="button" className="lw-btn lw-btn-primary" onClick={() => setRenders((r) => r + 1)}>
              <RefreshCw size={13} /> Parent setState (count={renders})
            </button>
            <button type="button" className={cx('lw-chip', memoChild && 'active')} onClick={() => setMemoChild((v) => !v)}>
              React.memo(Chart): {memoChild ? 'ON' : 'OFF'}
            </button>
            <button type="button" className={cx('lw-chip', !inlineObj && 'active')} onClick={() => setInlineObj((v) => !v)}>
              Props: {inlineObj ? 'style={{ color }} (new ref!)' : 'stable const ref'}
            </button>
          </div>
          <div className="lw-fs-kv-row">
            <Pill tone="warm">&lt;Dashboard /&gt;: rendered {renders}×</Pill>
            <Pill tone={childSkips ? 'good' : 'bad'}>&lt;HeavyChart /&gt;: {childSkips ? 'SKIPPED (memo hit)' : `rendered ${renders}×`}</Pill>
          </div>
          <StatusLine tone={childSkips ? 'good' : 'warm'}>
            {childSkips
              ? 'Shallow prop comparison passed! Even better than memo: move state down into the leaf component that actually needs it.'
              : memoChild
                ? 'React.memo is defeated! Passing an inline object literal creates a fresh reference every render (Object.is(prev, next) === false).'
                : 'Default React rule: when a parent renders, React recursively renders all children unless memoized or passed via children prop.'}
          </StatusLine>
        </>
      )}

      {mode === 'rsc' && (
        <>
          <div className="lw-chip-row">
            <button type="button" className={cx('lw-chip', clientBoundary === 'page' && 'active')} onClick={() => setClientBoundary('page')}>&apos;use client&apos; at Page Root</button>
            <button type="button" className={cx('lw-chip', clientBoundary === 'leaf' && 'active')} onClick={() => setClientBoundary('leaf')}>&apos;use client&apos; pushed to Interactive Leaf</button>
          </div>
          <div className="lw-fs-kv-row">
            <div className="lw-fs-stat"><small>Client JS Shipped</small><strong>{clientBoundary === 'page' ? '184 KB' : '14 KB'}</strong></div>
            <div className="lw-fs-stat"><small>Direct DB / Secrets Access</small><strong>{clientBoundary === 'page' ? 'No (needs API route)' : 'Yes (Server Component)'}</strong></div>
          </div>
          <StatusLine tone={clientBoundary === 'leaf' ? 'good' : 'warm'}>
            {clientBoundary === 'leaf'
              ? 'Markdown parser, syntax highlighter, and DB queries stay 100% on the server (0 KB to browser). Only the tiny <LikeButton /> ships JS.'
              : 'Putting "use client" at the top drags every imported library into the browser bundle and forces client-side fetch waterfalls.'}
          </StatusLine>
        </>
      )}

      {mode === 'hooks' && (
        <StatusLine tone="info">
          <strong>The Effect Rule:</strong> If a value can be computed from props/state during render, do NOT put it in <code>useEffect</code> + <code>setState</code>. Use effects only to synchronize with external systems (subscriptions, DOM, network) — and always return a cleanup function.
        </StatusLine>
      )}

      {mode === 'suspense' && (
        <>
          <div className="lw-chip-row">
            <button type="button" className={cx('lw-chip', useTrans && 'active')} onClick={() => setUseTrans(true)}>startTransition(() =&gt; setFilter(q))</button>
            <button type="button" className={cx('lw-chip', !useTrans && 'active')} onClick={() => setUseTrans(false)}>Urgent setFilter(q) directly</button>
          </div>
          <StatusLine tone={useTrans ? 'good' : 'bad'}>
            {useTrans
              ? 'Keystrokes stay urgent (INP < 16 ms) while the heavy list re-render yields to the browser between slices and keeps the previous UI visible.'
              : 'Every keystroke blocks the main thread for 180 ms — the input feels frozen and INP degrades into the red zone.'}
          </StatusLine>
        </>
      )}

      {mode === 'query' && (
        <div className="lw-fs-kv-row">
          <div className="lw-fs-stat"><small>staleTime: 60s</small><strong>Fresh → 0 network</strong></div>
          <div className="lw-fs-stat"><small>After 60s</small><strong>Instant cache + bg refetch</strong></div>
          <div className="lw-fs-stat"><small>Optimistic mutation</small><strong>Update UI → rollback on err</strong></div>
        </div>
      )}
    </WidgetShell>
  );
}

/* ================================================================ 10. PWA, Offline Sync & State Machines */

type PwaPreset = 'sw' | 'sync' | 'fsm' | 'wasm';

const FSM_STATES: Record<string, { label: string; next: Array<{ ev: string; to: string }> }> = {
  idle: { label: 'idle', next: [{ ev: 'FETCH', to: 'loading' }] },
  loading: { label: 'loading', next: [{ ev: 'RESOLVE', to: 'success' }, { ev: 'REJECT', to: 'error' }, { ev: 'CANCEL', to: 'idle' }] },
  success: { label: 'success', next: [{ ev: 'REFETCH', to: 'loading' }] },
  error: { label: 'error', next: [{ ev: 'RETRY', to: 'loading' }] },
};

export function PwaOfflineLab({ spec }: { spec: WidgetSpec }) {
  const initial: PwaPreset =
    spec.preset === 'sync' || spec.preset === 'fsm' || spec.preset === 'wasm' ? spec.preset : 'sw';
  const [mode, setMode] = useState<PwaPreset>(initial);
  const [swStrat, setSwStrat] = useState<'cache-first' | 'network-first' | 'swr'>('swr');
  const [online, setOnline] = useState(true);
  const [fsmState, setFsmState] = useState('idle');

  const swResult =
    swStrat === 'cache-first'
      ? 'Returns cached asset in ~2 ms (best for hashed immutable JS/CSS/fonts; never for live API data).'
      : swStrat === 'network-first'
        ? (online ? 'Fetches fresh JSON from network and updates cache (best for balances/orders).' : 'Network offline → gracefully falls back to last cached snapshot!')
        : (online ? 'Returns cached data immediately (~2 ms) AND refreshes cache in background for next view.' : 'Offline → serves cached data immediately, skips background refresh.');

  return (
    <WidgetShell
      tag="Advanced Frontend"
      title={mode === 'sw' ? 'Service Worker caching strategies (Online vs Offline)' : mode === 'fsm' ? 'Finite State Machine: make impossible UI states unrepresentable' : mode === 'sync' ? 'Offline-first mutation queue & conflict resolution' : 'When WebAssembly actually beats JavaScript'}
      subtitle="Build resilient client apps that survive flaky trains, rapid clicks, and heavy compute."
      onReset={() => { setMode(initial); setSwStrat('swr'); setOnline(true); setFsmState('idle'); }}
    >
      <Seg
        label="Advanced frontend mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'sw', label: 'Service Worker' },
          { value: 'fsm', label: 'State Machine' },
          { value: 'sync', label: 'Offline Sync' },
          { value: 'wasm', label: 'WASM / MFE' },
        ]}
      />

      {mode === 'sw' && (
        <>
          <div className="lw-chip-row">
            {(['cache-first', 'network-first', 'swr'] as const).map((s) => (
              <button key={s} type="button" className={cx('lw-chip', swStrat === s && 'active')} onClick={() => setSwStrat(s)}>{s}</button>
            ))}
            <button type="button" className={cx('lw-chip', !online && 'active')} onClick={() => setOnline((v) => !v)}>
              Network: {online ? 'Online' : 'Offline'}
            </button>
          </div>
          <StatusLine tone={online ? 'good' : 'warm'}>{swResult}</StatusLine>
        </>
      )}

      {mode === 'fsm' && (
        <>
          <div className="lw-fs-kv-row">
            <Pill tone="info"><Layers size={12} /> Current state: <strong>{fsmState}</strong></Pill>
            {FSM_STATES[fsmState].next.map((t) => (
              <button key={t.ev} type="button" className="lw-btn lw-btn-sm" onClick={() => setFsmState(t.to)}>
                <Zap size={12} /> {t.ev} → {t.to}
              </button>
            ))}
          </div>
          <StatusLine tone="good">Notice you can NEVER enter <code>isLoading && isError</code> simultaneously — every transition is explicitly enumerated.</StatusLine>
        </>
      )}

      {mode === 'sync' && (
        <StatusLine tone="info">
          <strong>Offline-first pattern:</strong> Write mutations to IndexedDB immediately (optimistic UI) → append an idempotent operation with a client UUID to an outbox queue → replay in order on reconnect → resolve concurrent edits via field-level merge or CRDTs instead of blind whole-row overwrite.
        </StatusLine>
      )}

      {mode === 'wasm' && (
        <div className="lw-fs-kv-row">
          <div className="lw-fs-stat"><small><Cpu size={12} /> WASM Wins</small><strong>Image/video codecs, SQLite, physics, CAD</strong></div>
          <div className="lw-fs-stat"><small>JS Wins</small><strong>DOM manipulation, JSON API glue</strong></div>
          <StatusLine tone="info">Crossing the JS↔WASM boundary has marshaling overhead. Batch large contiguous buffers in linear memory rather than making thousands of tiny calls per frame.</StatusLine>
        </div>
      )}
    </WidgetShell>
  );
}
