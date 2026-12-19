import { useState } from 'react';
import { ArrowDown, ArrowUp, Check, Eye, Shuffle } from 'lucide-react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Pill, StatusLine, WidgetShell } from './shared';

/* ================================================================== proof ordering lab */

type ProofPreset = {
  id: string;
  label: string;
  claim: string;
  strategy: string;
  hint: string;
  seed: number;
  steps: string[];
};

const PROOF_PRESETS: ProofPreset[] = [
  {
    id: 'contrapositive',
    label: 'Contrapositive',
    claim: 'If n² is even, then n is even.',
    strategy: 'Prove ¬Q → ¬P instead of P → Q; the two are logically equivalent.',
    hint: 'Open by announcing the contrapositive assumption, then write n as an odd integer and square it.',
    seed: 11,
    steps: [
      'We prove the contrapositive: assume n is odd.',
      'Write n = 2k + 1 for some integer k.',
      'Then n² = 4k² + 4k + 1 = 2(2k² + 2k) + 1, which is odd.',
      'So n odd implies n² odd, which is logically equivalent to n² even implies n even.',
    ],
  },
  {
    id: 'contradiction',
    label: 'Contradiction',
    claim: '√2 is irrational.',
    strategy: 'Assume the negation, follow the algebra, and derive a statement that cannot hold.',
    hint: 'Start with a lowest-terms fraction, derive that both numerator and denominator are even, then recall why lowest terms forbids that.',
    seed: 23,
    steps: [
      'Suppose for contradiction that √2 = a/b with integers a, b ≠ 0 and gcd(a, b) = 1.',
      'Squaring gives a² = 2b², so a² is even, which forces a = 2k for some integer k.',
      'Substituting gives 4k² = 2b², hence b² = 2k², so b is also even.',
      'Now a and b share the factor 2, contradicting gcd(a, b) = 1.',
      'Therefore no such fraction exists: √2 is irrational.',
    ],
  },
  {
    id: 'induction',
    label: 'Induction',
    claim: 'For every n ≥ 1, 1 + 3 + 5 + ⋯ + (2n − 1) = n².',
    strategy: 'Prove the base case, state the inductive hypothesis for k, then use it to prove k + 1.',
    hint: 'The base case must come first; after assuming the k case, add the next odd term and simplify to a perfect square.',
    seed: 37,
    steps: [
      'Base case n = 1: the sum has one term 1, and 1 = 1², so the claim holds.',
      'Inductive hypothesis: assume 1 + 3 + ⋯ + (2k − 1) = k² for some k ≥ 1.',
      'For n = k + 1, add the next odd term 2(k + 1) − 1 = 2k + 1 to the sum.',
      'By the hypothesis the new sum is k² + (2k + 1) = (k + 1)².',
      'By mathematical induction, the identity holds for every n ≥ 1.',
    ],
  },
  {
    id: 'pigeonhole',
    label: 'Pigeonhole',
    claim: 'If 5 pigeons sit in 4 holes, some hole contains at least 2 pigeons.',
    strategy: 'Contradiction: assume the opposite (every hole ≤ 1) and count the maximum total.',
    hint: 'Suppose no hole is crowded, bound the total from above, then compare with the actual count 5.',
    seed: 41,
    steps: [
      'Suppose for contradiction that every hole contains at most 1 pigeon.',
      'Then 4 holes contain at most 4 · 1 = 4 pigeons in total.',
      'But 5 pigeons were placed and 5 > 4, which is a contradiction.',
      'Therefore some hole contains at least 2 pigeons.',
    ],
  },
  {
    id: 'primes',
    label: 'Infinite primes',
    claim: 'There are infinitely many prime numbers.',
    strategy: 'Contradiction: list all primes finitely, construct a larger number, and trap its prime divisor.',
    hint: 'Build N as the product of the assumed complete list plus 1, then ask which listed prime could divide N.',
    seed: 53,
    steps: [
      'Suppose for contradiction that there are only finitely many primes p₁, p₂, …, pₖ.',
      'Let N = p₁p₂⋯pₖ + 1.',
      'N > 1 must have a prime divisor q; since q is in the list, q divides both the product and N, so it divides N − p₁p₂⋯pₖ = 1 — impossible.',
      'Hence no finite list contains every prime: there are infinitely many primes.',
    ],
  },
];

