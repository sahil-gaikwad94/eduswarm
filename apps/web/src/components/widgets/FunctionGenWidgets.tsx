import { useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Seg, StatusLine, WidgetShell } from './shared';

/* ================================================================ model */

type Mode = 'mux' | 'decoder';
type DataInput = '0' | '1' | 'C' | "C'";

type Target = { id: string; label: string; ones: number[] };

const TARGETS: Target[] = [
  { id: 'example', label: 'Σm(1,2,6,7)', ones: [1, 2, 6, 7] },
  { id: 'majority', label: 'Majority', ones: [3, 5, 6, 7] },
  { id: 'parity', label: 'A ⊕ B ⊕ C', ones: [1, 2, 4, 7] },
];

const ROWS = Array.from({ length: 8 }, (_, m) => ({
  m,
  a: (m >> 2) & 1,
  b: (m >> 1) & 1,
  c: m & 1,
}));

const MUX_KEYS = [0, 1, 2, 3];

const DATA_OPTIONS: Array<{ value: DataInput; label: string }> = [
  { value: '0', label: '0' },
  { value: '1', label: '1' },
  { value: 'C', label: 'C' },
  { value: "C'", label: 'C′' },
];

function dataLabel(input: DataInput): string {
  return input === "C'" ? 'C′' : input;
}

function dataValue(input: DataInput, c: number): number {
  if (input === '0') return 0;
  if (input === '1') return 1;
  if (input === 'C') return c;
  return 1 - c;
}

/** I_k is the cofactor F(A = k >> 1, B = k & 1, C), i.e. one of 0, 1, C, C′. */
function muxSolution(ones: number[]): DataInput[] {
  return MUX_KEYS.map((k): DataInput => {
    const lo = ones.includes(2 * k);
    const hi = ones.includes(2 * k + 1);
    if (!lo && !hi) return '0';
    if (lo && hi) return '1';
    return lo ? "C'" : 'C';
  });
}

/* ================================================================= widget */

