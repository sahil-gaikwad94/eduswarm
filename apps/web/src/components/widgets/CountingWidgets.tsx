import { useMemo, useState } from 'react';
import { Check, Eye, Minus, Plus, RotateCcw } from 'lucide-react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Pill, Seg, StatusLine, WidgetShell, comb, fact, useUniqueId } from './shared';

/* ================================================================== counting lab */

const LETTERS = 'ABCDEFGH'.split('');

function perm(n: number, r: number): number {
  if (r > n) return 0;
  let out = 1;
  for (let i = 0; i < r; i += 1) out *= n - i;
  return out;
}

function countOutcomes(n: number, r: number, ordered: boolean, repeat: boolean): number {
  if (ordered) return repeat ? Math.pow(n, r) : perm(n, r);
  return repeat ? comb(n + r - 1, r) : comb(n, r);
}

function generatedOutcomes(n: number, r: number, ordered: boolean, repeat: boolean, limit = 24): string[] {
  const out: string[] = [];
  const push = (seq: number[]) => {
    if (out.length < limit) out.push(seq.map((index) => LETTERS[index]).join(''));
  };
  if (ordered) {
    if (repeat) {
      const walk = (seq: number[]) => {
        if (out.length >= limit) return;
        if (seq.length === r) { push(seq); return; }
        for (let i = 0; i < n; i += 1) walk([...seq, i]);
      };
      walk([]);
    } else {
      const used = new Set<number>();
      const walk = (seq: number[]) => {
        if (out.length >= limit) return;
        if (seq.length === r) { push(seq); return; }
        for (let i = 0; i < n; i += 1) {
          if (used.has(i)) continue;
          used.add(i);
          walk([...seq, i]);
          used.delete(i);
        }
      };
      walk([]);
    }
  } else if (repeat) {
    const walk = (seq: number[], start: number) => {
      if (out.length >= limit) return;
      if (seq.length === r) { push(seq); return; }
      for (let i = start; i < n; i += 1) walk([...seq, i], i);
    };
    walk([], 0);
  } else {
    const walk = (seq: number[], start: number) => {
      if (out.length >= limit) return;
      if (seq.length === r) { push(seq); return; }
      for (let i = start; i < n; i += 1) walk([...seq, i], i + 1);
    };
    walk([], 0);
  }
  return out;
}

const COUNTING_PRESETS = [
  { label: 'PIN · order + repeat', ordered: true, repeat: true, n: 5, r: 4 },
  { label: 'Podium · order only', ordered: true, repeat: false, n: 5, r: 3 },
  { label: 'Committee · neither', ordered: false, repeat: false, n: 7, r: 3 },
  { label: 'Fruit basket · repeat only', ordered: false, repeat: true, n: 4, r: 3 },
];

function countingFormula(n: number, r: number, ordered: boolean, repeat: boolean, total: number) {
  if (ordered && !repeat) {
    if (r > n) return { big: `P(${n}, ${r}) = 0`, detail: 'Without repetition, r picks cannot exceed the n kinds — a slot runs out of symbols.' };
    const factors = Array.from({ length: r }, (_, i) => n - i);
    return {
      big: `P(${n}, ${r}) = ${n}!/(${n}−${r})! = ${total}`,
      detail: `Slot-by-slot: ${factors.join(' × ')} = ${total}. Each slot removes its symbol from later slots.`,
    };
  }
  if (ordered && repeat) {
    return {
      big: `${n}^${r} = ${total}`,
      detail: `Each of the ${r} slots independently picks any of ${n} symbols: ${Array.from({ length: r }, () => n).join(' × ')} = ${total}.`,
    };
  }
  if (!ordered && !repeat) {
    if (r > n) return { big: `C(${n}, ${r}) = 0`, detail: 'Choosing r distinct objects from n is impossible when r exceeds n.' };
    return {
      big: `C(${n}, ${r}) = P(${n}, ${r}) / ${r}! = ${total}`,
      detail: `Start with ${perm(n, r)} ordered picks, then divide by ${r}! = ${fact(r)} orderings of the same chosen set. Each unordered set is counted ${r}! times.`,
    };
  }
  return {
    big: `C(${n}+${r}−1, ${r}) = C(${n + r - 1}, ${r}) = ${total}`,
    detail: `Encode a multiset of ${r} items from ${n} kinds as ${r} stars and ${n}−1 bars: line up ${r} + ${n}−1 = ${n + r - 1} symbols and choose which ${r} are stars.`,
  };
}

