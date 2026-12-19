import { useMemo, useState } from 'react';
import { Check, Eye, RotateCcw } from 'lucide-react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Pill, StatusLine, WidgetShell } from './shared';

/* ================================================================== group workbench */

type GroupPreset = {
  id: string;
  label: string;
  name: string;
  description: string;
  elements: string[];
  op: (a: string, b: string) => string;
};

const S3_ELEMENTS = ['012', '021', '102', '120', '201', '210'];

const GROUP_PRESETS: GroupPreset[] = [
  {
    id: 'z6',
    label: 'ℤ₆ under +',
    name: '(ℤ₆, + mod 6)',
    description: 'Additive group of integers mod 6. Element 1 generates everything: 1, 2, 3, 4, 5, then 0. Element 2 also generates the group, while element 3 does not (its multiples are only 0 and 3).',
    elements: ['0', '1', '2', '3', '4', '5'],
    op: (a, b) => String((Number(a) + Number(b)) % 6),
  },
  {
    id: 'z5star',
    label: 'ℤ₅* under ×',
    name: '(ℤ₅*, × mod 5)',
    description: 'Non-zero residues mod 5: {1,2,3,4}. Multiplication is closed because 5 is prime; 2 is a generator.',
    elements: ['1', '2', '3', '4'],
    op: (a, b) => String((Number(a) * Number(b)) % 5),
  },
  {
    id: 'v4',
    label: 'V₄ under ×',
    name: '(V₄, × mod 8) on {1, 3, 5, 7}',
    description: 'The Klein four-group. Every non-identity element squares to 1, so no single element generates all four — abelian but not cyclic.',
    elements: ['1', '3', '5', '7'],
    op: (a, b) => String((Number(a) * Number(b)) % 8),
  },
  {
    id: 's3',
    label: 'S₃ under ∘',
    name: '(S₃, composition)',
    description: 'All 6 permutations of {0,1,2}, composed as functions. Swapping 1 and 2 versus cycling 0→1→2→0 do not commute, so S₃ is non-abelian.',
    elements: S3_ELEMENTS,
    op: (a, b) => b.split('').map((value) => a[Number(value)]).join(''),
  },
  {
    id: 'z8mul',
    label: 'ℤ₈ under ×',
    name: '(ℤ₈, × mod 8)',
    description: 'Multiplication mod 8 has identity 1 and is associative, but 0, 2, 4 and 6 have no inverses. A monoid need not be a group.',
    elements: ['0', '1', '2', '3', '4', '5', '6', '7'],
    op: (a, b) => String((Number(a) * Number(b)) % 8),
  },
];

type OrderInfo = { order: number | null; inverse: string | null; cyclic: string[] | null };