export function FunctionGeneratorLab({ spec }: { spec: WidgetSpec }) {
  const presetKey = String(spec.preset ?? '');
  const initial = TARGETS.find((item) => item.id === presetKey || item.label === presetKey) ?? TARGETS[0];
  const initialMode: Mode = spec.mode === 'decoder' ? 'decoder' : 'mux';
  const [targetId, setTargetId] = useState(initial.id);
  const [mode, setMode] = useState<Mode>(initialMode);
  const [muxInputs, setMuxInputs] = useState<DataInput[]>(['0', '0', '0', '0']);
  const [picks, setPicks] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [saved, setSaved] = useState<{ mux: DataInput[]; picks: number[] } | null>(null);

  const target = TARGETS.find((item) => item.id === targetId) ?? TARGETS[0];
  const ones = target.ones;
  const isOne = (m: number) => ones.includes(m);
  const solution = muxSolution(ones);
  const wired = (m: number) => (mode === 'mux' ? dataValue(muxInputs[m >> 1], m & 1) : picks.includes(m) ? 1 : 0);
  const mismatches = ROWS.filter((row) => wired(row.m) !== (isOne(row.m) ? 1 : 0));
  const matches = ROWS.length - mismatches.length;
  const showMarks = checked || revealed;

  const clearMarks = () => {
    setChecked(false);
    setRevealed(false);
    setSaved(null);
  };

  const chooseTarget = (id: string) => {
    setTargetId(id);
    setMuxInputs(['0', '0', '0', '0']);
    setPicks([]);
    clearMarks();
  };

  const chooseMode = (next: Mode) => {
    setMode(next);
    clearMarks();
  };

  const setInput = (k: number, value: DataInput) => {
    setMuxInputs((current) => current.map((item, i) => (i === k ? value : item)));
    setRevealed(false);
    setSaved(null);
  };

  const togglePick = (m: number) => {
    setPicks((current) => (current.includes(m) ? current.filter((item) => item !== m) : [...current, m]));
    setRevealed(false);
    setSaved(null);
  };

  const toggleSolution = () => {
    if (revealed) {
      if (saved) {
        setMuxInputs(saved.mux);
        setPicks(saved.picks);
      }
      setRevealed(false);
      setSaved(null);
      return;
    }
    setSaved({ mux: muxInputs, picks });
    setMuxInputs(solution);
    setPicks([...ones]);
    setRevealed(true);
    setChecked(true);
  };

  const clearWiring = () => {
    setMuxInputs(['0', '0', '0', '0']);
    setPicks([]);
    clearMarks();
  };

  const reset = () => {
    setTargetId(initial.id);
    setMode(initialMode);
    setMuxInputs(['0', '0', '0', '0']);
    setPicks([]);
    clearMarks();
  };

  const status: { tone: 'neutral' | 'good' | 'bad' | 'info'; text: string } = revealed
    ? {
        tone: 'info',
        text: mode === 'mux'
          ? `Shannon expansion: I = (${solution.map(dataLabel).join(', ')}). Each I_k is the cofactor F(A = ⌊k/2⌋, B = k mod 2, C), so one MUX plus at most one inverter realises F.`
          : `The decoder generates every minterm, so ORing m(${ones.join(', ')}) is the canonical SOP implementation of F.`,
      }
    : !checked
      ? {
          tone: 'neutral',
          text: mode === 'mux'
            ? 'Choose a data input for each AB combination, then press Check. For a fixed AB the two rows differ only in C, so each I_k is a function of C alone.'
            : 'Toggle the decoder outputs that the OR gate should collect, then press Check. Output m_k is 1 on row k only.',
        }
      : mismatches.length === 0
        ? {
            tone: 'good',
            text: `All 8 rows match: ${mode === 'mux' ? 'the MUX wiring' : 'the OR of decoder outputs'} implements F = Σm(${ones.join(', ')}) exactly.`,
          }
        : {
            tone: 'bad',
            text: `${matches}/8 rows match. First mismatch at m${mismatches[0].m}: target ${isOne(mismatches[0].m) ? 1 : 0}, wired ${wired(mismatches[0].m)}.`,
          };

  return (
    <WidgetShell
      tag="function generator"
      title="Implement F with a MUX or a decoder"
      subtitle="A 4:1 MUX with C (or C′) on its data inputs implements any 3-variable function; a 3:8 decoder plus an OR gate does the same with minterms. Wire one, then check row by row."
      onReset={reset}
    >
      <div className="lw-fg-controls">
        <Seg
          label="Implementation"
          value={mode}
          options={[
            { value: 'mux', label: '4:1 MUX' },
            { value: 'decoder', label: '3:8 decoder + OR' },
          ]}
          onChange={chooseMode}
        />
        <div className="lw-chip-row" role="group" aria-label="Target function">
          {TARGETS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={cx('lw-chip', item.id === targetId && 'active')}
              aria-pressed={item.id === targetId}
              onClick={() => chooseTarget(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="lw-fg-target">
        <span className="lw-mini-label">target</span>
        <b>F = Σm({ones.join(', ')})</b>
        <small className="lw-mono-hint">over A, B, C · m = 4A + 2B + C</small>
      </div>

      {mode === 'mux' ? (
        <div className="lw-fg-mux-wrap">
          <div className="lw-fg-selects">
            <span className="lw-mini-label">selects</span>
            <b>S1 = A</b>
            <b>S0 = B</b>
            <span className="lw-mono-hint">output = I<sub>2A+B</sub></span>
          </div>
          <div className="lw-fg-mux" role="group" aria-label="4-to-1 multiplexer data inputs">
            {MUX_KEYS.map((k) => {
              const right = muxInputs[k] === solution[k];
              return (
                <div key={k} className={cx('lw-fg-input', showMarks && (right ? 'right' : 'wrong'))}>
                  <header>
                    <b>I{k}</b>
                    <span>AB = {k >> 1}{k & 1} · m{2 * k}, m{2 * k + 1}</span>
                  </header>
                  <div className="lw-fg-choices">
                    {DATA_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        className={cx('lw-fg-choice', muxInputs[k] === option.value && 'active')}
                        aria-pressed={muxInputs[k] === option.value}
                        aria-label={`I${k} = ${option.value === "C'" ? 'C prime' : option.label}`}
                        onClick={() => setInput(k, option.value)}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                  <small className="lw-fg-cofactor">I{k} = F({k >> 1}, {k & 1}, C)</small>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="lw-fg-dec-wrap">
          <div className="lw-fg-selects">
            <span className="lw-mini-label">decoder</span>
            <b>3 → 8</b>
            <span className="lw-mono-hint">m_k = 1 on ABC = k only</span>
          </div>
          <div className="lw-fg-dec" role="group" aria-label="3-to-8 decoder outputs to OR">
            {ROWS.map((row) => {
              const on = picks.includes(row.m);
              const needed = isOne(row.m);
              return (
                <button
                  key={row.m}
                  type="button"
                  className={cx(
                    'lw-fg-minterm',
                    on && 'on',
                    showMarks && on && needed && 'ok',
                    showMarks && on && !needed && 'extra',
                    showMarks && !on && needed && 'missing',
                  )}
                  aria-pressed={on}
                  aria-label={`Minterm ${row.m}, ABC = ${row.a}${row.b}${row.c}, ${on ? 'ORed' : 'not ORed'}`}
                  onClick={() => togglePick(row.m)}
                >
                  <small>m{row.m}</small>
                  <b>{row.a}{row.b}{row.c}</b>
                </button>
              );
            })}
          </div>
          <div className="lw-fg-orline">
            <span className="lw-mini-label">OR gate</span>
            <b className="lw-fg-or-expr">
              {picks.length ? `F = ${[...picks].sort((x, y) => x - y).map((m) => `m${m}`).join(' + ')}` : 'F = 0'}
            </b>
          </div>
        </div>
      )}

      <div className="lw-fg-stage">
        <div className="lw-fg-panel">
          <header>
            <b>target</b>
            <span>Σm({ones.join(', ')})</span>
          </header>
          <div className="lw-fg-table-wrap">
            <table className="lw-fg-table">
              <thead>
                <tr><th scope="col">m</th><th scope="col">A</th><th scope="col">B</th><th scope="col">C</th><th scope="col">F</th></tr>
              </thead>
              <tbody>
                {ROWS.map((row) => (
                  <tr key={row.m}>
                    <td>{row.m}</td>
                    <td>{row.a}</td>
                    <td>{row.b}</td>
                    <td>{row.c}</td>
                    <td className={cx('lw-fg-f', isOne(row.m) && 'one')}>{isOne(row.m) ? 1 : 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="lw-fg-panel">
          <header>
            <b>your circuit</b>
            <span>{mode === 'mux' ? '4:1 MUX' : 'decoder + OR'}</span>
          </header>
          <div className="lw-fg-table-wrap">
            <table className="lw-fg-table">
              <thead>
                <tr><th scope="col">m</th><th scope="col">A</th><th scope="col">B</th><th scope="col">C</th><th scope="col">src</th><th scope="col">F</th><th scope="col">row</th></tr>
              </thead>
              <tbody>
                {ROWS.map((row) => {
                  const value = wired(row.m);
                  const hit = value === (isOne(row.m) ? 1 : 0);
                  return (
                    <tr key={row.m} className={showMarks ? (hit ? 'hit' : 'miss') : undefined}>
                      <td>{row.m}</td>
                      <td>{row.a}</td>
                      <td>{row.b}</td>
                      <td>{row.c}</td>
                      <td>{mode === 'mux' ? `I${row.m >> 1}` : `m${row.m}`}</td>
                      <td className={cx('lw-fg-f', value === 1 && 'one')}>{value}</td>
                      <td className="lw-fg-check">
                        {showMarks ? (
                          <span className={hit ? 'ok' : 'bad'}>
                            {hit ? '✓' : '✗'}
                            <span className="lw-fg-sr">{hit ? ' match' : ' differs'}</span>
                          </span>
                        ) : (
                          '·'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="lw-action-row">
        <button type="button" className="lw-btn lw-btn-primary lw-btn-sm" onClick={() => setChecked(true)}>Check</button>
        <button type="button" className="lw-btn lw-btn-sm" onClick={toggleSolution}>{revealed ? 'Hide solution' : 'Show solution'}</button>
        <button type="button" className="lw-btn lw-btn-ghost lw-btn-sm" onClick={clearWiring}>Clear wiring</button>
      </div>

      <StatusLine tone={status.tone}>{status.text}</StatusLine>

      <p className="lw-note">
        A MUX with selects A, B computes F = Σ_k [2A + B = k] · I_k. For fixed k the rows m{'{2k}'} and m{'{2k+1}'} differ only in C,
        so I_k must equal the cofactor F(A = ⌊k/2⌋, B = k mod 2, C): one of 0, 1, C, C′. That is Shannon expansion applied twice.
        The decoder route is the same function in canonical SOP: every minterm is available, and the OR gate keeps exactly the 1-rows.
      </p>
    </WidgetShell>
  );
}