export function CountingLab({ spec }: { spec: WidgetSpec }) {
  const initial = {
    n: typeof spec.n === 'number' && spec.n >= 3 && spec.n <= 8 ? spec.n : 5,
    r: typeof spec.r === 'number' && spec.r >= 1 && spec.r <= 4 ? spec.r : 3,
    ordered: spec.ordered !== false,
    repeat: Boolean(spec.repeat),
  };
  const [n, setN] = useState(initial.n);
  const [r, setR] = useState(initial.r);
  const [ordered, setOrdered] = useState(initial.ordered);
  const [repeat, setRepeat] = useState(initial.repeat);
  const [guess, setGuess] = useState('');
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const total = countOutcomes(n, r, ordered, repeat);
  const outcomes = useMemo(() => generatedOutcomes(n, r, ordered, repeat), [n, r, ordered, repeat]);
  const formula = countingFormula(n, r, ordered, repeat, total);
  const showsTruth = revealed || Boolean(result?.ok);

  const resetFeedback = () => {
    setGuess('');
    setResult(null);
    setRevealed(false);
    setSelected(null);
  };

  const change = (updates: Partial<{ n: number; r: number; ordered: boolean; repeat: boolean }>) => {
    if (updates.n !== undefined) setN(updates.n);
    if (updates.r !== undefined) setR(updates.r);
    if (updates.ordered !== undefined) setOrdered(updates.ordered);
    if (updates.repeat !== undefined) setRepeat(updates.repeat);
    resetFeedback();
  };

  const reset = () => {
    setN(initial.n);
    setR(initial.r);
    setOrdered(initial.ordered);
    setRepeat(initial.repeat);
    resetFeedback();
  };

  const checkGuess = () => {
    const value = Number(guess.trim());
    if (!guess.trim() || !Number.isInteger(value) || value < 0) {
      setResult({ ok: false, text: 'Enter a whole number first.' });
      return;
    }
    if (value === total) {
      setResult({ ok: true, text: `Correct — ${total} outcomes. ${formula.detail}` });
      setRevealed(true);
    } else {
      setResult({
        ok: false,
        text: `Not ${value}. ${total > outcomes.length ? 'The full list is long — reason from the choices per slot (or reveal the formula).' : `Look at the ${total} generated outcomes below: what got counted or left out?`}`,
      });
    }
  };

  const nOptions = [3, 4, 5, 6, 7, 8];
  const rOptions = [1, 2, 3, 4];

  return (
    <WidgetShell
      tag="counting"
      title="Count the outcomes, then see the formula"
      subtitle="Choose what makes two outcomes the same (order? repetition?), guess the total, and check the live list of outcomes the formula is counting."
      onReset={reset}
    >
      <div className="lw-chip-row">
        {COUNTING_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className={cx('lw-chip', ordered === preset.ordered && repeat === preset.repeat && n === preset.n && r === preset.r && 'active')}
            onClick={() => change({ ordered: preset.ordered, repeat: preset.repeat, n: preset.n, r: preset.r })}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="lw-control-row">
        <label className="lw-field">
          <span className="lw-mini-label">Kinds available · n = {n}</span>
          <Seg
            label="Kinds available"
            value={String(n)}
            onChange={(value) => change({ n: Number(value) })}
            options={nOptions.filter((value) => value <= 8).map((value) => ({ value: String(value), label: String(value) }))}
          />
        </label>
        <label className="lw-field">
          <span className="lw-mini-label">Picks or slots · r = {r}</span>
          <Seg
            label="Picks or slots"
            value={String(r)}
            onChange={(value) => change({ r: Number(value) })}
            options={rOptions.map((value) => ({ value: String(value), label: String(value) }))}
          />
        </label>
      </div>

      <div className="lw-switch-row">
        <button type="button" role="switch" aria-checked={ordered} className={cx('lw-switch', ordered && 'on')} onClick={() => change({ ordered: !ordered })}>
          <span>Order matters</span><b>{ordered ? 'arrangements' : 'selections'}</b><i aria-hidden />
        </button>
        <button type="button" role="switch" aria-checked={repeat} className={cx('lw-switch', repeat && 'on')} onClick={() => change({ repeat: !repeat })}>
          <span>Repetition allowed</span><b>{repeat ? 'reuse ok' : 'all distinct'}</b><i aria-hidden />
        </button>
      </div>

      <div className="lw-outcomes-head">
        <span className="lw-mini-label">Outcomes being counted {total > outcomes.length ? `· first ${outcomes.length} of ${showsTruth ? total : '?'}` : showsTruth ? `· all ${total}` : ''}</span>
        <span className="lw-mono-hint">{ordered ? 'order matters' : 'sort for canonical form'} · {repeat ? 'reuse allowed' : 'no repeats'}</span>
      </div>
      <div className="lw-outcomes" role="listbox" aria-label="Generated outcomes">
        {outcomes.map((item) => (
          <button
            key={item}
            type="button"
            role="option"
            aria-selected={selected === item}
            className={cx('lw-outcome', selected === item && 'selected')}
            onClick={() => setSelected(selected === item ? null : item)}
          >
            {item}
          </button>
        ))}
        {total > outcomes.length && <span className="lw-outcome lw-outcome-more">+ {showsTruth ? total - outcomes.length : '…'} more</span>}
        {!outcomes.length && <span className="lw-muted-line">No valid outcome — every arrangement would need a repeated symbol.</span>}
      </div>

      <div className="lw-quiz">
        <label className="lw-field lw-quiz-field">
          <span className="lw-mini-label">Your count</span>
          <input
            className="lw-input"
            type="number"
            min={0}
            inputMode="numeric"
            placeholder="?"
            value={guess}
            onChange={(event) => { setGuess(event.target.value); setResult(null); }}
            onKeyDown={(event) => { if (event.key === 'Enter') checkGuess(); }}
            aria-label="Guess the number of outcomes"
          />
        </label>
        <button type="button" className="lw-btn lw-btn-primary" onClick={checkGuess}><Check size={13} /> Check guess</button>
        <button type="button" className="lw-btn" onClick={() => setRevealed(true)}><Eye size={13} /> Reveal formula</button>
      </div>

      {result && <StatusLine tone={result.ok ? 'good' : 'bad'}>{result.text}</StatusLine>}

      {showsTruth ? (
        <div className="lw-formula lw-pop">
          <span className="lw-formula-kicker">Count for n = {n}, r = {r}</span>
          <strong>{formula.big}</strong>
          <p>{formula.detail}</p>
        </div>
      ) : (
        <StatusLine tone="neutral">
          {selected
            ? `You picked ${selected}. ${ordered ? 'Order is part of the identity here: AB and BA are different outcomes.' : 'Order is ignored here: outcomes are stored in sorted canonical order.'} ${repeat ? 'Symbols may repeat.' : 'Each symbol may appear at most once.'}`
            : 'Make your best guess before revealing. Switching any switch resets the challenge.'}
        </StatusLine>
      )}
    </WidgetShell>
  );
}

/* ============================================================== stars, bars, pigeonhole */

function compositions(total: number, parts: number, min: number): number[][] {
  if (parts === 1) return total >= min ? [[total]] : [];
  const out: number[][] = [];
  const max = total - min * (parts - 1);
  for (let first = min; first <= max; first += 1) {
    for (const rest of compositions(total - first, parts - 1, min)) out.push([first, ...rest]);
  }
  return out;
}

export function StarsBarsLab({ spec }: { spec: WidgetSpec }) {
  const [mode, setMode] = useState<'distribute' | 'pigeonhole'>(spec.variant === 'pigeonhole' ? 'pigeonhole' : 'distribute');

  // stars & bars
  const [boxes, setBoxes] = useState(3);
  const [stars, setStars] = useState(5);
  const [positive, setPositive] = useState(false);
  const [counts, setCounts] = useState<number[]>(() => [5, 0, 0]);
  const [barMessage, setBarMessage] = useState<string>('');

  const minEach = positive ? 1 : 0;
  const ways = positive ? (stars >= boxes ? comb(stars - 1, boxes - 1) : 0) : comb(stars + boxes - 1, boxes - 1);
  const placed = counts.reduce((sum, value) => sum + value, 0);
  const remaining = stars - placed;

  const canonical = (nextBoxes: number, nextStars: number, nextPositive: boolean) => {
    let next = Array.from({ length: nextBoxes }, () => (nextPositive ? 1 : 0));
    if (nextPositive && nextStars < nextBoxes) return next;
    if (nextStars >= 0) next[0] += nextStars - (nextPositive ? nextBoxes : 0);
    return next;
  };

  const applyDistribute = (nextBoxes: number, nextStars: number, nextPositive: boolean) => {
    const b = Math.max(2, Math.min(5, nextBoxes));
    let s = Math.max(2, Math.min(8, nextStars));
    if (nextPositive && s < b) s = b;
    setBoxes(b);
    setStars(s);
    setPositive(nextPositive);
    setCounts(canonical(b, s, nextPositive));
    setBarMessage('');
  };

  const addStar = (box: number) => {
    if (remaining <= 0) {
      setBarMessage(`All ${stars} stars are already placed. Remove one from a box first, or increase k.`);
      return;
    }
    setCounts((current) => current.map((value, index) => (index === box ? value + 1 : value)));
    setBarMessage('');
  };

  const removeStar = (box: number) => {
    if (counts[box] <= minEach) {
      setBarMessage(positive ? 'Positive boxes need at least 1 star each.' : 'A box may be empty — it already has 0 stars.');
      return;
    }
    setCounts((current) => current.map((value, index) => (index === box ? value - 1 : value)));
    setBarMessage('');
  };

  const allDistributions = useMemo(() => (ways <= 24 && ways > 0 ? compositions(stars, boxes, minEach) : []), [ways, stars, boxes, minEach]);
  const encoding = counts.map((value) => '★'.repeat(value)).join(' | ');

  // pigeonhole
  const [holes, setHoles] = useState(4);
  const [target, setTarget] = useState(3);
  const [pigeon, setPigeon] = useState<number[]>(() => [0, 0, 0, 0]);
  const worst = holes * (target - 1);
  const threshold = worst + 1;
  const pigeonsTotal = pigeon.reduce((sum, value) => sum + value, 0);
  const forced = pigeon.some((value) => value >= target);

  const resetPigeon = (nextHoles = holes, nextTarget = target) => {
    const h = Math.max(2, Math.min(6, nextHoles));
    const t = Math.max(2, Math.min(4, nextTarget));
    setHoles(h);
    setTarget(t);
    setPigeon(Array.from({ length: h }, () => 0));
  };

  const addPigeon = () => {
    setPigeon((current) => {
      const minimum = Math.min(...current);
      const index = current.indexOf(minimum);
      return current.map((value, i) => (i === index ? value + 1 : value));
    });
  };

  const jumpWorst = () => {
    setPigeon(Array.from({ length: holes }, () => target - 1));
  };

  const reset = () => {
    setMode('distribute');
    applyDistribute(3, 5, false);
    resetPigeon(4, 3);
  };

  return (
    <WidgetShell
      tag="stars & bars · pigeonhole"
      title={mode === 'distribute' ? 'Place the stars, count the splits' : 'How many pigeons force a full box?'}
      subtitle={mode === 'distribute'
        ? 'Identical stars into distinct boxes. Move stars between boxes, then read the stars-and-bars encoding and the count.'
        : 'Fill boxes adversarially to avoid t pigeons in one box for as long as possible, then add one more.'}
      onReset={reset}
    >
      <Seg
        label="Counting lab mode"
        value={mode}
        onChange={(value) => setMode(value)}
        options={[
          { value: 'distribute', label: 'Stars & bars' },
          { value: 'pigeonhole', label: 'Pigeonhole' },
        ]}
      />

      {mode === 'distribute' ? (
        <>
          <div className="lw-control-row">
            <label className="lw-field">
              <span className="lw-mini-label">Boxes b = {boxes}</span>
              <Seg
                label="Number of boxes"
                value={String(boxes)}
                onChange={(value) => applyDistribute(Number(value), stars, positive)}
                options={[2, 3, 4, 5].map((value) => ({ value: String(value), label: String(value) }))}
              />
            </label>
            <label className="lw-field">
              <span className="lw-mini-label">Identical stars k = {stars}</span>
              <Seg
                label="Number of stars"
                value={String(stars)}
                onChange={(value) => applyDistribute(boxes, Number(value), positive)}
                options={[3, 4, 5, 6, 7, 8].map((value) => ({ value: String(value), label: String(value) }))}
              />
            </label>
            <div className="lw-field">
              <span className="lw-mini-label">Non-empty boxes?</span>
              <button
                type="button"
                role="switch"
                aria-checked={positive}
                className={cx('lw-switch', positive && 'on')}
                onClick={() => applyDistribute(boxes, stars, !positive)}
              >
                <span>Each box ≥ 1</span><b>{positive ? 'positive' : 'empty ok'}</b><i aria-hidden />
              </button>
            </div>
          </div>

          <div className="lw-boxes" style={{ gridTemplateColumns: `repeat(${boxes}, minmax(64px, 1fr))` }}>
            {counts.map((value, index) => (
              <div key={index} className={cx('lw-box', value === 0 && 'empty')}>
                <span className="lw-box-label">box {index + 1}</span>
                <div className="lw-stars" aria-label={`${value} stars in box ${index + 1}`}>
                  {Array.from({ length: value }, (_, i) => <span key={i} className="lw-star" aria-hidden>★</span>)}
                  {value === 0 && <span className="lw-empty-note">empty</span>}
                </div>
                <div className="lw-box-actions">
                  <button type="button" className="lw-mini-btn" onClick={() => removeStar(index)} aria-label={`Remove a star from box ${index + 1}`} disabled={value <= minEach}><Minus size={12} /></button>
                  <b>{value}</b>
                  <button type="button" className="lw-mini-btn" onClick={() => addStar(index)} aria-label={`Add a star to box ${index + 1}`} disabled={remaining <= 0}><Plus size={12} /></button>
                </div>
              </div>
            ))}
          </div>

          <div className="lw-encoding">
            <span className="lw-mini-label">Stars and bars</span>
            <code>{encoding || '(no stars yet)'}</code>
            <small>{boxes - 1} bars split the line into {boxes} boxes; stars left of a bar are in that box.</small>
          </div>
          <StatusLine tone={remaining === 0 ? 'good' : 'info'}>
            {remaining > 0
              ? `${remaining} of ${stars} stars still unplaced. Click + inside a box to place one.`
              : `${stars} stars placed across ${boxes} boxes. Every placement is one solution of x₁ + x₂ + ⋯ + x_${boxes} = ${stars}${positive ? ', each xᵢ ≥ 1' : ', each xᵢ ≥ 0'}.`}
          </StatusLine>
          {barMessage && <StatusLine tone="neutral">{barMessage}</StatusLine>}

          <div className="lw-formula">
            <span className="lw-formula-kicker">{positive ? 'Positive solutions' : 'Non-negative solutions'}</span>
            <strong>
              {positive
                ? stars >= boxes
                  ? `C(k − 1, b − 1) = C(${stars - 1}, ${boxes - 1}) = ${ways}`
                  : `0 — k = ${stars} < b = ${boxes}, so some box must stay empty`
                : `C(k + b − 1, b − 1) = C(${stars + boxes - 1}, ${boxes - 1}) = ${ways}`}
            </strong>
            <p>
              {positive
                ? `Each positive solution has at least 1 star per box. Subtract 1 star from each box to reduce to ${Math.max(0, stars - boxes)} remaining stars in ${boxes} boxes: C(${Math.max(0, stars - boxes)} + ${boxes} − 1, ${boxes} − 1).`
                : `Read every arrangement of ${stars} stars and ${boxes}−1 bars as a split: count how many of the ${stars + boxes - 1} line positions are stars.`}
            </p>
          </div>

          {allDistributions.length > 0 && (
            <div className="lw-gallery-block">
              <span className="lw-mini-label">All {ways} solutions · click one to load it</span>
              <div className="lw-composition-grid">
                {allDistributions.map((entry) => {
                  const active = entry.every((value, index) => value === counts[index]);
                  return (
                    <button
                      key={entry.join('-')}
                      type="button"
                      className={cx('lw-composition', active && 'active')}
                      onClick={() => { setCounts(entry); setBarMessage(''); }}
                    >
                      ({entry.join(', ')})
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="lw-control-row">
            <label className="lw-field">
              <span className="lw-mini-label">Boxes b = {holes}</span>
              <Seg
                label="Number of boxes"
                value={String(holes)}
                onChange={(value) => resetPigeon(Number(value), target)}
                options={[2, 3, 4, 5, 6].map((value) => ({ value: String(value), label: String(value) }))}
              />
            </label>
            <label className="lw-field">
              <span className="lw-mini-label">Target per box t = {target}</span>
              <Seg
                label="Target pigeons per box"
                value={String(target)}
                onChange={(value) => resetPigeon(holes, Number(value))}
                options={[2, 3, 4].map((value) => ({ value: String(value), label: String(value) }))}
              />
            </label>
          </div>

          <div className="lw-holes">
            {pigeon.map((value, index) => (
              <div key={index} className={cx('lw-hole', value >= target && 'forced', value === target - 1 && 'brim')}>
                <span className="lw-box-label">box {index + 1}</span>
                <div className="lw-pigeon-dots" aria-label={`${value} pigeons in box ${index + 1}`}>
                  {Array.from({ length: value }, (_, i) => <span key={i} className="lw-dot-pigeon" aria-hidden />)}
                  {value === 0 && <span className="lw-empty-note">0</span>}
                </div>
                <b className="lw-hole-count">{value}{value >= target ? ' · reached t' : ''}</b>
              </div>
            ))}
          </div>

          <div className="lw-action-row">
            <button type="button" className="lw-btn lw-btn-primary" onClick={addPigeon}><Plus size={13} /> Add 1 pigeon (adversarial)</button>
            <button type="button" className="lw-btn" onClick={jumpWorst}>Jump to worst case</button>
            <button type="button" className="lw-btn lw-btn-ghost" onClick={() => setPigeon(Array.from({ length: holes }, () => 0))}><RotateCcw size={13} /> Clear</button>
          </div>

          <StatusLine tone={forced ? 'good' : 'info'}>
            {forced
              ? `Forced! With ${pigeonsTotal} pigeon${pigeonsTotal === 1 ? '' : 's'}, some box now holds at least ${target}. The pigeonhole principle guarantees it at N = (t − 1)b + 1 = ${threshold}.`
              : `Adversary is spreading pigeons evenly: ${pigeonsTotal} placed, every box has at most ${Math.max(0, ...pigeon)} < ${target}. ${pigeonsTotal >= worst ? 'Every box sits at t − 1 — the next pigeon has nowhere safe to land.' : `Up to ${worst} pigeons fit without reaching t.`}`}
          </StatusLine>

          <div className="lw-formula">
            <span className="lw-formula-kicker">Guarantee threshold</span>
            <strong>N = (t − 1)b + 1 = {target - 1}·{holes} + 1 = {threshold}</strong>
            <p>
              Worst case without forcing: put t − 1 = {target - 1} pigeons in each of the {holes} boxes → {worst} pigeons with no box reaching {target}.
              One more must land somewhere, pushing that box to {target}. So {worst} is never enough and {threshold} always is.
            </p>
          </div>
        </>
      )}
    </WidgetShell>
  );
}

/* ============================================================== partitions, Stirling, Bell & derangements */

function stirlingTable(maxN: number): number[][] {
  const table = Array.from({ length: maxN + 1 }, () => Array.from({ length: maxN + 1 }, () => 0));
  table[0][0] = 1;
  for (let n = 1; n <= maxN; n += 1) {
    for (let k = 1; k <= n; k += 1) {
      table[n][k] = k * table[n - 1][k] + table[n - 1][k - 1];
    }
  }
  return table;
}

const STIRLING = stirlingTable(8);

function formatRgs(code: string): string {
  const groups = new Map<string, number[]>();
  code.split('').forEach((block, index) => {
    const list = groups.get(block) ?? [];
    list.push(index + 1);
    groups.set(block, list);
  });
  return Array.from(groups.values()).map((members) => `{${members.join(', ')}}`).join(' ');
}

function rgsPartitions(n: number, k: number): string[] {
  const out: string[] = [];
  const walk = (arr: number[], maxUsed: number) => {
    if (arr.length === n) {
      if (maxUsed + 1 === k) out.push(arr.join(''));
      return;
    }
    for (let next = 0; next <= Math.min(maxUsed + 1, k - 1); next += 1) {
      walk([...arr, next], Math.max(maxUsed, next));
    }
  };
  if (n > 0 && k > 0) walk([0], 0);
  return out;
}

function canonicalRgs(assignment: number[]): string {
  const map = new Map<number, number>();
  let next = 0;
  return assignment.map((block) => {
    if (!map.has(block)) { map.set(block, next); next += 1; }
    return map.get(block);
  }).join('');
}

function derangementCount(n: number): number {
  let sum = 0;
  for (let k = 0; k <= n; k += 1) sum += (k % 2 ? -1 : 1) * (fact(n) / fact(k));
  return Math.round(sum);
}

function permutationsOf(n: number): number[][] {
  const out: number[][] = [];
  const used = new Set<number>();
  const walk = (arr: number[]) => {
    if (arr.length === n) { out.push([...arr]); return; }
    for (let value = 1; value <= n; value += 1) {
      if (used.has(value)) continue;
      used.add(value);
      arr.push(value);
      walk(arr);
      arr.pop();
      used.delete(value);
    }
  };
  walk([]);
  return out;
}

export function PartitionLab({ spec }: { spec: WidgetSpec }) {
  const [tab, setTab] = useState<'stirling' | 'derange'>(spec.variant === 'derange' ? 'derange' : 'stirling');

  // partitions tab
  const [n, setN] = useState(4);
  const [k, setK] = useState(2);
  const [assignment, setAssignment] = useState<number[]>([0, 0, 0, 0]);
  const [discovered, setDiscovered] = useState<string[]>([]);
  const [partitionNote, setPartitionNote] = useState('Assign each element to one of the k blocks. Use exactly k nonempty blocks to bank a partition.');
  const [justFound, setJustFound] = useState<string | null>(null);

  const targetCount = STIRLING[n][k];
  const bell = STIRLING[n].slice(0, n + 1).reduce((sum, value) => sum + value, 0);
  const usedBlocks = new Set(assignment.slice(0, n)).size;

  const resetPartition = (nextN = n, nextK = k) => {
    const safeN = Math.max(3, Math.min(5, nextN));
    const safeK = Math.max(1, Math.min(safeN, nextK));
    setN(safeN);
    setK(safeK);
    setAssignment(Array.from({ length: safeN }, () => 0));
    setDiscovered([]);
    setJustFound(null);
    setPartitionNote(`Assign every element 1–${safeN} to one of ${safeK} block${safeK === 1 ? '' : 's'}. Find all ${STIRLING[safeN][safeK]} partitions into exactly ${safeK} block${safeK === 1 ? '' : 's'}.`);
  };

  const setBlock = (element: number, block: number) => {
    const next = assignment.slice(0, n).map((value, index) => (index === element ? block : value));
    setAssignment(next);
    setJustFound(null);
    const nonEmpty = new Set(next).size;
    const code = canonicalRgs(next);
    if (nonEmpty === k) {
      if (!discovered.includes(code)) {
        setDiscovered([...discovered, code]);
        setPartitionNote(`New partition banked: ${formatRgs(code)}. Blocks are unlabelled, so swapping block names does not create a new partition.`);
        setJustFound(code);
      } else {
        setPartitionNote(`${formatRgs(code)} is already in your collection. Renaming blocks gives the same partition — try moving a different element.`);
      }
    } else {
      setPartitionNote(nonEmpty < k
        ? `That uses ${nonEmpty} non-empty block${nonEmpty === 1 ? '' : 's'}; you need exactly ${k}.`
        : `That uses ${nonEmpty} non-empty blocks; merge two to reach exactly ${k}.`);
    }
  };

  const revealAllPartitions = () => {
    const all = rgsPartitions(n, k);
    setDiscovered(all);
    setPartitionNote(`All ${all.length} partitions into ${k} block${k === 1 ? '' : 's'} shown below. Notice blocks are unlabelled.`);
  };

  const groups = useMemo(() => {
    const map = new Map<number, number[]>();
    assignment.slice(0, n).forEach((block, index) => {
      const list = map.get(block) ?? [];
      list.push(index + 1);
      map.set(block, list);
    });
    return Array.from(map.entries())
      .sort((a, b) => Math.min(...a[1]) - Math.min(...b[1]))
      .map(([, members]) => members);
  }, [assignment, n]);

  // derangement tab
  const [dn, setDn] = useState(4);
  const [perm, setPerm] = useState<number[]>(() => [1, 2, 3, 4]);
  const [picked, setPicked] = useState<number | null>(null);
  const [foundPerms, setFoundPerms] = useState<string[]>([]);
  const [derangeNote, setDerangeNote] = useState('Click slot 1, then slot 2 to swap their values. A derangement has no value stuck in its own position.');

  const dCount = derangementCount(dn);
  const fixedPoints = perm.map((value, index) => value === index + 1).map((fixed, index) => (fixed ? index + 1 : null)).filter(Boolean) as number[];

  const allDerangements = useMemo(() => permutationsOf(dn).filter((p) => p.every((value, index) => value !== index + 1)).map((p) => p.join(' ')), [dn]);

  const resetDerange = (nextN = dn) => {
    const safe = Math.max(3, Math.min(5, nextN));
    setDn(safe);
    setPerm(Array.from({ length: safe }, (_, i) => i + 1));
    setPicked(null);
    setFoundPerms([]);
    setDerangeNote(`Swap values until no slot i holds i. There are ${derangementCount(safe)} derangements of ${safe} symbols — try to discover them all.`);
  };

  const handleSlot = (index: number) => {
    if (picked === null) { setPicked(index); return; }
    if (picked === index) { setPicked(null); return; }
    const next = perm.slice();
    [next[picked], next[index]] = [next[index], next[picked]];
    setPerm(next);
    setPicked(null);
    const key = next.join(' ');
    const fixed = next.filter((value, i) => value === i + 1).length;
    if (fixed === 0) {
      if (!foundPerms.includes(key)) {
        setFoundPerms([...foundPerms, key]);
        setDerangeNote(`Derangement found: ${key}. No position holds its own number.`);
      } else {
        setDerangeNote(`${key} is a derangement you already banked. Keep swapping to find another.`);
      }
    } else {
      setDerangeNote(`${fixed} fixed point${fixed === 1 ? '' : 's'} (${next.map((value, i) => (value === i + 1 ? i + 1 : null)).filter(Boolean).join(', ')}) — swap to break them.`);
    }
  };

  const reset = () => {
    setTab(spec.variant === 'derange' ? 'derange' : 'stirling');
    resetPartition(4, 2);
    resetDerange(4);
  };

  return (
    <WidgetShell
      tag="Stirling · Bell · derangements"
      title={tab === 'stirling' ? 'Build every partition into k blocks' : 'Break every fixed point'}
      subtitle={tab === 'stirling'
        ? 'Partitions are blocks you can reorder without changing the partition. Find them all and watch S(n, k) count them.'
        : 'A permutation is a rearrangement. Swap slots until no element sits in its original place — build a derangement.'}
      onReset={reset}
    >
      <Seg
        label="Partition lab mode"
        value={tab}
        onChange={(value) => setTab(value)}
        options={[
          { value: 'stirling', label: 'Stirling & Bell' },
          { value: 'derange', label: 'Derangements' },
        ]}
      />

      {tab === 'stirling' ? (
        <>
          <div className="lw-control-row">
            <label className="lw-field">
              <span className="lw-mini-label">Elements n</span>
              <Seg
                label="Set size"
                value={String(n)}
                onChange={(value) => resetPartition(Number(value), Math.min(k, Number(value)))}
                options={[3, 4, 5].map((value) => ({ value: String(value), label: String(value) }))}
              />
            </label>
            <label className="lw-field">
              <span className="lw-mini-label">Blocks k</span>
              <Seg
                label="Number of blocks"
                value={String(k)}
                onChange={(value) => resetPartition(n, Number(value))}
                options={Array.from({ length: n }, (_, i) => i + 1).map((value) => ({ value: String(value), label: String(value) }))}
              />
            </label>
            <div className="lw-stat-inline">
              <Pill tone="neutral">S({n}, {k}) = {targetCount}</Pill>
              <Pill tone="warm">found {discovered.length} / {targetCount}</Pill>
            </div>
          </div>

          <div className="lw-partition-layout">
            <div className="lw-partition-builder">
              {Array.from({ length: n }, (_, element) => (
                <div key={element} className="lw-assign-row">
                  <span className="lw-assign-element">{element + 1}</span>
                  <div className="lw-assign-blocks" role="group" aria-label={`Block for element ${element + 1}`}>
                    {Array.from({ length: k }, (_, block) => (
                      <button
                        key={block}
                        type="button"
                        className={cx('lw-assign-btn', assignment[element] === block && 'active')}
                        aria-pressed={assignment[element] === block}
                        onClick={() => setBlock(element, block)}
                      >
                        {LETTERS[block]}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <div className="lw-groups-preview">
                <span className="lw-mini-label">Current blocks (unlabelled)</span>
                <div className="lw-group-list">
                  {groups.map((members, index) => (
                    <span key={index} className="lw-group-chip">{'{'}{members.join(', ')}{'}'}</span>
                  ))}
                </div>
              </div>
            </div>

            <div className="lw-partition-side">
              <StatusLine tone={usedBlocks === k && fixedPoints.length === 0 ? 'good' : 'info'}>{partitionNote}</StatusLine>
              <div className="lw-formula">
                <span className="lw-formula-kicker">Recurrence</span>
                <strong>S({n}, {k}) = {k}·S({n - 1}, {k}) + S({n - 1}, {k - 1}) = {k}·{STIRLING[n - 1]?.[k] ?? 0} + {STIRLING[n - 1]?.[k - 1] ?? 0} = {targetCount}</strong>
                <p>
                  Put element {n} last. Either it joins one of the {k} existing blocks ({k} ways × S({n - 1}, {k})), or it starts a block of its own (S({n - 1}, {k - 1})). Blocks stay unlabelled either way.
                </p>
              </div>
              <div className="lw-fact-line">
                <span>Bell number B{n} = {STIRLING[n].slice(0, n + 1).join(' + ')} = <b>{bell}</b> (all block counts)</span>
                <span>Label the {k} blocks: {k}! · S({n}, {k}) = <b>{fact(k) * targetCount}</b> onto functions from {n} elements to {k} labels</span>
              </div>
            </div>
          </div>

          <div className="lw-gallery-block">
            <div className="lw-gallery-head">
              <span className="lw-mini-label">Collected partitions ({discovered.length} / {targetCount})</span>
              {discovered.length < targetCount && (
                <button type="button" className="lw-btn lw-btn-ghost lw-btn-sm" onClick={revealAllPartitions}><Eye size={12} /> Reveal all</button>
              )}
            </div>
            <div className="lw-partition-gallery">
              {discovered.length === 0 && <span className="lw-muted-line">No partition collected yet. Assign all elements so exactly {k} block{k === 1 ? '' : 's'} are nonempty.</span>}
              {discovered.map((code) => (
                <span key={code} className={cx('lw-partition-chip', justFound === code && 'fresh')}>{formatRgs(code)}</span>
              ))}
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="lw-control-row">
            <label className="lw-field">
              <span className="lw-mini-label">Symbols n</span>
              <Seg
                label="Derangement size"
                value={String(dn)}
                onChange={(value) => resetDerange(Number(value))}
                options={[3, 4, 5].map((value) => ({ value: String(value), label: String(value) }))}
              />
            </label>
            <div className="lw-stat-inline">
              <Pill tone="neutral">D{dn} = {dCount}</Pill>
              <Pill tone="warm">found {foundPerms.length} / {dCount}</Pill>
            </div>
          </div>

          <div className="lw-derange-layout">
            <div className="lw-derange-stage">
              <span className="lw-mini-label">Positions 1–{dn} · click two slots to swap</span>
              <div className="lw-derange-slots">
                {perm.map((value, index) => {
                  const fixed = value === index + 1;
                  return (
                    <button
                      key={index}
                      type="button"
                      className={cx('lw-derange-slot', fixed && 'fixed', picked === index && 'picked')}
                      aria-label={`Position ${index + 1} holds value ${value}${fixed ? ', fixed point' : ''}`}
                      aria-pressed={picked === index}
                      onClick={() => handleSlot(index)}
                    >
                      <span className="lw-slot-pos">pos {index + 1}</span>
                      <b>{value}</b>
                      <span className="lw-slot-tag">{fixed ? 'fixed ✗' : 'moved ✓'}</span>
                    </button>
                  );
                })}
              </div>
              <div className="lw-action-row">
                <button type="button" className="lw-btn" onClick={() => { setPerm(Array.from({ length: dn }, (_, i) => i + 1)); setPicked(null); setDerangeNote('Back to the identity permutation — every position is a fixed point.'); }}><RotateCcw size={13} /> Identity</button>
                <button type="button" className="lw-btn" onClick={() => { resetDerange(dn); }}>Clear collection</button>
              </div>
              {fixedPoints.length === 0 && perm.length > 0 && (
                <div className="lw-success-banner lw-pop"><Check size={15} /> No fixed points — this is a derangement.</div>
              )}
            </div>

            <div className="lw-derange-side">
              <StatusLine tone={fixedPoints.length === 0 ? 'good' : 'info'}>{derangeNote}</StatusLine>
              <div className="lw-formula">
                <span className="lw-formula-kicker">Inclusion–exclusion for D{dn}</span>
                <strong>{dn}! − C({dn},1)·{dn - 1}! + C({dn},2)·{dn - 2}! − ⋯ + (−1)^{dn}·C({dn},{dn})·0! = {dCount}</strong>
                <p>
                  Start with all {dn}! = {fact(dn)} permutations. Subtract those fixing position 1, add back those fixing 1 and 2, and so on.
                  Around {Math.round(fact(dn) / Math.E)} expected — the exact count is D{dn} = round({dn}! / e).
                </p>
              </div>
            </div>
          </div>

          <div className="lw-gallery-block">
            <div className="lw-gallery-head">
              <span className="lw-mini-label">Derangements collected ({foundPerms.length} / {dCount})</span>
              {foundPerms.length < dCount && (
                <button type="button" className="lw-btn lw-btn-ghost lw-btn-sm" onClick={() => { setFoundPerms(allDerangements); setDerangeNote(`All ${allDerangements.length} derangements listed below.`); }}><Eye size={12} /> Reveal all</button>
              )}
            </div>
            <div className="lw-partition-gallery">
              {foundPerms.length === 0 && <span className="lw-muted-line">No derangement collected yet. Swap two or three slots to kill every fixed point.</span>}
              {foundPerms.map((key) => <span key={key} className="lw-partition-chip lw-perm-chip">{key}</span>)}
            </div>
          </div>
        </>
      )}
    </WidgetShell>
  );
}

/* ============================================================== Catalan lattice paths */

function allValidPaths(n: number): string[] {
  const out: string[] = [];
  const walk = (rights: number, ups: number, path: string) => {
    if (rights === n && ups === n) { out.push(path); return; }
    if (rights < n) walk(rights + 1, ups, `${path}R`);
    if (ups < rights) walk(rights, ups + 1, `${path}U`);
  };
  walk(0, 0, '');
  return out;
}

function MiniPath({ path, n, dim = false }: { path: string; n: number; dim?: boolean }) {
  const pad = 5;
  const size = 54;
  const step = (size - pad * 2) / n;
  let x = 0;
  let y = 0;
  let d = `M ${pad},${size - pad}`;
  for (const move of path) {
    if (move === 'R') x += 1;
    else y += 1;
    d += ` L ${pad + x * step},${size - pad - y * step}`;
  }
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={cx('lw-mini-path', dim && 'dim')} role="img" aria-label={`Path ${path}`}>
      <rect x="0" y="0" width={size} height={size} rx="8" className="lw-mini-bg" />
      <line x1={pad} y1={size - pad} x2={size - pad} y2={pad} className="lw-mini-diag" />
      <path d={d} className="lw-mini-line" />
    </svg>
  );
}

export function CatalanLab({ spec }: { spec: WidgetSpec }) {
  const initialN = spec.n === 4 ? 4 : 3;
  const uid = useUniqueId('cat');
  const [n, setN] = useState(initialN);
  const [moves, setMoves] = useState('');
  const [found, setFound] = useState<string[]>([]);
  const [note, setNote] = useState('Build a path from (0,0) to (n,n) using Right and Up that never rises above the diagonal y = x.');
  const [showAll, setShowAll] = useState(false);

  const rights = moves.split('').filter((m) => m === 'R').length;
  const ups = moves.length - rights;
  const complete = rights === n && ups === n;
  const catalan = Math.round(comb(2 * n, n) / (n + 1));
  const totalPaths = comb(2 * n, n);
  const validList = useMemo(() => allValidPaths(n), [n]);
  const grid = 300;
  const pad = 28;
  const step = (grid - pad * 2) / n;

  const toX = (x: number) => pad + x * step;
  const toY = (y: number) => grid - pad - y * step;
  let px = 0;
  let py = 0;
  const points: Array<{ x: number; y: number }> = [{ x: toX(0), y: toY(0) }];
  for (const move of moves) {
    if (move === 'R') px += 1;
    else py += 1;
    points.push({ x: toX(px), y: toY(py) });
  }
  const pathD = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x},${point.y}`).join(' ');

  const resetPath = (nextN = n) => {
    setN(nextN);
    setMoves('');
    setFound([]);
    setShowAll(false);
    setNote(`Build a path to (${nextN},${nextN}). Stay on or below the diagonal — you may touch it, never cross above it.`);
  };

  const addMove = (move: 'R' | 'U') => {
    if (complete) {
      setNote('The path already reached the corner. Undo or reset to try another one.');
      return;
    }
    if (move === 'R') {
      if (rights >= n) {
        setNote('No more Right steps — you already used all n.');
        return;
      }
      const next = `${moves}R`;
      setMoves(next);
      const nextUps = next.split('').filter((m) => m === 'U').length;
      if (rights + 1 === n && nextUps === n && !found.includes(next)) {
        setFound([...found, next]);
        setNote('Corner reached without crossing the diagonal — that is a valid Catalan path.');
      } else {
        setNote('');
      }
      return;
    }
    if (ups >= n) {
      setNote('No more Up steps — you already used all n.');
      return;
    }
    if (ups + 1 > rights) {
      setNote('That Up step would rise above the diagonal: the path would have more U than R steps. Take a Right step first.');
      return;
    }
    const next = `${moves}U`;
    setMoves(next);
    if (rights === n && ups + 1 === n && !found.includes(next)) {
      setFound([...found, next]);
      setNote('Corner reached without crossing the diagonal — that is a valid Catalan path.');
    } else {
      setNote('');
    }
  };

  const undo = () => {
    if (!moves) return;
    setMoves(moves.slice(0, -1));
    setNote('');
  };

  const revealAll = () => {
    setFound(validList);
    setShowAll(true);
    setNote(`All ${validList.length} valid paths shown below — Catalan C${n} = C(${2 * n},${n}) / (${n}+1) = ${catalan}.`);
  };

  const invalidCount = totalPaths - catalan;

  return (
    <WidgetShell
      tag="Catalan paths"
      title="Walk the grid without crossing the diagonal"
      subtitle="Move Right or Up from (0,0) to (n,n). Never let the number of Up steps exceed the number of Right steps. Every legal path is a balanced structure."
      onReset={() => resetPath(initialN)}
    >
      <div className="lw-control-row">
        <label className="lw-field">
          <span className="lw-mini-label">Grid size n = {n}</span>
          <Seg
            label="Grid size"
            value={String(n)}
            onChange={(value) => resetPath(Number(value))}
            options={[3, 4].map((value) => ({ value: String(value), label: `${value} × ${value}` }))}
          />
        </label>
        <div className="lw-stat-inline">
          <Pill tone="neutral">Catalan C{n} = {catalan}</Pill>
          <Pill tone="warm">found {found.length} / {catalan}</Pill>
          <Pill tone="info">R = {rights}, U = {ups}</Pill>
        </div>
      </div>

      <div className="lw-catalan-layout">
        <div className="lw-catalan-canvas">
          <svg viewBox={`0 0 ${grid} ${grid}`} role="img" aria-label={`Lattice path on a ${n} by ${n} grid`}>
            <defs>
              <pattern id={`${uid}-hatch`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2="8" className="lw-hatch-line" />
              </pattern>
            </defs>
            <rect x={pad} y={pad} width={grid - pad * 2} height={grid - pad * 2} className="lw-catalan-board" rx="12" />
            <polygon
              points={`${toX(0)},${toY(0)} ${toX(n)},${toY(0)} ${toX(n)},${toY(n)}`}
              fill={`url(#${uid}-hatch)`}
              opacity="0.7"
            />
            {Array.from({ length: n + 1 }, (_, i) => (
              <g key={i}>
                <line x1={toX(i)} y1={toY(0)} x2={toX(i)} y2={toY(n)} className="lw-catalan-grid-line" />
                <line x1={toX(0)} y1={toY(i)} x2={toX(n)} y2={toY(i)} className="lw-catalan-grid-line" />
              </g>
            ))}
            <line x1={toX(0)} y1={toY(0)} x2={toX(n)} y2={toY(n)} className="lw-catalan-diagonal" />
            <text x={toX(n) - 8} y={toY(n) + 16} className="lw-catalan-axis" textAnchor="end">y = x</text>
            <path d={pathD} className="lw-catalan-path" />
            {points.map((point, index) => (
              <circle key={index} cx={point.x} cy={point.y} r={index === points.length - 1 ? 6 : 3.4} className={cx('lw-catalan-node', index === points.length - 1 && 'current')} />
            ))}
            <text x={toX(0)} y={grid - 8} className="lw-catalan-axis" textAnchor="middle">0</text>
            <text x={toX(n)} y={grid - 8} className="lw-catalan-axis" textAnchor="middle">{n}</text>
          </svg>
          <small className="lw-catalan-caption">Shaded zone is forbidden (above the diagonal). Touching the diagonal is allowed.</small>
        </div>

        <div className="lw-catalan-side">
          <div className="lw-action-row">
            <button type="button" className="lw-btn lw-btn-primary" onClick={() => addMove('R')} disabled={complete || rights >= n}>Right →</button>
            <button type="button" className={cx('lw-btn', ups + 1 <= rights && ups < n && !complete && 'lw-btn-primary')} onClick={() => addMove('U')} disabled={complete || ups >= n}>Up ↑</button>
            <button type="button" className="lw-btn" onClick={undo} disabled={!moves}>Undo</button>
            <button type="button" className="lw-btn lw-btn-ghost" onClick={() => { setMoves(''); setNote('Path cleared.'); }}><RotateCcw size={13} /> Clear</button>
          </div>
          <div className="lw-path-code">
            <span className="lw-mini-label">Path so far</span>
            <code>{moves || '—'}</code>
          </div>
          {note && <StatusLine tone={complete ? 'good' : note.includes('would') || note.includes('No more') ? 'bad' : 'info'}>{note}</StatusLine>}
          {complete && <div className="lw-success-banner lw-pop"><Check size={15} /> Valid Catalan path — {found.length} of {catalan} discovered.</div>}

          <div className="lw-formula">
            <span className="lw-formula-kicker">Reflection count</span>
            <strong>All paths C({2 * n},{n}) = {totalPaths}; valid Catalan C{n} = {totalPaths} / ({n}+1) = {catalan}</strong>
            <p>
              Any bad path first touches the line y = x + 1; reflecting the part after that touch pairs it with a path to a shifted corner.
              The number of bad paths is C({2 * n}, {n - 1}) = {invalidCount}, exactly the difference {totalPaths} − {catalan}.
            </p>
          </div>
        </div>
      </div>

      <div className="lw-gallery-block">
        <div className="lw-gallery-head">
          <span className="lw-mini-label">Discovered paths ({found.length} / {catalan})</span>
          {found.length < catalan && (
            <button type="button" className="lw-btn lw-btn-ghost lw-btn-sm" onClick={revealAll}><Eye size={12} /> Reveal all</button>
          )}
        </div>
        {(found.length > 0 || showAll) ? (
          <div className="lw-mini-path-grid">
            {(showAll ? validList : found).map((path) => <MiniPath key={path} path={path} n={n} dim={showAll && !found.includes(path)} />)}
          </div>
        ) : (
          <span className="lw-muted-line">Finish a path to see it pinned here. The formula C{n} = {catalan} says how many valid paths exist in total.</span>
        )}
      </div>
    </WidgetShell>
  );
}
