import { useMemo, useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Seg, StatusLine, WidgetShell, comb } from './shared';

/* ================================================================ helpers */

function fmt(x: number, digits = 4): string {
  if (Number.isNaN(x)) return '–';
  if (!Number.isFinite(x)) return '∞';
  if (Math.abs(x) < 1e-12) return '0';
  return String(Number(x.toFixed(digits)));
}

function pct(x: number): string {
  return `${(x * 100).toFixed(2)}%`;
}

type Scale = { x: (v: number) => number; y: (v: number) => number };

function makeScale(xMin: number, xMax: number, yMin: number, yMax: number, W = 300, H = 190, pad = 18): Scale {
  return {
    x: (v) => pad + ((v - xMin) / (xMax - xMin)) * (W - 2 * pad),
    y: (v) => H - pad - ((v - yMin) / (yMax - yMin)) * (H - 2 * pad),
  };
}

function Axes({ s, xMin, xMax, yMin, yMax }: { s: Scale; xMin: number; xMax: number; yMin: number; yMax: number }) {
  return (
    <g>
      {0 >= yMin && 0 <= yMax && <line x1={s.x(xMin)} y1={s.y(0)} x2={s.x(xMax)} y2={s.y(0)} className="lw-axis-line" />}
      {0 >= xMin && 0 <= xMax && <line x1={s.x(0)} y1={s.y(yMin)} x2={s.x(0)} y2={s.y(yMax)} className="lw-axis-line" />}
    </g>
  );
}

function Slider({ label, value, min, max, step, onChange }: {
  label: string; value: number; min: number; max: number; step: number; onChange: (next: number) => void;
}) {
  return (
    <div className="lw-field">
      <span className="lw-mini-label">{label} = {fmt(value, 3)}</span>
      <input className="lw-range" type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} aria-label={label} />
    </div>
  );
}

/* ================================================================== 1. dist */

type DistKind = 'binomial' | 'poisson' | 'geometric' | 'uniform' | 'exponential' | 'normal';

type DistState = {
  kind: DistKind;
  n: number;
  p: number;
  lambda: number;
  a: number;
  b: number;
  mu: number;
  sigma: number;
};

const DIST_LABELS: Array<{ value: DistKind; label: string }> = [
  { value: 'binomial', label: 'Binomial' },
  { value: 'poisson', label: 'Poisson' },
  { value: 'geometric', label: 'Geometric' },
  { value: 'uniform', label: 'Uniform' },
  { value: 'exponential', label: 'Exponential' },
  { value: 'normal', label: 'Normal' },
];

function support(d: DistState): { lo: number; hi: number; continuous: boolean; maxX: number } {
  if (d.kind === 'binomial') return { lo: 0, hi: d.n, continuous: false, maxX: d.n };
  if (d.kind === 'poisson') return { lo: 0, hi: Math.ceil(d.lambda + 4 * Math.sqrt(d.lambda) + 2), continuous: false, maxX: Math.ceil(d.lambda + 4 * Math.sqrt(d.lambda) + 2) };
  if (d.kind === 'geometric') {
    const tail = d.p > 0 ? Math.ceil(Math.log(0.001) / Math.log(1 - d.p)) : 40;
    return { lo: 1, hi: Math.min(40, Math.max(5, tail)), continuous: false, maxX: Math.min(40, Math.max(5, tail)) };
  }
  if (d.kind === 'uniform') return { lo: d.a, hi: d.b, continuous: true, maxX: d.b };
  if (d.kind === 'exponential') {
    const hi = -Math.log(0.001) / d.lambda;
    return { lo: 0, hi, continuous: true, maxX: hi };
  }
  return { lo: d.mu - 4 * d.sigma, hi: d.mu + 4 * d.sigma, continuous: true, maxX: d.mu + 4 * d.sigma };
}

function density(d: DistState, x: number): number {
  if (d.kind === 'binomial') {
    if (!Number.isInteger(x) || x < 0 || x > d.n) return 0;
    return comb(d.n, x) * d.p ** x * (1 - d.p) ** (d.n - x);
  }
  if (d.kind === 'poisson') {
    if (!Number.isInteger(x) || x < 0) return 0;
    let logFact = 0;
    for (let i = 2; i <= x; i += 1) logFact += Math.log(i);
    return Math.exp(-d.lambda + x * Math.log(d.lambda) - logFact);
  }
  if (d.kind === 'geometric') {
    if (!Number.isInteger(x) || x < 1) return 0;
    return (1 - d.p) ** (x - 1) * d.p;
  }
  if (d.kind === 'uniform') return x >= d.a && x <= d.b ? 1 / (d.b - d.a) : 0;
  if (d.kind === 'exponential') return x >= 0 ? d.lambda * Math.exp(-d.lambda * x) : 0;
  return Math.exp(-((x - d.mu) ** 2) / (2 * d.sigma ** 2)) / (d.sigma * Math.sqrt(2 * Math.PI));
}

