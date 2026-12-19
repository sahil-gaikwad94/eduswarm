import { useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { StatusLine, WidgetShell } from './shared';

/* ================================================================ model */

type Fn = {
  id: string;
  label: string;
  f: (x: number) => number;
  df: (x: number) => number;
  differentiable: (x: number) => boolean;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
};

const FUNCS: Fn[] = [
  { id: 'sq', label: 'x²', f: (x) => x * x, df: (x) => 2 * x, differentiable: () => true, xMin: -3, xMax: 3, yMin: -1, yMax: 9 },
  { id: 'cubic', label: 'x³ − x', f: (x) => x ** 3 - x, df: (x) => 3 * x * x - 1, differentiable: () => true, xMin: -2.5, xMax: 2.5, yMin: -4, yMax: 4 },
  { id: 'sin', label: 'sin x', f: Math.sin, df: Math.cos, differentiable: () => true, xMin: -4, xMax: 4, yMin: -1.6, yMax: 1.6 },
  { id: 'abs', label: '|x|', f: (x) => Math.abs(x), df: (x) => (x > 0 ? 1 : x < 0 ? -1 : NaN), differentiable: (x) => Math.abs(x) > 1e-9, xMin: -3, xMax: 3, yMin: -0.5, yMax: 3 },
];

/** Bisection on f'(c) - secant slope over (a, b); null when no sign change is found. */
function findC(fn: Fn, a: number, b: number, slope: number): number | null {
  const g = (x: number) => fn.df(x) - slope;
  const steps = 400;
  let prevX = a;
  let prevG = g(a);
  for (let k = 1; k <= steps; k += 1) {
    const x = a + ((b - a) * k) / steps;
    const gx = g(x);
    if (Number.isFinite(prevG) && Number.isFinite(gx) && prevG * gx <= 0) {
      let lo = prevX;
      let hi = x;
      for (let it = 0; it < 50; it += 1) {
        const mid = (lo + hi) / 2;
        if (g(lo) * g(mid) <= 0) hi = mid;
        else lo = mid;
      }
      return (lo + hi) / 2;
    }
    prevX = x;
    prevG = gx;
  }
  return null;
}

/* ================================================================ widget */

export function MvtLab({ spec }: { spec: WidgetSpec }) {
  const initial = FUNCS.find((fn) => fn.id === spec.preset) ?? FUNCS[0];
  const [id, setId] = useState(initial.id);
  const [a, setA] = useState(-1);
  const [b, setB] = useState(2);
  const fn = FUNCS.find((item) => item.id === id) ?? FUNCS[0];
  const lo = Math.ceil(fn.xMin);
  const hi = Math.floor(fn.xMax);
  const left = Math.min(a, b - 1);
  const right = Math.max(b, left + 1);
  const slope = (fn.f(right) - fn.f(left)) / (right - left);
  const c = findC(fn, left, right, slope);
  const badPoint = Array.from({ length: 41 }, (_, k) => left + ((right - left) * k) / 40).find((x) => !fn.differentiable(x));
  const hypothesesFail = badPoint !== undefined;
  const W = 320;
  const H = 220;
  const pad = 22;
  const sx = (x: number) => pad + ((x - fn.xMin) / (fn.xMax - fn.xMin)) * (W - 2 * pad);
  const sy = (y: number) => H - pad - ((y - fn.yMin) / (fn.yMax - fn.yMin)) * (H - 2 * pad);
  const curve = Array.from({ length: 241 }, (_, k) => {
    const x = fn.xMin + ((fn.xMax - fn.xMin) * k) / 240;
    return `${k ? 'L' : 'M'}${sx(x).toFixed(2)},${sy(Math.max(fn.yMin, Math.min(fn.yMax, fn.f(x)))).toFixed(2)}`;
  }).join(' ');
  const secantY = (x: number) => fn.f(left) + slope * (x - left);
  const tangentY = (x: number) => (c === null ? 0 : fn.f(c) + fn.df(c) * (x - c));

  return (
    <WidgetShell
      tag="MVT"
      title="Somewhere, the tangent is parallel"
      subtitle="Drag the interval. The mean value theorem promises a point c where the instantaneous slope equals the secant slope, provided f is continuous on [a,b] and differentiable inside."
      onReset={() => { setId(initial.id); setA(-1); setB(2); }}
    >
      <div className="lw-chip-row">
        {FUNCS.map((item) => (
          <button key={item.id} type="button" className={cx('lw-chip', item.id === id && 'active')} onClick={() => setId(item.id)}>{item.label}</button>
        ))}
      </div>
      <div className="lw-split">
        <div className="lw-figure">
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Graph of ${fn.label} with secant on the interval and tangent at c`}>
            <line x1={sx(fn.xMin)} y1={sy(0)} x2={sx(fn.xMax)} y2={sy(0)} className="lw-axis-line" />
            <line x1={sx(0)} y1={sy(fn.yMin)} x2={sx(0)} y2={sy(fn.yMax)} className="lw-axis-line" />
            <path d={curve} className="lw-plot-curve" />
            <line x1={sx(left)} y1={sy(secantY(left))} x2={sx(right)} y2={sy(secantY(right))} className="lw-plot-secant" />
            {c !== null && !hypothesesFail && (
              <>
                <line x1={sx(left)} y1={sy(tangentY(left))} x2={sx(right)} y2={sy(tangentY(right))} className="lw-plot-tangent" />
                <circle cx={sx(c)} cy={sy(fn.f(c))} r={4} className="lw-plot-dot" />
                <text x={sx(c) + 6} y={sy(fn.f(c)) - 6} className="lw-wire-label bold">c</text>
              </>
            )}
            {[left, right].map((x) => <circle key={x} cx={sx(x)} cy={sy(fn.f(x))} r={3} className="lw-plot-right" />)}
            {hypothesesFail && <line x1={sx(badPoint!)} y1={sy(fn.yMin)} x2={sx(badPoint!)} y2={sy(fn.yMax)} className="lw-plot-aside" />}
          </svg>
        </div>
        <div className="lw-side">
          <div className="lw-field">
            <span className="lw-mini-label">left endpoint a = {left}</span>
            <input className="lw-range" type="range" min={lo} max={hi - 1} value={left} onChange={(event) => setA(Number(event.target.value))} aria-label="Left endpoint" />
          </div>
          <div className="lw-field">
            <span className="lw-mini-label">right endpoint b = {right}</span>
            <input className="lw-range" type="range" min={lo + 1} max={hi} value={right} onChange={(event) => setB(Number(event.target.value))} aria-label="Right endpoint" />
          </div>
          <div className="lw-stat-grid">
            <div className="lw-stat"><span>f(a), f(b)</span><b>{fn.f(left).toFixed(2)}, {fn.f(right).toFixed(2)}</b></div>
            <div className="lw-stat"><span>secant slope</span><b>{slope.toFixed(3)}</b></div>
            <div className="lw-stat"><span>c</span><b>{c === null ? 'none' : c.toFixed(3)}</b></div>
            <div className="lw-stat"><span>f′(c)</span><b>{c === null ? '–' : fn.df(c).toFixed(3)}</b></div>
          </div>
        </div>
      </div>
      <StatusLine tone={hypothesesFail ? 'bad' : c !== null ? 'good' : 'warm'}>
        {hypothesesFail
          ? `The hypotheses fail: ${fn.label} is not differentiable at x = ${badPoint} inside (a, b), so the MVT guarantees nothing here.`
          : c !== null
            ? `Found c = ${c.toFixed(3)} with f′(c) = ${fn.df(c).toFixed(3)} = the secant slope ${slope.toFixed(3)}.`
            : 'No c found in the interval: try a wider interval.'}
      </StatusLine>
      <p className="lw-note">Rolle's theorem is the special case f(a) = f(b) (secant slope 0). The differentiability hypothesis is essential: |x| on [−1, 1] is continuous with secant slope 0, yet no tangent is horizontal.</p>
    </WidgetShell>
  );
}