function analyze(preset: GroupPreset) {
  const { elements, op } = preset;
  const n = elements.length;
  const indexOf = (value: string) => elements.indexOf(value);
  const table = elements.map((a) => elements.map((b) => op(a, b)));
  const inSet = new Set(elements);
  const closure = table.every((row) => row.every((value) => inSet.has(value)));
  let associative = true;
  let assocWitness = '';
  for (const a of elements) {
    for (const b of elements) {
      for (const c of elements) {
        if (op(op(a, b), c) !== op(a, op(b, c))) {
          associative = false;
          assocWitness = `${a}, ${b}, ${c}`;
          break;
        }
      }
      if (!associative) break;
    }
    if (!associative) break;
  }
  const identities = elements.filter((e) => elements.every((x) => op(e, x) === x && op(x, e) === x));
  const identity = identities[0] ?? null;
  const inverses = elements.map((a) => elements.find((b) => identity !== null && op(a, b) === identity && op(b, a) === identity) ?? null);
  const inverseMap = Object.fromEntries(elements.map((a, i) => [a, inverses[i]]));
  const inversesAll = inverses.every((value) => value !== null);
  const commutative = elements.every((a) => elements.every((b) => op(a, b) === op(b, a)));
  const isGroup = closure && associative && identity !== null && inversesAll;
  const abelian = isGroup && commutative;
  const cyclic = isGroup && elements.some((a) => {
    const seen = new Set<string>();
    let current = identity!;
    for (let step = 0; step < n; step += 1) {
      current = op(current, a);
      seen.add(current);
    }
    return seen.size === n;
  });

  const orderFor = (a: string): OrderInfo => {
    if (identity === null) return { order: null, inverse: inverseMap[a] ?? null, cyclic: null };
    let current = identity;
    const orbit: string[] = [];
    let order: number | null = null;
    for (let step = 1; step <= n * 2 + 2; step += 1) {
      current = op(current, a);
      if (orbit.includes(current)) break;
      orbit.push(current);
      if (current === identity) { order = step; break; }
    }
    return {
      order,
      inverse: inverseMap[a] ?? null,
      cyclic: order !== null ? [identity, ...orbit.filter((value, i) => i < orbit.length - 1)] : null,
    };
  };

  let subgroups: string[][] = [];
  if (isGroup && identity !== null) {
    const identityIndex = indexOf(identity);
    const total = 1 << n;
    for (let mask = 1; mask < total; mask += 1) {
      if (!(mask & (1 << identityIndex))) continue;
      const members = elements.filter((_, i) => (mask & (1 << i)) !== 0);
      let closed = true;
      for (const a of members) {
        for (const b of members) {
          if (!members.includes(op(a, b))) { closed = false; break; }
        }
        if (!closed) break;
      }
      if (!closed) continue;
      const hasInverses = members.every((a) => {
        const inv = inverseMap[a];
        return inv !== null && inv !== undefined && members.includes(inv);
      });
      if (hasInverses) subgroups.push(members);
    }
    subgroups = subgroups.sort((a, b) => a.length - b.length || a.join(',').localeCompare(b.join(',')));
  }

  let classification: 'group-abelian' | 'group-nonabelian' | 'monoid' | 'neither';
  if (isGroup) classification = abelian ? 'group-abelian' : 'group-nonabelian';
  else if (closure && associative && identity !== null) classification = 'monoid';
  else classification = 'neither';

  const label = isGroup
    ? abelian
      ? cyclic
        ? `Abelian group · cyclic (order ${n})`
        : `Abelian group · not cyclic (order ${n})`
      : `Non-abelian group (order ${n})`
    : classification === 'monoid'
      ? 'Monoid — identity exists, but some elements lack inverses'
      : 'Neither a group nor a monoid';

  return {
    table, closure, associative, assocWitness, identity, identities, inverseMap, inversesAll,
    commutative, isGroup, abelian, cyclic, classification, label, orderFor, subgroups, n,
  };
}

const GUESS_OPTIONS: Array<{ value: 'group-abelian' | 'group-nonabelian' | 'monoid' | 'neither'; label: string }> = [
  { value: 'group-abelian', label: 'Abelian group' },
  { value: 'group-nonabelian', label: 'Non-abelian group' },
  { value: 'monoid', label: 'Monoid only' },
  { value: 'neither', label: 'Neither' },
];

