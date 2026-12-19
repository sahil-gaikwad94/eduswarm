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