function shuffledOrder(count: number, seed: number): number[] {
  const order = Array.from({ length: count }, (_, index) => index);
  let state = seed * 9301 + 49297;
  for (let i = count - 1; i > 0; i -= 1) {
    state = (state * 9301 + 49297) % 233280;
    const j = Math.floor((state / 233280) * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  if (order.every((value, index) => value === index)) {
    const first = order.shift()!;
    order.push(first);
  }
  return order;
}

export function ProofSortLab({ spec }: { spec: WidgetSpec }) {
  const initialPreset = PROOF_PRESETS.find((p) => p.id === spec.preset) ?? PROOF_PRESETS[0];
  const [presetId, setPresetId] = useState(initialPreset.id);
  const [order, setOrder] = useState<number[]>(() => shuffledOrder(initialPreset.steps.length, initialPreset.seed));
  const [checked, setChecked] = useState(false);
  const [shuffleTick, setShuffleTick] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const preset = PROOF_PRESETS.find((p) => p.id === presetId) ?? PROOF_PRESETS[0];
  const total = preset.steps.length;
  const correctPositions = order.map((stepIndex, position) => stepIndex === position);
  const correctCount = correctPositions.filter(Boolean).length;
  const allCorrect = correctCount === total;

  const applyPreset = (next: ProofPreset) => {
    setPresetId(next.id);
    setOrder(shuffledOrder(next.steps.length, next.seed));
    setChecked(false);
    setShuffleTick(0);
    setRevealed(false);
  };

  const reset = () => applyPreset(initialPreset);

  const move = (position: number, delta: number) => {
    const target = position + delta;
    if (target < 0 || target >= total) return;
    const next = order.slice();
    [next[position], next[target]] = [next[target], next[position]];
    setOrder(next);
    setChecked(false);
  };

  const shuffle = () => {
    const tick = shuffleTick + 1;
    setShuffleTick(tick);
    setOrder(shuffledOrder(total, preset.seed + tick * 13));
    setChecked(false);
    setRevealed(false);
  };

  const check = () => {
    setChecked(true);
    setRevealed(false);
  };

  const reveal = () => {
    setOrder(Array.from({ length: total }, (_, index) => index));
    setChecked(true);
    setRevealed(true);
  };

  return (
    <WidgetShell
      tag="proof steps"
      title="Put the argument in logical order"
      subtitle="A proof is a chain: each sentence must depend only on earlier ones. Reorder the shuffled steps, then check where the chain breaks."
      onReset={reset}
    >
      <div className="lw-chip-row">
        {PROOF_PRESETS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={cx('lw-chip', presetId === item.id && 'active')}
            onClick={() => applyPreset(item)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="lw-proof-claim">
        <div>
          <span className="lw-mini-label">Claim</span>
          <strong>{preset.claim}</strong>
        </div>
        <Pill tone="warm">{preset.strategy}</Pill>
      </div>

      <ol className="lw-proof-list" aria-label="Proof steps in current order">
        {order.map((stepIndex, position) => {
          const positionState = checked ? (correctPositions[position] ? 'correct' : 'wrong') : '';
          return (
            <li key={stepIndex} className={cx('lw-proof-step', positionState && `is-${positionState}`)}>
              <span className="lw-proof-index">{position + 1}</span>
              <p>{preset.steps[stepIndex]}</p>
              <div className="lw-proof-moves">
                <button
                  type="button"
                  className="lw-mini-btn"
                  onClick={() => move(position, -1)}
                  disabled={position === 0}
                  aria-label={`Move step ${position + 1} up`}
                >
                  <ArrowUp size={14} />
                </button>
                <button
                  type="button"
                  className="lw-mini-btn"
                  onClick={() => move(position, 1)}
                  disabled={position === total - 1}
                  aria-label={`Move step ${position + 1} down`}
                >
                  <ArrowDown size={14} />
                </button>
                {checked && (
                  <span className={cx('lw-proof-mark', correctPositions[position] ? 'ok' : 'bad')} aria-hidden>
                    {correctPositions[position] ? '✓' : '✗'}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <div className="lw-action-row">
        <button type="button" className="lw-btn lw-btn-primary" onClick={check}>
          <Check size={13} /> Check order
        </button>
        <button type="button" className="lw-btn" onClick={shuffle}>
          <Shuffle size={13} /> Shuffle
        </button>
        <button type="button" className="lw-btn" onClick={reveal}>
          <Eye size={13} /> Reveal solution
        </button>
      </div>

      {allCorrect && checked && (
        <div className="lw-success-banner lw-pop">
          <Check size={15} /> {revealed ? 'Solution ordered: each step now follows from the ones above it.' : 'Perfect order. Every step now builds on the previous ones.'}
        </div>
      )}

      {checked && !allCorrect && (
        <StatusLine tone="bad">
          {correctCount} of {total} steps are in the right position. Green marks are already correct; fix the first red position from the top. Hint: {preset.hint}
        </StatusLine>
      )}

      {!checked && (
        <StatusLine tone="info">
          Use the up and down arrows to reorder. Focus on what each line assumes: a proof cannot use a conclusion before it is proved.
        </StatusLine>
      )}
    </WidgetShell>
  );
}
