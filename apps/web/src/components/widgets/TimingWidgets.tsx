import { useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Seg, StatusLine, WidgetShell, useUniqueId } from './shared';

/* ================================================================ helpers */

const X0 = 44;
const PLOT_W = 300;
const TOP = 24;
const ROW_H = 36;
const T_CQ = 0.4;
const UNCERTAIN = 1.5;
const PERIODS = [4, 6, 8];

type Mode = 'ff' | 'latch';
type Edge = 'rise' | 'fall';
type Level = 0 | 1 | 'x';
type WaveSeg = { a: number; b: number; v: Level };

function num(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  if (Math.abs(rounded) < 1e-9) return '0';
  return String(rounded);
}

function signed(value: number): string {
  if (Math.abs(value) < 1e-9) return '0';
  return `${value > 0 ? '+' : '−'}${num(Math.abs(value))}`;
}

function clockValue(t: number, period: number): 0 | 1 {
  return Math.floor(t / (period / 2)) % 2 === 1 ? 1 : 0;
}

function edgesOf(period: number, edge: Edge, T: number): number[] {
  const out: number[] = [];
  for (let k = 0; ; k += 1) {
    const t = (edge === 'rise' ? period / 2 : period) + k * period;
    if (t > T + 1e-9) break;
    out.push(t);
  }
  return out;
}

function nearestEdge(edges: number[], change: number): number {
  return edges.reduce((best, e) => (Math.abs(e - change) < Math.abs(best - change) ? e : best), edges[0]);
}

function xAt(t: number, T: number): number {
  return X0 + (t / T) * PLOT_W;
}

function clockSegs(period: number, T: number): WaveSeg[] {
  const out: WaveSeg[] = [];
  const step = period / 2;
  for (let t = 0; t < T - 1e-9; t += step) {
    out.push({ a: t, b: Math.min(t + step, T), v: clockValue(t + step / 2, period) });
  }
  return out;
}

function dataSegs(change: number, T: number): WaveSeg[] {
  const out: WaveSeg[] = [];
  if (change > 0) out.push({ a: 0, b: Math.min(change, T), v: 0 });
  if (change < T) out.push({ a: change, b: T, v: 1 });
  return out;
}

/** Turn a stroke-only waveform into one path plus the segments that stay uncertain. */
function wavePath(segs: WaveSeg[], yHigh: number, yLow: number, T: number): { d: string; xs: Array<{ a: number; b: number }> } {
  const yOf = (v: 0 | 1) => (v === 1 ? yHigh : yLow);
  const xs: Array<{ a: number; b: number }> = [];
  let d = '';
  let prev: { v: 0 | 1; end: number } | null = null;
  for (const seg of segs) {
    if (seg.v === 'x') {
      xs.push({ a: seg.a, b: seg.b });
      prev = null;
      continue;
    }
    if (!prev || Math.abs(prev.end - seg.a) > 1e-6) {
      d += `M ${xAt(seg.a, T).toFixed(2)} ${yOf(seg.v)} `;
    } else {
      d += `L ${xAt(seg.a, T).toFixed(2)} ${yOf(prev.v)} `;
      if (prev.v !== seg.v) d += `L ${xAt(seg.a, T).toFixed(2)} ${yOf(seg.v)} `;
    }
    d += `L ${xAt(seg.b, T).toFixed(2)} ${yOf(seg.v)} `;
    prev = { v: seg.v, end: seg.b };
  }
  return { d, xs };
}

function segmentsFromSteps(steps: Array<{ at: number; v: Level }>, T: number): WaveSeg[] {
  const out: WaveSeg[] = [];
  for (let i = 0; i < steps.length; i += 1) {
    const a = steps[i].at;
    const b = i + 1 < steps.length ? Math.min(steps[i + 1].at, T) : T;
    if (b - a > 1e-9) out.push({ a, b, v: steps[i].v });
  }
  return out;
}

function flipFlopQ(edges: number[], change: number, focus: number, violated: boolean, T: number): WaveSeg[] {
  const capture = (e: number): 0 | 1 => (change < e ? 1 : 0);
  const steps: Array<{ at: number; v: Level }> = [{ at: 0, v: 0 }];
  for (const e of edges) {
    if (e === focus && violated) {
      steps.push({ at: e, v: 'x' });
      steps.push({ at: Math.min(e + UNCERTAIN, T), v: capture(e) });
    } else {
      steps.push({ at: Math.min(e + T_CQ, T), v: capture(e) });
    }
  }
  return segmentsFromSteps(steps, T);
}

