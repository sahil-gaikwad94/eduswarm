import { useState, type ReactNode } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { StatusLine, WidgetShell } from './shared';

/* ================================================================ helpers */

function fmt(x: number, digits = 4): string {
  if (!Number.isFinite(x)) return x > 0 ? '∞' : x < 0 ? '−∞' : 'undefined';
  if (Math.abs(x) < 1e-12) return '0';
  const rounded = Number(x.toFixed(digits));
  return String(rounded);
}

function fact(n: number): number {
  let out = 1;
  for (let i = 2; i <= n; i += 1) out *= i;
  return out;
}

type Scale = { W: number; H: number; x: (v: number) => number; y: (v: number) => number };

function makeScale(xMin: number, xMax: number, yMin: number, yMax: number, W = 300, H = 190, pad = 16): Scale {
  return {
    W,
    H,
    x: (v) => pad + ((v - xMin) / (xMax - xMin)) * (W - 2 * pad),
    y: (v) => H - pad - ((v - yMin) / (yMax - yMin)) * (H - 2 * pad),
  };
}

function curvePath(f: (x: number) => number, s: Scale, xMin: number, xMax: number, yMin: number, yMax: number, samples = 260): string {
  const span = yMax - yMin;
  let d = '';
  let pen = false;
  for (let i = 0; i <= samples; i += 1) {
    const x = xMin + ((xMax - xMin) * i) / samples;
    const y = f(x);
    if (!Number.isFinite(y) || y < yMin - span || y > yMax + span) { pen = false; continue; }
    const px = s.x(x);
    const py = s.y(Math.max(yMin - span, Math.min(yMax + span, y)));
    d += `${pen ? 'L' : 'M'}${px.toFixed(2)},${py.toFixed(2)} `;
    pen = true;
  }
  return d.trim();
}

function Axes({ s, xMin, xMax, yMin, yMax }: { s: Scale; xMin: number; xMax: number; yMin: number; yMax: number }) {
  return (
    <g>
      {0 >= yMin && 0 <= yMax && <line x1={s.x(xMin)} y1={s.y(0)} x2={s.x(xMax)} y2={s.y(0)} className="lw-axis-line" />}
      {0 >= xMin && 0 <= xMax && <line x1={s.x(0)} y1={s.y(yMin)} x2={s.x(0)} y2={s.y(yMax)} className="lw-axis-line" />}
    </g>
  );
}

function Plot({ children }: { children: ReactNode }) {
  return (
    <div className="lw-figure">
      <svg viewBox="0 0 300 190" role="img" aria-label="Function plot">{children}</svg>
    </div>
  );
}

/* ================================================================= 1. limit */

type LimitPreset = {
  id: string;
  label: string;
  expr: string;
  at: number;
  f: (x: number) => number;
  target: number | null;
  yMin: number;
  yMax: number;
  note: string;
};

const LIMIT_PRESETS: LimitPreset[] = [
  { id: 'sinx', label: 'sin x / x', expr: 'sin(x)/x', at: 0, f: (x) => (Math.abs(x) < 1e-12 ? NaN : Math.sin(x) / x), target: 1, yMin: -0.4, yMax: 1.4, note: 'The function is undefined at 0, yet both sides approach 1. The limit exists; the value does not.' },
  { id: 'ratio', label: '(x² − 1)/(x − 1)', expr: '(x² − 1)/(x − 1)', at: 1, f: (x) => (Math.abs(x - 1) < 1e-12 ? NaN : (x * x - 1) / (x - 1)), target: 2, yMin: 0, yMax: 4, note: 'Factor: (x − 1)(x + 1)/(x − 1) = x + 1 for x ≠ 1, so the limit is 2 even though f(1) is undefined.' },
  { id: 'abs', label: '|x| / x', expr: '|x|/x', at: 0, f: (x) => (Math.abs(x) < 1e-12 ? NaN : Math.abs(x) / x), target: null, yMin: -1.7, yMax: 1.7, note: 'Left limit −1, right limit 1: the two-sided limit does not exist.' },
  { id: 'onecos', label: '(1 − cos x)/x²', expr: '(1 − cos x)/x²', at: 0, f: (x) => (Math.abs(x) < 1e-12 ? NaN : (1 - Math.cos(x)) / (x * x)), target: 0.5, yMin: -0.2, yMax: 1.1, note: 'Multiply by (1 + cos x)/(1 + cos x): the limit becomes 1/2.' },
  { id: 'recip', label: '1/x', expr: '1/x', at: 0, f: (x) => (Math.abs(x) < 1e-12 ? NaN : 1 / x), target: null, yMin: -6, yMax: 6, note: 'Left side → −∞ and right side → +∞: no finite two-sided limit.' },
  { id: 'cont', label: 'x² at 2', expr: 'x²', at: 2, f: (x) => x * x, target: 4, yMin: 0, yMax: 9, note: 'The function is continuous here: the limit equals the value f(2) = 4.' },
];

