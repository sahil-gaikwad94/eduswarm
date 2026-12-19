import { useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { StatusLine, WidgetShell } from './shared';

/* ================================================================ events */

type Event =
  | { kind: 'call'; fn: string; arg: number; depth: number; pending: string }
  | { kind: 'return'; fn: string; arg: number; depth: number; value: number };

type Preset = { id: string; label: string; template: string; max: number; events: (n: number) => Event[] };

function factorialEvents(n: number): Event[] {
  const events: Event[] = [];
  const rec = (k: number, depth: number): number => {
    events.push({ kind: 'call', fn: 'fact', arg: k, depth, pending: k <= 1 ? 'base case → 1' : `${k} × fact(${k - 1})` });
    const value = k <= 1 ? 1 : k * rec(k - 1, depth + 1);
    events.push({ kind: 'return', fn: 'fact', arg: k, depth, value });
    return value;
  };
  rec(n, 0);
  return events;
}

function fibEvents(n: number): Event[] {
  const events: Event[] = [];
  const rec = (k: number, depth: number): number => {
    events.push({ kind: 'call', fn: 'fib', arg: k, depth, pending: k < 2 ? 'base case' : `fib(${k - 1}) + fib(${k - 2})` });
    const value = k < 2 ? k : rec(k - 1, depth + 1) + rec(k - 2, depth + 1);
    events.push({ kind: 'return', fn: 'fib', arg: k, depth, value });
    return value;
  };
  rec(n, 0);
  return events;
}

const PRESETS: Preset[] = [
  { id: 'fact', label: 'Factorial', template: 'fact(n) = n ≤ 1 ? 1 : n · fact(n − 1)', max: 6, events: factorialEvents },
  { id: 'fib', label: 'Fibonacci', template: 'fib(n) = n < 2 ? n : fib(n − 1) + fib(n − 2)', max: 6, events: fibEvents },
];

/* ================================================================ widget */

export function CallStackLab({ spec }: { spec: WidgetSpec }) {
  const initial = PRESETS.find((preset) => preset.id === spec.preset) ?? PRESETS[0];
  const [id, setId] = useState(initial.id);
  const [n, setN] = useState(4);
  const [step, setStep] = useState(0);
  const preset = PRESETS.find((item) => item.id === id) ?? PRESETS[0];
  const events = preset.events(n);
  const index = Math.min(step, events.length - 1);
  const current = events[index];

  // Replay up to the current event to rebuild the stack.
  const frames: Array<{ fn: string; arg: number; pending: string }> = [];
  for (let i = 0; i <= index; i += 1) {
    const event = events[i];
    if (event.kind === 'call') frames.push({ fn: event.fn, arg: event.arg, pending: event.pending });
    else frames.pop();
  }
  const lastReturn = current.kind === 'return' ? current : null;
  const calls = events.slice(0, index + 1).filter((event) => event.kind === 'call').length;
  const returns = events.slice(0, index + 1).filter((event) => event.kind === 'return').length;
  const maxDepth = Math.max(...events.slice(0, index + 1).map((event) => event.depth + 1));
  const finished = index === events.length - 1;
  const result = finished && events[events.length - 1].kind === 'return' ? (events[events.length - 1] as { value: number }).value : null;

  const choose = (next: Preset) => { setId(next.id); setStep(0); };
  const changeN = (value: number) => { setN(value); setStep(0); };

  return (
    <WidgetShell
      tag="call stack"
      title="Descend, then combine on the way back"
      subtitle="Each call pushes a frame; each return pops one and hands its value to the caller. Step through and watch the pile grow and unwind."
      onReset={() => { setId(initial.id); setN(4); setStep(0); }}
    >
      <div className="lw-chip-row">
        {PRESETS.map((item) => (
          <button key={item.id} type="button" className={cx('lw-chip', item.id === id && 'active')} onClick={() => choose(item)}>{item.label}</button>
        ))}
        {Array.from({ length: preset.max }, (_, i) => i + 1).map((value) => (
          <button key={value} type="button" className={cx('lw-chip', n === value && 'active')} onClick={() => changeN(value)}>n = {value}</button>
        ))}
      </div>
      <div className="lw-isa-instruction"><b>{preset.template}</b></div>
      <div className="lw-cs-stage">
        <div className="lw-cs-stack" aria-label="Call stack, top frame first">
          <span className="lw-mini-label">stack (top first)</span>
          {frames.length === 0 && <span className="lw-mono-hint">empty</span>}
          {frames.slice().reverse().map((frame, i) => (
            <div key={frames.length - i} className={cx('lw-cs-frame', i === 0 && 'top')}>
              <b>{frame.fn}({frame.arg})</b>
              <small>{frame.pending}</small>
            </div>
          ))}
        </div>
        <div className="lw-cs-side">
          <div className="lw-cs-event">
            <span className={cx('lw-cs-badge', current.kind)}>{current.kind}</span>
            <p>
              {current.kind === 'call'
                ? `call ${current.fn}(${current.arg}) pushes a frame at depth ${current.depth + 1}.`
                : `return ${current.fn}(${current.arg}) = ${current.value}; the frame pops and the value flows to the caller.`}
            </p>
          </div>
          {lastReturn && <div className="lw-cs-return">returning {lastReturn.value} from {lastReturn.fn}({lastReturn.arg})</div>}
          <div className="lw-stat-grid">
            <div className="lw-stat"><span>calls so far</span><b>{calls}</b></div>
            <div className="lw-stat"><span>returns so far</span><b>{returns}</b></div>
            <div className="lw-stat"><span>max depth</span><b>{maxDepth}</b></div>
            <div className="lw-stat"><span>result</span><b>{result ?? 'pending'}</b></div>
          </div>
          <div className="lw-mono-hint">step {index + 1} / {events.length}</div>
        </div>
      </div>
      <div className="lw-action-row">
        <button type="button" className="lw-btn" onClick={() => setStep(Math.max(0, index - 1))} disabled={index === 0}><ChevronLeft size={12} /> back</button>
        <button type="button" className="lw-btn lw-btn-primary" onClick={() => setStep(Math.min(events.length - 1, index + 1))} disabled={index >= events.length - 1}>step <ChevronRight size={12} /></button>
        <button type="button" className="lw-btn" onClick={() => setStep(events.length - 1)}>run all</button>
        <button type="button" className="lw-btn lw-btn-ghost" onClick={() => setStep(0)}><RotateCcw size={12} /> start</button>
      </div>
      <StatusLine tone={finished ? 'good' : 'info'}>
        {finished
          ? `Done: ${preset.label.toLowerCase()}(${n}) = ${result}, after ${calls} calls and ${returns} returns. Maximum stack depth ${maxDepth}.`
          : `Stack depth ${frames.length}; the deepest point so far is ${maxDepth}. Each frame waits for its recursive call before it can finish.`}
      </StatusLine>
      <p className="lw-note">The stack is why recursion uses memory proportional to depth: a linear recursion like factorial needs n frames, while tree recursion like naive fib has depth n but far more calls (exponential time).</p>
    </WidgetShell>
  );
}