function cdf(d: DistState, x: number): number {
  if (d.kind === 'binomial' || d.kind === 'poisson' || d.kind === 'geometric') {
    const { lo } = support(d);
    let total = 0;
    for (let k = lo; k <= Math.floor(x); k += 1) total += density(d, k);
    return Math.min(1, total);
  }
  if (d.kind === 'uniform') {
    if (x <= d.a) return 0;
    if (x >= d.b) return 1;
    return (x - d.a) / (d.b - d.a);
  }
  if (d.kind === 'exponential') return x <= 0 ? 0 : 1 - Math.exp(-d.lambda * x);
  // normal CDF by the erf approximation
  const z = (x - d.mu) / (d.sigma * Math.SQRT2);
  const t = 1 / (1 + 0.3275911 * Math.abs(z));
  const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
  return 0.5 * (1 + (z >= 0 ? erf : -erf));
}

function distStats(d: DistState): { mean: number; variance: number; mode: number } {
  if (d.kind === 'binomial') return { mean: d.n * d.p, variance: d.n * d.p * (1 - d.p), mode: Math.floor((d.n + 1) * d.p) };
  if (d.kind === 'poisson') return { mean: d.lambda, variance: d.lambda, mode: Math.floor(d.lambda) };
  if (d.kind === 'geometric') return { mean: 1 / d.p, variance: (1 - d.p) / (d.p * d.p), mode: 1 };
  if (d.kind === 'uniform') return { mean: (d.a + d.b) / 2, variance: (d.b - d.a) ** 2 / 12, mode: (d.a + d.b) / 2 };
  if (d.kind === 'exponential') return { mean: 1 / d.lambda, variance: 1 / (d.lambda * d.lambda), mode: 0 };
  return { mean: d.mu, variance: d.sigma * d.sigma, mode: d.mu };
}

