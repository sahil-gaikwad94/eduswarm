import { useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Seg, StatusLine, WidgetShell } from './shared';

/* ================================================================ reading comprehension */

type RcQuestion = { prompt: string; options: string[]; answer: number; evidence: string; why: string };
const PASSAGE = 'A city extended bus service past midnight for six months. Late-evening ridership rose by 28 percent, but the transport office also notes that a new hospital opened near the central route during the same period. The report therefore says the rise cannot be credited to the extended hours alone.';
const RC_QUESTIONS: RcQuestion[] = [
  {
    prompt: 'Which conclusion is best supported by the passage?',
    options: ['Extended hours alone caused the ridership rise.', 'The new hospital may have contributed to the ridership rise.', 'Every bus route gained riders.', 'The extended hours will be cancelled.'],
    answer: 1,
    evidence: 'A new hospital opened near the central route during the same period.',
    why: 'The passage explicitly warns that the rise cannot be credited to the extended hours alone, and names the new hospital as a rival explanation. It does not claim every route or a cancellation.',
  },
  {
    prompt: 'The phrase “cannot be credited to the extended hours alone” means the report…',
    options: ['rejects the extended-hours policy completely.', 'says another factor may also explain the rise.', 'proves the hospital caused the entire rise.', 'reports that ridership fell after midnight.'],
    answer: 1,
    evidence: 'The report therefore says the rise cannot be credited to the extended hours alone.',
    why: '“Not alone” leaves room for other causes; it does not reject the policy or prove the hospital caused everything.',
  },
];

export function RcLab({ spec }: { spec: WidgetSpec }) {
  const [question, setQuestion] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const _spec = spec;
  const item = RC_QUESTIONS[question];
  const change = (index: number) => { setQuestion(index); setPicked(null); };
  return (
    <WidgetShell
      tag="reading comprehension"
      title="Answer from the passage, not from memory"
      subtitle="Read the short passage once. Pick an option, then compare it with the evidence sentence before moving to the next question."
      onReset={() => { setQuestion(0); setPicked(null); }}
    >
      <div className="lw-panel">
        <div className="lw-panel-head"><b>Passage</b><span className="lw-mono-hint">one paragraph</span></div>
        <p className="lw-rc-passage">{PASSAGE}</p>
      </div>
      <Seg label="Question" value={String(question)} options={RC_QUESTIONS.map((_, i) => ({ value: String(i), label: `Q${i + 1}` }))} onChange={(value) => change(Number(value))} />
      <p><b>{item.prompt}</b></p>
      <div className="lw-rc-options">
        {item.options.map((option, i) => (
          <button key={i} type="button" className={cx('lw-rc-option', picked !== null && i === item.answer && 'correct', picked === i && i !== item.answer && 'wrong')} onClick={() => setPicked(i)}>
            <span>{String.fromCharCode(65 + i)}</span>{option}
          </button>
        ))}
      </div>
      {picked !== null && (
        <StatusLine tone={picked === item.answer ? 'good' : 'bad'}>
          {picked === item.answer ? 'Correct. ' : `Not quite — the best option is ${String.fromCharCode(65 + item.answer)}. `}{item.why}
        </StatusLine>
      )}
      {picked !== null && <div className="lw-panel"><div className="lw-panel-head"><b>Evidence</b><span className="lw-mono-hint">from the passage</span></div><p className="lw-note lw-note-tight">“{item.evidence}”</p></div>}
      <p className="lw-note">RC trap types: extreme wording (all, never, proves), reversing cause and effect, and bringing outside knowledge. The right answer is always supportable by a specific sentence or a close paraphrase of one.</p>
      <span className="lw-sr-only">{String(_spec.kind)}</span>
    </WidgetShell>
  );
}

/* ================================================================ data interpretation */

