import { useMemo, useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Seg, StatusLine, WidgetShell } from './shared';

/* ================================================================ automata */

type Preset = 'even1s' | 'ends01' | 'div3' | 'ident';
type Dfa = { title: string; alphabet: string; states: string[]; start: string; accept: string[]; trans: Record<string, Record<string, string>>; examples: Array<{ input: string; verdict: string; why: string }> };

const DFAS: Record<Preset, Dfa> = {
  even1s: {
    title: 'Even number of 1s', alphabet: '01', states: ['q0', 'q1'], start: 'q0', accept: ['q0'],
    trans: { q0: { '0': 'q0', '1': 'q1' }, q1: { '0': 'q1', '1': 'q0' } },
    examples: [{ input: '1011', verdict: 'Reject', why: 'Three 1s leaves the machine in the odd state q1.' }, { input: '1001', verdict: 'Accept', why: 'Two 1s returns to q0.' }],
  },
  ends01: {
    title: 'Ends with 01', alphabet: '01', states: ['q0', 'q1', 'q2'], start: 'q0', accept: ['q2'],
    trans: { q0: { '0': 'q1', '1': 'q0' }, q1: { '0': 'q1', '1': 'q2' }, q2: { '0': 'q1', '1': 'q0' } },
    examples: [{ input: '1101', verdict: 'Accept', why: 'The last two symbols are 01, so the machine finishes in q2.' }, { input: '0110', verdict: 'Reject', why: 'The last two symbols are 10, so it ends in q1.' }],
  },
  div3: {
    title: 'Binary value divisible by 3', alphabet: '01', states: ['r0', 'r1', 'r2'], start: 'r0', accept: ['r0'],
    trans: { r0: { '0': 'r0', '1': 'r1' }, r1: { '0': 'r2', '1': 'r0' }, r2: { '0': 'r1', '1': 'r2' } },
    examples: [{ input: '110', verdict: 'Accept', why: '110₂ = 6, and 6 mod 3 = 0; reading bits tracks the remainder.' }, { input: '101', verdict: 'Reject', why: '101₂ = 5, and 5 mod 3 = 2.' }],
  },
  ident: {
    title: 'Identifier: letter first, then letters/digits', alphabet: 'ab01_', states: ['start', 'ident', 'dead'], start: 'start', accept: ['ident'],
    trans: { start: { a: 'ident', b: 'ident', '0': 'dead', '1': 'dead', _: 'dead' }, ident: { a: 'ident', b: 'ident', '0': 'ident', '1': 'ident', _: 'ident' }, dead: { a: 'dead', b: 'dead', '0': 'dead', '1': 'dead', _: 'dead' } },
    examples: [{ input: 'a_1', verdict: 'Accept', why: 'Starts with a letter and contains only letters, digits, or underscore.' }, { input: '1a', verdict: 'Reject', why: 'Starts with a digit, so the scanner goes to the dead state.' }],
  },
};

type TraceStep = { state: string; consumed: number; next?: string; symbol?: string; note: string };

function traceDfa(dfa: Dfa, input: string): { steps: TraceStep[]; accepts: boolean; valid: boolean } {
  let state = dfa.start;
  const steps: TraceStep[] = [{ state, consumed: 0, note: `Start in state ${state}.` }];
  let valid = true;
  for (let i = 0; i < input.length; i += 1) {
    const symbol = input[i];
    const row = dfa.trans[state] || {};
    const next = row[symbol] ?? row._;
    if (!next) { valid = false; break; }
    const before = state;
    state = next;
    steps.push({ state, consumed: i + 1, symbol, next, note: `Read “${symbol}”: ${before} → ${next}.` });
  }
  return { steps, accepts: valid && dfa.accept.includes(state), valid };
}