export function DistLab({ spec }: { spec: WidgetSpec }) {
  const initialKind: DistKind = DIST_LABELS.some((item) => item.value === spec.dist) ? (spec.dist as DistKind) : 'binomial';
  const [d, setD] = useState<DistState>({ kind: initialKind, n: 10, p: 0.5, lambda: 3, a: 0, b: 1, mu: 0, sigma: 1 });
  const [cut, setCut] = useState(5);
  const { lo, hi, continuous, maxX } = support(d);
  const stats = distStats(d);
  const step = (d.kind === 'uniform' ? (d.b - d.a) : maxX - lo) / 120 || 1;
  const xs = useMemo(() => {
    if (!continuous) return Array.from({ length: Math.round(maxX - lo) + 1 }, (_, i) => lo + i);
    const out: number[] = [];
    for (let x = lo; x <= hi + 1e-9; x += step) out.push(x);
    return out;
  }, [continuous, lo, hi, maxX, step]);
  const maxDensity = Math.max(...xs.map((x) => density(d, x)), 1e-9);
  const s = makeScale(lo, Math.max(hi, lo + 1), 0, maxDensity * 1.12);
  const cutValue = Math.max(lo, Math.min(cut, maxX));
  const shade = continuous
    ? xs.filter((x) => x <= cutValue).map((x) => `${s.x(x)},${s.y(density(d, x))}`).join(' ')
    : '';
  const set = (patch: Partial<DistState>) => setD((current) => ({ ...current, ...patch }));

  return (
    <WidgetShell
      tag="distribution"
      title="Shape a distribution, watch the mass move"
      subtitle="Pick a family and tune its parameters. Bars are the probability mass (or density), the dashed line is the CDF, and the shaded part is P(X ≤ k)."
      onReset={() => { setD({ kind: initialKind, n: 10, p: 0.5, lambda: 3, a: 0, b: 1, mu: 0, sigma: 1 }); setCut(5); }}
    >
      <Seg label="Distribution family" value={d.kind} options={DIST_LABELS} onChange={(kind) => { set({ kind }); setCut(0); }} />
      <div className="lw-split">
        <div className="lw-figure">
          <svg viewBox="0 0 300 190" role="img" aria-label="Probability mass or density with cumulative distribution">
            <Axes s={s} xMin={lo} xMax={Math.max(hi, lo + 1)} yMin={0} yMax={maxDensity * 1.12} />
            {continuous ? (
              <>
                <polygon points={`${s.x(lo)},${s.y(0)} ${shade} ${s.x(cutValue)},${s.y(0)}`} className="lw-prob-shade" />
                <path d={xs.map((x, i) => `${i ? 'L' : 'M'}${s.x(x).toFixed(2)},${s.y(density(d, x)).toFixed(2)}`).join(' ')} className="lw-plot-curve" />
              </>
            ) : (
              xs.map((x) => {
                const h = density(d, x);
                if (h <= 0) return null;
                const w = Math.max(2, (s.x(lo + 1) - s.x(lo)) * 0.72);
                return <rect key={x} x={s.x(x) - w / 2} y={s.y(h)} width={w} height={Math.max(0, s.y(0) - s.y(h))} className={cx('lw-pmf-bar', x <= cutValue && 'selected')} />;
              })
            )}
            <path
              d={continuous
                ? xs.map((x, i) => `${i ? 'L' : 'M'}${s.x(x).toFixed(2)},${(172 - cdf(d, x) * 154).toFixed(2)}`).join(' ')
                : xs.flatMap((x, i) => [`${i ? 'L' : 'M'}${s.x(x).toFixed(2)},${(172 - cdf(d, x - 1) * 154).toFixed(2)}`, `L${s.x(x).toFixed(2)},${(172 - cdf(d, x) * 154).toFixed(2)}`]).join(' ')}
              className="lw-cdf-curve"
            />
            <line x1={s.x(cutValue)} y1={s.y(0)} x2={s.x(cutValue)} y2={s.y(maxDensity * 1.12)} className="lw-plot-aside" />
          </svg>
          <div className="lw-legend">
            <span><i className="lw-swatch lw-swatch-pdf" /> mass / density</span>
            <span><i className="lw-swatch lw-swatch-cdf" /> CDF</span>
          </div>
        </div>
        <div className="lw-side">
          {d.kind === 'binomial' && (
            <>
              <Slider label="trials n" value={d.n} min={1} max={20} step={1} onChange={(n) => set({ n })} />
              <Slider label="success p" value={d.p} min={0.05} max={0.95} step={0.05} onChange={(p) => set({ p })} />
            </>
          )}
          {d.kind === 'poisson' && <Slider label="rate λ" value={d.lambda} min={0.5} max={10} step={0.5} onChange={(lambda) => set({ lambda })} />}
          {d.kind === 'geometric' && <Slider label="success p" value={d.p} min={0.05} max={0.95} step={0.05} onChange={(p) => set({ p })} />}
          {d.kind === 'uniform' && (
            <>
              <Slider label="left a" value={d.a} min={-3} max={d.b - 1} step={1} onChange={(a) => set({ a })} />
              <Slider label="right b" value={d.b} min={d.a + 1} max={4} step={1} onChange={(b) => set({ b })} />
            </>
          )}
          {d.kind === 'exponential' && <Slider label="rate λ" value={d.lambda} min={0.2} max={4} step={0.2} onChange={(lambda) => set({ lambda })} />}
          {d.kind === 'normal' && (
            <>
              <Slider label="mean μ" value={d.mu} min={-2} max={2} step={0.5} onChange={(mu) => set({ mu })} />
              <Slider label="SD σ" value={d.sigma} min={0.5} max={3} step={0.25} onChange={(sigma) => set({ sigma })} />
            </>
          )}
          <Slider label="cut k" value={cutValue} min={lo} max={maxX} step={continuous ? step : 1} onChange={setCut} />
          <div className="lw-stat-grid">
            <div className="lw-stat"><span>mean</span><b>{fmt(stats.mean)}</b></div>
            <div className="lw-stat"><span>variance</span><b>{fmt(stats.variance)}</b></div>
            <div className="lw-stat"><span>SD</span><b>{fmt(Math.sqrt(stats.variance))}</b></div>
            <div className="lw-stat"><span>mode</span><b>{fmt(stats.mode)}</b></div>
            <div className="lw-stat"><span>P(X ≤ k)</span><b>{pct(cdf(d, cutValue))}</b></div>
            <div className="lw-stat"><span>P(X &gt; k)</span><b>{pct(1 - cdf(d, cutValue))}</b></div>
          </div>
        </div>
      </div>
      <StatusLine tone="info">
        {continuous
          ? `For a continuous variable P(X = k) = 0; probabilities are areas, P(X ≤ k) = ${pct(cdf(d, cutValue))}, and the density can exceed 1 (only its integral must be 1).`
          : `For a discrete variable the bars are actual probabilities: P(X = k) = ${pct(density(d, cutValue))} and P(X ≤ k) = ${pct(cdf(d, cutValue))}.`}
      </StatusLine>
      <p className="lw-note">{d.kind === 'binomial' ? 'Mean np and variance np(1 − p): the spread is largest at p = 1/2 and collapses at the extremes.'
        : d.kind === 'poisson' ? 'Mean = variance = λ: the Poisson counts rare events in a fixed interval.'
          : d.kind === 'geometric' ? 'Mean 1/p and the memoryless property: after any number of failures, the expected further wait is still 1/p.'
            : d.kind === 'uniform' ? 'Every interval of equal length has equal probability; the mean is the midpoint.'
              : d.kind === 'exponential' ? 'Mean 1/λ, memoryless, and the continuous waiting-time analogue of the geometric.'
                : 'The 68–95–99.7 rule: about 68% lies within μ ± σ, 95% within μ ± 2σ and 99.7% within μ ± 3σ.'}</p>
    </WidgetShell>
  );
}