export function LimitLab({ spec }: { spec: WidgetSpec }) {
  const initial = LIMIT_PRESETS.find((preset) => preset.id === spec.preset) ?? LIMIT_PRESETS[0];
  const [id, setId] = useState(initial.id);
  const [h, setH] = useState(0.5);
  const preset = LIMIT_PRESETS.find((item) => item.id === id) ?? LIMIT_PRESETS[0];
  const xMin = preset.at - 1.5;
  const xMax = preset.at + 1.5;
  const s = makeScale(xMin, xMax, preset.yMin, preset.yMax);
  const left = preset.f(preset.at - h);
  const right = preset.f(preset.at + h);
  const rows = [1, 0.1, 0.01, 0.001].map((scale) => ({
    h: h * scale,
    left: preset.f(preset.at - h * scale),
    right: preset.f(preset.at + h * scale),
  }));
  const nearest = rows[rows.length - 1];
  const agree = preset.target !== null && Number.isFinite(nearest.left) && Number.isFinite(nearest.right)
    && Math.abs(nearest.left - preset.target) < 0.01 && Math.abs(nearest.right - preset.target) < 0.01;
  const value = preset.f(preset.at);

  return (
    <WidgetShell
      tag="limits"
      title="Walk toward the point from both sides"
      subtitle="The limit is about nearby values, not the value at the point itself. Shrink h and watch the two columns of the table."
      onReset={() => { setId(initial.id); setH(0.5); }}
    >
      <div className="lw-chip-row">
        {LIMIT_PRESETS.map((item) => (
          <button key={item.id} type="button" className={cx('lw-chip', item.id === id && 'active')} onClick={() => setId(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="lw-split">
        <Plot>
          <Axes s={s} xMin={xMin} xMax={xMax} yMin={preset.yMin} yMax={preset.yMax} />
          <path d={curvePath(preset.f, s, xMin, xMax, preset.yMin, preset.yMax)} className="lw-plot-curve" />
          {preset.target !== null && (
            <line x1={s.x(xMin)} y1={s.y(preset.target)} x2={s.x(xMax)} y2={s.y(preset.target)} className="lw-plot-target" />
          )}
          <line x1={s.x(preset.at)} y1={s.y(preset.yMin)} x2={s.x(preset.at)} y2={s.y(preset.yMax)} className="lw-plot-aside" />
          {preset.target !== null && (Number.isFinite(value) && Math.abs(value - preset.target) < 1e-9 ? (
            <circle cx={s.x(preset.at)} cy={s.y(value)} r={4} className="lw-plot-dot" />
          ) : (
            <circle cx={s.x(preset.at)} cy={s.y(preset.target)} r={4.5} className="lw-plot-hole" />
          ))}
          {Number.isFinite(left) && left >= preset.yMin && left <= preset.yMax && (
            <circle cx={s.x(preset.at - h)} cy={s.y(left)} r={3.6} className="lw-plot-dot lw-plot-left" />
          )}
          {Number.isFinite(right) && right >= preset.yMin && right <= preset.yMax && (
            <circle cx={s.x(preset.at + h)} cy={s.y(right)} r={3.6} className="lw-plot-dot lw-plot-right" />
          )}
        </Plot>
        <div className="lw-side">
          <div className="lw-field">
            <span className="lw-mini-label">distance h = {fmt(h, 3)}</span>
            <input className="lw-range" type="range" min={0.01} max={1} step={0.01} value={h} onChange={(event) => setH(Number(event.target.value))} aria-label="Distance from the point" />
          </div>
          <div className="lw-matrix-wrap">
            <table className="lw-table lw-limit-table">
              <thead><tr><th>h</th><th>f(a − h)</th><th>f(a + h)</th></tr></thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.h}>
                    <td>{fmt(row.h, 4)}</td>
                    <td>{fmt(row.left)}</td>
                    <td>{fmt(row.right)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <small className="lw-mono-hint">{preset.expr} near a = {fmt(preset.at)}; f(a) is {Number.isFinite(value) ? fmt(value) : 'undefined'}</small>
          </div>
        </div>
      </div>
      <StatusLine tone={agree ? 'good' : preset.target === null ? 'bad' : 'info'}>
        {preset.target === null
          ? `The two sides disagree (${fmt(left)} versus ${fmt(right)}), so the two-sided limit does not exist.`
          : agree
            ? `Both sides approach ${fmt(preset.target)}: the limit is ${fmt(preset.target)}${Number.isFinite(value) && Math.abs(value - preset.target) < 1e-9 ? ', and it equals f(a) here' : ', even though f(a) is undefined or different'}.`
            : `Left side ${fmt(left)}, right side ${fmt(right)}: keep shrinking h to see whether they converge to the same number.`}
      </StatusLine>
      <p className="lw-note">{preset.note}</p>
    </WidgetShell>
  );
}

/* =============================================================== 2. tangent */

type TangentPreset = {
  id: string;
  label: string;
  f: (x: number) => number;
  df: (x: number) => number;
  diffAt: (x: number) => 'yes' | 'corner' | 'vertical' | 'undefined';
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  note: string;
};

const TANGENT_PRESETS: TangentPreset[] = [
  { id: 'sq', label: 'x²', f: (x) => x * x, df: (x) => 2 * x, diffAt: () => 'yes', xMin: -2.5, xMax: 2.5, yMin: -1, yMax: 6, note: 'The secant slope is ((a + h)² − a²)/h = 2a + h, which tends to 2a as h → 0.' },
  { id: 'cube', label: 'x³', f: (x) => x ** 3, df: (x) => 3 * x * x, diffAt: () => 'yes', xMin: -2, xMax: 2, yMin: -8, yMax: 8, note: 'At a = 0 the derivative is 0: a horizontal tangent, yet the function keeps increasing.' },
  { id: 'sin', label: 'sin x', f: Math.sin, df: Math.cos, diffAt: () => 'yes', xMin: -Math.PI * 1.2, xMax: Math.PI * 1.2, yMin: -1.5, yMax: 1.5, note: 'The derivative of sin is cos: the slope oscillates while the height does too.' },
  { id: 'abs', label: '|x|', f: Math.abs, df: (x) => (x > 0 ? 1 : x < 0 ? -1 : NaN), diffAt: (x) => (Math.abs(x) > 1e-9 ? 'yes' : 'corner'), xMin: -2.5, xMax: 2.5, yMin: -0.5, yMax: 2.5, note: 'At 0 the left quotient is −1 and the right quotient is +1: the derivative does not exist (a corner).' },
  { id: 'sqrt', label: '√x', f: Math.sqrt, df: (x) => 1 / (2 * Math.sqrt(x)), diffAt: (x) => (x > 1e-9 ? 'yes' : 'vertical'), xMin: -0.2, xMax: 4, yMin: -0.5, yMax: 2.5, note: 'At 0 the slope blows up: a vertical tangent. Continuous but not differentiable.' },
  { id: 'recip', label: '1/x', f: (x) => 1 / x, df: (x) => -1 / (x * x), diffAt: (x) => (Math.abs(x) > 1e-9 ? 'yes' : 'undefined'), xMin: -3, xMax: 3, yMin: -5, yMax: 5, note: 'At 0 the function is not even defined, so there is nothing to differentiate.' },
];

export function TangentLab({ spec }: { spec: WidgetSpec }) {
  const initial = TANGENT_PRESETS.find((preset) => preset.id === spec.preset) ?? TANGENT_PRESETS[0];
  const [id, setId] = useState(initial.id);
  const [a, setA] = useState(1);
  const [h, setH] = useState(0.5);
  const preset = TANGENT_PRESETS.find((item) => item.id === id) ?? TANGENT_PRESETS[0];
  const s = makeScale(preset.xMin, preset.xMax, preset.yMin, preset.yMax);
  const fa = preset.f(a);
  const secant = (preset.f(a + h) - fa) / h;
  const slope = preset.df(a);
  const verdict = preset.diffAt(a);
  const clip = (value: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, value));
  const line = (m: number) => {
    const x1 = preset.xMin;
    const x2 = preset.xMax;
    return { x1: s.x(x1), y1: s.y(clip(fa + m * (x1 - a), preset.yMin, preset.yMax)), x2: s.x(x2), y2: s.y(clip(fa + m * (x2 - a), preset.yMin, preset.yMax)) };
  };
  const sec = Number.isFinite(secant) ? line(secant) : null;
  const tan = verdict === 'yes' ? line(slope) : null;

  return (
    <WidgetShell
      tag="derivative"
      title="Shrink the secant until it becomes the tangent"
      subtitle="The derivative is the limit of the slope between two nearby points. Move a and h and watch the secant slope settle."
      onReset={() => { setId(initial.id); setA(1); setH(0.5); }}
    >
      <div className="lw-chip-row">
        {TANGENT_PRESETS.map((item) => (
          <button key={item.id} type="button" className={cx('lw-chip', item.id === id && 'active')} onClick={() => setId(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="lw-split">
        <Plot>
          <Axes s={s} xMin={preset.xMin} xMax={preset.xMax} yMin={preset.yMin} yMax={preset.yMax} />
          <path d={curvePath(preset.f, s, preset.xMin, preset.xMax, preset.yMin, preset.yMax)} className="lw-plot-curve" />
          <line x1={s.x(a)} y1={s.y(preset.yMin)} x2={s.x(a)} y2={s.y(preset.yMax)} className="lw-plot-aside" />
          {sec && <line x1={sec.x1} y1={sec.y1} x2={sec.x2} y2={sec.y2} className="lw-plot-secant" />}
          {tan && <line x1={tan.x1} y1={tan.y1} x2={tan.x2} y2={tan.y2} className="lw-plot-tangent" />}
          {Number.isFinite(fa) && <circle cx={s.x(a)} cy={s.y(clip(fa, preset.yMin, preset.yMax))} r={4} className="lw-plot-dot" />}
          {Number.isFinite(preset.f(a + h)) && (
            <circle cx={s.x(a + h)} cy={s.y(clip(preset.f(a + h), preset.yMin, preset.yMax))} r={3.6} className="lw-plot-dot lw-plot-right" />
          )}
        </Plot>
        <div className="lw-side">
          <div className="lw-field">
            <span className="lw-mini-label">point a = {fmt(a, 2)}</span>
            <input className="lw-range" type="range" min={preset.xMin + 0.1} max={preset.xMax - 0.1} step={0.05} value={a} onChange={(event) => setA(Number(event.target.value))} aria-label="Point a" />
          </div>
          <div className="lw-field">
            <span className="lw-mini-label">offset h = {fmt(h, 2)}</span>
            <input className="lw-range" type="range" min={0.05} max={1.5} step={0.05} value={h} onChange={(event) => setH(Number(event.target.value))} aria-label="Offset h" />
          </div>
          <div className="lw-stat-grid">
            <div className="lw-stat"><span>f(a)</span><b>{fmt(fa)}</b></div>
            <div className="lw-stat"><span>secant slope</span><b>{fmt(secant)}</b></div>
            <div className="lw-stat"><span>f′(a)</span><b>{fmt(slope)}</b></div>
            <div className="lw-stat"><span>differentiable?</span><b>{verdict === 'yes' ? 'Yes' : verdict === 'corner' ? 'No: corner' : verdict === 'vertical' ? 'No: vertical' : 'No: undefined'}</b></div>
          </div>
        </div>
      </div>
      <StatusLine tone={verdict === 'yes' ? 'good' : 'bad'}>
        {verdict === 'yes'
          ? `At a = ${fmt(a, 2)} the secant slope ${fmt(secant)} is close to the tangent slope f′(a) = ${fmt(slope)}; as h → 0 they become equal.`
          : verdict === 'corner'
            ? 'At a = 0 the left-hand slope is −1 and the right-hand slope is +1, so the two-sided derivative does not exist.'
            : verdict === 'vertical'
              ? 'At a = 0 the difference quotient grows without bound: the tangent is vertical, so the derivative is not a real number.'
              : 'The function is not defined at this point, so neither is the derivative.'}
      </StatusLine>
      <p className="lw-note">{preset.note} The difference quotient is [f(a + h) − f(a)] / h.</p>
    </WidgetShell>
  );
}

/* ============================================================== 3. riemann */

type RiemannPreset = {
  id: string;
  label: string;
  f: (x: number) => number;
  F: (x: number) => number;
  a: number;
  b: number;
  note: string;
};

const RIEMANN_PRESETS: RiemannPreset[] = [
  { id: 'sq', label: 'x² on [0, 2]', f: (x) => x * x, F: (x) => (x ** 3) / 3, a: 0, b: 2, note: 'Midpoint and trapezoid errors shrink like 1/n²; Simpson errors like 1/n⁴.' },
  { id: 'sin', label: 'sin x on [0, π]', f: Math.sin, F: (x) => -Math.cos(x), a: 0, b: Math.PI, note: 'For a symmetric hump the midpoint rule is already excellent; left and right sums are mirror images.' },
  { id: 'recip', label: '1/x on [1, 3]', f: (x) => 1 / x, F: Math.log, a: 1, b: 3, note: 'For a decreasing function left sums overestimate and right sums underestimate; the trapezoid averages them.' },
];

type Rule = 'left' | 'right' | 'mid' | 'trap';

export function RiemannLab({ spec }: { spec: WidgetSpec }) {
  const initial = RIEMANN_PRESETS.find((preset) => preset.id === spec.preset) ?? RIEMANN_PRESETS[0];
  const [id, setId] = useState(initial.id);
  const [n, setN] = useState(4);
  const [rule, setRule] = useState<Rule>('left');
  const preset = RIEMANN_PRESETS.find((item) => item.id === id) ?? RIEMANN_PRESETS[0];
  const dx = (preset.b - preset.a) / n;
  const heights = Array.from({ length: n }, (_, i) => {
    const x0 = preset.a + i * dx;
    const x1 = x0 + dx;
    if (rule === 'left') return preset.f(x0);
    if (rule === 'right') return preset.f(x1);
    if (rule === 'mid') return preset.f((x0 + x1) / 2);
    return (preset.f(x0) + preset.f(x1)) / 2;
  });
  const sum = heights.reduce((total, height) => total + height * dx, 0);
  const exact = preset.F(preset.b) - preset.F(preset.a);
  const yMax = Math.max(1, ...Array.from({ length: 161 }, (_, i) => preset.f(preset.a + ((preset.b - preset.a) * i) / 160)).filter(Number.isFinite));
  const yMin = Math.min(0, ...Array.from({ length: 161 }, (_, i) => preset.f(preset.a + ((preset.b - preset.a) * i) / 160)).filter(Number.isFinite));
  const s = makeScale(preset.a, preset.b, yMin, yMax * 1.12);

  return (
    <WidgetShell
      tag="integration"
      title="Slices under the curve: build the integral"
      subtitle="The integral is the limit of sums of thin slices. Change n and the rule, and compare with the exact area."
      onReset={() => { setId(initial.id); setN(4); setRule('left'); }}
    >
      <div className="lw-chip-row">
        {RIEMANN_PRESETS.map((item) => (
          <button key={item.id} type="button" className={cx('lw-chip', item.id === id && 'active')} onClick={() => setId(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="lw-seg" role="group" aria-label="Riemann sum rule">
        {([['left', 'Left'], ['right', 'Right'], ['mid', 'Midpoint'], ['trap', 'Trapezoid']] as Array<[Rule, string]>).map(([value, label]) => (
          <button key={value} type="button" className={cx('lw-seg-btn', rule === value && 'active')} aria-pressed={rule === value} onClick={() => setRule(value)}>
            {label}
          </button>
        ))}
      </div>
      <div className="lw-split">
        <Plot>
          <Axes s={s} xMin={preset.a} xMax={preset.b} yMin={yMin} yMax={yMax * 1.12} />
          {heights.map((height, i) => {
            const x0 = preset.a + i * dx;
            const x1 = x0 + dx;
            if (rule === 'trap') {
              return (
                <polygon key={i} points={`${s.x(x0)},${s.y(0)} ${s.x(x0)},${s.y(preset.f(x0))} ${s.x(x1)},${s.y(preset.f(x1))} ${s.x(x1)},${s.y(0)}`} className="lw-plot-slice" />
              );
            }
            const top = Math.min(s.y(height), s.y(0));
            return <rect key={i} x={s.x(x0)} y={top} width={Math.max(1, s.x(x1) - s.x(x0))} height={Math.abs(s.y(height) - s.y(0))} className="lw-plot-slice" />;
          })}
          <path d={curvePath(preset.f, s, preset.a, preset.b, yMin, yMax * 1.12)} className="lw-plot-curve" />
        </Plot>
        <div className="lw-side">
          <div className="lw-field">
            <span className="lw-mini-label">n = {n} slices, Δx = {fmt(dx, 3)}</span>
            <input className="lw-range" type="range" min={1} max={40} step={1} value={n} onChange={(event) => setN(Number(event.target.value))} aria-label="Number of slices" />
          </div>
          <div className="lw-stat-grid">
            <div className="lw-stat"><span>sum</span><b>{fmt(sum)}</b></div>
            <div className="lw-stat"><span>exact integral</span><b>{fmt(exact)}</b></div>
            <div className="lw-stat"><span>error</span><b>{fmt(sum - exact)}</b></div>
            <div className="lw-stat"><span>relative error</span><b>{fmt(Math.abs(exact) > 1e-12 ? Math.abs((sum - exact) / exact) * 100 : 0, 2)}%</b></div>
          </div>
        </div>
      </div>
      <StatusLine tone={Math.abs(sum - exact) < 0.01 ? 'good' : 'info'}>
        {rule === 'left' ? 'Left endpoints: each slice uses the height at its left edge.'
          : rule === 'right' ? 'Right endpoints: each slice uses the height at its right edge.'
            : rule === 'mid' ? 'Midpoints: each slice uses the height at its centre; usually the most accurate of the three rectangle rules.'
              : 'Trapezoid: each slice is a trapezoid, averaging the endpoint heights.'} Error {fmt(sum - exact)} with n = {n}; increase n to watch it shrink.
      </StatusLine>
      <p className="lw-note">{preset.note}</p>
    </WidgetShell>
  );
}

/* ================================================================ 4. taylor */

type TaylorPreset = {
  id: string;
  label: string;
  f: (x: number) => number;
  coef: (k: number) => number;
  radius?: number;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  note: string;
};

const TAYLOR_PRESETS: TaylorPreset[] = [
  { id: 'sin', label: 'sin x', f: Math.sin, coef: (k) => (k % 4 === 1 ? 1 / fact(k) : k % 4 === 3 ? -1 / fact(k) : 0), xMin: -2 * Math.PI, xMax: 2 * Math.PI, yMin: -3, yMax: 3, note: 'Each new degree adds one more wiggle; for alternating series the error is at most the next omitted term.' },
  { id: 'exp', label: 'eˣ', f: Math.exp, coef: (k) => 1 / fact(k), xMin: -2, xMax: 2, yMin: -1, yMax: 7, note: 'The Taylor series converges everywhere, but a fixed degree is only accurate near the centre.' },
  { id: 'geom', label: '1/(1 − x)', f: (x) => 1 / (1 - x), coef: () => 1, radius: 1, xMin: -1.5, xMax: 1.5, yMin: -4, yMax: 4, note: 'The geometric series converges only for |x| < 1: outside the radius the polynomials diverge even though f is defined there.' },
  { id: 'log', label: 'ln(1 + x)', f: (x) => Math.log(1 + x), coef: (k) => (k === 0 ? 0 : (k % 2 === 1 ? 1 : -1) / k), xMin: -0.9, xMax: 2, yMin: -3, yMax: 2, note: 'Alternating series: the error at a point is bounded by the first omitted term.' },
];

export function TaylorLab({ spec }: { spec: WidgetSpec }) {
  const initial = TAYLOR_PRESETS.find((preset) => preset.id === spec.preset) ?? TAYLOR_PRESETS[0];
  const [id, setId] = useState(initial.id);
  const [degree, setDegree] = useState(3);
  const [probe, setProbe] = useState(1);
  const preset = TAYLOR_PRESETS.find((item) => item.id === id) ?? TAYLOR_PRESETS[0];
  const poly = (x: number) => {
    let total = 0;
    for (let k = degree; k >= 0; k -= 1) total = total * x + preset.coef(k);
    return total;
  };
  const s = makeScale(preset.xMin, preset.xMax, preset.yMin, preset.yMax);
  const fx = preset.f(probe);
  const px = poly(probe);

  return (
    <WidgetShell
      tag="Taylor"
      title="Match the function with a polynomial"
      subtitle="A Taylor polynomial matches the value, slope, curvature and more at the centre. Raise the degree and watch the fit spread."
      onReset={() => { setId(initial.id); setDegree(3); setProbe(1); }}
    >
      <div className="lw-chip-row">
        {TAYLOR_PRESETS.map((item) => (
          <button key={item.id} type="button" className={cx('lw-chip', item.id === id && 'active')} onClick={() => setId(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="lw-split">
        <Plot>
          <Axes s={s} xMin={preset.xMin} xMax={preset.xMax} yMin={preset.yMin} yMax={preset.yMax} />
          {preset.radius !== undefined && (
            <>
              <rect x={s.x(preset.xMin)} y={s.y(preset.yMax)} width={Math.max(0, s.x(-preset.radius) - s.x(preset.xMin))} height={s.y(preset.yMin) - s.y(preset.yMax)} className="lw-plot-outside" />
              <rect x={s.x(preset.radius)} y={s.y(preset.yMax)} width={Math.max(0, s.x(preset.xMax) - s.x(preset.radius))} height={s.y(preset.yMin) - s.y(preset.yMax)} className="lw-plot-outside" />
            </>
          )}
          <path d={curvePath(preset.f, s, preset.xMin, preset.xMax, preset.yMin, preset.yMax)} className="lw-plot-curve" />
          <path d={curvePath(poly, s, preset.xMin, preset.xMax, preset.yMin, preset.yMax)} className="lw-plot-poly" />
          <line x1={s.x(probe)} y1={s.y(preset.yMin)} x2={s.x(probe)} y2={s.y(preset.yMax)} className="lw-plot-aside" />
          {Number.isFinite(fx) && fx >= preset.yMin && fx <= preset.yMax && <circle cx={s.x(probe)} cy={s.y(fx)} r={3.8} className="lw-plot-dot" />}
          {Number.isFinite(px) && px >= preset.yMin && px <= preset.yMax && <circle cx={s.x(probe)} cy={s.y(px)} r={3.8} className="lw-plot-poly-dot" />}
        </Plot>
        <div className="lw-side">
          <div className="lw-field">
            <span className="lw-mini-label">degree n = {degree}</span>
            <input className="lw-range" type="range" min={0} max={10} step={1} value={degree} onChange={(event) => setDegree(Number(event.target.value))} aria-label="Taylor degree" />
          </div>
          <div className="lw-field">
            <span className="lw-mini-label">probe x = {fmt(probe, 2)}</span>
            <input className="lw-range" type="range" min={preset.xMin} max={preset.xMax} step={0.01} value={probe} onChange={(event) => setProbe(Number(event.target.value))} aria-label="Probe point" />
          </div>
          <div className="lw-stat-grid">
            <div className="lw-stat"><span>f(x)</span><b>{fmt(fx, 5)}</b></div>
            <div className="lw-stat"><span>Pₙ(x)</span><b>{fmt(px, 5)}</b></div>
            <div className="lw-stat"><span>error</span><b>{fmt(px - fx, 5)}</b></div>
            <div className="lw-stat"><span>terms</span><b>{degree + 1}</b></div>
          </div>
        </div>
      </div>
      <StatusLine tone={Math.abs(px - fx) < 0.05 ? 'good' : 'warm'}>
        At x = {fmt(probe, 2)} the polynomial of degree {degree} gives {fmt(px, 5)} against f(x) = {fmt(fx, 5)}: error {fmt(px - fx, 5)}.
        {preset.radius !== undefined && Math.abs(probe) > preset.radius ? ` This point lies outside the radius of convergence ${preset.radius}: raising the degree will not help.` : ' Raise the degree to shrink the error near the centre.'}
      </StatusLine>
      <p className="lw-note">{preset.note}</p>
    </WidgetShell>
  );
}