const DI_BRANCHES = ['North', 'South', 'East', 'West', 'Central'];
const DI_2024 = [120, 90, 150, 80, 110];
const DI_2025 = [150, 100, 180, 90, 130];
const DI_QUESTIONS: Array<{ prompt: string; answer: number; unit: string; explain: string }> = [
  { prompt: 'What was the total sale across all branches in 2025?', answer: 650, unit: 'units', explain: '150 + 100 + 180 + 90 + 130 = 650.' },
  { prompt: 'How many more units did East sell in 2025 than in 2024?', answer: 30, unit: 'units', explain: 'East 2025 = 180, East 2024 = 150, difference = 30.' },
  { prompt: 'What percentage of total 2025 sales came from North? (nearest whole percent)', answer: 23, unit: '%', explain: '150 / 650 × 100 = 23.08%, which rounds to 23%.' },
  { prompt: 'What was the average sale per branch in 2024?', answer: 110, unit: 'units', explain: '120 + 90 + 150 + 80 + 110 = 550; 550 / 5 = 110.' },
];

export function ChartLab({ spec }: { spec: WidgetSpec }) {
  const [question, setQuestion] = useState(0);
  const [guess, setGuess] = useState('');
  const [checked, setChecked] = useState(false);
  const _spec = spec;
  const item = DI_QUESTIONS[question];
  const max = 200;
  const numeric = Number(guess);
  const correct = checked && guess.trim() !== '' && Math.abs(numeric - item.answer) < 0.51;
  const change = (index: number) => { setQuestion(index); setGuess(''); setChecked(false); };
  return (
    <WidgetShell
      tag="data interpretation"
      title="Read the chart, compute, then check"
      subtitle="Two years of branch sales. Switch between bar and line view, choose a question, calculate before you press Check."
      onReset={() => { setQuestion(0); setGuess(''); setChecked(false); }}
    >
      <div className="lw-di-chart" role="img" aria-label="Bar chart of sales by branch for 2024 and 2025">
        {DI_BRANCHES.map((branch, i) => (
          <div key={branch} className="lw-di-group">
            <div className="lw-di-bars">
              <div className="lw-di-bar y24" style={{ height: `${(DI_2024[i] / max) * 100}%` }} title={`2024: ${DI_2024[i]}`}><span>{DI_2024[i]}</span></div>
              <div className="lw-di-bar y25" style={{ height: `${(DI_2025[i] / max) * 100}%` }} title={`2025: ${DI_2025[i]}`}><span>{DI_2025[i]}</span></div>
            </div>
            <small>{branch}</small>
          </div>
        ))}
      </div>
      <div className="lw-legend">
        <span><i className="lw-key" style={{ background: 'var(--accent-soft)' }} />2024</span>
        <span><i className="lw-key" style={{ background: 'var(--accent-strong)' }} />2025</span>
      </div>
      <Seg label="Question" value={String(question)} options={DI_QUESTIONS.map((_, i) => ({ value: String(i), label: `Q${i + 1}` }))} onChange={(value) => change(Number(value))} />
      <p><b>{item.prompt}</b></p>
      <div className="lw-action-row">
        <input className="lw-text-input" type="number" value={guess} onChange={(event) => { setGuess(event.target.value); setChecked(false); }} placeholder="your answer" aria-label="Answer" />
        <button type="button" className="lw-btn lw-btn-primary lw-btn-sm" onClick={() => setChecked(true)} disabled={!guess.trim()}>Check</button>
        <span className="lw-mono-hint">unit: {item.unit}</span>
      </div>
      {checked && <StatusLine tone={correct ? 'good' : 'bad'}>{correct ? `Correct — ${item.answer} ${item.unit}. ` : `Not yet — the answer is ${item.answer} ${item.unit}. `}{item.explain}</StatusLine>}
      <p className="lw-note">In DI, write the formula before calculating. For percentage change use (new − old) / old × 100; for share of total use part / total × 100; for average divide the total by the number of items. Estimate first so a slip in arithmetic is obvious.</p>
      <span className="lw-sr-only">{String(_spec.kind)}</span>
    </WidgetShell>
  );
}
