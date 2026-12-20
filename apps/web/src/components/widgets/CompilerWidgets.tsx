import { useMemo, useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Seg, StatusLine, WidgetShell } from './shared';

/* ================================================================ LL(1) parsing */

type ParseFrame = { stack: string[]; rest: string; note: string; done: boolean; accepted: boolean; production?: string };

function parseList(input: string): ParseFrame[] {
  const clean = input.replace(/[^()]/g, '');
  const tokens = clean.split('');
  tokens.push('$');
  const stack = ['$', 'S'];
  const frames: ParseFrame[] = [{ stack: stack.slice(), rest: tokens.join(''), note: 'Initialconfiguration: stack has $ then the start symbol S; input ends with the marker $.', done: false, accepted: false }];
  let index = 0;
  for (let guard = 0; guard < 80; guard += 1) {
    const top = stack[stack.length - 1];
    const look = tokens[index];
    if (top === '$' && look === '$') {
      frames.push({ stack: stack.slice(), rest: tokens.slice(index).join(''), note: 'Stack top is $ and input is finished → ACCEPT.', done: true, accepted: true });
      return frames;
    }
    if (top === 'S') {
      stack.pop();
      if (look === '(') {
        stack.push('S', ')', 'S', '(');
        frames.push({ stack: stack.slice(), rest: tokens.slice(index).join(''), note: 'Lookahead is “(”: expand S → ( S ) S. Push the right side in reverse so “(” is on top.', done: false, accepted: false, production: 'S → ( S ) S' });
      } else if (look === ')' || look === '$') {
        frames.push({ stack: stack.slice(), rest: tokens.slice(index).join(''), note: `Lookahead is “${look}”: expand S → ε (pop S without consuming input).`, done: false, accepted: false, production: 'S → ε' });
      } else {
        frames.push({ stack: stack.slice(), rest: tokens.slice(index).join(''), note: 'Unexpected symbol: no LL(1) table entry.', done: true, accepted: false });
        return frames;
      }
    } else if (top === '(' || top === ')') {
      if (top === look) {
        stack.pop();
        index += 1;
        frames.push({ stack: stack.slice(), rest: tokens.slice(index).join(''), note: `Match terminal “${top}” with the next input symbol and consume it.`, done: false, accepted: false });
      } else {
        frames.push({ stack: stack.slice(), rest: tokens.slice(index).join(''), note: `Syntax error: expected “${top}” but found “${look}”.`, done: true, accepted: false });
        return frames;
      }
    } else {
      frames.push({ stack: stack.slice(), rest: tokens.slice(index).join(''), note: `Unknown stack symbol ${top}.`, done: true, accepted: false });
      return frames;
    }
  }
  return frames;
}

export function ParsingLab({ spec }: { spec: WidgetSpec }) {
  const [input, setInput] = useState('(())');
  const [step, setStep] = useState(0);
  const _spec = spec;
  const frames = useMemo(() => parseList(input), [input]);
  const frame = frames[Math.min(step, frames.length - 1)];
  const last = step >= frames.length - 1;
  const setText = (value: string) => { setInput(value.replace(/[^()]/g, '').slice(0, 12)); setStep(0); };
  return (
    <WidgetShell
      tag="LL(1) parser"
      title="Expand the stack until the input is consumed"
      subtitle="Grammar: S → ( S ) S | ε. FIRST(S) = { (, ε }, FOLLOW(S) = { ), $ }. The table has one entry per cell, so this grammar is LL(1)."
      onReset={() => { setInput('(())'); setStep(0); }}
    >
      <div className="lw-action-row">
        {['()', '(())', '(()())', '())'].map((sample) => <button key={sample} type="button" className={cx('lw-chip', input === sample && 'active')} onClick={() => setText(sample)}>{sample}</button>)}
        <label className="lw-slider-row lw-inline-field"><span>input</span><input className="lw-text-input lw-text-input-sm" value={input} onChange={(event) => setText(event.target.value)} aria-label="Parenthesis string" /></label>
      </div>
      <div className="lw-table-wrap">
        <table className="lw-table">
          <thead><tr><th>non-terminal</th><th>(</th><th>)</th><th>$</th></tr></thead>
          <tbody>
            <tr><th>S</th><td className={cx((frame.rest[0] === '(') && 'hit')}>S → ( S ) S</td><td className={cx((frame.rest[0] === ')') && 'hit')}>S → ε</td><td className={cx((frame.rest[0] === '$') && 'hit')}>S → ε</td></tr>
          </tbody>
        </table>
      </div>
      <div className="lw-lab-panels">
        <div className="lw-panel">
          <div className="lw-panel-head"><b>Parse stack</b><span className="lw-mono-hint">top at right</span></div>
          <div className="lw-array">
            {frame.stack.map((symbol, i) => <span key={`${symbol}-${i}`} className={cx('lw-cell', i === frame.stack.length - 1 && 'focus')}>{symbol}</span>)}
          </div>
        </div>
        <div className="lw-panel">
          <div className="lw-panel-head"><b>Remaining input</b><span className="lw-mono-hint">left to right</span></div>
          <div className="lw-array">
            {frame.rest.split('').map((symbol, i) => <span key={i} className={cx('lw-cell', i === 0 && 'hit')}>{symbol}</span>)}
          </div>
        </div>
      </div>
      <div className="lw-action-row">
        <button type="button" className="lw-btn lw-btn-sm" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>Back</button>
        <button type="button" className="lw-btn lw-btn-primary lw-btn-sm" onClick={() => setStep((s) => Math.min(frames.length - 1, s + 1))} disabled={last}>Next move</button>
        <button type="button" className="lw-btn lw-btn-ghost lw-btn-sm" onClick={() => setStep(frames.length - 1)} disabled={last}>Finish</button>
      </div>
      <StatusLine tone={last ? (frame.accepted ? 'good' : 'bad') : 'info'}>{frame.note}</StatusLine>
      <p className="lw-note">LL(1) means the parser reads left to right, builds a leftmost derivation, and needs only one lookahead symbol. The table cell is chosen by the stack top and lookahead. A grammar with two productions in one cell is not LL(1) — left recursion and shared prefixes are the usual causes.</p>
      <span className="lw-sr-only">{String(_spec.kind)}</span>
    </WidgetShell>
  );
}

