import { useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { StatusLine, WidgetShell } from './shared';

/* ================================================================ helpers */

type State2 = 0 | 1 | 2 | 3;
const STATE_NAME = ['SN', 'WN', 'WT', 'ST'] as const;
const STATE_LONG = ['strong not-taken', 'weak not-taken', 'weak taken', 'strong taken'] as const;

function step1(last: boolean, taken: boolean): { predict: boolean; next: boolean } {
  return { predict: last, next: taken };
}

function step2(state: State2, taken: boolean): { predict: boolean; next: State2 } {
  const predict = state >= 2;
  const next = (taken ? Math.min(3, state + 1) : Math.max(0, state - 1)) as State2;
  return { predict, next };
}

const PRESETS: Array<{ label: string; outcomes: boolean[] }> = [
  { label: 'TTTTN', outcomes: [true, true, true, true, false] },
  { label: 'TTNN repeat', outcomes: [true, true, false, false, true, true, false, false] },
  { label: 'Alternating', outcomes: [true, false, true, false, true, false] },
  { label: 'Mostly taken', outcomes: [true, true, true, false, true, true, true, true] },
];

/* ================================================================ widget */

export function PredictorLab({ spec }: { spec: WidgetSpec }) {
  void spec;
  const [outcomes, setOutcomes] = useState<boolean[]>(PRESETS[0].outcomes);
  const [penalty, setPenalty] = useState(2);

  const run1 = (() => {
    let last = false;
    const rows = outcomes.map((taken, i) => {
      const { predict, next } = step1(last, taken);
      last = next;
      return { i, taken, predict, correct: predict === taken, after: next };
    });
    return rows;
  })();
  const run2 = (() => {
    let state: State2 = 1;
    const rows = outcomes.map((taken, i) => {
      const { predict, next } = step2(state, taken);
      state = next;
      return { i, taken, predict, correct: predict === taken, after: state };
    });
    return rows;
  })();
  const misses1 = run1.filter((row) => !row.correct).length;
  const misses2 = run2.filter((row) => !row.correct).length;
  const n = outcomes.length;

  const add = (taken: boolean) => setOutcomes((current) => [...current, taken]);
  const undo = () => setOutcomes((current) => current.slice(0, -1));

  type RowView = { i: number; taken: boolean; predict: boolean; correct: boolean; after: number | boolean };
  const table = (rows: RowView[], kind: 'one' | 'two') => (
    <div className="lw-pred-table">
      <div className="lw-pred-head">
        <span>#</span><span>branch</span><span>guess</span><span>state after</span>
      </div>
      {rows.map((row) => (
        <div key={row.i} className={cx('lw-pred-row', row.correct ? 'ok' : 'bad')}>
          <span>{row.i + 1}</span>
          <span className={cx('lw-pred-out', row.taken ? 'taken' : 'nottaken')}>{row.taken ? 'T' : 'N'}</span>
          <span>{row.predict ? 'T' : 'N'} {row.correct ? '✓' : '✗'}</span>
          <span>{kind === 'two' ? `${STATE_NAME[Number(row.after) as State2]} (${row.after})` : row.after ? 'T' : 'N'}</span>
        </div>
      ))}
    </div>
  );

  return (
    <WidgetShell
      tag="branch prediction"
      title="Guess the branch, then learn from it"
      subtitle="Append T (taken) or N (not taken) and watch two predictors update. The 1-bit predictor repeats the last outcome; the 2-bit predictor needs two mistakes in a row before it flips."
      onReset={() => { setOutcomes(PRESETS[0].outcomes); setPenalty(2); }}
    >
      <div className="lw-chip-row">
        {PRESETS.map((preset) => (
          <button key={preset.label} type="button" className={cx('lw-chip', outcomes.join() === preset.outcomes.join() && 'active')} onClick={() => setOutcomes(preset.outcomes)}>{preset.label}</button>
        ))}
      </div>
      <div className="lw-action-row">
        <button type="button" className="lw-btn" onClick={() => add(true)}>append T</button>
        <button type="button" className="lw-btn" onClick={() => add(false)}>append N</button>
        <button type="button" className="lw-btn lw-btn-ghost" onClick={undo} disabled={!n}>undo</button>
        <button type="button" className="lw-btn lw-btn-ghost" onClick={() => setOutcomes([])} disabled={!n}>clear</button>
        <button type="button" className={cx('lw-chip', penalty === 1 && 'active')} onClick={() => setPenalty(1)}>penalty 1</button>
        <button type="button" className={cx('lw-chip', penalty === 2 && 'active')} onClick={() => setPenalty(2)}>penalty 2</button>
        <button type="button" className={cx('lw-chip', penalty === 3 && 'active')} onClick={() => setPenalty(3)}>penalty 3</button>
      </div>
      <div className="lw-outcome-strip" aria-label="Branch outcome sequence">
        {outcomes.map((taken, i) => <span key={i} className={cx('lw-outcome', taken ? 'taken' : 'nottaken')}>{taken ? 'T' : 'N'}</span>)}
        {!n && <span className="lw-mono-hint">append outcomes to start</span>}
      </div>
      <div className="lw-pred-grid">
        <div className="lw-pred-card">
          <header><b>1-bit predictor</b><span>{misses1} miss{misses1 === 1 ? '' : 'es'}</span></header>
          {table(run1, 'one')}
          <small className="lw-mono-hint">accuracy {n ? (((n - misses1) / n) * 100).toFixed(0) : 0}% · penalty {(misses1 * penalty)} cycles</small>
        </div>
        <div className="lw-pred-card">
          <header><b>2-bit predictor</b><span>{misses2} miss{misses2 === 1 ? '' : 'es'}</span></header>
          {table(run2, 'two')}
          <small className="lw-mono-hint">accuracy {n ? (((n - misses2) / n) * 100).toFixed(0) : 0}% · penalty {(misses2 * penalty)} cycles</small>
        </div>
      </div>
      <div className="lw-ladder" aria-label="Two-bit predictor state machine">
        {[3, 2, 1, 0].map((state) => (
          <div key={state} className="lw-ladder-row">
            <span className={cx('lw-ladder-state', state >= 2 ? 'taken' : 'nottaken')}>{STATE_NAME[state]} · {STATE_LONG[state]}</span>
            <small>{state < 3 ? 'T ↑' : 'T stays'}{state > 0 ? ' · N ↓' : ' · N stays'}</small>
          </div>
        ))}
      </div>
      <StatusLine tone={misses2 <= misses1 ? 'good' : 'warm'}>
        {n === 0
          ? 'No outcomes yet.'
          : misses2 < misses1
            ? `The 2-bit predictor wins: ${misses1} misses versus ${misses2}. Hysteresis ignores one-off outliers, which is why real CPUs use two or more bits.`
            : misses2 === misses1
              ? `Both predictors miss ${misses1} times here. Try "Mostly taken": the 2-bit predictor's hysteresis wins on steady patterns, while the 1-bit one adapts faster on rapid flips.`
              : `The 1-bit predictor wins here (${misses1} versus ${misses2}): when the pattern flips every time, the extra inertia of the 2-bit predictor hurts.`}
      </StatusLine>
      <p className="lw-note">Mispredicted branches flush the wrongly fetched instructions: a penalty of 1–3 cycles in a 5-stage pipeline (the branch resolves in EX, so two instructions may be wrong). CPI impact = misprediction rate × penalty.</p>
    </WidgetShell>
  );
}


/* ============================================================== scheduling */

type Instr = { label: string; rd?: string; sources?: string[]; load?: boolean; branch?: boolean; taken?: boolean };

const STAGE_NAMES = ['IF', 'ID', 'EX', 'MEM', 'WB'] as const;

const SEQUENCES: Array<{ label: string; instrs: Instr[] }> = [
  {
    label: 'ALU chain',
    instrs: [
      { label: 'ADD R1, R2, R3', rd: 'R1' },
      { label: 'SUB R4, R1, R5', sources: ['R1'] },
      { label: 'AND R6, R1, R7', sources: ['R1'] },
    ],
  },
  {
    label: 'Load-use',
    instrs: [
      { label: 'LW R1, 0(R2)', rd: 'R1', load: true },
      { label: 'ADD R3, R1, R4', sources: ['R1'] },
      { label: 'OR R5, R3, R6', sources: ['R3'] },
    ],
  },
  {
    label: 'Taken branch',
    instrs: [
      { label: 'BEQ R1, R2, L', branch: true, taken: true },
      { label: 'ADD R3, R4, R5' },
      { label: 'OR R6, R7, R8' },
      { label: 'AND R9, R10, R11' },
    ],
  },
];

type Cell = { stage: string; stall?: boolean };

function simulate(instrs: Instr[], forwarding: boolean): { rows: Cell[][]; flushes: number } {
  const n = instrs.length;
  const stage = new Array<number>(n).fill(-1); // -1 not started, 0..4 stage, 5 done
  const rows: Cell[][] = instrs.map(() => []);
  let cycle = 0;
  let flushes = 0;
  while (stage.some((s) => s !== 5) && cycle < 120) {
    cycle += 1;
    const stalls = new Set<number>();
    // Advance from the latest stage backwards so one instruction cannot skip a stage.
    for (let i = n - 1; i >= 0; i -= 1) if (stage[i] === 4) stage[i] = 5;
    for (let i = n - 1; i >= 0; i -= 1) if (stage[i] === 3) stage[i] = 4;
    for (let i = n - 1; i >= 0; i -= 1) if (stage[i] === 2) stage[i] = 3;
    for (let i = n - 1; i >= 0; i -= 1) {
      if (stage[i] !== 1) continue;
      const sources = instrs[i].sources ?? [];
      const blocked = instrs.some((producer, j) => {
        if (j >= i || !producer.rd || !sources.includes(producer.rd)) return false;
        const s = stage[j];
        if (forwarding) return s === 2 && Boolean(producer.load);
        return s === 2 || s === 3 || s === 4;
      });
      if (blocked) stalls.add(i);
      else stage[i] = 2;
    }
    for (let i = n - 1; i >= 0; i -= 1) {
      if (stage[i] === 0 && !stage.includes(1)) { stage[i] = 1; break; }
    }
    const next = stage.indexOf(-1);
    if (next >= 0 && !stage.includes(0)) stage[next] = 0;
    // A taken branch resolved in EX flushes the younger instructions in IF/ID.
    for (let i = 0; i < n; i += 1) {
      if (stage[i] === 2 && instrs[i].branch && instrs[i].taken) {
        for (let j = i + 1; j < n; j += 1) {
          if (stage[j] === 0 || stage[j] === 1) { stage[j] = -1; flushes += 1; }
        }
      }
    }
    for (let i = 0; i < n; i += 1) {
      const s = stage[i];
      if (s === -1 || s === 5) rows[i].push({ stage: '' });
      else if (stalls.has(i) && s === 1) rows[i].push({ stage: 'ID', stall: true });
      else rows[i].push({ stage: STAGE_NAMES[s] });
    }
  }
  // Drop the trailing cycle where every instruction has already completed.
  const trimmed = rows.map((row) => {
    let end = row.length;
    while (end > 0 && !row[end - 1].stage) end -= 1;
    return row.slice(0, end);
  });
  return { rows: trimmed, flushes };
}

export function PipelineDiagramLab({ spec }: { spec: WidgetSpec }) {
  const initial = SEQUENCES.find((seq) => seq.label.toLowerCase().startsWith(String(spec.sequence || '').toLowerCase())) ?? SEQUENCES[0];
  const [id, setId] = useState(initial.label);
  const [forwarding, setForwarding] = useState(spec.forwarding !== false);
  const sequence = SEQUENCES.find((seq) => seq.label === id) ?? SEQUENCES[0];
  const { rows, flushes } = simulate(sequence.instrs, forwarding);
  const cycles = Math.max(...rows.map((row) => row.length));
  const stalls = rows.reduce((sum, row) => sum + row.filter((cell) => cell.stall).length, 0);

  return (
    <WidgetShell
      tag="pipeline diagram"
      title="Every instruction, every cycle"
      subtitle="The space-time diagram: rows are instructions, columns are cycles. Enable or disable forwarding and watch the ID cells repeat as stalls."
      onReset={() => { setId(initial.label); setForwarding(true); }}
    >
      <div className="lw-chip-row">
        {SEQUENCES.map((seq) => (
          <button key={seq.label} type="button" className={cx('lw-chip', seq.label === id && 'active')} onClick={() => setId(seq.label)}>{seq.label}</button>
        ))}
        <button type="button" className={cx('lw-chip', forwarding && 'active')} aria-pressed={forwarding} onClick={() => setForwarding((value) => !value)}>forwarding {forwarding ? 'on' : 'off'}</button>
      </div>
      <div className="lw-scroll">
        <table className="lw-table lw-pipe-table">
          <thead>
            <tr><th>instruction</th>{Array.from({ length: cycles }, (_, i) => <th key={i}>{i + 1}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                <td className="lw-pipe-name">{sequence.instrs[i].label}</td>
                {Array.from({ length: cycles }, (_, c) => {
                  const cell = row[c];
                  return <td key={c} className={cx('lw-pipe-cell', cell?.stage && `s-${cell.stage.toLowerCase()}`, cell?.stall && 'stall')}>{cell?.stall ? '·' : cell?.stage ?? ''}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="lw-stat-grid">
        <div className="lw-stat"><span>cycles</span><b>{cycles}</b></div>
        <div className="lw-stat"><span>instructions</span><b>{sequence.instrs.length}</b></div>
        <div className="lw-stat"><span>CPI</span><b>{(cycles / sequence.instrs.length).toFixed(2)}</b></div>
        <div className="lw-stat"><span>stall cells</span><b>{stalls}</b></div>
        <div className="lw-stat"><span>flushed instructions</span><b>{flushes}</b></div>
        <div className="lw-stat"><span>ideal cycles</span><b>{sequence.instrs.length + 4}</b></div>
      </div>
      <StatusLine tone={stalls || flushes ? 'warm' : 'good'}>
        {stalls || flushes
          ? `${stalls} stall cycle(s) and ${flushes} flushed instruction(s): CPI ${(cycles / sequence.instrs.length).toFixed(2)} for this short sequence versus the ideal 1 once the pipeline is full.`
          : 'No stalls or flushes: after the fill every cycle retires one instruction, so CPI approaches 1 as the sequence grows.'}
      </StatusLine>
      <p className="lw-note">Convention: a consumer reads a register in ID only after the producer's WB unless forwarding is on; with forwarding, ALU results are available at the end of EX but a loaded value only at the end of MEM (one load-use bubble). A taken branch resolved in EX flushes the two younger instructions.</p>
    </WidgetShell>
  );
}