export function GroupLab({ spec }: { spec: WidgetSpec }) {
  const initialPreset = GROUP_PRESETS.find((p) => p.id === spec.preset) ?? GROUP_PRESETS[0];
  const [presetId, setPresetId] = useState(initialPreset.id);
  const [rowIndex, setRowIndex] = useState(0);
  const [colIndex, setColIndex] = useState(1 % initialPreset.elements.length);
  const [guess, setGuess] = useState<string>('');
  const [revealed, setRevealed] = useState(false);

  const preset = GROUP_PRESETS.find((p) => p.id === presetId) ?? GROUP_PRESETS[0];
  const info = useMemo(() => analyze(preset), [preset]);
  const focusElement = preset.elements[rowIndex] ?? preset.elements[0];
  const focusInfo = info.orderFor(focusElement);
  const product = preset.op(preset.elements[rowIndex], preset.elements[colIndex]);
  const divisors = Array.from({ length: info.n }, (_, i) => i + 1).filter((value) => info.n % value === 0);

  const applyPreset = (id: string) => {
    const next = GROUP_PRESETS.find((p) => p.id === id) ?? GROUP_PRESETS[0];
    setPresetId(next.id);
    setRowIndex(0);
    setColIndex(1 % next.elements.length);
    setGuess('');
    setRevealed(false);
  };

  const reset = () => applyPreset(initialPreset.id);

  const checkGuess = () => {
    if (!guess) return;
    setRevealed(true);
  };

  const correct = guess === info.classification;

  return (
    <WidgetShell
      tag="monoids & groups"
      title="Test closure, associativity, identity and inverses"
      subtitle="The table is the whole operation: row a composed with column b gives the cell. Every property below is checked exhaustively from that table."
      onReset={reset}
    >
      <div className="lw-chip-row">
        {GROUP_PRESETS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={cx('lw-chip', presetId === item.id && 'active')}
            onClick={() => applyPreset(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="lw-group-head">
        <div>
          <span className="lw-mini-label">Operation</span>
          <strong>{preset.name}</strong>
          <p>{preset.description}</p>
        </div>
      </div>

      <div className="lw-group-layout">
        <div className="lw-group-table-wrap">
          <div className="lw-scroll">
            <table className="lw-table lw-group-table">
              <thead>
                <tr>
                  <th className="lw-group-corner">∘</th>
                  {preset.elements.map((label, index) => (
                    <th key={label}>
                      <button
                        type="button"
                        className={cx('lw-group-head-btn', colIndex === index && 'active')}
                        onClick={() => setColIndex(index)}
                        aria-label={`Choose b = ${label}`}
                        aria-pressed={colIndex === index}
                      >
                        {label}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preset.elements.map((rowLabel, r) => (
                  <tr key={rowLabel} className={cx(rowIndex === r && 'row-active')}>
                    <th>
                      <button
                        type="button"
                        className={cx('lw-group-head-btn', rowIndex === r && 'active')}
                        onClick={() => setRowIndex(r)}
                        aria-label={`Choose a = ${rowLabel}`}
                        aria-pressed={rowIndex === r}
                      >
                        {rowLabel}
                      </button>
                    </th>
                    {info.table[r].map((value, c) => (
                      <td
                        key={c}
                        className={cx(
                          'lw-group-cell',
                          colIndex === c && 'col-active',
                          rowIndex === r && colIndex === c && 'active',
                          info.identity !== null && value === info.identity && 'is-identity',
                        )}
                      >
                        {value}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <StatusLine tone="info">
            Selected: a = <strong>{preset.elements[rowIndex]}</strong>, b = <strong>{preset.elements[colIndex]}</strong> → a ∘ b = <strong>{product}</strong>. Click row headers to pick a and column headers to pick b; the gold cell is their product.
          </StatusLine>
        </div>

        <div className="lw-group-side">
          <div className="lw-prop-list">
            {[
              ['Closure', info.closure, info.closure ? 'Every product lands back in the set.' : 'Some product leaves the set.'],
              ['Associative', info.associative, info.associative ? '(a∘b)∘c = a∘(b∘c) for all triples.' : `Fails for ${info.assocWitness}.`],
              ['Identity', info.identity !== null, info.identity !== null ? `e = ${info.identity} leaves every element unchanged.` : 'No element fixes everything.'],
              ['Inverses', info.inversesAll, info.inversesAll ? 'Every element has a two-sided inverse.' : `Missing/partial: ${preset.elements.filter((e) => info.inverseMap[e] === null).join(', ')} have no inverse.`],
              ['Commutative', info.commutative, info.commutative ? 'a∘b = b∘a always.' : 'Not all pairs commute.'],
            ].map(([name, ok, detail]) => (
              <div key={String(name)} className={cx('lw-prop', ok ? 'ok' : 'fail')}>
                <span className="lw-prop-icon">{ok ? '✓' : '✗'}</span>
                <div>
                  <b>{name}</b>
                  <small>{detail}</small>
                </div>
              </div>
            ))}
          </div>

          <div className="lw-formula-card">
            <span className="lw-formula-kicker">Element {focusElement}</span>
            <b>
              inverse: {focusInfo.inverse ?? 'none'} · order: {focusInfo.order ?? '— (never cycles back to identity)'}
            </b>
            <small>
              {focusInfo.order !== null
                ? `Order is the smallest k ≥ 1 with (${focusElement})ᵏ = e. Powers repeat: ${focusInfo.cyclic?.join(' → ') ?? ''} → e.`
                : `Repeated powers of ${focusElement} never reach the identity, so it has no finite order — a quick witness against being a group.`}
            </small>
            <small>Cyclic subgroup generated by {focusElement}: {'{'}{(focusInfo.cyclic ?? [focusElement]).join(', ')}{'}'}</small>
          </div>
        </div>
      </div>

      <div className="lw-group-verdict">
        <div className="lw-guess-row">
          <span className="lw-mini-label">Classify first, then check</span>
          <div className="lw-guess-options" role="group" aria-label="Classification quiz">
            {GUESS_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={cx('lw-mini-pick', guess === option.value && 'active')}
                aria-pressed={guess === option.value}
                onClick={() => { setGuess(option.value); setRevealed(false); }}
              >
                {option.label}
              </button>
            ))}
          </div>
          <div className="lw-action-row">
            <button type="button" className="lw-btn lw-btn-primary" onClick={checkGuess} disabled={!guess}>
              <Check size={13} /> Check classification
            </button>
            <button type="button" className="lw-btn" onClick={() => setRevealed((value) => !value)}>
              <Eye size={13} /> {revealed ? 'Hide answer' : 'Reveal'}
            </button>
          </div>
        </div>

        {revealed && (
          <div className="lw-pop">
            <StatusLine tone={guess ? (correct ? 'good' : 'bad') : 'info'}>
              {guess ? (correct ? 'Correct. ' : 'Not quite. ') : ''}
              This operation is: <strong>{info.label}</strong>.{' '}
              {info.classification === 'monoid'
                ? `Closure, associativity and identity hold, so it is a monoid; inverses fail for ${preset.elements.filter((e) => info.inverseMap[e] === null).join(', ')}, so it is not a group.`
                : info.isGroup
                  ? `All four group axioms hold. ${info.commutative ? 'It is abelian' : 'It is not abelian — find a pair with a∘b ≠ b∘a in the table'}. ${info.cyclic ? 'Some element has order equal to the group size, so it is cyclic.' : 'No element has order equal to the full group size, so it is not cyclic.'}`
                  : 'At least one group axiom fails; inspect the red flags above.'}
            </StatusLine>
          </div>
        )}

        <div className="lw-subgroup-block">
          <span className="lw-mini-label">Subgroups & Lagrange</span>
          {info.isGroup ? (
            <>
              <div className="lw-subgroup-chips">
                {info.subgroups.map((members) => (
                  <span key={members.join(',')} className="lw-group-chip">{'{'}{members.join(', ')}{'}'}</span>
                ))}
              </div>
              <small className="lw-muted-line">
                {info.subgroups.length} subgroup{info.subgroups.length === 1 ? '' : 's'} found (each closed under ∘ and inverses and containing e). Their sizes {Array.from(new Set(info.subgroups.map((group) => group.length))).sort((a, b) => a - b).join(', ')} all divide |G| = {info.n}; divisors of {info.n} are {divisors.join(', ')}. Lagrange tells you what sizes are possible, not that a subgroup of each size exists.
              </small>
            </>
          ) : (
            <small className="lw-muted-line">Subgroups are defined only inside a group. Since this structure fails to be a group, only the subgroup {'{e}'} would be relevant as a submonoid study. Fix inverses to restore a group.</small>
          )}
        </div>
      </div>

      <div className="lw-action-row">
        <button type="button" className="lw-btn lw-btn-ghost" onClick={() => { setRowIndex(0); setColIndex(1 % info.n); }}>
          <RotateCcw size={13} /> Reset selected pair
        </button>
        <Pill tone={info.isGroup ? 'good' : 'warm'}>{info.label}</Pill>
      </div>
    </WidgetShell>
  );
}
