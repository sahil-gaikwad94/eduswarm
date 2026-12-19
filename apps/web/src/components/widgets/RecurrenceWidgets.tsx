import { useMemo, useState } from 'react';
import { Check, Eye, Play, RotateCcw } from 'lucide-react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Pill, Seg, StatusLine, WidgetShell, comb } from './shared';

/* ================================================================== recurrence explorer */

type RecurrencePreset = {
  id: string;
  label: string;
  name: string;
  recurrence: string;
  base: string;
  kind: 'linear' | 'catalan';
  init: number[];
  coefs?: number[];
  forcing?: { base: number; coef: number };
  closed: (n: number) => number;
  closedLabel: string;
  characteristic: string;
  method: string;
  note: string;
};

const PHI = (1 + Math.sqrt(5)) / 2;
const PSI = (1 - Math.sqrt(5)) / 2;

const RECURRENCE_PRESETS: RecurrencePreset[] = [
  {
    id: 'fib',
    label: 'Fibonacci',
    name: 'Fibonacci numbers',
    recurrence: 'aₙ = aₙ₋₁ + aₙ₋₂',
    base: 'a₀ = 0, a₁ = 1',
    kind: 'linear',
    init: [0, 1],
    coefs: [1, 1],
    closed: (n) => Math.round((Math.pow(PHI, n) - Math.pow(PSI, n)) / Math.sqrt(5)),
    closedLabel: 'aₙ = (φⁿ − ψⁿ) / √5, with φ = (1 + √5)/2 and ψ = (1 − √5)/2',
    characteristic: 'r² − r − 1 = 0  →  roots φ = (1 + √5)/2 and ψ = (1 − √5)/2',
    method: 'Homogeneous linear recurrence. Try aₙ = rⁿ, solve the characteristic equation, then fit the two initial values a₀ and a₁.',
    note: 'Every term is the previous two added; the roots are irrational yet the rounded combination is always an integer.',
  },
  {
    id: 'forcing',
    label: 'Forced 2ⁿ',
    name: 'Nonhomogeneous with a forcing term',
    recurrence: 'aₙ = 3aₙ₋₁ + 2ⁿ',
    base: 'a₀ = 1',
    kind: 'linear',
    init: [1],
    coefs: [3],
    forcing: { base: 2, coef: 1 },
    closed: (n) => Math.pow(3, n + 1) - Math.pow(2, n + 1),
    closedLabel: 'aₙ = 3·3ⁿ − 2·2ⁿ = 3ⁿ⁺¹ − 2ⁿ⁺¹',
    characteristic: 'Homogeneous part r − 3 = 0 → root 3. Forcing 2ⁿ has base 2 ≠ 3, so try D·2ⁿ.',
    method: 'Solve the homogeneous equation first: A·3ⁿ. Then guess a particular solution D·2ⁿ; substituting gives D·2ⁿ − 3D·2ⁿ⁻¹ = 2ⁿ, so −D/2 = 1 and D = −2. Fit A from a₀ = 1.',
    note: 'The forcing term shifts which values appear, but the long-term growth is still governed by the homogeneous root 3.',
  },
  {
    id: 'doubleplus',
    label: '2aₙ₋₁ + 1',
    name: 'Constant forcing term',
    recurrence: 'aₙ = 2aₙ₋₁ + 1',
    base: 'a₀ = 0',
    kind: 'linear',
    init: [0],
    coefs: [2],
    forcing: { base: 1, coef: 1 },
    closed: (n) => Math.pow(2, n) - 1,
    closedLabel: 'aₙ = 2ⁿ − 1',
    characteristic: 'Homogeneous part r − 2 = 0 → root 2. Forcing 1 = 1ⁿ has base 1 ≠ 2, so try a constant particular solution C.',
    method: 'Homogeneous A·2ⁿ; substitute C = 2C + 1 gives C = −1, so aₙ = A·2ⁿ − 1. With a₀ = 0, A = 1.',
    note: 'This is the Tower of Hanoi move count and the number of nodes in a perfect binary tree of height n.',
  },
  {
    id: 'resonance',
    label: 'Resonant 3ⁿ',
    name: 'Forcing that matches the homogeneous root',
    recurrence: 'aₙ = 3aₙ₋₁ + 3ⁿ',
    base: 'a₀ = 1',
    kind: 'linear',
    init: [1],
    coefs: [3],
    forcing: { base: 3, coef: 1 },
    closed: (n) => (n + 1) * Math.pow(3, n),
    closedLabel: 'aₙ = (n + 1)·3ⁿ',
    characteristic: 'Homogeneous root 3. Forcing base 3 matches the root, so the usual guess D·3ⁿ fails.',
    method: 'Resonance: multiply the guess by n, so try Dn·3ⁿ. Substitution gives Dn·3ⁿ − 3D(n−1)·3ⁿ⁻¹ = D·3ⁿ = forcing, so D = 1. Then A·3ⁿ + n·3ⁿ with a₀ = 1 gives A = 1.',
    note: 'Never guess a particular solution of the same shape as the homogeneous solution — it would collapse to zero when substituted.',
  },
  {
    id: 'catalan',
    label: 'Catalan',
    name: 'Catalan convolution recurrence',
    recurrence: 'Cₙ = Σᵢ₌₀ⁿ⁻¹ Cᵢ·Cₙ₋₁₋ᵢ',
    base: 'C₀ = 1',
    kind: 'catalan',
    init: [1],
    closed: (n) => Math.round(comb(2 * n, n) / (n + 1)),
    closedLabel: 'Cₙ = C(2n, n) / (n + 1)',
    characteristic: 'Not a linear constant-coefficient recurrence: the right side multiplies earlier terms, so characteristic roots do not apply.',
    method: 'A convolution recurrence. The generating function C(x) satisfies C(x) = 1 + xC(x)², solve the quadratic for C(x) = (1 − √(1 − 4x))/(2x), and extract coefficients to get C(2n, n)/(n + 1).',
    note: 'Counts Dyck paths, balanced parenthesis strings, full binary trees and triangulations — all split into two independent Catalan pieces at one root move.',
  },
];