/* ================================================================= 2. bayes */

export function BayesLab({ spec }: { spec: WidgetSpec }) {
  const initial = Array.isArray(spec.bayes) && spec.bayes.length === 3 && spec.bayes.every((v) => typeof v === 'number') ? spec.bayes as [number, number, number] : [0.01, 0.95, 0.9];
  const [prev, setPrev] = useState(initial[0]);
  const [sens, setSens] = useState(initial[1]);
  const [spec_, setSpec] = useState(initial[2]);
  const population = 10000;
  const positive = prev * sens + (1 - prev) * (1 - spec_);
  const posterior = positive > 0 ? (prev * sens) / positive : 0;
  const posteriorNeg = 1 - positive > 0 ? (prev * (1 - sens)) / (1 - positive) : 0;
  const cells = {
    truePos: population * prev * sens,
    falseNeg: population * prev * (1 - sens),
    falsePos: population * (1 - prev) * (1 - spec_),
    trueNeg: population * (1 - prev) * spec_,
  };
  const presets: Array<{ label: string; v: [number, number, number] }> = [
    { label: 'Rare disease', v: [0.001, 0.99, 0.99] },
    { label: 'Common', v: [0.2, 0.95, 0.9] },
    { label: 'Weak test', v: [0.05, 0.6, 0.6] },
    { label: 'Perfect test', v: [0.05, 1, 1] },
  ];

  return (
    <WidgetShell
      tag="Bayes"
      title="Update a belief with one test result"
      subtitle="A test is not a diagnosis: start from the prior, multiply by the likelihood of the evidence, and renormalise. Move the sliders to see why rare conditions stay rare even after a positive test."
      onReset={() => { setPrev(initial[0]); setSens(initial[1]); setSpec(initial[2]); }}
    >
      <div className="lw-chip-row">
        {presets.map((preset) => (
          <button key={preset.label} type="button" className={cx('lw-chip', prev === preset.v[0] && sens === preset.v[1] && spec_ === preset.v[2] && 'active')} onClick={() => { setPrev(preset.v[0]); setSens(preset.v[1]); setSpec(preset.v[2]); }}>
            {preset.label}
          </button>
        ))}
      </div>
      <div className="lw-split">
        <div className="lw-side">
          <Slider label="prevalence P(D)" value={prev} min={0.001} max={0.5} step={0.001} onChange={setPrev} />
          <Slider label="sensitivity P(+|D)" value={sens} min={0.5} max={1} step={0.01} onChange={setSens} />
          <Slider label="specificity P(−|Dᶜ)" value={spec_} min={0.5} max={1} step={0.01} onChange={setSpec} />
          <div className="lw-matrix-wrap">
            <table className="lw-table">
              <thead><tr><th>10 000 people</th><th>test +</th><th>test −</th></tr></thead>
              <tbody>
                <tr><td>disease D</td><td>{Math.round(cells.truePos)}</td><td>{Math.round(cells.falseNeg)}</td></tr>
                <tr><td>no disease Dᶜ</td><td>{Math.round(cells.falsePos)}</td><td>{Math.round(cells.trueNeg)}</td></tr>
              </tbody>
            </table>
          </div>
        </div>
        <div className="lw-side">
          <div className="lw-bayes-bars">
            <div className="lw-bayes-row">
              <span>prior P(D)</span>
              <div className="lw-bar-track"><i className="lw-bar-a" style={{ width: `${prev * 100}%` }} /></div>
              <b>{pct(prev)}</b>
            </div>
            <div className="lw-bayes-row">
              <span>P(D | +)</span>
              <div className="lw-bar-track"><i className="lw-bar-b" style={{ width: `${posterior * 100}%` }} /></div>
              <b>{pct(posterior)}</b>
            </div>
            <div className="lw-bayes-row">
              <span>P(D | −)</span>
              <div className="lw-bar-track"><i className="lw-bar-c" style={{ width: `${posteriorNeg * 100}%` }} /></div>
              <b>{pct(posteriorNeg)}</b>
            </div>
          </div>
          <div className="lw-stat-grid">
            <div className="lw-stat"><span>P(+)</span><b>{pct(positive)}</b></div>
            <div className="lw-stat"><span>P(D | +)</span><b>{pct(posterior)}</b></div>
            <div className="lw-stat"><span>P(D | −)</span><b>{pct(posteriorNeg)}</b></div>
            <div className="lw-stat"><span>false-positive share of +</span><b>{positive > 0 ? pct((1 - prev) * (1 - spec_) / positive) : '0%'}</b></div>
          </div>
        </div>
      </div>
      <StatusLine tone={posterior < prev ? 'warm' : posterior > prev ? 'good' : 'info'}>
        Bayes: P(D | +) = P(+ | D)P(D) / P(+) = {pct(sens)} × {pct(prev)} / {pct(positive)} = <b>{pct(posterior)}</b>.
        {posterior < 0.5 && prev < 0.05 ? ' When the condition is rare, most positives are false positives even with a good test.' : ''}
      </StatusLine>
      <p className="lw-note">Law of total probability: P(+) = P(+|D)P(D) + P(+|Dᶜ)P(Dᶜ). Prior × likelihood, then divide by evidence.</p>
    </WidgetShell>
  );
}