export function AutomataLab({ spec }: { spec: WidgetSpec }) {
  const allowed: Preset[] = ['even1s', 'ends01', 'div3', 'ident'];
  const initial: Preset = allowed.includes(spec.preset as Preset) ? (spec.preset as Preset) : 'even1s';
  const [preset, setPreset] = useState<Preset>(initial);
  const [input, setInput] = useState(DFAS[initial].examples[0].input);
  const [step, setStep] = useState(0);
  const dfa = DFAS[preset];
  const result = useMemo(() => traceDfa(dfa, input.trim()), [dfa, input]);
  const at = Math.min(step, result.steps.length - 1);
  const current = result.steps[at];
  const finished = at >= result.steps.length - 1;
  const changePreset = (value: Preset) => {
    setPreset(value);
    setInput(DFAS[value].examples[0].input);
    setStep(0);
  };
  const changeInput = (value: string) => {
    const cleaned = value.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 16);
    setInput(cleaned);
    setStep(0);
  };
  const stateIndex = dfa.states.indexOf(current.state);
  const width = Math.max(300, dfa.states.length * 96 + 24);
  const xFor = (i: number) => 28 + i * ((width - 56) / Math.max(1, dfa.states.length - 1));

  return (
    <WidgetShell
      tag="finite automaton"
      title="Feed a string into a DFA"
      subtitle="A DFA has one arrow per state and symbol. Type a short input, then step one symbol at a time and watch which state holds the machine's entire memory."
      onReset={() => { setPreset(initial); setInput(DFAS[initial].examples[0].input); setStep(0); }}
    >
      <Seg label="Language" value={preset} options={[{ value: 'even1s', label: 'Even 1s' }, { value: 'ends01', label: 'Ends 01' }, { value: 'div3', label: 'Divisible by 3' }, { value: 'ident', label: 'Identifier' }]} onChange={changePreset} />
      <label className="lw-slider-row">
        <span>{dfa.title} · input</span>
        <input className="lw-text-input" value={input} onChange={(event) => changeInput(event.target.value)} placeholder={`letters from ${dfa.alphabet}`} aria-label="Input string" />
        <span className="lw-mono-hint">alphabet: {dfa.alphabet}</span>
      </label>
      <svg className="lw-auto-svg" viewBox={`0 0 ${width} 120`} role="img" aria-label={`DFA for ${dfa.title}. Current state ${current.state}.`}>
        <defs>
          <marker id="lw-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" className="lw-auto-arrowhead" /></marker>
        </defs>
        {dfa.states.map((state, i) => {
          const x = xFor(i);
          return (
            <g key={state}>
              <circle cx={x} cy={62} r={25} className={cx('lw-auto-state', current.state === state && 'current', dfa.accept.includes(state) && 'accept')} />
              {dfa.accept.includes(state) && <circle cx={x} cy={62} r={20} className="lw-auto-inner" />}
              <text x={x} y={66} textAnchor="middle" className="lw-auto-label">{state}</text>
              {dfa.start === state && <text x={x - 27} y={46} textAnchor="end" className="lw-auto-start">start →</text>}
            </g>
          );
        })}
        <text x={xFor(stateIndex)} y={112} textAnchor="middle" className="lw-auto-marker">▲ current</text>
      </svg>
      <div className="lw-array">
        {input.length === 0 ? <span className="lw-lab-empty">empty string ε</span> : input.split('').map((ch, i) => (
          <span key={i} className={cx('lw-cell', i < current.consumed && 'hit', i === current.consumed && !finished && 'focus')}>{ch}</span>
        ))}
      </div>
      {dfa.states.length <= 3 && (
        <div className="lw-table-wrap">
          <table className="lw-table">
            <thead><tr><th>state</th>{dfa.alphabet.split('').map((s) => <th key={s}>{s}</th>)}</tr></thead>
            <tbody>
              {dfa.states.map((state) => (
                <tr key={state}><th>{state}{dfa.accept.includes(state) ? ' ★' : ''}</th>{dfa.alphabet.split('').map((s) => <td key={s} className={cx(current.state === state && 'hit')}>{dfa.trans[state]?.[s] ?? '∅'}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="lw-action-row">
        <button type="button" className="lw-btn lw-btn-sm" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={at === 0}>Back</button>
        <button type="button" className="lw-btn lw-btn-primary lw-btn-sm" onClick={() => setStep((s) => Math.min(result.steps.length - 1, s + 1))} disabled={finished}>Next symbol</button>
        <button type="button" className="lw-btn lw-btn-ghost lw-btn-sm" onClick={() => setStep(result.steps.length - 1)} disabled={finished}>Run</button>
      </div>
      <StatusLine tone={!finished ? 'info' : !result.valid ? 'warm' : result.accepts ? 'good' : 'bad'}>
        {!finished ? current.note : !result.valid ? `Reject: a symbol has no outgoing transition from ${current.state}. In a complete DFA that missing arrow goes to a dead state.` : `${result.accepts ? 'ACCEPT' : 'REJECT'}: the machine stops in ${current.state}, which is ${result.accepts ? 'an accepting' : 'not an accepting'} state.`}
      </StatusLine>
      <div className="lw-array">
        {dfa.examples.map((example) => <button key={example.input} type="button" className={cx('lw-chip', input === example.input && 'active')} title={example.why} onClick={() => { setInput(example.input); setStep(0); }}>try “{example.input}” · {example.verdict}</button>)}
      </div>
      <p className="lw-note">A DFA cannot count without bound. It remembers only a finite summary of the past — parity, last two symbols, remainder mod 3 — which is exactly why {dfa.states.length} states suffice here and why aⁿbⁿ is not regular.</p>
    </WidgetShell>
  );
}

/* ================================================================ pushdown */

type PushMode = 'anbn' | 'balanced';

function anbnSteps(n: number): Array<{ input: string; stack: string[]; note: string }> {
  const input = 'a'.repeat(n) + 'b'.repeat(n);
  const steps: Array<{ input: string; stack: string[]; note: string }> = [];
  const stack: string[] = [];
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (ch === 'a') {
      stack.push('A');
      steps.push({ input: input.slice(i + 1), stack: stack.slice(), note: `Read “a”: push A on the stack.` });
    } else {
      const top = stack.pop();
      steps.push({ input: input.slice(i + 1), stack: stack.slice(), note: `Read “b”: ${top ? 'pop A — it matches' : 'stack is empty, cannot match'}.` });
    }
  }
  steps.push({ input: '', stack: stack.slice(), note: stack.length === 0 ? 'Input finished and stack is empty → accept.' : 'Input finished but stack is not empty → reject.' });
  return steps;
}

function balancedSteps(text: string): Array<{ input: string; stack: string[]; note: string }> {
  const input = text.replace(/[^()]/g, '');
  const stack: string[] = [];
  const steps: Array<{ input: string; stack: string[]; note: string }> = [];
  let ok = true;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (ch === '(') {
      stack.push('(');
      steps.push({ input: input.slice(i + 1), stack: stack.slice(), note: 'Read “(”: push it. Remember we still owe one closing bracket.' });
    } else if (stack.length === 0) {
      ok = false;
      steps.push({ input: input.slice(i + 1), stack: [], note: 'Read “)” with an empty stack → reject immediately.' });
      break;
    } else {
      stack.pop();
      steps.push({ input: input.slice(i + 1), stack: stack.slice(), note: 'Read “)”: pop the matching “(”. One debt is settled.' });
    }
  }
  if (steps.length === 0) steps.push({ input, stack: [], note: 'Empty string is balanced → accept.' });
  else if (ok) steps.push({ input: '', stack: stack.slice(), note: stack.length === 0 ? 'Input finished and stack empty → accept.' : 'Input finished but openings are unmatched → reject.' });
  return steps;
}

export function PushdownLab({ spec }: { spec: WidgetSpec }) {
  const initial: PushMode = spec.variant === 'balanced' ? 'balanced' : 'anbn';
  const [mode, setMode] = useState<PushMode>(initial);
  const [n, setN] = useState(3);
  const [text, setText] = useState('(()())');
  const [step, setStep] = useState(0);
  const steps = useMemo(() => (mode === 'anbn' ? anbnSteps(n) : balancedSteps(text)), [mode, n, text]);
  const at = Math.min(step, steps.length - 1);
  const current = steps[at];
  const finished = at >= steps.length - 1;
  const changeMode = (value: PushMode) => { setMode(value); setStep(0); };
  const accepted = finished && current.stack.length === 0 && current.input === '' && (mode === 'anbn' || text.replace(/[^()]/g, '').length > 0 || text === '');

  return (
    <WidgetShell
      tag="pushdown automaton"
      title="One stack is enough for a matched count"
      subtitle="A PDA adds a stack to a finite machine. It pushes an A for every “a” and pops one for every “b”, so it can match aⁿbⁿ — something no DFA can do."
      onReset={() => { setMode(initial); setN(3); setText('(()())'); setStep(0); }}
    >
      <Seg label="Language" value={mode} options={[{ value: 'anbn', label: 'aⁿ bⁿ' }, { value: 'balanced', label: 'Balanced brackets ( )' }]} onChange={changeMode} />
      {mode === 'anbn' ? (
        <label className="lw-slider-row">
          <span>n</span>
          <input className="lw-range" type="range" min={1} max={5} value={n} onChange={(event) => { setN(Number(event.target.value)); setStep(0); }} />
          <b>{n}</b>
          <span className="lw-mono-hint">input = {'a'.repeat(n)}{'b'.repeat(n)}</span>
        </label>
      ) : (
        <label className="lw-slider-row">
          <span>input</span>
          <input className="lw-text-input" value={text} onChange={(event) => { setText(event.target.value.slice(0, 16)); setStep(0); }} aria-label="Bracket string" />
          <span className="lw-mono-hint">only ( and ) are read</span>
        </label>
      )}
      <div className="lw-lab-panels">
        <div className="lw-panel">
          <div className="lw-panel-head"><b>Unread input</b><span className="lw-mono-hint">left → right</span></div>
          <div className="lw-array">
            {current.input.length === 0 ? <span className="lw-lab-empty">empty</span> : current.input.split('').map((ch, i) => <span key={i} className={cx('lw-cell', i === 0 && 'focus')}>{ch}</span>)}
          </div>
          <p className="lw-note lw-note-tight">Grammar: {mode === 'anbn' ? 'S → a S b | ε' : 'S → ( S ) S | ε'}. A PDA guesses the grammar rule that matches the next input symbol and uses the stack to remember unfinished work.</p>
        </div>
        <div className="lw-panel">
          <div className="lw-panel-head"><b>Stack</b><span className="lw-mono-hint">top at right</span></div>
          <div className="lw-stack">
            {current.stack.length === 0 ? <span className="lw-lab-empty">empty</span> : current.stack.map((item, i) => <span key={i} className={cx('lw-stack-cell', i === current.stack.length - 1 && 'top')}>{item}</span>)}
          </div>
        </div>
      </div>
      <div className="lw-action-row">
        <button type="button" className="lw-btn lw-btn-sm" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={at === 0}>Back</button>
        <button type="button" className="lw-btn lw-btn-primary lw-btn-sm" onClick={() => setStep((s) => Math.min(steps.length - 1, s + 1))} disabled={finished}>Next step</button>
        <button type="button" className="lw-btn lw-btn-ghost lw-btn-sm" onClick={() => setStep(steps.length - 1)} disabled={finished}>Finish</button>
      </div>
      <StatusLine tone={!finished ? 'info' : accepted ? 'good' : 'bad'}>{finished ? (accepted ? `ACCEPT — ${current.note}` : `REJECT — ${current.note}`) : current.note}</StatusLine>
      <p className="lw-note">The stack is unbounded, which is exactly the extra power a CFG has over a regular language. A single stack handles nested pairs but not two independent counts: aⁿbⁿcⁿ needs more than a PDA, so it is not context-free.</p>
    </WidgetShell>
  );
}

/* ================================================================ Turing machine */

type TmFrame = { tape: string[]; head: number; state: string; note: string; halt: boolean; accept: boolean };

function runIncrement(input: string): TmFrame[] {
  const clean = input.replace(/[^01]/g, '').slice(0, 10) || '0';
  const tape = ['␣', ...clean.split(''), '␣', '␣'];
  let head = 0;
  let state = 'q0';
  const frames: TmFrame[] = [];
  let steps = 0;
  const push = (note: string, halt = false, accept = false) => frames.push({ tape: tape.slice(), head, state, note, halt, accept });
  push('Tape head begins at the leftmost bit in state q0. Move right until the first blank.');
  while (state === 'scan' || state === 'q0') {
    if (state === 'q0') {
      if (tape[head] !== '␣') { state = 'scan'; push(`Read ${tape[head]}, move right.`); head += 1; }
      else { state = 'add'; head -= 1; push('Blank found. Turn around and add 1 from the rightmost bit.'); }
    } else {
      if (tape[head] !== '␣') { push(`Read ${tape[head]}, move right in scan state.`); head += 1; } else { state = 'add'; head -= 1; push('Blank found. Turn around and add 1 from the rightmost bit.'); }
    }
    if (++steps > 80) break;
  }
  while ((state === 'add' || state === 'carry') && !frames[frames.length - 1].halt) {
    if (state === 'add') state = 'carry';
    if (tape[head] === '1') {
      tape[head] = '0';
      state = 'carry';
      push('Read 1: write 0 and carry 1 to the next bit on the left.');
      head -= 1;
    } else {
      tape[head] = '1';
      state = 'qH';
      push('Read 0 (or blank): write 1. No carry remains, so halt in accepting state.', true, true);
      break;
    }
    if (++steps > 80) break;
  }
  return frames;
}

export function TuringLab({ spec }: { spec: WidgetSpec }) {
  const initial = typeof spec.input === 'string' ? spec.input.replace(/[^01]/g, '').slice(0, 10) || '1011' : '1011';
  const [input, setInput] = useState(initial);
  const [step, setStep] = useState(0);
  const frames = useMemo(() => runIncrement(input), [input]);
  const at = Math.min(step, frames.length - 1);
  const frame = frames[at];
  const last = at >= frames.length - 1;
  const changeInput = (value: string) => { setInput(value.replace(/[^01]/g, '').slice(0, 10) || '0'); setStep(0); };
  return (
    <WidgetShell
      tag="Turing machine"
      title="Add one in binary with an unbounded tape"
      subtitle="The tape is memory without a size limit. Read the symbol under the head, write a new one, move left or right, change state. Step through binary increment."
      onReset={() => { setInput(initial); setStep(0); }}
    >
      <label className="lw-slider-row">
        <span>binary input</span>
        <input className="lw-text-input" value={input} onChange={(event) => changeInput(event.target.value)} aria-label="Binary input" />
        <span className="lw-mono-hint">state: {frame.state}</span>
      </label>
      <div className="lw-tape-wrap">
        <div className="lw-array">
          {frame.tape.map((cell, i) => (
            <span key={i} className={cx('lw-tape-cell', i === frame.head && 'focus', cell === '␣' && 'blank')}>
              {i === frame.head && <i>▼</i>}
              <b>{cell === '␣' ? '␣' : cell}</b>
            </span>
          ))}
        </div>
      </div>
      <div className="lw-action-row">
        <button type="button" className="lw-btn lw-btn-sm" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={at === 0}>Back</button>
        <button type="button" className="lw-btn lw-btn-primary lw-btn-sm" onClick={() => setStep((s) => Math.min(frames.length - 1, s + 1))} disabled={last}>Next step</button>
        <button type="button" className="lw-btn lw-btn-ghost lw-btn-sm" onClick={() => setStep(frames.length - 1)} disabled={last}>Finish</button>
      </div>
      <StatusLine tone={frame.halt ? 'good' : 'info'}>{frame.note}</StatusLine>
      {frame.halt && (
        <div className="lw-panel">
          <div className="lw-panel-head"><b>Result tape</b><span className="lw-mono-hint">binary increment</span></div>
          <div className="lw-array"><span className="lw-cell hit">{frame.tape.join('').replace(/␣/g, '').replace(/^0+(?=\d)/, '')}</span></div>
        </div>
      )}
      <p className="lw-note">A Turing machine is a finite control plus an unbounded tape. It can read, write, and move both ways — a model at least as powerful as any computer we can build. Halting is not guaranteed in general, which is why the halting problem is undecidable.</p>
    </WidgetShell>
  );
}
