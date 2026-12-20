import { useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { StatusLine, WidgetShell } from './shared';

/* ================================================================ presets */

type Budget = {
  label: string;
  tCq: number;
  tComb: number;
  tSetup: number;
  tHold: number;
  skew: number;
  period: number;
};

const PRESETS: Budget[] = [
  { label: 'Balanced', tCq: 0.8, tComb: 4.0, tSetup: 0.6, tHold: 0.3, skew: 0.2, period: 6.0 },
  { label: 'Combinational too slow', tCq: 0.8, tComb: 7.5, tSetup: 0.6, tHold: 0.3, skew: 0.2, period: 6.0 },
  { label: 'Hold fails', tCq: 0.3, tComb: 0.4, tSetup: 0.6, tHold: 0.8, skew: 0.5, period: 5.0 },
  { label: 'Higher frequency', tCq: 0.8, tComb: 4.0, tSetup: 0.6, tHold: 0.3, skew: 0.2, period: 4.5 },
];

const num = (value: number) => Math.round(value * 100) / 100;

function signed(value: number): string {
  if (Math.abs(value) < 1e-9) return '0';
  return `${value > 0 ? '+' : '−'}${num(Math.abs(value))}`;
}

/* ================================================================= widget */

export function ClockBudgetLab({ spec }: { spec: WidgetSpec }) {
  const specPreset = typeof spec.preset === 'string' ? spec.preset.toLowerCase() : '';
  const initial = PRESETS.find((item) => item.label.toLowerCase().includes(specPreset)) ?? PRESETS[0];
  const [tCq, setTCq] = useState(initial.tCq);
  const [tComb, setTComb] = useState(initial.tComb);
  const [tSetup, setTSetup] = useState(initial.tSetup);
  const [tHold, setTHold] = useState(initial.tHold);
  const [skew, setSkew] = useState(initial.skew);
  const [period, setPeriod] = useState(initial.period);

  const setupNeed = tCq + tComb + tSetup;
  const setupAvailable = period + skew;
  const setupSlack = setupAvailable - setupNeed;
  const holdSlack = tCq + tComb - tHold - skew;
  const minPeriod = setupNeed - skew;
  const fMaxMHz = minPeriod > 1e-9 ? 1000 / minPeriod : Infinity;

  const setupScale = Math.max(setupAvailable, setupNeed, 0.5) * 1.06;
  const markerPct = (setupAvailable / setupScale) * 100;
  const seg = (value: number) => `${(value / setupScale) * 100}%`;
  const holdScale = Math.max(tCq + tComb, tHold + skew, 0.5) * 1.06;

  const pickPreset = (preset: Budget) => {
    setTCq(preset.tCq);
    setTComb(preset.tComb);
    setTSetup(preset.tSetup);
    setTHold(preset.tHold);
    setSkew(preset.skew);
    setPeriod(preset.period);
  };

  const bothMet = setupSlack >= -1e-9 && holdSlack >= -1e-9;

  return (
    <WidgetShell
      tag="clock budget"
      title="Does the data arrive before the next clock edge?"
      subtitle="A register launches data after t_cq. The combinational logic adds t_comb. The next register needs the result t_setup before its clock edge. Slide the numbers and watch the slack, which is the time left over."
      onReset={() => pickPreset(initial)}
    >
      <div className="lw-chip-row">
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className={cx('lw-chip', tCq === preset.tCq && tComb === preset.tComb && period === preset.period && skew === preset.skew && tHold === preset.tHold && 'active')}
            onClick={() => pickPreset(preset)}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="lw-clock-barwrap">
        <div className="lw-mono-hint">setup path (time units: ns)</div>
        <div className="lw-clock-track" role="img" aria-label={`Setup budget bar: clock-to-Q ${num(tCq)}, combinational ${num(tComb)}, setup ${num(tSetup)}, against a capture edge at ${num(setupAvailable)}.`}>
          <div className="lw-clock-seg cq" style={{ width: seg(tCq) }} title={`t_cq = ${num(tCq)}`}>{tCq >= 0.5 * setupScale / 12 ? `t_cq ${num(tCq)}` : ''}</div>
          <div className="lw-clock-seg comb" style={{ width: seg(tComb) }} title={`t_comb = ${num(tComb)}`}>{tComb >= 0.12 * setupScale ? `t_comb ${num(tComb)}` : ''}</div>
          <div className="lw-clock-seg su" style={{ width: seg(tSetup) }} title={`t_setup = ${num(tSetup)}`}>{tSetup >= 0.5 * setupScale / 12 ? `su ${num(tSetup)}` : ''}</div>
          {setupSlack < 0 && <div className="lw-clock-seg over" style={{ width: seg(-setupSlack) }}>{-setupSlack >= 0.6 ? `late ${num(-setupSlack)}` : ''}</div>}
          {setupSlack > 0 && <div className="lw-clock-seg slack" style={{ width: seg(setupSlack) }}>{setupSlack >= 0.6 ? `slack ${num(setupSlack)}` : ''}</div>}
        </div>
        <div className="lw-clock-marker" style={{ left: `${Math.min(markerPct, 100)}%` }}>
          <i />
          <span>capture edge · T + skew = {num(setupAvailable)}</span>
        </div>
      </div>

      <div className="lw-clock-barwrap">
        <div className="lw-mono-hint">hold path (shortest launch path vs hold window)</div>
        <div className="lw-clock-track lw-clock-track-short" role="img" aria-label={`Hold check: shortest path ${num(tCq + tComb)} against required hold window ${num(tHold + skew)}.`}>
          <div className="lw-clock-seg cq" style={{ width: `${((tCq) / holdScale) * 100}%` }} title={`t_cq = ${num(tCq)}`}>t_cq</div>
          <div className="lw-clock-seg comb" style={{ width: `${((tComb) / holdScale) * 100}%` }} title={`t_comb = ${num(tComb)}`}>t_comb</div>
          {holdSlack < 0 && <div className="lw-clock-seg over" style={{ width: `${((-holdSlack) / holdScale) * 100}%` }}>short by {num(-holdSlack)}</div>}
        </div>
        <div className="lw-clock-marker" style={{ left: `${Math.min(((tHold + skew) / holdScale) * 100, 100)}%` }}>
          <i />
          <span>hold window t_h + skew = {num(tHold + skew)}</span>
        </div>
      </div>

      <div className="lw-clock-controls">
        <label className="lw-field">
          <span className="lw-mini-label">t_cq = {num(tCq)} ns</span>
          <input className="lw-range" type="range" min={0.1} max={1.5} step={0.1} value={tCq} onChange={(event) => setTCq(Number(event.target.value))} />
        </label>
        <label className="lw-field">
          <span className="lw-mini-label">t_comb = {num(tComb)} ns</span>
          <input className="lw-range" type="range" min={0} max={10} step={0.5} value={tComb} onChange={(event) => setTComb(Number(event.target.value))} />
        </label>
        <label className="lw-field">
          <span className="lw-mini-label">t_setup = {num(tSetup)} ns</span>
          <input className="lw-range" type="range" min={0} max={1.5} step={0.1} value={tSetup} onChange={(event) => setTSetup(Number(event.target.value))} />
        </label>
        <label className="lw-field">
          <span className="lw-mini-label">t_hold = {num(tHold)} ns</span>
          <input className="lw-range" type="range" min={0} max={1.5} step={0.1} value={tHold} onChange={(event) => setTHold(Number(event.target.value))} />
        </label>
        <label className="lw-field">
          <span className="lw-mini-label">clock period T = {num(period)} ns</span>
          <input className="lw-range" type="range" min={1} max={12} step={0.5} value={period} onChange={(event) => setPeriod(Number(event.target.value))} />
        </label>
        <label className="lw-field">
          <span className="lw-mini-label">clock skew = {num(skew)} ns</span>
          <input className="lw-range" type="range" min={0} max={1} step={0.1} value={skew} onChange={(event) => setSkew(Number(event.target.value))} />
        </label>
      </div>

      <div className="lw-stat-grid">
        <div className={cx('lw-stat', setupSlack < 0 && 'lw-fft-bad')}><span>setup slack</span><b>{signed(setupSlack)} ns</b><small>T + skew − (t_cq + t_comb + t_setup)</small></div>
        <div className={cx('lw-stat', holdSlack < 0 && 'lw-fft-bad')}><span>hold slack</span><b>{signed(holdSlack)} ns</b><small>t_cq + t_comb − (t_hold + skew)</small></div>
        <div className="lw-stat"><span>fastest safe clock</span><b>{Number.isFinite(fMaxMHz) ? `${fMaxMHz.toFixed(1)} MHz` : '—'}</b><small>1 / (t_cq + t_comb + t_setup − skew)</small></div>
        <div className="lw-stat"><span>limiting check</span><b>{setupSlack < 0 ? 'setup' : holdSlack < 0 ? 'hold' : setupSlack < holdSlack ? 'setup' : 'hold'}</b></div>
      </div>

      <StatusLine tone={bothMet ? 'good' : 'bad'}>
        {bothMet
          ? `Timing is met. Setup has ${num(setupSlack)} ns spare; hold has ${num(holdSlack)} ns spare. The circuit can run up to ${fMaxMHz.toFixed(1)} MHz.`
          : setupSlack < 0
            ? `Setup fails by ${num(-setupSlack)} ns: data arrives after the capture edge. Fix it with a longer period (lower frequency), shorter combinational logic, or less negative skew. Notice that hold does not change when you change T.`
            : `Hold fails by ${num(-holdSlack)} ns: the next clock edge arrives too early and the old data is overwritten before it is captured. A slower clock cannot fix this; the short path needs more delay or the skew needs to shrink.`}
      </StatusLine>

      <p className="lw-note">
        Setup is a race against the next edge: the slow path must finish in one period. Hold is a race against the same edge: the fast path must not overwrite the value too soon. Positive skew means the destination clock arrives later than the source clock. It gives setup more time, but it eats hold margin. That is why hold is checked before sign-off with the slowest clock in mind.
      </p>
    </WidgetShell>
  );
}
