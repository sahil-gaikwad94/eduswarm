import { useMemo, useState } from 'react';
import { Check, Lightbulb, Play } from 'lucide-react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Pill, Seg, StatusLine, WidgetShell } from './shared';

type Tri = [boolean, boolean, boolean];

/* ------------------------------------------------------------------ logic */

const IMP_ROWS: Array<[boolean, boolean]> = [
  [false, false],
  [false, true],
  [true, false],
  [true, true],
];

const NOR_ROWS: Tri[] = [];
for (const p of [false, true]) for (const q of [false, true]) for (const r of [false, true]) NOR_ROWS.push([p, q, r]);

export function LogicLab({ spec }: { spec: WidgetSpec }) {
  const initial = spec.variant === 'normal' ? 'normal' : 'implication';
  const [tab, setTab] = useState<'implication' | 'normal'>(initial);
  const [p, setP] = useState(true);
  const [q, setQ] = useState(false);
  const [r, setR] = useState(true);

  const reset = () => { setTab(initial); setP(true); setQ(false); setR(true); };

  return (
    <WidgetShell
      tag="logic"
      title={tab === 'implication' ? 'Flip the switches, watch a promise' : 'One formula, two normal forms'}
      subtitle={tab === 'implication'
        ? 'Change the truth values of p and q. The table updates live; find the one row where the converse breaks.'
        : 'Change p, q and r. DNF lists ways to make F true; CNF lists the conditions that must all hold.'}
      onReset={reset}
    >
      <Seg
        label="Logic lab mode"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'implication', label: 'Implication' },
          { value: 'normal', label: 'CNF / DNF' },
        ]}
      />

      {tab === 'implication' ? (
        <>
          <div className="lw-switch-row">
            <button type="button" role="switch" aria-checked={p} className={cx('lw-switch', p && 'on')} onClick={() => setP(!p)}>
              <span>p</span><b>{p ? 'True' : 'False'}</b><i aria-hidden />
            </button>
            <button type="button" role="switch" aria-checked={q} className={cx('lw-switch', q && 'on')} onClick={() => setQ(!q)}>
              <span>q</span><b>{q ? 'True' : 'False'}</b><i aria-hidden />
            </button>
          </div>

          <div className="lw-scroll">
            <table className="lw-table lw-truth">
              <thead>
                <tr><th>p</th><th>q</th><th>p → q</th><th>¬q → ¬p</th><th>q → p</th><th>¬p → ¬q</th></tr>
              </thead>
              <tbody>
                {IMP_ROWS.map(([rp, rq]) => {
                  const active = rp === p && rq === q;
                  const impulse = !rp || rq;
                  const converse = !rq || rp;
                  return (
                    <tr key={`${rp}-${rq}`} className={cx(active && 'active')}>
                      <td>
                        <button type="button" className="lw-row-pick" onClick={() => { setP(rp); setQ(rq); }} aria-label={`Set p ${rp}, q ${rq}`}>
                          {rp ? 'T' : 'F'}
                        </button>
                      </td>
                      <td><span className="lw-tf">{rq ? 'T' : 'F'}</span></td>
                      <td><span className={cx('lw-tf', impulse ? 't' : 'f')}>{impulse ? 'T' : 'F'}</span></td>
                      <td><span className={cx('lw-tf', impulse ? 't' : 'f')}>{impulse ? 'T' : 'F'}</span></td>
                      <td><span className={cx('lw-tf', converse ? 't' : 'f')}>{converse ? 'T' : 'F'}</span></td>
                      <td><span className={cx('lw-tf', converse ? 't' : 'f')}>{converse ? 'T' : 'F'}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="lw-formula-grid">
            <div className="lw-formula-card lw-good">
              <span>Always identical</span>
              <b>p → q ≡ ¬q → ¬p</b>
              <small>contrapositive</small>
            </div>
            <div className="lw-formula-card lw-warn">
              <span>Only agrees sometimes</span>
              <b>q → p and ¬p → ¬q</b>
              <small>converse / inverse</small>
            </div>
          </div>

          <StatusLine tone={!p && q ? 'bad' : 'info'}>
            {!p && q
              ? 'p = False, q = True: p → q is True (no promise broken), while converse q → p is False. One row proves they are NOT equivalent.'
              : p && !q
                ? 'p = True, q = False: the promise p → q is broken. This is the only row where p → q is False.'
                : !p
                  ? 'p = False: the promise p → q is automatically True — the risky case (p true) never arose. That is vacuous truth.'
                  : 'p = True, q = True: every implication here evaluates to True.'}
          </StatusLine>
        </>
      ) : (
        <>
          <div className="lw-switch-row">
            {[{ key: 'p', value: p, set: setP }, { key: 'q', value: q, set: setQ }, { key: 'r', value: r, set: setR }].map((item) => (
              <button
                key={item.key}
                type="button"
                role="switch"
                aria-checked={item.value}
                className={cx('lw-switch', item.value && 'on')}
                onClick={() => item.set(!item.value)}
              >
                <span>{item.key}</span><b>{item.value ? 'True' : 'False'}</b><i aria-hidden />
              </button>
            ))}
          </div>

          <div className="lw-dnf-cnf">
            <div className="lw-form-card">
              <span className="lw-mini-label">DNF · ways to be True</span>
              <div className="lw-term-list">
                {[
                  { label: 'p ∧ q', value: p && q },
                  { label: 'r', value: r },
                ].map((term) => (
                  <div key={term.label} className={cx('lw-term', term.value && 'on')}>
                    <b>{term.label}</b>
                    <span>{term.value ? 'True' : 'False'}</span>
                  </div>
                ))}
              </div>
              <p>F = (p ∧ q) ∨ r is <b>{((p && q) || r) ? 'True' : 'False'}</b></p>
            </div>
            <div className="lw-form-card">
              <span className="lw-mini-label">CNF · all must hold</span>
              <div className="lw-term-list">
                {[
                  { label: 'p ∨ r', value: p || r },
                  { label: 'q ∨ r', value: q || r },
                ].map((term) => (
                  <div key={term.label} className={cx('lw-term', term.value && 'on')}>
                    <b>{term.label}</b>
                    <span>{term.value ? 'True' : 'False'}</span>
                  </div>
                ))}
              </div>
              <p>(p ∨ r) ∧ (q ∨ r) is <b>{((p || r) && (q || r)) ? 'True' : 'False'}</b></p>
            </div>
          </div>

          <div className="lw-scroll">
            <table className="lw-table lw-truth lw-truth-wide">
              <thead>
                <tr><th>p</th><th>q</th><th>r</th><th>p ∧ q</th><th>F</th><th>p ∨ r</th><th>q ∨ r</th></tr>
              </thead>
              <tbody>
                {NOR_ROWS.map(([rp, rq, rr]) => {
                  const active = rp === p && rq === q && rr === r;
                  const dnfOne = rp && rq;
                  const cnfOne = rp || rr;
                  const cnfTwo = rq || rr;
                  const f = dnfOne || rr;
                  return (
                    <tr key={`${rp}-${rq}-${rr}`} className={cx(active && 'active')}>
                      <td>
                        <button type="button" className="lw-row-pick" onClick={() => { setP(rp); setQ(rq); setR(rr); }} aria-label={`Set p ${rp}, q ${rq}, r ${rr}`}>
                          {rp ? 'T' : 'F'}
                        </button>
                      </td>
                      <td><span className="lw-tf">{rq ? 'T' : 'F'}</span></td>
                      <td><span className="lw-tf">{rr ? 'T' : 'F'}</span></td>
                      <td><span className={cx('lw-tf', dnfOne ? 't' : 'f')}>{dnfOne ? 'T' : 'F'}</span></td>
                      <td><span className={cx('lw-tf', f ? 't' : 'f')}>{f ? 'T' : 'F'}</span></td>
                      <td><span className={cx('lw-tf', cnfOne ? 't' : 'f')}>{cnfOne ? 'T' : 'F'}</span></td>
                      <td><span className={cx('lw-tf', cnfTwo ? 't' : 'f')}>{cnfTwo ? 'T' : 'F'}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <StatusLine tone="info">
            Rows where the <b>F</b> column is T are also exactly the rows where p∧q or r is T — and where both CNF clauses are T.
            That is why (p ∧ q) ∨ r ≡ (p ∨ r) ∧ (q ∨ r).
          </StatusLine>
        </>
      )}
    </WidgetShell>
  );
}

/* ------------------------------------------------------------- resolution */

type Clause = { id: number; lits: string[]; derived: boolean; from?: [number, number] };

const DEFAULT_CLAUSES = [['p', 'q'], ['¬p', 'r'], ['¬q', 'r'], ['¬r']];

function negation(lit: string): string {
  return lit.startsWith('¬') ? lit.slice(1) : `¬${lit}`;
}

function clauseKey(lits: string[]): string {
  return [...lits].sort().join('|');
}

function resolvent(a: string[], b: string[]): { ok: boolean; lits?: string[]; tautology?: boolean; message: string } {
  const pivots = a.filter((lit) => b.includes(negation(lit)));
  if (!pivots.length) {
    return { ok: false, message: 'Those two clauses have no complementary pair — no variable appears with opposite signs.' };
  }
  const removed = new Set<string>();
  pivots.forEach((lit) => { removed.add(lit); removed.add(negation(lit)); });
  const lits = Array.from(new Set([...a, ...b].filter((lit) => !removed.has(lit))));
  const tautology = lits.some((lit) => lits.includes(negation(lit)));
  if (tautology) {
    return { ok: false, tautology: true, lits, message: 'That resolvent is a tautology (it contains a literal and its negation), so it adds no information. Pick another pair.' };
  }
  return {
    ok: true,
    lits,
    message: lits.length ? `Resolved on ${pivots.join(', ')}.` : 'The resolvent is the empty clause □.',
  };
}

export function ResolutionLab({ spec }: { spec: WidgetSpec }) {
  const initial = useMemo(() => {
    const raw = Array.isArray(spec.clauses) ? spec.clauses : DEFAULT_CLAUSES;
    const clean = raw
      .filter((item): item is unknown[] => Array.isArray(item))
      .map((item, index) => ({
        id: index + 1,
        lits: item.map((lit) => String(lit).trim()).filter(Boolean),
        derived: false,
      }))
      .filter((item) => item.lits.length > 0);
    return clean.length >= 2 ? clean : DEFAULT_CLAUSES.map((lits, index) => ({ id: index + 1, lits, derived: false }));
  }, [spec.clauses]);

  const [nextId, setNextId] = useState(initial.length + 1);
  const [clauses, setClauses] = useState<Clause[]>(initial);
  const [selected, setSelected] = useState<number[]>([]);
  const [solved, setSolved] = useState(false);
  const [message, setMessage] = useState<{ tone: 'info' | 'good' | 'bad' | 'neutral'; text: string }>({
    tone: 'info',
    text: 'Select two clauses that contain a variable and its negation, then resolve them.',
  });
  const [hinted, setHinted] = useState<number[]>([]);

  const reset = () => {
    setClauses(initial);
    setSelected([]);
    setSolved(false);
    setNextId(initial.length + 1);
    setHinted([]);
    setMessage({ tone: 'info', text: 'Select two clauses that contain a variable and its negation, then resolve them.' });
  };

  const toggle = (id: number) => {
    if (solved) return;
    setHinted([]);
    setSelected((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length === 2) return [id];
      return [...current, id];
    });
  };

  const resolveSelected = () => {
    if (solved) return;
    if (selected.length !== 2) {
      setMessage({ tone: 'bad', text: 'Pick exactly two clauses first.' });
      return;
    }
    const first = clauses.find((clause) => clause.id === selected[0]);
    const second = clauses.find((clause) => clause.id === selected[1]);
    if (!first || !second) return;
    const result = resolvent(first.lits, second.lits);
    if (!result.ok || !result.lits) {
      setMessage({ tone: result.tautology ? 'neutral' : 'bad', text: result.message });
      return;
    }
    const key = clauseKey(result.lits);
    if (clauses.some((clause) => clauseKey(clause.lits) === key)) {
      setMessage({ tone: 'neutral', text: `The resolvent {${result.lits.join(', ')}} is already on the board. Try another pair.` });
      setSelected([]);
      return;
    }
    const added: Clause = {
      id: nextId,
      lits: result.lits,
      derived: true,
      from: [first.id, second.id],
    };
    setNextId((id) => id + 1);
    setClauses((current) => [...current, added]);
    setSelected([]);
    if (result.lits.length === 0) {
      setSolved(true);
      setMessage({
        tone: 'good',
        text: `Empty clause □ derived from #${first.id} and #${second.id}. The clauses are unsatisfiable — so the original premises entail the goal.`,
      });
    } else {
      setMessage({ tone: 'good', text: `${result.message} New clause {${result.lits.join(', ')}} added as #${added.id}.` });
    }
  };

  const giveHint = () => {
    if (solved) return;
    const existing = new Set(clauses.map((clause) => clauseKey(clause.lits)));
    const candidates: Array<{ pair: [number, number]; size: number }> = [];
    for (let i = 0; i < clauses.length; i += 1) {
      for (let j = i + 1; j < clauses.length; j += 1) {
        const result = resolvent(clauses[i].lits, clauses[j].lits);
        if (result.ok && result.lits && !existing.has(clauseKey(result.lits))) {
          candidates.push({ pair: [clauses[i].id, clauses[j].id], size: result.lits.length });
        }
      }
    }
    candidates.sort((a, b) => a.size - b.size);
    if (!candidates.length) {
      setMessage({ tone: 'neutral', text: 'No pair produces a new clause — reset and try a different path.' });
      return;
    }
    const pair = candidates[0].pair;
    setSelected(pair);
    setHinted(pair);
    setMessage({ tone: 'info', text: `Hint: clauses #${pair[0]} and #${pair[1]} have a complementary literal. Press Resolve selected to see the resolvent.` });
  };

  return (
    <WidgetShell
      tag="resolution"
      title="Resolution refutation workbench"
      subtitle="Premises: p ∨ q, ¬p ∨ r, ¬q ∨ r. Goal: prove r. We negated the goal by adding ¬r; derive □ to certify that the goal follows."
      onReset={reset}
    >
      <div className="lw-clause-board">
        {clauses.map((clause) => {
          const isSelected = selected.includes(clause.id);
          return (
            <button
              key={clause.id}
              type="button"
              className={cx(
                'lw-clause',
                isSelected && 'selected',
                hinted.includes(clause.id) && 'hinted',
                clause.derived && 'derived',
                clause.lits.length === 0 && 'empty',
                clause.lits.length === 0 && 'lw-pop',
              )}
              aria-pressed={isSelected}
              onClick={() => toggle(clause.id)}
            >
              <span className="lw-clause-id">#{clause.id}</span>
              <b>{clause.lits.length ? `{ ${clause.lits.join(', ')} }` : '□'}</b>
              <small>{clause.derived ? `from #${clause.from?.[0]} + #${clause.from?.[1]}` : 'given'}</small>
            </button>
          );
        })}
      </div>

      <div className="lw-action-row">
        <button type="button" className="lw-btn lw-btn-primary" onClick={resolveSelected} disabled={solved || selected.length !== 2}>
          <Play size={13} /> Resolve selected
        </button>
        <button type="button" className="lw-btn" onClick={giveHint} disabled={solved}>
          <Lightbulb size={13} /> Hint
        </button>
        <button type="button" className="lw-btn lw-btn-ghost" onClick={() => { setSelected([]); setHinted([]); }} disabled={solved || !selected.length}>
          Clear choice
        </button>
      </div>

      {solved && (
        <div className="lw-success-banner lw-pop">
          <Check size={16} />
          <span>Refutation complete: premises ∧ ¬r is unsatisfiable, so the premises entail r.</span>
        </div>
      )}
      <StatusLine tone={message.tone}>{message.text}</StatusLine>
    </WidgetShell>
  );
}

/* ------------------------------------------------------------- quantifiers */

type QStmt = 'AxEy' | 'EyAx' | 'ExAy' | 'AyEx';

const Q_META: Record<QStmt, { label: string; dom: string; idea: string }> = {
  AxEy: { label: '∀x ∃y R(x,y)', dom: 'row-based', idea: 'Opponent hands you any x; you may then choose a witness y that works for that x.' },
  EyAx: { label: '∃y ∀x R(x,y)', dom: 'column-based', idea: 'You commit to one single y first; it must work for every x the opponent chooses.' },
  ExAy: { label: '∃x ∀y R(x,y)', dom: 'row-based', idea: 'You find one row x whose relation is true against every possible y.' },
  AyEx: { label: '∀y ∃x R(x,y)', dom: 'column-based', idea: 'Opponent hands you any y; you may then choose an x that works with that y.' },
};

function quantEval(size: number, rel: boolean[], stmt: QStmt): { value: boolean; lines: string[] } {
  const at = (x: number, y: number) => rel[x * size + y];
  const lines: string[] = [];
  if (stmt === 'AxEy') {
    let value = true;
    for (let x = 0; x < size; x += 1) {
      const ys = Array.from({ length: size }, (_, y) => y).filter((y) => at(x, y));
      if (!ys.length) {
        value = false;
        lines.push(`x = ${x + 1}: no y works ✗`);
      } else {
        lines.push(`x = ${x + 1}: choose y = ${ys[0] + 1} ✓`);
      }
    }
    return { value, lines };
  }
  if (stmt === 'EyAx') {
    for (let y = 0; y < size; y += 1) {
      const all = Array.from({ length: size }, (_, x) => x).every((x) => at(x, y));
      if (all) {
        return { value: true, lines: [`y = ${y + 1}: R(x, ${y + 1}) holds for every x ✓`] };
      }
      const missing = Array.from({ length: size }, (_, x) => x).filter((x) => !at(x, y));
      lines.push(`y = ${y + 1}: fails for x = ${missing[0] + 1}`);
    }
    return { value: false, lines };
  }
  if (stmt === 'ExAy') {
    for (let x = 0; x < size; x += 1) {
      const all = Array.from({ length: size }, (_, y) => y).every((y) => at(x, y));
      if (all) return { value: true, lines: [`x = ${x + 1}: R(${x + 1}, y) holds for every y ✓`] };
      const missing = Array.from({ length: size }, (_, y) => y).filter((y) => !at(x, y));
      lines.push(`x = ${x + 1}: fails for y = ${missing[0] + 1}`);
    }
    return { value: false, lines };
  }
  let value = true;
  for (let y = 0; y < size; y += 1) {
    const xs = Array.from({ length: size }, (_, x) => x).filter((x) => at(x, y));
    if (!xs.length) {
      value = false;
      lines.push(`y = ${y + 1}: no x works ✗`);
    } else {
      lines.push(`y = ${y + 1}: choose x = ${xs[0] + 1} ✓`);
    }
  }
  return { value, lines };
}

function identityMatrix(size: number): boolean[] {
  return Array.from({ length: size * size }, (_, index) => Math.floor(index / size) === index % size);
}

export function QuantifierLab({ spec }: { spec: WidgetSpec }) {
  const [size, setSize] = useState(3);
  const [stmt, setStmt] = useState<QStmt>(spec.variant === 'shared' ? 'EyAx' : 'AxEy');
  const [rel, setRel] = useState<boolean[]>(() => identityMatrix(3));
  const [preset, setPreset] = useState('identity');

  const applyPreset = (name: string, n = size) => {
    setPreset(name);
    let next: boolean[];
    if (name === 'identity') next = identityMatrix(n);
    else if (name === 'first-column') next = Array.from({ length: n * n }, (_, index) => index % n === 0);
    else if (name === 'less') next = Array.from({ length: n * n }, (_, index) => Math.floor(index / n) < index % n);
    else if (name === 'complete') next = Array.from({ length: n * n }, () => true);
    else next = Array.from({ length: n * n }, () => false);
    setRel(next);
  };

  const changeSize = (n: number) => {
    setSize(n);
    applyPreset('identity', n);
  };

  const toggleCell = (index: number) => {
    setPreset('custom');
    setRel((current) => current.map((value, i) => (i === index ? !value : value)));
  };

  const result = useMemo(() => quantEval(size, rel, stmt), [size, rel, stmt]);
  const meta = Q_META[stmt];

  return (
    <WidgetShell
      tag="first-order logic"
      title="Quantifier game on a finite grid"
      subtitle="Each cell says whether R(x, y) is true. Flip cells and switch the statement: word order changes who must commit first."
      onReset={() => { setSize(3); setRel(identityMatrix(3)); setStmt('AxEy'); setPreset('identity'); }}
    >
      <div className="lw-control-row">
        <div>
          <span className="lw-mini-label">Domain</span>
          <Seg
            label="Domain size"
            value={String(size)}
            onChange={(value) => changeSize(Number(value))}
            options={['2', '3', '4'].map((value) => ({ value, label: `1..${value}` }))}
          />
        </div>
        <div>
          <span className="lw-mini-label">Relation preset</span>
          <div className="lw-chip-row">
            {[
              ['identity', 'x = y'],
              ['first-column', 'y = 1'],
              ['less', 'x < y'],
              ['complete', 'all true'],
              ['empty', 'all false'],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={cx('lw-chip', preset === value && 'active')}
                aria-pressed={preset === value}
                onClick={() => applyPreset(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="lw-q-layout">
        <div className="lw-q-matrix-wrap">
          <div className="lw-q-caption">R(x, y) truth grid · click a cell to flip it</div>
          <div className="lw-q-grid" style={{ gridTemplateColumns: `34px repeat(${size}, minmax(38px, 1fr))` }}>
            <span className="lw-q-corner">x \ y</span>
            {Array.from({ length: size }, (_, y) => <span key={`h-${y}`} className="lw-q-head">{y + 1}</span>)}
            {Array.from({ length: size }, (_, x) => (
              <span key={`row-${x}`} className="lw-q-row-label">{x + 1}</span>
            )).flatMap((label, x) => [
              label,
              ...Array.from({ length: size }, (_, y) => {
                const index = x * size + y;
                return (
                  <button
                    key={`c-${x}-${y}`}
                    type="button"
                    className={cx('lw-q-cell', rel[index] && 'on')}
                    aria-label={`R(${x + 1}, ${y + 1}) is ${rel[index] ? 'true' : 'false'}`}
                    aria-pressed={rel[index]}
                    onClick={() => toggleCell(index)}
                  >
                    {rel[index] ? 'T' : '·'}
                  </button>
                );
              }),
            ])}
          </div>
        </div>

        <div className="lw-q-side">
          <span className="lw-mini-label">Statement to test</span>
          <div className="lw-q-statements">
            {(Object.keys(Q_META) as QStmt[]).map((key) => (
              <button
                key={key}
                type="button"
                className={cx('lw-q-stmt', stmt === key && 'active')}
                aria-pressed={stmt === key}
                onClick={() => setStmt(key)}
              >
                {Q_META[key].label}
              </button>
            ))}
          </div>
          <div className="lw-q-idea">
            <Pill tone={result.value ? 'good' : 'bad'}>{result.value ? 'TRUE' : 'FALSE'}</Pill>
            <p><b>{meta.label}</b> — {meta.idea}</p>
          </div>
          <ul className="lw-q-trace">
            {result.lines.map((line, index) => <li key={index}>{line}</li>)}
          </ul>
        </div>
      </div>

      <StatusLine tone={result.value ? 'good' : 'bad'}>
        {stmt === 'AxEy' && !result.value && 'A single x with no true cell in its row is a counterexample to ∀x ∃y R(x,y).'}
        {stmt === 'EyAx' && !result.value && 'No single column is all true, so no shared y works for every x.'}
        {stmt === 'EyAx' && result.value && 'A whole true column exists: one shared y works for every x.'}
        {stmt === 'AxEy' && result.value && 'Every row has at least one true cell: each x gets its own witness y.'}
        {stmt === 'ExAy' && result.value && 'One row is completely true: a single x works with every y.'}
        {stmt === 'ExAy' && !result.value && 'No row is completely true, so no single x works for every y.'}
        {stmt === 'AyEx' && result.value && 'Every column has a true cell: each y can pick its own x.'}
        {stmt === 'AyEx' && !result.value && 'A column with no true cell breaks ∀y ∃x R(x,y).'}
      </StatusLine>
    </WidgetShell>
  );
}