function generateTerms(preset: RecurrencePreset, maxN: number): number[] {
  const out = Array.from({ length: maxN + 1 }, () => 0);
  if (preset.kind === 'catalan') {
    out[0] = 1;
    for (let n = 1; n <= maxN; n += 1) {
      let sum = 0;
      for (let i = 0; i < n; i += 1) sum += out[i] * out[n - 1 - i];
      out[n] = sum;
    }
    return out;
  }
  preset.init.forEach((value, index) => { if (index <= maxN) out[index] = value; });
  for (let n = preset.init.length; n <= maxN; n += 1) {
    let value = 0;
    (preset.coefs ?? []).forEach((coef, index) => {
      value += coef * out[n - 1 - index];
    });
    if (preset.forcing) value += preset.forcing.coef * Math.pow(preset.forcing.base, n);
    out[n] = value;
  }
  return out;
}

export function RecurrenceLab({ spec }: { spec: WidgetSpec }) {
  const initialPreset = typeof spec.preset === 'string' && RECURRENCE_PRESETS.some((p) => p.id === spec.preset)
    ? spec.preset
    : 'fib';
  const [presetId, setPresetId] = useState(initialPreset);
  const [n, setN] = useState(4);
  const [guess, setGuess] = useState('');
  const [guessResult, setGuessResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [showClosed, setShowClosed] = useState(false);

  const preset = RECURRENCE_PRESETS.find((item) => item.id === presetId) ?? RECURRENCE_PRESETS[0];
  const maxN = 8;
  const terms = useMemo(() => generateTerms(preset, maxN), [preset]);
  const maxTerm = Math.max(...terms, 1);
  const current = terms[n];
  const nextTerm = n < maxN ? terms[n + 1] : null;
  const closedValue = preset.closed(n);

  const reset = () => {
    setPresetId(initialPreset);
    setN(4);
    setGuess('');
    setGuessResult(null);
    setShowClosed(false);
  };

  const choosePreset = (id: string) => {
    setPresetId(id);
    setN(4);
    setGuess('');
    setGuessResult(null);
    setShowClosed(false);
  };

  const changeN = (value: number) => {
    setN(Math.max(0, Math.min(maxN, value)));
    setGuess('');
    setGuessResult(null);
  };

  const checkNext = () => {
    if (nextTerm === null) return;
    const value = Number(guess.trim());
    if (!guess.trim() || !Number.isInteger(value)) {
      setGuessResult({ ok: false, text: 'Enter an integer first.' });
      return;
    }
    if (value === nextTerm) {
      setGuessResult({ ok: true, text: `Correct — a_${n + 1} = ${nextTerm}. ${preset.kind === 'catalan' ? 'Every split of the size adds one convolution term.' : 'Substitute the previous terms into the recurrence to confirm.'}` });
    } else {
      setGuessResult({ ok: false, text: `Not ${value}. Apply the recurrence to a_${n} = ${current}${preset.kind === 'linear' && preset.init.length > 1 ? ` and a_${Math.max(0, n - 1)} = ${terms[Math.max(0, n - 1)]}` : ''}.` });
    }
  };

  const derivation = useMemo(() => {
    if (n < preset.init.length) {
      return `Base case: a_${n} = ${current} is given by the initial condition ${preset.base}.`;
    }
    if (preset.kind === 'catalan') {
      const termsList = Array.from({ length: n }, (_, i) => `C${i}·C${n - 1 - i}`).join(' + ');
      const values = Array.from({ length: n }, (_, i) => `${terms[i]}·${terms[n - 1 - i]}`).join(' + ');
      if (n <= 4) return `C${n} = ${termsList} = ${values} = ${current}.`;
      return `C${n} = Σᵢ₌₀^(n−1) Cᵢ·Cₙ₋₁₋ᵢ = ${current}. (The ${n} products pair up symmetrically.)`;
    }
    const parts: string[] = [];
    (preset.coefs ?? []).forEach((coef, index) => {
      const arg = n - 1 - index;
      parts.push(`${coef}·a_${arg}`);
    });
    if (preset.forcing) parts.push(`${preset.forcing.coef}·${preset.forcing.base}^${n}`);
    const values: string[] = [];
    (preset.coefs ?? []).forEach((coef, index) => {
      const arg = n - 1 - index;
      values.push(`${coef}·${terms[arg]}`);
    });
    if (preset.forcing) values.push(`${preset.forcing.coef}·${Math.pow(preset.forcing.base, n)}`);
    return `a_${n} = ${parts.join(' + ')} = ${values.join(' + ')} = ${current}.`;
  }, [n, preset, terms, current]);

  return (
    <WidgetShell
      tag="recurrences"
      title="Scrub through a sequence and watch the closed form agree"
      subtitle="Pick a recurrence, drag n, and read how the next term is built from earlier ones. The bar chart shows the first nine terms; the active term is gold."
      onReset={reset}
    >
      <div className="lw-chip-row">
        {RECURRENCE_PRESETS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={cx('lw-chip', presetId === item.id && 'active')}
            onClick={() => choosePreset(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="lw-rec-head">
        <div>
          <span className="lw-mini-label">{preset.name}</span>
          <div className="lw-recurrence-line">
            <strong>{preset.recurrence}</strong>
            <span>{preset.base}</span>
          </div>
        </div>
        <div className="lw-term-display">
          <span className="lw-mini-label">a_{n}</span>
          <b>{current}</b>
        </div>
      </div>

      <div className="lw-bars-wrap">
        <div className="lw-bars" role="group" aria-label="Sequence terms from index 0 to 8">
          {terms.map((value, index) => {
            const height = Math.max(3, Math.round((value / maxTerm) * 100));
            return (
              <button
                key={index}
                type="button"
                className={cx('lw-bar-col', index === n && 'active')}
                onClick={() => changeN(index)}
                aria-label={`Set n to ${index}, value ${value}`}
                aria-pressed={index === n}
              >
                <span className="lw-bar-value">{value}</span>
                <span className="lw-bar-track">
                  <span className="lw-bar-fill" style={{ height: `${height}%` }} />
                </span>
                <span className="lw-bar-index">{index}</span>
              </button>
            );
          })}
        </div>
        <label className="lw-slider-row">
          <span className="lw-mini-label">Index n = {n}</span>
          <input
            type="range"
            className="lw-range"
            min={0}
            max={maxN}
            step={1}
            value={n}
            onChange={(event) => changeN(Number(event.target.value))}
            aria-label="Term index n"
          />
        </label>
      </div>

      <div className="lw-formula-card lw-rec-step">
        <span className="lw-formula-kicker">How a_{n} is computed</span>
        <code>{derivation}</code>
      </div>

      <div className="lw-control-row">
        <button type="button" className="lw-btn" onClick={() => setShowClosed((v) => !v)} aria-expanded={showClosed}>
          <Eye size={13} /> {showClosed ? 'Hide closed form' : 'Show closed form'}
        </button>
        <span className="lw-mono-hint">closed form at n = {n}: {closedValue}</span>
      </div>

      {showClosed && (
        <div className="lw-formula lw-pop">
          <span className="lw-formula-kicker">Closed form & method</span>
          <strong>{preset.closedLabel}</strong>
          <p>{preset.characteristic}</p>
          <p>{preset.method}</p>
          <p className="lw-muted-line">{preset.note}</p>
        </div>
      )}

      {nextTerm !== null ? (
        <div className="lw-quiz">
          <label className="lw-field lw-quiz-field">
            <span className="lw-mini-label">Your turn: what is a_{n + 1}?</span>
            <input
              className="lw-input"
              type="number"
              inputMode="numeric"
              placeholder="?"
              value={guess}
              onChange={(event) => { setGuess(event.target.value); setGuessResult(null); }}
              onKeyDown={(event) => { if (event.key === 'Enter') checkNext(); }}
              aria-label={`Predict term a ${n + 1}`}
            />
          </label>
          <button type="button" className="lw-btn lw-btn-primary" onClick={checkNext}><Check size={13} /> Check</button>
        </div>
      ) : (
        <StatusLine tone="neutral">Last shown index is n = {maxN}. Move the slider back to predict another term.</StatusLine>
      )}

      {guessResult && <StatusLine tone={guessResult.ok ? 'good' : 'bad'}>{guessResult.text}</StatusLine>}
    </WidgetShell>
  );
}

/* ============================================================ generating functions */

type SeriesPreset = {
  id: string;
  label: string;
  gf: string;
  name: string;
  terms: number[];
  closed: (n: number) => string;
  story: (n: number) => string;
  recurrence: string;
};

const SERIES_PRESETS: SeriesPreset[] = [
  {
    id: 'geo1',
    label: '1/(1 − x)',
    gf: 'A(x) = 1/(1 − x)',
    name: 'The all-ones sequence',
    terms: [1, 1, 1, 1, 1, 1, 1, 1],
    closed: () => 'aₙ = 1',
    story: () => '1 + x + x² + … : one way to fill an n-slot row with identical "tokens". Every coefficient is 1.',
    recurrence: 'aₙ = aₙ₋₁, a₀ = 1',
  },
  {
    id: 'geo2',
    label: '1/(1 − 2x)',
    gf: 'A(x) = 1/(1 − 2x)',
    name: 'Powers of two',
    terms: [1, 2, 4, 8, 16, 32, 64, 128],
    closed: (n) => `aₙ = 2ⁿ = ${Math.pow(2, n)}`,
    story: (n) => `Each of the ${n} positions is independently 0 or 1: 2^${n} = ${Math.pow(2, n)} binary strings of length ${n}.`,
    recurrence: 'aₙ = 2aₙ₋₁, a₀ = 1',
  },
  {
    id: 'sq',
    label: '1/(1 − x)²',
    gf: 'A(x) = 1/(1 − x)²',
    name: 'Convolution of two all-ones series',
    terms: [1, 2, 3, 4, 5, 6, 7, 8],
    closed: (n) => `aₙ = n + 1 = ${n + 1}`,
    story: (n) => `Count pairs (i, j) of non-negative integers with i + j = ${n}: choose i freely from 0 to ${n}, giving ${n + 1} splits.`,
    recurrence: 'aₙ = aₙ₋₁ + 1, a₀ = 1',
  },
  {
    id: 'cube',
    label: '1/(1 − x)³',
    gf: 'A(x) = 1/(1 − x)³',
    name: 'Three-way splits (stars and bars)',
    terms: [1, 3, 6, 10, 15, 21, 28, 36],
    closed: (n) => `aₙ = C(n + 2, 2) = ${comb(n + 2, 2)}`,
    story: (n) => `Split ${n} stars among 3 labelled boxes: C(${n} + 2, 2) = ${comb(n + 2, 2)} ways.`,
    recurrence: 'aₙ = C(n + 2, 2)',
  },
  {
    id: 'fib',
    label: '1/(1 − x − x²)',
    gf: 'A(x) = 1/(1 − x − x²)',
    name: 'Shifted Fibonacci: tilings of a 1×n strip',
    terms: [1, 1, 2, 3, 5, 8, 13, 21],
    closed: (n) => `aₙ = F₍ₙ₊₁₎ = ${[1, 1, 2, 3, 5, 8, 13, 21, 34][n]}`,
    story: (n) => `Tile a 1×${n} strip with monomers (length 1) and dominoes (length 2): the last tile is a monomer after any tiling of length ${Math.max(0, n - 1)} or a domino after any tiling of length ${Math.max(0, n - 2)}. Hence aₙ = aₙ₋₁ + aₙ₋₂.`,
    recurrence: 'aₙ = aₙ₋₁ + aₙ₋₂, a₀ = a₁ = 1',
  },
];

export function GeneratingFunctionLab({ spec }: { spec: WidgetSpec }) {
  const [mode, setMode] = useState<'series' | 'convolution'>(spec.variant === 'convolution' ? 'convolution' : 'series');
  const [presetId, setPresetId] = useState('sq');
  const [n, setN] = useState(3);
  const [m, setM] = useState(3);
  const [k, setK] = useState(4);
  const [showPrompt, setShowPrompt] = useState(false);

  const preset = SERIES_PRESETS.find((p) => p.id === presetId) ?? SERIES_PRESETS[0];
  const coefficient = preset.terms[n];

  const breakdown = useMemo(() => {
    const rows: Array<{ first: number; rest: number; count: number }> = [];
    for (let first = 0; first <= k; first += 1) {
      rows.push({ first, rest: k - first, count: comb(k - first + (m - 1) - 1, (m - 1) - 1) });
    }
    return rows;
  }, [k, m]);

  const convTotal = comb(k + m - 1, m - 1);
  const maxCount = Math.max(...breakdown.map((row) => row.count), 1);

  const reset = () => {
    setMode('series');
    setPresetId('sq');
    setN(3);
    setM(3);
    setK(4);
    setShowPrompt(false);
  };

  return (
    <WidgetShell
      tag="generating functions"
      title={mode === 'series' ? 'One series, every coefficient' : 'Coefficient by convolution'}
      subtitle={mode === 'series'
        ? 'A generating function stores a whole sequence as coefficients of xⁿ. Slide n and read what the coefficient counts.'
        : 'Multiplying series adds indices. Pick types and stars to watch the coefficient of xᵏ assemble from a sum of products.'}
      onReset={reset}
    >
      <Seg
        label="Generating function lab mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'series', label: 'Series explorer' },
          { value: 'convolution', label: 'Convolution' },
        ]}
      />

      {mode === 'series' ? (
        <>
          <div className="lw-chip-row">
            {SERIES_PRESETS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={cx('lw-chip', presetId === item.id && 'active')}
                onClick={() => { setPresetId(item.id); setShowPrompt(false); }}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="lw-gf-panel">
            <div className="lw-gf-head">
              <div>
                <span className="lw-mini-label">{preset.name}</span>
                <strong className="lw-gf-formula">{preset.gf}</strong>
              </div>
              <div className="lw-term-display">
                <span className="lw-mini-label">[x^{n}] A(x)</span>
                <b>{coefficient}</b>
              </div>
            </div>

            <div className="lw-series-strip" role="group" aria-label="Coefficients from n = 0 to 7">
              {preset.terms.map((value, index) => (
                <button
                  key={index}
                  type="button"
                  className={cx('lw-series-cell', index === n && 'active')}
                  onClick={() => setN(index)}
                  aria-pressed={index === n}
                >
                  <span>{value}</span>
                  <small>n={index}</small>
                </button>
              ))}
            </div>

            <label className="lw-slider-row">
              <span className="lw-mini-label">Read coefficient at n = {n}</span>
              <input
                type="range"
                className="lw-range"
                min={0}
                max={7}
                step={1}
                value={n}
                onChange={(event) => setN(Number(event.target.value))}
                aria-label="Coefficient index n"
              />
            </label>

            <div className="lw-formula-card">
              <span className="lw-formula-kicker">What this coefficient counts</span>
              <strong>{preset.closed(n)}</strong>
              <p>{preset.story(n)}</p>
              <small>{preset.recurrence}</small>
            </div>
          </div>

          <div className="lw-formula lw-pop">
            <span className="lw-formula-kicker">Why multiplying series combines choices</span>
            <strong>coefficient of xⁿ in A(x)·B(x) = a₀bₙ + a₁bₙ₋₁ + … + aₙb₀</strong>
            <p>
              If aᵢ counts ways to make size i one way and bⱼ counts ways the other way, then a size-n object splits uniquely as i + (n − i). The convolution sum collects every split exactly once.
            </p>
          </div>
        </>
      ) : (
        <>
          <div className="lw-control-row">
            <label className="lw-field">
              <span className="lw-mini-label">Types / boxes m = {m}</span>
              <Seg
                label="Number of types"
                value={String(m)}
                onChange={(value) => setM(Number(value))}
                options={[2, 3, 4].map((value) => ({ value: String(value), label: String(value) }))}
              />
            </label>
            <label className="lw-field">
              <span className="lw-mini-label">Stars k = {k}</span>
              <Seg
                label="Number of stars"
                value={String(k)}
                onChange={(value) => setK(Number(value))}
                options={[2, 3, 4, 5, 6].map((value) => ({ value: String(value), label: String(value) }))}
              />
            </label>
          </div>

          <div className="lw-formula-card">
            <span className="lw-formula-kicker">Coefficient of x<sup>{k}</sup> in (1 + x + x² + …)<sup>{m}</sup> = (1 − x)<sup>−{m}</sup></span>
            <strong>C({k} + {m} − 1, {m} − 1) = C({k + m - 1}, {m - 1}) = {convTotal}</strong>
            <p>
              First factor chooses how many of the {k} stars go to type 1: call it i. That uses coefficient 1 for each i. The remaining {k} − i stars spread over the other {m - 1} types in C({k} − i + {m - 2}, {m - 2}) ways. Summing over i = 0 … {k} gives {convTotal}.
            </p>
          </div>

          <div className="lw-conv-bars" role="img" aria-label={`Contribution of each first-type count to the coefficient of x to the ${k}`}>
            {breakdown.map((row) => (
              <div key={row.first} className="lw-conv-col" title={`i = ${row.first}: ${row.count} ways`}>
                <span className="lw-conv-count">{row.count}</span>
                <span className="lw-conv-track">
                  <span className="lw-conv-fill" style={{ height: `${Math.max(8, Math.round((row.count / maxCount) * 100))}%` }} />
                </span>
                <span className="lw-conv-label">i={row.first}</span>
                <small>rest {row.rest}</small>
              </div>
            ))}
          </div>

          <div className="lw-conv-sum">
            <span className="lw-mini-label">Convolution sum</span>
            <code>{breakdown.map((row) => `${row.count}`).join(' + ')} = {breakdown.reduce((sum, row) => sum + row.count, 0)}</code>
            <small>
              After fixing i stars for type 1, the remaining {k} − i stars spread across the other {m - 1} type{m - 1 === 1 ? '' : 's'} in C({k} − i + {m - 2}, {m - 2}) ways. Summing over i = 0 … {k} gives C({k} + {m} − 1, {m} − 1) = {convTotal}.
            </small>
          </div>

          <div className="lw-action-row">
            <button type="button" className="lw-btn" onClick={() => setShowPrompt((v) => !v)}>
              <Play size={13} /> {showPrompt ? 'Hide factor reading' : 'Show factor reading'}
            </button>
          </div>
          {showPrompt && (
            <div className="lw-formula lw-pop">
              <span className="lw-formula-kicker">Read the product like a story</span>
              <strong>(1 + x + x² + …)^1 · (1 + x + x² + …)^{m - 1}</strong>
              <p>
                The first geometric series tracks stars in type 1 (0, 1, 2, … stars each have exactly one encoding). The remaining {m - 1} series track the other types. Select x<sup>{k}</sup> on the left and x<sup>{k}−i</sup> on the right; the indices must add to {k}, that is exactly the convolution rule.
              </p>
            </div>
          )}
        </>
      )}
    </WidgetShell>
  );
}
