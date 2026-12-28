/**
 * Concept Check — thinking MCQs and MSQ traps on the Arena Practice rail.
 *
 * Three beats: select (tap tiles, keys 1–4 / A–D; MSQ toggles checkboxes),
 * optional Guess/Sure confidence pill (G/S), then a distractor autopsy
 * reveal with a Blind Spot stamp when a confident pick misses. Grading is
 * server-side: guests use stateless /api/quiz/grade, signed-in learners
 * persist through /api/practice/attempts.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, RotateCcw, Sparkles, Zap, X } from 'lucide-react';
import { useApp } from '../../app/store';
import { apiPost } from '../../lib/api';
import { loadCatalog, topicForQuestion, type CatalogQuestion } from '../../lib/catalog';
import { cx, formatClock } from '../../lib/format';
import { Button, Card, Empty, Skeleton, useToast } from '../../components/primitives';
import { playMiss, playPass, playSelect } from '../../lib/arenaSound';
import { tzOffsetMinutes } from '../profile/types';

const ROUND_SIZE = 12;
const KEYS = ['A', 'B', 'C', 'D', 'E', 'F'];

type Confidence = 'guess' | 'sure';
type Result = {
  correct: boolean;
  correctIndex: number | null;
  correctIndices: number[];
  explanation: string;
  distractorNote?: string;
  blindSpot: boolean;
};

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function ConceptCheck({ goal, onStartSurge }: { goal: string; onStartSurge?: () => void }) {
  const { guest, topics, selected, refresh, openChat, companionName } = useApp();
  const { toast } = useToast();

  const [pool, setPool] = useState<CatalogQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [order, setOrder] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [picks, setPicks] = useState<Record<string, number[]>>({});
  const [confidence, setConfidence] = useState<Record<string, Confidence>>({});
  const [results, setResults] = useState<Record<string, Result>>({});
  const [submitting, setSubmitting] = useState(false);
  const [roundDone, setRoundDone] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const loadSeqRef = useRef(0);

  const byId = useMemo(() => new Map(pool.map((item) => [item.id, item])), [pool]);
  const question = order[index] ? byId.get(order[index]) || null : null;
  const isMsq = question?.kind === 'msq';
  const limitSec = isMsq ? 180 : 90;
  const result = question ? results[question.id] : undefined;
  const revealed = Boolean(result);
  const picked = question ? picks[question.id] || [] : [];
  const conf = question ? confidence[question.id] : undefined;
  const correctSet = useMemo(() => new Set(result?.correctIndices ?? []), [result]);

  const beginRound = useCallback((items: CatalogQuestion[]) => {
    const next = shuffle(items).slice(0, ROUND_SIZE).map((item) => item.id);
    setOrder(next);
    setIndex(0);
    setPicks({});
    setConfidence({});
    setResults({});
    setRoundDone(false);
    setSubmitting(false);
    setElapsed(0);
  }, []);

  const load = useCallback(() => {
    const seq = ++loadSeqRef.current;
    setLoading(true);
    setLoadError('');
    loadCatalog(goal)
      .then((items) => {
        if (seq !== loadSeqRef.current) return;
        const usable = items.filter((item) => Array.isArray(item.options) && item.options.length >= 2);
        if (!usable.length) {
          setPool([]);
          setLoadError('No concept questions are available for this world yet.');
          return;
        }
        setPool(usable);
        beginRound(usable);
      })
      .catch((error: Error) => { if (seq === loadSeqRef.current) setLoadError(error?.message || 'Concept Check could not be loaded.'); })
      .finally(() => { if (seq === loadSeqRef.current) setLoading(false); });
  }, [beginRound, goal]);

  useEffect(() => { load(); }, [load]);

  // Pacing bar: resets per question and stops once the answer is revealed.
  useEffect(() => {
    if (!question || revealed) return undefined;
    setElapsed(0);
    const started = Date.now();
    const id = window.setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, [question?.id, revealed]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleOption = useCallback((optionIndex: number) => {
    if (!question || revealed || submitting) return;
    setPicks((prev) => {
      const current = prev[question.id] || [];
      if (isMsq) {
        const next = current.includes(optionIndex)
          ? current.filter((i) => i !== optionIndex)
          : [...current, optionIndex].sort((a, b) => a - b);
        return { ...prev, [question.id]: next };
      }
      return { ...prev, [question.id]: [optionIndex] };
    });
    playSelect();
  }, [isMsq, question, revealed, submitting]);

  const canCheck = Boolean(question) && !revealed && !submitting && (isMsq ? picked.length > 0 : picked.length === 1);

  const check = useCallback(async () => {
    if (!question || !canCheck) return;
    const mine = picks[question.id] || [];
    const chosenConfidence = confidence[question.id] ?? null;
    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        questionId: question.id,
        ...(isMsq ? { selectedIndices: mine } : { selectedIndex: mine[0] }),
        ...(chosenConfidence ? { confidence: chosenConfidence } : {}),
        tzOffsetMinutes: tzOffsetMinutes(),
      };
      const raw = guest
        ? await apiPost('/api/quiz/grade', payload)
        : await apiPost('/api/practice/attempts', {
          ...payload,
          topicId: topicForQuestion(question, topics, selected?.id),
        });
      if (!guest) void refresh();
      const attempt = raw.attempt || {};
      const correct = Boolean(raw.correct ?? attempt.correct);
      const correctIndex = typeof raw.correctIndex === 'number'
        ? raw.correctIndex
        : typeof attempt.correctIndex === 'number' ? attempt.correctIndex : null;
      const correctIndices: number[] = Array.isArray(raw.correctIndices)
        ? raw.correctIndices
        : Array.isArray(attempt.correctIndices)
          ? attempt.correctIndices
          : correctIndex !== null ? [correctIndex] : [];
      const settled: Result = {
        correct,
        correctIndex,
        correctIndices,
        explanation: String(raw.explanation || attempt.solution?.whyItWorks || ''),
        distractorNote: raw.distractorNote || attempt.distractorNote || undefined,
        blindSpot: Boolean(raw.blindSpot ?? attempt.blindSpot),
      };
      setResults((prev) => ({ ...prev, [question.id]: settled }));
      if (correct) playPass();
      else playMiss();
    } catch (error) {
      toast({ text: (error as Error)?.message || 'That answer could not be graded. Try again.', tone: 'error' });
    } finally {
      setSubmitting(false);
    }
  }, [canCheck, confidence, guest, isMsq, picks, question, refresh, selected?.id, toast, topics]);

  const goNext = useCallback(() => {
    if (!question || !results[question.id]) return;
    if (index + 1 >= order.length) setRoundDone(true);
    else setIndex((value) => value + 1);
  }, [index, order.length, question, results]);

  const goPrev = useCallback(() => {
    if (index <= 0) return;
    setRoundDone(false);
    setIndex((value) => Math.max(0, value - 1));
  }, [index]);

  const focusOption = useCallback((next: number) => {
    const count = question?.options.length || 0;
    if (!count) return;
    const wrapped = ((next % count) + count) % count;
    optionRefs.current[wrapped]?.focus({ preventScroll: true });
  }, [question]);

  // Keyboard contract: 1–4 / A–D pick, G/S confidence, arrows move/move on.
  useEffect(() => {
    if (roundDone) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (!question) return;
      const target = event.target as HTMLElement | null;
      if (target && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      // A modal (Kits sheet, Surge, sign-in) owns the keyboard while open.
      if (document.querySelector('.surge-overlay, [role="dialog"][aria-modal="true"]')) return;
      if (target?.closest?.('[role="dialog"], [aria-modal="true"]')) return;
      const key = event.key.toLowerCase();
      if (revealed) {
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          if (index + 1 >= order.length) setRoundDone(true);
          else setIndex((value) => value + 1);
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          goPrev();
        }
        return;
      }
      if (key === 'g' || key === 's') {
        event.preventDefault();
        setConfidence((prev) => ({ ...prev, [question.id]: key === 'g' ? 'guess' : 'sure' }));
        return;
      }
      const numeric = Number(event.key);
      let optionIndex: number | null = null;
      if (Number.isInteger(numeric) && numeric >= 1 && numeric <= question.options.length) optionIndex = numeric - 1;
      else if (key.length === 1 && key >= 'a' && key <= 'f') {
        const code = key.charCodeAt(0) - 97;
        if (code < question.options.length) optionIndex = code;
      }
      if (optionIndex !== null) {
        event.preventDefault();
        focusOption(optionIndex);
        toggleOption(optionIndex);
        return;
      }
      const current = optionRefs.current.findIndex((node) => node === document.activeElement);
      if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
        event.preventDefault();
        focusOption((current < 0 ? -1 : current) + 1);
      } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
        event.preventDefault();
        focusOption((current < 0 ? 0 : current) - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focusOption, goPrev, index, order.length, question, revealed, roundDone, toggleOption]);

  const keyLabel = (i: number, selected: boolean) => {
    if (isMsq) return selected ? <Check size={12} aria-hidden /> : KEYS[i];
    return KEYS[i];
  };

  if (loading) {
    return (
      <div className="cc-wrap" aria-busy="true">
        <Skeleton kind="title" />
        <Skeleton kind="card" />
        <Skeleton kind="line" />
      </div>
    );
  }

  if (loadError || !pool.length) {
    return (
      <Card>
        <Empty
          icon={<Sparkles size={26} />}
          title="Concept Check could not be loaded"
          text={loadError || 'No concept questions are available for this world yet.'}
          action={<Button variant="secondary" onClick={load}>Retry</Button>}
        />
      </Card>
    );
  }

  if (roundDone) {
    const answeredIds = order.filter((id) => results[id]);
    const correctTotal = answeredIds.filter((id) => results[id].correct).length;
    const blindTotal = answeredIds.filter((id) => results[id].blindSpot).length;
    const accuracy = answeredIds.length ? Math.round((correctTotal / answeredIds.length) * 100) : 0;
    return (
      <div className="cc-wrap">
        <div className="cc-summary">
          <p className="eyebrow">Concept Check · round complete</p>
          <h3>{correctTotal} of {answeredIds.length} correct</h3>
          <p>
            {accuracy}% accuracy{blindTotal > 0 ? ` · ${blindTotal} blind spot${blindTotal === 1 ? '' : 's'} to revisit` : ' · no blind spots'}.
            Every miss names the trap that caught it.
          </p>
          <div className="arena-spec-grid">
            <div className="arena-spec-cell">
              <span className="arena-spec-label">Answered</span>
              <span className="arena-spec-val">{answeredIds.length}</span>
            </div>
            <div className="arena-spec-cell">
              <span className="arena-spec-label">Accuracy</span>
              <span className="arena-spec-val">{accuracy}%</span>
            </div>
            <div className="arena-spec-cell">
              <span className="arena-spec-label">Blind spots</span>
              <span className="arena-spec-val">{blindTotal}</span>
            </div>
          </div>
          <div className="cc-summary-actions">
            <Button icon={<RotateCcw size={15} />} onClick={() => beginRound(pool)}>New round</Button>
            {onStartSurge && (
              <Button variant="secondary" icon={<Zap size={15} />} onClick={onStartSurge}>3-Min Surge</Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!question) {
    return (
      <Card>
        <Empty
          icon={<Sparkles size={26} />}
          title="No question in this round"
          text="Start a fresh round to continue."
          action={<Button onClick={() => beginRound(pool)}>New round</Button>}
        />
      </Card>
    );
  }

  const answeredCount = order.filter((id) => results[id]).length;
  const correctCount = order.filter((id) => results[id]?.correct).length;
  const remaining = Math.max(0, limitSec - elapsed);
  const overPace = elapsed > limitSec;
  const warm = elapsed / limitSec >= 0.75;
  const barScale = Math.max(0, 1 - elapsed / limitSec);
  const pickedLabels = picked.map((i) => `${KEYS[i]}. ${question.options[i]}`).join('; ');
  const correctLabels = (result?.correctIndices ?? []).map((i) => `${KEYS[i]}. ${question.options[i]}`).join('; ');

  const askCompanion = () => {
    if (!result) return;
    const passage = [
      `Concept Check · ${question.subject} · ${question.topic}`,
      '',
      `Question: ${question.question}`,
      `My answer${conf ? ` (${conf === 'sure' ? 'sure' : 'guess'})` : ''}: ${pickedLabels || '—'}`,
      `Correct answer: ${correctLabels}`,
      `Result: ${result.correct ? 'Correct' : 'Incorrect'}${result.blindSpot ? ' · Blind spot' : ''}`,
      '',
      `Why: ${result.explanation}`,
      result.distractorNote ? `Why my pick breaks: ${result.distractorNote}` : '',
    ].filter(Boolean).join('\n');
    openChat({ topicId: topicForQuestion(question, topics, selected?.id), passage: passage.slice(0, 3000) });
  };

  return (
    <div className="cc-wrap">
      <div className="cc-top">
        <div className="cc-counters">
          <span className={cx('cc-kind-badge', isMsq && 'msq')}>
            {isMsq ? 'MSQ · Select all that apply' : 'MCQ · One answer'}
          </span>
          <span className="cc-progress">
            {index + 1} / {order.length} · {answeredCount} answered · {correctCount} correct
          </span>
        </div>
        {answeredCount > 0 && (
          <Button size="sm" variant="ghost" icon={<RotateCcw size={13} />} onClick={() => beginRound(pool)}>
            New round
          </Button>
        )}
      </div>

      <div className="cc-pacing-row" aria-label="Suggested pace">
        <div className="cc-pacing">
          <div className={cx('cc-pacing-fill', warm && 'warm')} style={{ transform: `scaleX(${revealed ? barScale : barScale})` }} />
        </div>
        <div className="cc-pacing-meta">
          <span>{isMsq ? 'MSQ · 3:00 suggested pace' : 'MCQ · 90s suggested pace'}</span>
          <span className={cx(warm && 'warm')}>
            {revealed ? 'Pace stopped' : overPace ? 'Over pace — untimed' : `${formatClock(remaining)} left`}
          </span>
        </div>
      </div>

      <h2 className="cc-prompt">{question.question}</h2>

      <div className="cc-options" role={isMsq ? 'group' : 'radiogroup'} aria-label={isMsq ? 'Select all correct answers' : 'Choose one answer'}>
        {question.options.map((option, i) => {
          const selected = picked.includes(i);
          const isCorrect = revealed && correctSet.has(i);
          const isWrongPick = revealed && selected && !correctSet.has(i);
          return (
            <button
              key={i}
              ref={(node) => { optionRefs.current[i] = node; }}
              type="button"
              role={isMsq ? 'checkbox' : 'radio'}
              aria-checked={selected}
              className={cx(
                'cc-option',
                !revealed && selected && 'selected',
                isCorrect && 'correct',
                isWrongPick && 'wrong',
                revealed && !isCorrect && !isWrongPick && 'dimmed',
              )}
              disabled={revealed || submitting}
              onClick={() => toggleOption(i)}
            >
              <span className={cx('cc-key', isMsq && 'square')} aria-hidden>{keyLabel(i, selected)}</span>
              <span className="cc-option-text">{option}</span>
              {revealed && isCorrect && <Check size={16} className="cc-option-mark ok" aria-hidden />}
              {revealed && isWrongPick && <X size={16} className="cc-option-mark bad" aria-hidden />}
            </button>
          );
        })}
      </div>

      {!revealed && (
        <div className="cc-actions">
          <div className="cc-conf" role="group" aria-label="Confidence before checking">
            <span className="cc-conf-label">Confidence</span>
            <button
              type="button"
              className="cc-conf-btn"
              aria-pressed={conf === 'guess'}
              onClick={() => setConfidence((prev) => ({ ...prev, [question.id]: 'guess' }))}
            >
              Guess <kbd>G</kbd>
            </button>
            <button
              type="button"
              className="cc-conf-btn"
              aria-pressed={conf === 'sure'}
              onClick={() => setConfidence((prev) => ({ ...prev, [question.id]: 'sure' }))}
            >
              Sure <kbd>S</kbd>
            </button>
          </div>
          <div className="row wrap" style={{ gap: 10 }}>
            <span className="cc-mcq-hint">
              {isMsq ? 'Keys 1–4 toggle' : 'Keys 1–4 or A–D pick'}
            </span>
            <Button onClick={() => void check()} disabled={!canCheck} loading={submitting}>
              Check answer
            </Button>
          </div>
        </div>
      )}

      {revealed && result && (
        <div className={cx('cc-reveal', result.correct ? 'ok' : 'bad')} role="status">
          <div className="cc-reveal-head">
            {result.correct ? <Check size={15} aria-hidden /> : <X size={15} aria-hidden />}
            <span>{result.correct ? 'Correct' : 'Not quite'}</span>
            {result.blindSpot && (
              <span className="cc-blindspot">Blind spot · you were sure</span>
            )}
            {!guest && !result.correct && <span className="muted">Saved for repair</span>}
          </div>
          {!result.correct && result.distractorNote && (
            <div className="cc-reveal-block">
              <span className="cc-reveal-label">Why your pick breaks:</span>
              <p>{result.distractorNote}</p>
            </div>
          )}
          <div className="cc-reveal-block">
            <span className="cc-reveal-label">First-principles takeaway:</span>
            <p>{result.explanation || 'Review the core definition and test it against a small example.'}</p>
          </div>
          <div className="cc-reveal-foot">
            <Button size="sm" variant="soft" icon={<Sparkles size={14} />} onClick={askCompanion}>
              Ask {companionName}
            </Button>
            <div className="row wrap" style={{ gap: 8 }}>
              {index > 0 && (
                <Button size="sm" variant="ghost" icon={<ArrowLeft size={14} />} onClick={goPrev}>
                  Previous
                </Button>
              )}
              <Button
                size="sm"
                iconRight={<ArrowRight size={14} />}
                onClick={goNext}
              >
                {index + 1 >= order.length ? 'See round summary' : 'Next question'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