/* ================================================================ three-address code */

type TacPreset = 'precedence' | 'parens' | 'loop' | 'array';
const TAC_PRESETS: Record<TacPreset, { source: string; lines: string[]; note: string }> = {
  precedence: { source: 'x = a + b * c', lines: ['t1 = b * c', 't2 = a + t1', 'x = t2'], note: 'Multiplication binds tighter, so it becomes the first instruction. Each temporary names one operation.' },
  parens: { source: 'x = (a + b) * (c - d)', lines: ['t1 = a + b', 't2 = c - d', 't3 = t1 * t2', 'x = t3'], note: 'Parentheses force the additions to be evaluated before the multiplication.' },
  loop: { source: 'while x < 10: x = x + 1', lines: ['L1: if x >= 10 goto L2', 't1 = x + 1', 'x = t1', 'goto L1', 'L2:'], note: 'Control flow is explicit: labels and conditional jumps translate the while loop without any syntax left.' },
  array: { source: 'x = a[i] + 1', lines: ['t1 = i * 4', 't2 = a[t1]', 't3 = t2 + 1', 'x = t3'], note: 'An array element needs its byte offset. With 4-byte integers, index i sits at address a + i*4.' },
};

export function TacLab({ spec }: { spec: WidgetSpec }) {
  const allowed: TacPreset[] = ['precedence', 'parens', 'loop', 'array'];
  const initial: TacPreset = allowed.includes(spec.preset as TacPreset) ? (spec.preset as TacPreset) : 'precedence';
  const [preset, setPreset] = useState<TacPreset>(initial);
  const [step, setStep] = useState(1);
  const _spec = spec;
  const item = TAC_PRESETS[preset];
  const shown = item.lines.slice(0, step);
  const last = step >= item.lines.length;
  const change = (value: TacPreset) => { setPreset(value); setStep(1); };
  return (
    <WidgetShell
      tag="three-address code"
      title="Break a high-level statement into simple instructions"
      subtitle="Each instruction has at most one operator. Temporaries expose the evaluation order so the compiler can allocate registers and optimise later."
      onReset={() => { setPreset(initial); setStep(1); }}
    >
      <Seg label="Statement" value={preset} options={[{ value: 'precedence', label: 'precedence' }, { value: 'parens', label: 'parentheses' }, { value: 'loop', label: 'while loop' }, { value: 'array', label: 'array access' }]} onChange={change} />
      <div className="lw-panel">
        <div className="lw-panel-head"><b>Source</b><span className="lw-mono-hint">AST → TAC</span></div>
        <p className="lw-mono-hint">{item.source}</p>
      </div>
      <div className="lw-panel">
        <div className="lw-panel-head"><b>Three-address code</b><span className="lw-mono-hint">{shown.length}/{item.lines.length} instructions</span></div>
        <ol className="lw-log lw-log-mono">{shown.map((line, i) => <li key={i} className={cx(i === shown.length - 1 && !last && 'focus')}>{line}</li>)}</ol>
      </div>
      <div className="lw-action-row">
        <button type="button" className="lw-btn lw-btn-sm" onClick={() => setStep((s) => Math.max(1, s - 1))} disabled={step <= 1}>Back</button>
        <button type="button" className="lw-btn lw-btn-primary lw-btn-sm" onClick={() => setStep((s) => Math.min(item.lines.length, s + 1))} disabled={last}>Next instruction</button>
        <button type="button" className="lw-btn lw-btn-ghost lw-btn-sm" onClick={() => setStep(item.lines.length)} disabled={last}>Reveal all</button>
      </div>
      <StatusLine tone={last ? 'good' : 'info'}>{item.note}</StatusLine>
      <p className="lw-note">Three-address code is the bridge between the syntax tree and machine code. Quadruples (op, arg1, arg2, result) store the same instruction in four fields; machine code later maps temporaries to registers or stack slots.</p>
      <span className="lw-sr-only">{String(_spec.kind)}</span>
    </WidgetShell>
  );
}