/* =================================================================== 3. clt */

type SourceKind = 'uniform' | 'exponential' | 'bimodal';

const SOURCES: Array<{ value: SourceKind; label: string; mean: number; sd: number; draw: () => number }> = [
  { value: 'uniform', label: 'Uniform', mean: 0.5, sd: 1 / Math.sqrt(12), draw: () => Math.random() },
  { value: 'exponential', label: 'Exponential', mean: 1, sd: 1, draw: () => -Math.log(1 - Math.random()) },
  { value: 'bimodal', label: 'Bimodal', mean: 0.5, sd: Math.sqrt(0.12333333), draw: () => (Math.random() < 0.5 ? 0.1 + 0.1 * Math.random() : 0.8 + 0.1 * Math.random()) },
];

export function CltLab({ spec }: { spec: WidgetSpec }) {
  const initial: SourceKind = SOURCES.some((source) => source.value === spec.clt) ? (spec.clt as SourceKind) : 'exponential';
  const [sourceId, setSourceId] = useState<SourceKind>(initial);
  const [n, setN] = useState(5);
  // Seed the first view so the histogram is visible before any click.
  const [means, setMeans] = useState<number[]>(() => {
    const first = SOURCES.find((item) => item.value === initial) ?? SOURCES[0];
    const out: number[] = [];
    for (let i = 0; i < 200; i += 1) {
      let total = 0;
      for (let j = 0; j < 5; j += 1) total += first.draw();
      out.push(total / 5);
    }
    return out;
  });
  const source = SOURCES.find((item) => item.value === sourceId) ?? SOURCES[0];
  const se = source.sd / Math.sqrt(n);
  const observedMean = means.length ? means.reduce((a, b) => a + b, 0) / means.length : NaN;
  const observedSd = means.length > 1 ? Math.sqrt(means.reduce((a, b) => a + (b - observedMean) ** 2, 0) / (means.length - 1)) : NaN;
  const span = Math.max(4 * se, 0.2);
  const xMin = Math.max(0, source.mean - 2 * span);
  const xMax = source.mean + 2 * span;
  const bins = 30;
  const width = (xMax - xMin) / bins;
  const counts = Array.from({ length: bins }, () => 0);
  means.forEach((value) => {
    const index = Math.floor((value - xMin) / width);
    if (index >= 0 && index < bins) counts[index] += 1;
  });
  const maxCount = Math.max(1, ...counts);
  const s = makeScale(xMin, xMax, 0, maxCount * 1.15);
  const normalMax = means.length && se > 0 ? (means.length * width) / (se * Math.sqrt(2 * Math.PI)) : 0;

  const draw = (count: number) => {
    const next: number[] = [];
    for (let i = 0; i < count; i += 1) {
      let total = 0;
      for (let j = 0; j < n; j += 1) total += source.draw();
      next.push(total / n);
    }
    setMeans((current) => [...current, ...next].slice(-3000));
  };

  return (
    <WidgetShell
      tag="CLT"
      title="Average many draws; the bell appears"
      subtitle="The population can be skewed, flat or bimodal. The distribution of the sample mean becomes more normal and narrower as n grows, with SD σ/√n."
      onReset={() => { setMeans([]); setN(5); setSourceId(initial); }}
    >
      <Seg label="Population" value={sourceId} options={SOURCES.map((item) => ({ value: item.value, label: item.label }))} onChange={(value) => { setSourceId(value); setMeans([]); }} />
      <div className="lw-split">
        <div className="lw-figure">
          <svg viewBox="0 0 300 190" role="img" aria-label="Histogram of sample means with a normal overlay">
            <Axes s={s} xMin={xMin} xMax={xMax} yMin={0} yMax={maxCount * 1.15} />
            {counts.map((count, i) => (count > 0 ? (
              <rect key={i} x={s.x(xMin + i * width)} y={s.y(count)} width={Math.max(1, s.x(xMin + (i + 1) * width) - s.x(xMin + i * width) - 0.5)} height={Math.max(0, s.y(0) - s.y(count))} className="lw-hist-bar" />
            ) : null))}
            {normalMax > 0 && (
              <path
                d={Array.from({ length: 101 }, (_, i) => {
                  const x = xMin + ((xMax - xMin) * i) / 100;
                  const y = normalMax * Math.exp(-((x - source.mean) ** 2) / (2 * se * se));
                  return `${i ? 'L' : 'M'}${s.x(x).toFixed(2)},${s.y(y).toFixed(2)}`;
                }).join(' ')}
                className="lw-normal-overlay"
              />
            )}
            <line x1={s.x(source.mean)} y1={s.y(0)} x2={s.x(source.mean)} y2={s.y(maxCount * 1.15)} className="lw-plot-target" />
          </svg>
        </div>
        <div className="lw-side">
          <Slider label="sample size n" value={n} min={1} max={50} step={1} onChange={(value) => { setN(value); setMeans([]); }} />
          <div className="lw-action-row">
            <button type="button" className="lw-btn lw-btn-primary" onClick={() => draw(1)}>Draw one sample</button>
            <button type="button" className="lw-btn" onClick={() => draw(100)}>Draw 100</button>
            <button type="button" className="lw-btn lw-btn-ghost" onClick={() => setMeans([])}>Clear</button>
          </div>
          <div className="lw-stat-grid">
            <div className="lw-stat"><span>samples</span><b>{means.length}</b></div>
            <div className="lw-stat"><span>population mean μ</span><b>{fmt(source.mean)}</b></div>
            <div className="lw-stat"><span>mean of means</span><b>{fmt(observedMean)}</b></div>
            <div className="lw-stat"><span>SD of means</span><b>{fmt(observedSd)}</b></div>
            <div className="lw-stat"><span>σ/√n predicted</span><b>{fmt(se)}</b></div>
          </div>
        </div>
      </div>
      <StatusLine tone="info">
        The population SD is {fmt(source.sd)}, so the sample mean has SD σ/√n = {fmt(se)} with n = {n}. Quadrupling
        n halves the spread. The histogram approaches a normal curve whatever the population shape, which is the central limit theorem.
      </StatusLine>
      <p className="lw-note">CLT: for i.i.d. draws with mean μ and finite variance σ², (X̄ − μ)/(σ/√n) → N(0, 1). It explains why the normal distribution is everywhere, and why √n is the price of precision.</p>
    </WidgetShell>
  );
}
