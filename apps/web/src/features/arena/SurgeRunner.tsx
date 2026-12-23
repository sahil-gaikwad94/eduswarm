/**
 * ⚡ 3-Min Surge — a guest-open, full-screen timed drill.
 *
 * 180 seconds, warm ramp (first 3 easy, then medium/hard with streak and
 * progress), combo clock bonuses (+3s at 5, +5s at 12, +7s at 20, +10s at
 * 30), −5s and reset on a miss. Every tap grades through the stateless
 * /api/quiz/grade endpoint (raised to 90/min so a fast run never 429s).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import NumberFlow from '@number-flow/react';
import { Clock3, Flame, RotateCcw, Target, X, Zap } from 'lucide-react';
import { apiPost } from '../../lib/api';
import { loadCatalog, type CatalogQuestion } from '../../lib/catalog';
import { cx, formatClock } from '../../lib/format';
import { Button, useToast } from '../../components/primitives';
import { playMiss, playPass, playSelect, playTick } from '../../lib/arenaSound';
import { useApp } from '../../app/store';
import { tzOffsetMinutes } from '../profile/types';

const SURGE_SECONDS = 180;
const WARMUP_ITEMS = 3;
const WRONG_PENALTY_SEC = 5;
const POINTS_PER_CORRECT = 10;
const COMBO_BONUSES: Record<number, number> = { 5: 3, 12: 5, 20: 7, 30: 10 };

type Phase = 'intro' | 'running' | 'summary';
type Level = 'easy' | 'medium' | 'hard';

type Feedback = {
  correct: boolean;
  correctIndex: number | null;
  explanation: string;
  note?: string;
  bonus?: number;
};

function wantedLevel(served: number, streak: number): Level {
  if (served < WARMUP_ITEMS) return 'easy';
  if (streak >= 8 || served >= 24) return 'hard';
  if (streak >= 3 || served >= 10) return 'medium';
  return 'easy';
}

function pickQuestion(all: CatalogQuestion[], level: Level, used: Set<string>): CatalogQuestion | null {
  const ladder: Level[] = level === 'hard'
    ? ['hard', 'medium', 'easy']
    : level === 'medium' ? ['medium', 'easy', 'hard'] : ['easy', 'medium', 'hard'];
  for (const step of ladder) {
    const open = all.filter((item) => item.difficulty === step && !used.has(item.id));
    if (open.length) return open[Math.floor(Math.random() * open.length)];
  }
  // Everything in the pool has been served once: restart the cycle.
  used.clear();
  const fresh = all.filter((item) => item.difficulty === level);
  const fallback = fresh.length ? fresh : all;
  return fallback.length ? fallback[Math.floor(Math.random() * fallback.length)] : null;
}

export function SurgeRunner({ goal, onClose }: { goal: string; onClose: () => void }) {
  const { toast } = useToast();
  const { guest } = useApp();
  const [pool, setPool] = useState<CatalogQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [phase, setPhase] = useState<Phase>('intro');
  const [timeLeft, setTimeLeft] = useState(SURGE_SECONDS);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [question, setQuestion] = useState<CatalogQuestion | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [comboLabel, setComboLabel] = useState('');

  const deadlineRef = useRef(0);
  const busyRef = useRef(false);
  const usedRef = useRef<Set<string>>(new Set());
  const servedRef = useRef(0);
  const streakRef = useRef(0);
  const bestRef = useRef(0);
  const scoreRef = useRef(0);
  const advanceTimerRef = useRef<number | null>(null);
  const lastTickRef = useRef(-1);
  const phaseRef = useRef<Phase>('intro');
  const poolRef = useRef<CatalogQuestion[]>([]);
  const restartRef = useRef<HTMLButtonElement | null>(null);
  const startRef = useRef<HTMLButtonElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const questionRef = useRef<CatalogQuestion | null>(null);
  const answerRef = useRef<(optionIndex: number) => void>(() => {});
  const loadSeqRef = useRef(0);
  const answeredRef = useRef(0);
  const correctRef = useRef(0);
  const startedAtRef = useRef(0);
  const submittedRef = useRef(false);

  phaseRef.current = phase;
  poolRef.current = pool;
  questionRef.current = question;
  answeredRef.current = answered;
  correctRef.current = correctCount;

  const clearAdvance = () => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  };

  const load = useCallback(() => {
    const seq = ++loadSeqRef.current;
    setLoading(true);
    setLoadError('');
    loadCatalog(goal)
      .then((items) => {
        if (seq !== loadSeqRef.current) return;
        const mcq = items.filter((item) => item.kind !== 'msq' && Array.isArray(item.options) && item.options.length >= 2);
        if (!mcq.length) {
          setPool([]);
          setLoadError('No single-answer questions are ready for this world yet.');
          return;
        }
        setPool(mcq);
      })
      .catch((error: Error) => { if (seq === loadSeqRef.current) setLoadError(error?.message || 'The Surge question pool could not be loaded.'); })
      .finally(() => { if (seq === loadSeqRef.current) setLoading(false); });
  }, [goal]);

  useEffect(() => { load(); }, [load]);

  // Lock page scroll while the full-screen overlay is open.
  useEffect(() => {
    const prevBody = document.body.style.overflow;
    const prevRoot = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBody;
      document.documentElement.style.overflow = prevRoot;
    };
  }, []);

  useEffect(() => () => clearAdvance(), []);

  const finish = useCallback(() => {
    clearAdvance();
    busyRef.current = false;
    if (phaseRef.current !== 'running') return;
    setPicked(null);
    setFeedback(null);
    setTimeLeft(0);
    setPhase('summary');
    // One server summary per run: the API owns the qualification, caps and
    // streak bonus. Guests are skipped (the endpoint requires an account).
    if (!guest && !submittedRef.current && answeredRef.current > 0) {
      submittedRef.current = true;
      const elapsedMs = startedAtRef.current
        ? Math.max(0, Math.min(SURGE_SECONDS * 1000, Date.now() - startedAtRef.current))
        : SURGE_SECONDS * 1000;
      void apiPost('/api/quiz/grade', {
        sessionComplete: true,
        activity: 'surge',
        answered: answeredRef.current,
        correct: correctRef.current,
        elapsedMs,
        tzOffsetMinutes: tzOffsetMinutes(),
      }).catch(() => undefined);
    }
  }, [guest]);

  const finishRef = useRef(finish);
  finishRef.current = finish;

  // Rolling clock: ticks every 100 ms, plays the 12 ms tick in the last 5 s.
  useEffect(() => {
    if (phase !== 'running') return undefined;
    const tick = () => {
      const remaining = deadlineRef.current - Date.now();
      const seconds = Math.max(0, Math.ceil(remaining / 1000));
      setTimeLeft(seconds);
      if (remaining <= 0) {
        if (!busyRef.current) finishRef.current();
        return;
      }
      if (seconds <= 5 && seconds > 0 && seconds !== lastTickRef.current) {
        lastTickRef.current = seconds;
        playTick();
      }
    };
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [phase]);

  // Escape closes; Tab stays inside the overlay and lands on Restart on summary;
  // 1-6 / A-F picks an answer while a question is live.
  useEffect(() => {
    const focusables = () => overlayRef.current
      ? Array.from(overlayRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )).filter((node) => node.getClientRects().length > 0)
      : [];
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      const target = event.target as HTMLElement | null;
      if (target && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'Tab') {
        const items = focusables();
        if (!items.length) return;
        const active = document.activeElement as HTMLElement | null;
        const inside = Boolean(active && overlayRef.current?.contains(active));
        if (phaseRef.current === 'summary' && !inside) {
          event.preventDefault();
          restartRef.current?.focus({ preventScroll: true });
          return;
        }
        const index = active ? items.indexOf(active) : -1;
        if (event.shiftKey) {
          if (index <= 0) { event.preventDefault(); items[items.length - 1]?.focus({ preventScroll: true }); }
        } else if (index === -1 || index >= items.length - 1) {
          event.preventDefault();
          items[0]?.focus({ preventScroll: true });
        }
        return;
      }
      if (phaseRef.current !== 'running' || busyRef.current || !questionRef.current) return;
      const key = event.key.toLowerCase();
      const count = questionRef.current.options.length;
      let optionIndex: number | null = null;
      if (/^[1-6]$/.test(event.key) && Number(event.key) <= count) optionIndex = Number(event.key) - 1;
      else if (key.length === 1 && key >= 'a' && key <= 'f' && key.charCodeAt(0) - 97 < count) optionIndex = key.charCodeAt(0) - 97;
      if (optionIndex !== null && !event.repeat) {
        event.preventDefault();
        answerRef.current(optionIndex);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Move focus into the overlay as it opens / changes phase.
  useEffect(() => {
    if (phase === 'summary') restartRef.current?.focus({ preventScroll: true });
    else if (phase === 'intro' && !loading) startRef.current?.focus({ preventScroll: true });
  }, [loading, phase]);

  const start = useCallback(() => {
    const all = poolRef.current;
    if (!all.length) return;
    clearAdvance();
    usedRef.current = new Set();
    servedRef.current = 0;
    streakRef.current = 0;
    bestRef.current = 0;
    scoreRef.current = 0;
    lastTickRef.current = -1;
    busyRef.current = false;
    deadlineRef.current = Date.now() + SURGE_SECONDS * 1000;
    startedAtRef.current = Date.now();
    submittedRef.current = false;
    answeredRef.current = 0;
    correctRef.current = 0;
    const first = pickQuestion(all, 'easy', usedRef.current);
    if (first) usedRef.current.add(first.id);
    servedRef.current = 1;
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setAnswered(0);
    setCorrectCount(0);
    setPicked(null);
    setFeedback(null);
    setComboLabel('');
    setTimeLeft(SURGE_SECONDS);
    setQuestion(first);
    setPhase('running');
  }, []);

  const advance = useCallback(() => {
    if (phaseRef.current !== 'running') return;
    busyRef.current = false;
    setFeedback(null);
    setPicked(null);
    if (deadlineRef.current - Date.now() <= 0) {
      finishRef.current();
      return;
    }
    const all = poolRef.current;
    const level = wantedLevel(servedRef.current, streakRef.current);
    const next = pickQuestion(all, level, usedRef.current);
    if (next) usedRef.current.add(next.id);
    servedRef.current += 1;
    setQuestion(next);
  }, []);

  const answer = async (optionIndex: number) => {
    if (phase !== 'running' || !question || busyRef.current || feedback) return;
    busyRef.current = true;
    setPicked(optionIndex);
    playSelect();
    try {
      const graded = await apiPost('/api/quiz/grade', { questionId: question.id, selectedIndex: optionIndex });
      const isCorrect = Boolean(graded.correct);
      const correctIndex = typeof graded.correctIndex === 'number' ? graded.correctIndex : null;
      const explanation = String(graded.explanation || '');
      const note = graded.distractorNote ? String(graded.distractorNote) : undefined;
      const nextStreak = isCorrect ? streakRef.current + 1 : 0;
      streakRef.current = nextStreak;
      bestRef.current = Math.max(bestRef.current, nextStreak);
      let bonus: number | undefined;
      if (isCorrect) {
        scoreRef.current += POINTS_PER_CORRECT;
        bonus = COMBO_BONUSES[nextStreak];
        if (bonus) {
          deadlineRef.current += bonus * 1000;
          setComboLabel(`Combo ×${nextStreak} · +${bonus}s`);
        } else {
          setComboLabel('');
        }
        setTimeLeft(Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000)));
        playPass();
      } else {
        deadlineRef.current -= WRONG_PENALTY_SEC * 1000;
        setComboLabel('');
        setTimeLeft(Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000)));
        playMiss();
      }
      setScore(scoreRef.current);
      setStreak(nextStreak);
      setBestStreak(bestRef.current);
      setAnswered((value) => value + 1);
      if (isCorrect) setCorrectCount((value) => value + 1);
      setFeedback({ correct: isCorrect, correctIndex, explanation, note, bonus });
      clearAdvance();
      advanceTimerRef.current = window.setTimeout(advance, isCorrect ? 550 : 950);
    } catch (error) {
      busyRef.current = false;
      setPicked(null);
      toast({ text: (error as Error)?.message || 'That tap could not be graded — try again.', tone: 'error' });
    }
  };

  answerRef.current = answer;

  const accuracy = answered ? Math.round((correctCount / answered) * 100) : 0;

  return (
    <div ref={overlayRef} className="surge-overlay" role="dialog" aria-modal="true" aria-label="3-Min Surge">
      <div className="surge-shell">
        <div className="surge-top">
          <button type="button" className="surge-close" onClick={onClose} aria-label="Close 3-Min Surge">
            <X size={17} aria-hidden />
          </button>
          {phase === 'running' ? (
            <span className={cx('surge-clock', timeLeft <= 10 && 'warn')} aria-live="off" aria-label={`${timeLeft} seconds left`}>
              <NumberFlow value={timeLeft} format={{ minimumIntegerDigits: 2 }} />
              <span className="surge-clock-unit">sec</span>
            </span>
          ) : (
            <span className="surge-clock" aria-hidden>
              <Zap size={22} /> <span className="surge-clock-unit" style={{ fontSize: 14 }}>3-Min Surge</span>
            </span>
          )}
          {phase === 'running' ? (
            <div className="surge-stats">
              <span>Score <b>{score}</b></span>
              <span className={cx(streak >= 3 && 'surge-streak-live')}>Streak <b>{streak}</b></span>
            </div>
          ) : (
            <span aria-hidden />
          )}
        </div>

        {phase === 'intro' && (
          <div className="surge-intro">
            <p className="eyebrow">Arena · Guest-open</p>
            <h2>Three minutes. One clean climb.</h2>
            <p>
              Single-answer questions only. The first three are easy, then the ramp follows your streak.
              Miss one and the clock takes five seconds.
            </p>
            <ul className="surge-rules">
              <li><Clock3 size={15} aria-hidden /> 180 seconds on the rolling clock.</li>
              <li><Flame size={15} aria-hidden /> Combo bonuses: +3s at 5, +5s at 12, +7s at 20, +10s at 30.</li>
              <li><Target size={15} aria-hidden /> +10 score for each correct answer.</li>
              <li><Zap size={15} aria-hidden /> No signup needed. Every tap grades on the server.</li>
            </ul>
            {loading ? (
              <p className="muted">Loading the question pool…</p>
            ) : loadError ? (
              <>
                <p role="alert" className="cc-prompt" style={{ fontSize: 15 }}>{loadError}</p>
                <div className="surge-summary-actions">
                  <Button variant="secondary" icon={<RotateCcw size={15} />} onClick={load}>Retry</Button>
                  <Button variant="ghost" onClick={onClose}>Back to Arena</Button>
                </div>
              </>
            ) : (
              <div className="surge-summary-actions">
                <button ref={startRef} type="button" className="btn btn-primary" onClick={start}>
                  <Zap size={16} aria-hidden /> Start the surge
                </button>
                <span className="surge-restart-hint">Esc closes</span>
              </div>
            )}
          </div>
        )}

        {phase === 'running' && question && (
          <>
            <div className="surge-bar">
              <span>Question {answered + (feedback ? 0 : 1)}</span>
              {comboLabel ? <span className="surge-combo">{comboLabel}</span> : <span>{question.difficulty} · {question.subject}</span>}
            </div>
            <div className="surge-card">
              <h2 className="cc-prompt">{question.question}</h2>
              <div className="cc-options" role="group" aria-label="Surge options">
                {question.options.map((option, i) => (
                  <button
                    key={i}
                    type="button"
                    className={cx(
                      'surge-option',
                      feedback && feedback.correctIndex === i && 'correct',
                      feedback && picked === i && !feedback.correct && 'wrong',
                    )}
                    disabled={Boolean(feedback)}
                    onClick={() => void answer(i)}
                  >
                    <span className="cc-key" aria-hidden>{String.fromCharCode(65 + i)}</span>
                    <span className="cc-option-text">{option}</span>
                  </button>
                ))}
              </div>
              {feedback && (
                <div className={cx('surge-feedback', feedback.correct ? 'ok' : 'bad')} role="status">
                  <div>
                    <b>
                      {feedback.correct ? 'Correct' : 'Miss'}
                      {feedback.bonus ? ` · +${feedback.bonus}s` : ''}
                      {!feedback.correct ? ' · −5s' : ''}
                    </b>
                    <p>
                      {!feedback.correct && feedback.note ? `${feedback.note} ` : ''}
                      {feedback.explanation}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {phase === 'summary' && (
          <div className="surge-summary">
            <p className="eyebrow">Surge complete · {formatClock(SURGE_SECONDS)} clock</p>
            <h2>Time. Well spent.</h2>
            <div className="arena-spec-grid">
              <div className="arena-spec-cell">
                <span className="arena-spec-label">Score</span>
                <span className="arena-spec-val"><NumberFlow value={score} /></span>
              </div>
              <div className="arena-spec-cell">
                <span className="arena-spec-label">Best streak</span>
                <span className="arena-spec-val"><NumberFlow value={bestStreak} /></span>
              </div>
              <div className="arena-spec-cell">
                <span className="arena-spec-label">Accuracy</span>
                <span className="arena-spec-val"><NumberFlow value={accuracy} suffix="%" /></span>
              </div>
            </div>
            <p className="surge-summary-sub">
              {answered > 0
                ? `${correctCount} correct out of ${answered} answered.`
                : 'No answers landed this run — start again and take the first easy one.'}
            </p>
            <div className="surge-summary-actions">
              <button ref={restartRef} type="button" className="btn btn-primary" onClick={start}>
                <RotateCcw size={15} aria-hidden /> Go again
              </button>
              <Button variant="secondary" onClick={onClose}>Back to Arena</Button>
              <span className="surge-restart-hint">Tab + Enter restarts</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