/* ================================================================ data-flow iteration */

type BlockId = 'B1' | 'B2' | 'B3' | 'B4';
const BLOCK_IDS: BlockId[] = ['B1', 'B2', 'B3', 'B4'];
const PREDS: Record<BlockId, BlockId[]> = { B1: [], B2: ['B1', 'B4'], B3: ['B1'], B4: ['B2', 'B3'] };
const GEN: Record<BlockId, string[]> = { B1: ['d1', 'd2'], B2: ['d3'], B3: ['d4'], B4: [] };
const KILL: Record<BlockId, string[]> = { B1: ['d3', 'd4'], B2: ['d1'], B3: ['d2'], B4: [] };
const ALL_DEFS = ['d1', 'd2', 'd3', 'd4'];

type Pass = { rows: Record<BlockId, { in: string[]; out: string[] }>; changed: boolean; note: string };

function reachingPasses(): Pass[] {
  let out: Record<BlockId, string[]> = { B1: [], B2: [], B3: [], B4: [] };
  const passes: Pass[] = [];
  for (let pass = 1; pass <= 6; pass += 1) {
    const nextOut: Record<BlockId, string[]> = { B1: [], B2: [], B3: [], B4: [] };
    const rows = {} as Pass['rows'];
    let changed = false;
    for (const block of BLOCK_IDS) {
      const incoming = [...new Set(PREDS[block].flatMap((pred) => out[pred]))].sort();
      const outgoing = [...new Set([...GEN[block], ...incoming.filter((item) => !KILL[block].includes(item))])].sort();
      rows[block] = { in: incoming, out: outgoing };
      nextOut[block] = outgoing;
      if (outgoing.join() !== out[block].join()) changed = true;
    }
    passes.push({ rows, changed, note: changed ? `Pass ${pass}: at least one OUT set grew. Repeat with the new values.` : `Pass ${pass}: no OUT set changed → fixpoint reached. Stop iterating.` });
    out = nextOut;
    if (!changed) break;
  }
  return passes;
}

function DefList({ items }: { items: string[] }) {
  return <span className="lw-mono-hint">{items.length ? items.join(', ') : '∅'}</span>;
}

export function DataflowLab({ spec }: { spec: WidgetSpec }) {
  const passes = useMemo(() => reachingPasses(), []);
  const [step, setStep] = useState(0);
  const _spec = spec;
  const pass = passes[Math.min(step, passes.length - 1)];
  const last = step >= passes.length - 1;
  return (
    <WidgetShell
      tag="data-flow analysis"
      title="Iterate reaching definitions to a fixpoint"
      subtitle="A definition reaches a block if some path carries it there without being overwritten. B1 defines x (d1) and y (d2); B2 kills x (defines d3); B3 kills y (defines d4); B4 uses both."
      onReset={() => setStep(0)}
    >
      <div className="lw-panel">
        <div className="lw-panel-head"><b>Control-flow graph</b><span className="lw-mono-hint">loops make this iterative</span></div>
        <div className="lw-array">
          <span className="lw-cell">B1: d1 x, d2 y</span><span className="lw-cell">→</span>
          <span className="lw-cell">B2: d3 x</span><span className="lw-cell">→</span>
          <span className="lw-cell">B4: use x, y</span><span className="lw-cell">↺ back to B2</span>
        </div>
        <p className="lw-mono-hint">B1 also branches to B3: d4 y; B3 → B4. Predecessors of B2 = B1 and B4.</p>
      </div>
      <div className="lw-table-wrap">
        <table className="lw-table">
          <thead><tr><th>block</th><th>GEN</th><th>KILL</th><th>IN (union of preds’ OUT)</th><th>OUT = GEN ∪ (IN − KILL)</th></tr></thead>
          <tbody>
            {BLOCK_IDS.map((block) => (
              <tr key={block}>
                <th>{block}</th>
                <td><DefList items={GEN[block]} /></td>
                <td><DefList items={KILL[block]} /></td>
                <td className="hit"><DefList items={pass.rows[block].in} /></td>
                <td className="hit"><DefList items={pass.rows[block].out} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="lw-action-row">
        <button type="button" className="lw-btn lw-btn-sm" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>Back</button>
        <button type="button" className="lw-btn lw-btn-primary lw-btn-sm" onClick={() => setStep((s) => Math.min(passes.length - 1, s + 1))} disabled={last}>Next pass</button>
        <button type="button" className="lw-btn lw-btn-ghost lw-btn-sm" onClick={() => setStep(passes.length - 1)} disabled={last}>Fixpoint</button>
      </div>
      <StatusLine tone={last ? 'good' : 'info'}>{pass.note}</StatusLine>
      <p className="lw-note">Reaching definitions is a forward “may” analysis: IN is the union of predecessors and the meet operation is ∪. At the fixpoint, IN[B4] = {'{'} {ALL_DEFS.join(', ')} {'}'}: every definition can reach the use, which tells the compiler where constant propagation or dead-code checks are safe.</p>
      <span className="lw-sr-only">{String(_spec.kind)}</span>
    </WidgetShell>
  );
}
