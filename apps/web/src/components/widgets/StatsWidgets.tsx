import { useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { StatusLine, WidgetShell } from './shared';

/* ================================================================ helpers */

const Z: Record<number, number> = { 90: 1.645, 95: 1.96, 99: 2.576 };

function phi(z: number): number {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

function erf(x: number): number {
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return x >= 0 ? y : -y;
}

function gaussian(): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

type Interval = { mean: number; lo: number; hi: number };

/* ================================================================ widget */

export function InferenceLab({ spec }: { spec: WidgetSpec }) {
  void spec;
  const [level, setLevel] = useState(95);
  const [n, setN] = useState(16);
  const [sigma, setSigma] = useState(1);
  const [shift, setShift] = useState(0);
  const [intervals, setIntervals] = useState<Interval[]>([]);
  const z = Z[level];
  const se = sigma / Math.sqrt(n);
  const alpha = 2 * (1 - phi(z));
  const power = phi(-z - shift / se) + 1 - phi(z - shift / se);
  const beta = 1 - power;
  const draws = intervals.length;
  const coverage = draws ? intervals.filter((iv) => iv.lo <= shift && iv.hi >= shift).length / draws : 0;
  const shown = intervals.slice(-60);

  const draw = (count: number) => {
    const next = [...intervals];
    for (let k = 0; k < count; k += 1) {
      const mean = shift + se * gaussian();
      next.push({ mean, lo: mean - z * se, hi: mean + z * se });
    }
    setIntervals(next.slice(-400));
  };

  const xMin = -Math.max(4, shift + 4) * se;
  const xMax = Math.max(4, shift + 4) * se;
  const W = 300;
  const H = 150;
  const px = (value: number) => 24 + ((value - xMin) / (xMax - xMin)) * (W - 32);
  const rowH = Math.max(2, Math.min(5, (H - 20) / Math.max(shown.length, 1)));

  const testMin = -Math.max(4, shift + 4);
  const testMax = Math.max(4, shift + 4);
  const tx = (value: number) => 24 + ((value - testMin) / (testMax - testMin)) * (W - 32);
  const rejectLo = -z;
  const rejectHi = z;
  const curve = (mu: number) => Array.from({ length: 61 }, (_, i) => {
    const x = testMin + ((testMax - testMin) * i) / 60;
    const y = Math.exp(-((x - mu) ** 2) / 2) / Math.sqrt(2 * Math.PI);
    return `${i ? 'L' : 'M'}${tx(x).toFixed(2)},${(110 - y * 150).toFixed(2)}`;
  }).join(' ');

  return (
    <WidgetShell
      tag="inference"
      title="What 95% confidence actually promises"
      subtitle="Draw many samples and count how often the interval covers the true mean. Then watch the test's rejection region and power as the truth moves away from H0."
      onReset={() => { setLevel(95); setN(16); setSigma(1); setShift(0); setIntervals([]); }}
    >
      <div className="lw-chip-row">
        {[90, 95, 99].map((value) => (
          <button key={value} type="button" className={cx('lw-chip', level === value && 'active')} onClick={() => setLevel(value)}>{value}%</button>
        ))}
        {[9, 16, 25, 36].map((value) => (
          <button key={value} type="button" className={cx('lw-chip', n === value && 'active')} onClick={() => setN(value)}>n = {value}</button>
        ))}
        <button type="button" className="lw-chip lw-chip-ghost" onClick={() => setIntervals([])}>clear</button>
      </div>
      <div className="lw-split">
        <div className="lw-figure">
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Confidence intervals, green when covering the true mean">
            <line x1={px(xMin)} y1={H - 12} x2={px(xMax)} y2={H - 12} className="lw-axis-line" />
            <line x1={px(shift)} y1={6} x2={px(shift)} y2={H - 12} className="lw-plot-target" />
            {shown.map((iv, i) => {
              const covers = iv.lo <= shift && iv.hi >= shift;
              return (
                <g key={i}>
                  <line x1={px(iv.lo)} y1={10 + i * rowH} x2={px(iv.hi)} y2={10 + i * rowH} className={cx('lw-inf-bar', covers ? 'cover' : 'miss')} />
                  <circle cx={px(iv.mean)} cy={10 + i * rowH} r={1.6} className={cx('lw-inf-dot', covers ? 'cover' : 'miss')} />
                </g>
              );
            })}
            <text x={px(shift) + 4} y={12} className="lw-wire-label bold">μ</text>
          </svg>
        </div>
        <div className="lw-side">
          <div className="lw-field">
            <span className="lw-mini-label">population SD σ = {sigma.toFixed(1)}</span>
            <input className="lw-range" type="range" min={0.5} max={2} step={0.25} value={sigma} onChange={(event) => { setSigma(Number(event.target.value)); setIntervals([]); }} aria-label="Population standard deviation" />
          </div>
          <div className="lw-field">
            <span className="lw-mini-label">true mean shift μ = {shift.toFixed(1)}</span>
            <input className="lw-range" type="range" min={0} max={2} step={0.25} value={shift} onChange={(event) => setShift(Number(event.target.value))} aria-label="True mean shift" />
          </div>
          <div className="lw-action-row">
            <button type="button" className="lw-btn lw-btn-primary" onClick={() => draw(20)}>draw 20</button>
            <button type="button" className="lw-btn" onClick={() => draw(200)}>draw 200</button>
          </div>
          <div className="lw-stat-grid">
            <div className="lw-stat"><span>intervals</span><b>{draws}</b></div>
            <div className="lw-stat"><span>coverage</span><b>{draws ? `${(coverage * 100).toFixed(1)}%` : '–'}</b></div>
            <div className="lw-stat"><span>nominal</span><b>{level}%</b></div>
            <div className="lw-stat"><span>SE = σ/√n</span><b>{se.toFixed(3)}</b></div>
          </div>
        </div>
      </div>
      <div className="lw-split">
        <div className="lw-figure">
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Sampling distribution under H0 and under the true mean, with rejection region">
            <line x1={tx(testMin)} y1={112} x2={tx(testMax)} y2={112} className="lw-axis-line" />
            <rect x={tx(testMin)} y={20} width={Math.max(0, tx(rejectLo) - tx(testMin))} height={92} className="lw-inf-reject" />
            <rect x={tx(rejectHi)} y={20} width={Math.max(0, tx(testMax) - tx(rejectHi))} height={92} className="lw-inf-reject" />
            <path d={curve(0)} className="lw-inf-h0" />
            <path d={curve(shift / se)} className="lw-inf-truth" />
            <text x={tx(rejectLo)} y={18} textAnchor="middle" className="lw-wire-label">−z</text>
            <text x={tx(rejectHi)} y={18} textAnchor="middle" className="lw-wire-label">+z</text>
            <text x={tx(0)} y={126} textAnchor="middle" className="lw-wire-label bold">H0: μ = 0</text>
            <text x={tx(shift / se)} y={138} textAnchor="middle" className="lw-wire-label">truth</text>
          </svg>
        </div>
        <div className="lw-side">
          <div className="lw-stat-grid">
            <div className="lw-stat"><span>α (level)</span><b>{(alpha * 100).toFixed(1)}%</b></div>
            <div className="lw-stat"><span>β (type II)</span><b>{(beta * 100).toFixed(1)}%</b></div>
            <div className="lw-stat"><span>power</span><b>{(power * 100).toFixed(1)}%</b></div>
            <div className="lw-stat"><span>effect μ/σ</span><b>{(shift / sigma).toFixed(2)}</b></div>
          </div>
          <p className="lw-mono-hint">Power rises with larger n, larger true shift or smaller σ: the sampling distribution narrows and the rejection region captures more of the truth.</p>
        </div>
      </div>
      <StatusLine tone={draws && Math.abs(coverage * 100 - level) < 6 ? 'good' : 'info'}>
        {draws
          ? `${(coverage * 100).toFixed(1)}% of the ${draws} intervals cover the true mean (nominal ${level}%). Coverage is a property of the procedure, not of one interval.`
          : 'Draw intervals to see coverage. The vertical line is the true mean; green bars contain it, red bars miss.'}
      </StatusLine>
      <p className="lw-note">The test rejects when the observed mean falls in the shaded tails of the H0 distribution. α is the false-alarm rate when H0 is true; β is the miss rate when the truth has shifted; power = 1 − β. The 95% interval and the 5% two-sided test are the same calculation: the interval contains 0 exactly when the test does not reject H0: μ = 0.</p>
    </WidgetShell>
  );
}