function latchQ(period: number, change: number, close: number, violated: boolean, T: number): WaveSeg[] {
  const points = new Set<number>([0, T, change, Math.min(close + UNCERTAIN, T)]);
  for (let t = 0; t < T - 1e-9; t += period / 2) {
    points.add(t);
    points.add(Math.min(t + period / 2, T));
  }
  const value = (t: number): Level => {
    if (violated && t >= close && t < close + UNCERTAIN) return 'x';
    if (clockValue(t, period) === 1) return t >= change ? 1 : 0;
    const lastClose = Math.floor(t / period) * period;
    if (lastClose <= 0) return 0;
    return change < lastClose ? 1 : 0;
  };
  const times = [...points].sort((a, b) => a - b);
  const out: WaveSeg[] = [];
  for (let i = 0; i < times.length - 1; i += 1) {
    const a = times[i];
    const b = times[i + 1];
    if (b - a < 1e-9) continue;
    const v = value((a + b) / 2);
    const last = out[out.length - 1];
    if (last && last.v === v && Math.abs(last.b - a) < 1e-9) last.b = b;
    else out.push({ a, b, v });
  }
  return out;
}

/* ================================================================= widget */

export function FlipFlopTimingLab({ spec }: { spec: WidgetSpec }) {
  const initialMode: Mode = spec.mode === 'latch' ? 'latch' : 'ff';
  const initialEdge: Edge = spec.edge === 'fall' ? 'fall' : 'rise';
  const initialPeriod = PERIODS.includes(Number(spec.period)) ? Number(spec.period) : 4;
  const [mode, setMode] = useState<Mode>(initialMode);
  const [edge, setEdge] = useState<Edge>(initialEdge);
  const [period, setPeriod] = useState(initialPeriod);
  const [changeRaw, setChangeRaw] = useState(0.75);
  const [tSetup, setTSetup] = useState(1);
  const [tHold, setTHold] = useState(0.5);
  const hatchId = useUniqueId('fft');

  const T = 2 * period + 1;
  const change = Math.min(changeRaw, T);
  const edges = edgesOf(period, mode === 'ff' ? edge : 'fall', T);
  const edgeTime = nearestEdge(edges, change);

  const setupMargin = edgeTime - change;
  // Hold is about the first D change AFTER the edge; a change before it is a setup question.
  const holdMargin = change > edgeTime ? change - edgeTime : Number.POSITIVE_INFINITY;
  const atEdge = Math.abs(change - edgeTime) < 1e-9;
  const inWindow =
    (change > edgeTime - tSetup && change < edgeTime + tHold) ||
    (atEdge && (tSetup > 0 || tHold > 0));
  const setupBad = inWindow && (change < edgeTime || (atEdge && tSetup > 0));
  const holdBad = inWindow && (change > edgeTime || (atEdge && tHold > 0));
  const violated = setupBad || holdBad;
  const capture = change < edgeTime ? 1 : 0;

  const qSegs = mode === 'ff'
    ? flipFlopQ(edges, change, edgeTime, violated, T)
    : latchQ(period, change, edgeTime, violated, T);

  const high = (row: number) => TOP + row * ROW_H;
  const low = (row: number) => high(row) + 16;
  const axisY = low(2) + 6;
  const height = axisY + 12;
  const bandTop = TOP - 10;

  const rows = [
    { name: 'CLK', wave: wavePath(clockSegs(period, T), high(0), low(0), T), className: 'lw-fft-clk' },
    { name: 'D', wave: wavePath(dataSegs(change, T), high(1), low(1), T), className: 'lw-fft-d' },
    { name: 'Q', wave: wavePath(qSegs, high(2), low(2), T), className: 'lw-fft-q' },
  ];

  const tickStep = T <= 9 ? 1 : 2;
  const ticks = Array.from({ length: Math.floor(T / tickStep) + 1 }, (_, i) => i * tickStep);

  const device = mode === 'ff' ? (edge === 'rise' ? 'CLK↑' : 'CLK↓') : 'CLK↓';
  const position = atEdge
    ? `exactly at ${device}`
    : change < edgeTime
      ? `${num(edgeTime - change)} before ${device}`
      : `${num(change - edgeTime)} after ${device}`;

  let status: string;
  if (violated) {
    if (mode === 'latch') {
      status = `Aperture violation: D changes ${position} (t = ${num(edgeTime)}), inside ${setupBad ? `t_su = ${num(tSetup)}` : `t_h = ${num(tHold)}`}. The latch is transparent while CLK = 1, so Q followed D, but the closing edge may capture an uncertain value.`;
    } else {
      status = `${setupBad && holdBad ? 'Setup and hold' : setupBad ? 'Setup' : 'Hold'} violation: D changes ${position} (t = ${num(edgeTime)}), inside ${setupBad ? `t_su = ${num(tSetup)}` : `t_h = ${num(tHold)}`}. Q is drawn as uncertain: it may resolve late or to the wrong value (metastability).`;
    }
  } else if (mode === 'latch') {
    status = `Timing met: the latch is transparent while CLK = 1, so Q follows D; at the closing edge CLK↓ (t = ${num(edgeTime)}) it captures D = ${capture} and holds it while CLK = 0.`;
  } else if (change <= edgeTime) {
    status = `Timing met: D is stable ${num(edgeTime - change)} before ${device} (t_su = ${num(tSetup)}) and does not change after it. Q captures D = ${capture} at t = ${num(edgeTime + T_CQ)}.`;
  } else {
    status = `Timing met: D changes ${num(change - edgeTime)} after ${device}, outside the t_h = ${num(tHold)} window. This edge captures D = ${capture}; the change is seen by the next edge.`;
  }

  const reset = () => {
    setMode(initialMode);
    setEdge(initialEdge);
    setPeriod(initialPeriod);
    setChangeRaw(0.75);
    setTSetup(1);
    setTHold(0.5);
  };

  return (
    <WidgetShell
      tag="timing"
      title="Put D's transition inside the aperture"
      subtitle="Setup and hold times carve a window around the active clock edge. Move D's transition into it and Q stops being trustworthy; the clock period only moves the next edge."
      onReset={reset}
    >
      <div className="lw-chip-row">
        <Seg
          label="Device"
          value={mode}
          options={[{ value: 'ff', label: 'D flip-flop' }, { value: 'latch', label: 'D latch' }]}
          onChange={setMode}
        />
        {mode === 'ff' && (
          <Seg
            label="Active edge"
            value={edge}
            options={[{ value: 'rise', label: 'CLK ↑' }, { value: 'fall', label: 'CLK ↓' }]}
            onChange={setEdge}
          />
        )}
        <Seg
          label="Clock period"
          value={String(period)}
          options={PERIODS.map((p) => ({ value: String(p), label: `T = ${p}` }))}
          onChange={(value) => setPeriod(Number(value))}
        />
      </div>

      <div className="lw-fft-plot">
        <svg
          viewBox={`0 0 ${X0 + PLOT_W + 8} ${height}`}
          role="img"
          aria-label={`Timing diagram for a ${mode === 'ff' ? 'D flip-flop' : 'D latch'}: CLK, D and Q over ${num(T)} time units. D changes at t = ${num(change)}; ${violated ? 'the change is inside the setup or hold aperture, so Q is uncertain' : 'setup and hold are met'}.`}
        >
          <defs>
            <pattern id={hatchId} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" className="lw-fft-hatch-bg" />
              <line x1="0" y1="0" x2="0" y2="6" className="lw-fft-hatch-line" />
            </pattern>
          </defs>

          {ticks.map((t) => (
            <g key={t}>
              <line x1={xAt(t, T)} y1={bandTop} x2={xAt(t, T)} y2={axisY} className="lw-fft-grid" />
              <text x={xAt(t, T)} y={height - 3} textAnchor="middle" className="lw-fft-tick">{t}</text>
            </g>
          ))}

          {tSetup > 0 && (
            <rect
              x={xAt(Math.max(edgeTime - tSetup, 0), T)}
              y={bandTop}
              width={Math.max(xAt(edgeTime, T) - xAt(Math.max(edgeTime - tSetup, 0), T), 0)}
              height={axisY - bandTop}
              className={cx('lw-fft-band', 'lw-fft-band-su', setupBad && 'bad')}
            />
          )}
          {tHold > 0 && (
            <rect
              x={xAt(edgeTime, T)}
              y={bandTop}
              width={Math.max(xAt(Math.min(edgeTime + tHold, T), T) - xAt(edgeTime, T), 0)}
              height={axisY - bandTop}
              className={cx('lw-fft-band', 'lw-fft-band-h', holdBad && 'bad')}
            />
          )}

          {tSetup >= 0.5 && (
            <text x={(xAt(Math.max(edgeTime - tSetup, 0), T) + xAt(edgeTime, T)) / 2} y={10} textAnchor="middle" className="lw-fft-annot">t_su</text>
          )}
          {tHold >= 0.5 && (
            <text x={(xAt(edgeTime, T) + xAt(Math.min(edgeTime + tHold, T), T)) / 2} y={10} textAnchor="middle" className="lw-fft-annot">t_h</text>
          )}

          <line x1={xAt(edgeTime, T)} y1={bandTop} x2={xAt(edgeTime, T)} y2={axisY} className="lw-fft-edge" />
          {change > 0 && change < T && (
            <line x1={xAt(change, T)} y1={bandTop} x2={xAt(change, T)} y2={axisY} className={cx('lw-fft-change', violated && 'bad')} />
          )}

          {rows.map((row, index) => (
            <g key={row.name}>
              <text x={0} y={high(index) + 11} className="lw-fft-label">{row.name}</text>
              <path d={row.wave.d} className={row.className} />
              {row.wave.xs.map((seg, i) => (
                <g key={i}>
                  <rect
                    x={xAt(seg.a, T)}
                    y={high(index)}
                    width={Math.max(xAt(seg.b, T) - xAt(seg.a, T), 1)}
                    height={16}
                    fill={`url(#${hatchId})`}
                  />
                  {xAt(seg.b, T) - xAt(seg.a, T) > 22 && (
                    <text x={(xAt(seg.a, T) + xAt(seg.b, T)) / 2} y={high(index) + 12} textAnchor="middle" className="lw-fft-question">?</text>
                  )}
                </g>
              ))}
            </g>
          ))}
        </svg>
      </div>

      <div className="lw-fft-controls">
        <label className="lw-field">
          <span className="lw-mini-label">D changes at t = {num(change)}</span>
          <input
            className="lw-range"
            type="range"
            min={0}
            max={T}
            step={0.25}
            value={change}
            onChange={(event) => setChangeRaw(Number(event.target.value))}
          />
        </label>
        <label className="lw-field">
          <span className="lw-mini-label">t_su = {num(tSetup)}</span>
          <input
            className="lw-range"
            type="range"
            min={0}
            max={2}
            step={0.25}
            value={tSetup}
            onChange={(event) => setTSetup(Number(event.target.value))}
          />
        </label>
        <label className="lw-field">
          <span className="lw-mini-label">t_h = {num(tHold)}</span>
          <input
            className="lw-range"
            type="range"
            min={0}
            max={2}
            step={0.25}
            value={tHold}
            onChange={(event) => setTHold(Number(event.target.value))}
          />
        </label>
      </div>

      <div className="lw-stat-grid">
        <div className="lw-stat"><span>{mode === 'ff' ? `${device} edge` : 'aperture · CLK↓'}</span><b>t = {num(edgeTime)}</b></div>
        <div className="lw-stat"><span>D changes</span><b>t = {num(change)}</b></div>
        <div className={cx('lw-stat', setupBad && 'lw-fft-bad')}><span>setup margin</span><b>{signed(setupMargin)}</b><small>need ≥ {num(tSetup)}</small></div>
        <div className={cx('lw-stat', holdBad && 'lw-fft-bad')}><span>hold margin</span><b>{Number.isFinite(holdMargin) ? signed(holdMargin) : 'no change'}</b><small>{Number.isFinite(holdMargin) ? `need ≥ ${num(tHold)} after edge` : `no D change after edge · need ≥ ${num(tHold)}`}</small></div>
      </div>

      <StatusLine tone={violated ? 'bad' : 'good'}>{status}</StatusLine>

      <p className="lw-note">Setup and hold describe an aperture around the active edge: D must be stable for t_su before it and t_h after it. A longer clock period moves the next edge, not this window, so it can fix setup failures but never hold failures. A latch is level-sensitive: transparent while CLK = 1, capturing at the closing edge, which is why its aperture sits at CLK↓.</p>
    </WidgetShell>
  );
}
