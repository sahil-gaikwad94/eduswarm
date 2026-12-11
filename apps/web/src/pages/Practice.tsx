/**
 * Practice — the laboratory.
 *
 * Three stations, each a different physical shape:
 *   Train  — adaptive sprint: the bank ranks what you should attempt next, the
 *            runner grades server-side and files misses into the repair queue.
 *   Cards  — the FSRS recall deck, graded Again/Hard/Good/Easy.
 *   Exam   — a real timed paper with negative marking and an autopsy.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft, ArrowRight, Check, ChevronRight, Clock, Flame, Layers, Lock, RotateCcw, Timer, X, Zap,
} from 'lucide-react';
import { useApp } from '../app/store';
import { MODEL_TIMEOUT_MS, apiGet, apiPost } from '../lib/api';
import { loadCatalog, topicForQuestion, type CatalogQuestion } from '../lib/catalog';
import { formatClock, cx, timeAgo } from '../lib/format';
import { haptic } from '../lib/haptics';
import { sfx } from '../lib/sound';
import { celebrate } from '../motion/celebrate';
import { burstOrigin, massBurst } from '../motion/burst';
import { universeById } from '../lib/theme';
import { fsrsPreviewIntervalDays, formatInterval } from '../lib/fsrs';
import { SPRING, NumberTicker } from '../motion/primitives';
import { Button, Chip, EmptyState, Notice, RadioGroup, Segmented, Select, Sheet, Skeleton, Status, useToast } from '../components/ui';
import { ArtPlate, Orb, Pulse, RingLabel } from '../components/noosphere';
import { PlainText } from '../components/RichText';

type Station = 'train' | 'cards' | 'exam';

/** Seconds per question when the runner is in blitz. */
const BLITZ_SECONDS = 20;
type Card = { cardKey: string; topicId: string; question: string; answer: string; fresh?: boolean; stability?: number; difficulty?: number; intervalDays?: number };

const GRADES = [
  { quality: 1, label: 'Again', hint: 'Blank', key: '1', tone: 'again' },
  { quality: 3, label: 'Hard', hint: 'Struggled', key: '2', tone: 'hard' },
  { quality: 4, label: 'Good', hint: 'Recalled', key: '3', tone: 'good' },
  { quality: 5, label: 'Easy', hint: 'Instant', key: '4', tone: 'easy' },
];

export function Practice() {
  const { goal, dashboard, guest, openSignIn, topics, navigate } = useApp();
  const universe = universeById(goal);
  const [station, setStation] = useState<Station>('train');
  const due = dashboard?.dueReviews || 0;
  const accuracy = dashboard?.accuracy ? Math.round(dashboard.accuracy) : 0;

  return (
    <div className="lab">
      <header className="lab-head">
        <ArtPlate name="prism" className="lab-head-art" />
        <div className="lab-head-copy">
          <p className="mono">Practice · {universe.short}</p>
          <h1>The laboratory</h1>
          <p className="sky-sub">Where knowledge gets tested, not admired. Three ways in — pick the pressure you can handle tonight.</p>
        </div>
        <div className="lab-readout">
          <RingLabel value={accuracy} size={72} stroke={4} label={accuracy ? `${accuracy}` : '—'} />
          <div>
            <p className="mono">Accuracy</p>
            <p className="dim" style={{ fontSize: 13 }}>{dashboard?.totalAttempts ? `${dashboard.totalAttempts} attempts` : 'No attempts yet'}</p>
          </div>
          {due > 0 && (
            <Chip tone="citron" size="lg">{due} due</Chip>
          )}
        </div>
      </header>

      <div className="station-switch">
        <Segmented
          label="Station"
          value={station}
          onChange={(id) => setStation(id as Station)}
          items={[
            { id: 'train', label: 'Train', icon: <Zap size={15} /> },
            { id: 'cards', label: 'Cards', icon: <Layers size={15} />, count: due },
            { id: 'exam', label: 'Exam', icon: <Timer size={15} /> },
          ]}
        />
        {guest && <Status tone="amber">Signed out — drills stay open, cards and exams need an account</Status>}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={station}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          {station === 'train' && <TrainStation onGoCards={() => setStation('cards')} onGoExam={() => setStation('exam')} />}
          {station === 'cards' && (guest
            ? <LockedStation what="Cards" onChange={() => openSignIn(true)} />
            : <CardsStation />)}
          {station === 'exam' && (guest
            ? <LockedStation what="Timed exams" onChange={() => openSignIn(true)} />
            : <ExamStation />)}
        </motion.div>
      </AnimatePresence>

      <section className="lab-foot">
        <button type="button" className="lab-foot-link" onClick={() => navigate('flashcards')}>
          <Layers size={15} /> Full recall surface <ChevronRight size={14} />
        </button>
        <span className="dim" style={{ fontSize: 12 }}>{topics.length} chapters in this universe</span>
      </section>
    </div>
  );
}

function LockedStation({ what, onChange }: { what: string; onChange: () => void }) {
  return (
    <div className="card card-pad">
      <EmptyState
        icon={<Lock size={22} />}
        title={`${what} need an account`}
        text="Your grades, XP and the schedule that brings each card back are stored server-side, per learner."
        action={<Button onClick={onChange}>Sign in free</Button>}
      />
    </div>
  );
}

/* ================================================================= TRAIN */

type Attempt = { id: string; questionId: string; correct: boolean; at: string; topicId?: string };

function TrainStation({ onGoCards, onGoExam }: { onGoCards: () => void; onGoExam: () => void }) {
  const { goal, topics, refresh, guest } = useApp();
  const { toast } = useToast();
  const [adaptive, setAdaptive] = useState<Array<{ questionId?: string; id?: string; topicId?: string; reason?: string; difficulty?: string }>>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.allSettled([
      apiGet(`/api/practice/adaptive?goal=${encodeURIComponent(goal)}&limit=12`),
      apiGet('/api/practice/attempts'),
    ]).then(([queue, history]) => {
      if (!alive) return;
      if (queue.status === 'fulfilled') {
        const items = (queue.value.items || queue.value.queue || queue.value.questions || []) as Array<Record<string, string>>;
        setAdaptive(items.slice(0, 12));
      }
      if (history.status === 'fulfilled') {
        const rows = (history.value.attempts || history.value.items || []) as Attempt[];
        setAttempts(rows.slice(-120).reverse());
      }
      setLoading(false);
    });
    return () => { alive = false; };
  }, [goal]);

  const last10 = attempts.slice(0, 10);
  const hitRate = last10.length ? Math.round((last10.filter((item) => item.correct).length / last10.length) * 100) : 0;

  const week = useMemo(() => {
    const byDay = new Map<string, number>();
    for (const attempt of attempts) {
      const key = attempt.at?.slice(0, 10);
      if (key) byDay.set(key, (byDay.get(key) || 0) + 1);
    }
    const today = new Date();
    return Array.from({ length: 28 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (27 - index));
      const key = date.toISOString().slice(0, 10);
      return { date: key, value: byDay.get(key) || 0, today: index === 27 };
    });
  }, [attempts]);

  if (running) return <Runner onExit={() => { setRunning(false); void refresh(); }} />;

  return (
    <div className="train-station">
      <div className="pad-grid">
        <article className="pad plate-pad-sprint" style={{ gridColumn: 'span 2' }}>
          <div className="pad-glow" aria-hidden />
          <p className="mono">Adaptive sprint</p>
          <h2 className="pad-title">Find the edge of what you know</h2>
          <p className="pad-copy">
            The bank ranks every question you have not mastered: repeated misses first, then unseen ideas at your level.
            One question at a time, graded server-side, misfires filed for repair.
          </p>
          <div className="pad-stats">
            <span className="instrument"><b className="num">{last10.length ? `${hitRate}%` : '—'}</b><small>Last ten</small></span>
            <span className="sky-rule" aria-hidden />
            <span className="instrument"><b className="num">{attempts.length}</b><small>Attempts filed</small></span>
            <span className="sky-rule" aria-hidden />
            <span className="instrument"><b className="num">{adaptive.length}</b><small>In the queue</small></span>
          </div>
          <Button variant="primary" size="lg" iconRight={<ArrowRight size={16} />} onClick={() => setRunning(true)}>
            Start a sprint
          </Button>
        </article>

        <article className="pad">
          <p className="mono">Recall deck</p>
          <h3 className="pad-title-sm">Cards, on schedule</h3>
          <p className="pad-copy-sm">FSRS brings each card back right before it would fade.</p>
          <Button variant="soft" block icon={<Layers size={15} />} onClick={onGoCards}>Open the deck</Button>
        </article>

        <article className="pad">
          <p className="mono">Timed paper</p>
          <h3 className="pad-title-sm">Exam conditions</h3>
          <p className="pad-copy-sm">A real clock, real marks, −⅓ for a wrong answer. Then the autopsy.</p>
          <Button variant="soft" block icon={<Timer size={15} />} onClick={onGoExam}>Sit a paper</Button>
        </article>
      </div>

      <article className="queue-plate">
        <header className="row" style={{ justifyContent: 'space-between', gap: 12 }}>
          <div>
            <p className="mono">Adaptive queue</p>
            <h3>What the bank wants you to face</h3>
          </div>
          <Button size="sm" variant="ghost" icon={<RotateCcw size={14} />} onClick={() => setRunning(true)}>Start</Button>
        </header>
        {loading ? (
          <div className="stack" style={{ gap: 8 }}>{[0, 1, 2].map((i) => <Skeleton key={i} kind="line" style={{ height: 44 }} />)}</div>
        ) : adaptive.length ? (
          <ol className="queue-list">
            {adaptive.slice(0, 8).map((item, index) => {
              const topic = topics.find((entry) => entry.id === item.topicId);
              return (
                <li key={item.questionId || item.id || index}>
                  <span className="queue-rank mono">{String(index + 1).padStart(2, '0')}</span>
                  <span className="grow">
                    <b>{topic ? topic.title : item.topicId || 'Mixed practice'}</b>
                    <small className="dim">{item.reason || 'ranked for your level'}</small>
                  </span>
                  <Chip tone="outline">{item.difficulty || 'adaptive'}</Chip>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="dim" style={{ fontSize: 13 }}>Nothing queued yet — a sprint seeds the queue from the bank.</p>
        )}
      </article>

      <article className="pulse-plate">
        <header className="row" style={{ justifyContent: 'space-between' }}>
          <div><p className="mono">Pulse</p><h3>Twenty-eight days of attempts</h3></div>
          {!guest && <span className="chip chip-outline">{attempts.length} total</span>}
        </header>
        <Pulse days={week} />
      </article>

      {!guest && attempts.length > 0 && (
        <article className="queue-plate">
          <header><p className="mono">Recent</p><h3>Your last exchanges</h3></header>
          <ul className="recent-list">
            {attempts.slice(0, 6).map((attempt) => (
              <li key={attempt.id}>
                <span className={cx('recent-mark', attempt.correct ? 'ok' : 'bad')} aria-hidden>{attempt.correct ? <Check size={12} /> : <X size={12} />}</span>
                <span className="grow truncate">{topics.find((topic) => topic.id === attempt.topicId)?.title || attempt.questionId}</span>
                <small className="dim">{attempt.at ? timeAgo(attempt.at) : ''}</small>
              </li>
            ))}
          </ul>
        </article>
      )}
    </div>
  );
}

/* ================================================================ RUNNER */

function Runner({ onExit }: { onExit: () => void }) {
  const { goal, topics, refresh } = useApp();
  const { toast } = useToast();
  const [queue, setQueue] = useState<CatalogQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [verdict, setVerdict] = useState<{ correct: boolean; answer?: number; explanation?: string } | null>(null);
  const [session, setSession] = useState({ answered: 0, correct: 0, streak: 0, best: 0 });
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  /** After a hit the card's orb takes on mass, then settles. */
  const [charged, setCharged] = useState(false);
  const chargeRef = useRef<number | null>(null);
  /** Blitz: the runner can be turned into a 20-second heat. Off by default. */
  const [blitz, setBlitz] = useState(false);
  const [clock, setClock] = useState(BLITZ_SECONDS);

  useEffect(() => {
    let alive = true;
    loadCatalog(goal)
      .then((all) => {
        if (!alive) return;
        // Shuffle once per session — the adaptive ranking happens server-side on
        // attempts; the local order just keeps a sprint from feeling canned.
        const shuffled = [...all].sort(() => Math.random() - 0.5);
        setQueue(shuffled.slice(0, 12));
      })
      .catch(() => alive && toast({ text: 'The question bank could not open.', tone: 'error' }))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [goal, toast]);

  const question = queue[index];
  const total = queue.length;
  useEffect(() => {
    if (!blitz || verdict || !question) return undefined;
    if (clock <= 0) {
      // Time out: the miss is filed exactly like a wrong answer.
      setVerdict({ correct: false, answer: undefined, explanation: 'Out of time — the clock graded this one.' });
      setSession((prev) => ({ ...prev, answered: prev.answered + 1, streak: 0 }));
      sfx('wrong');
      haptic('error');
      return undefined;
    }
    const id = window.setTimeout(() => setClock((value) => value - 1), 1000);
    return () => window.clearTimeout(id);
  }, [blitz, clock, verdict, question]);

  useEffect(() => { setClock(BLITZ_SECONDS); }, [index, blitz]);


  const grade = async (optionIndex: number) => {
    if (!question || busy || verdict) return;
    setPicked(optionIndex);
    setBusy(true);
    haptic('select');
    try {
      const result = await apiPost('/api/quiz/grade', { questionId: question.id, selectedIndex: optionIndex });
      const correct = Boolean(result.correct);
      setVerdict({ correct, answer: result.answer, explanation: result.explanation });
      setSession((prev) => ({
        answered: prev.answered + 1,
        correct: prev.correct + (correct ? 1 : 0),
        streak: correct ? prev.streak + 1 : 0,
        best: Math.max(prev.best, correct ? prev.streak + 1 : prev.streak),
      }));
      haptic(correct ? 'success' : 'medium');
      sfx(correct ? 'correct' : 'wrong', session.streak);
      if (correct) {
        massBurst(burstOrigin(document.querySelector('.runner-options .radio-item.selected') || document.querySelector('.runner-options')), 'good');
        setCharged(true);
        if (chargeRef.current) window.clearTimeout(chargeRef.current);
        chargeRef.current = window.setTimeout(() => setCharged(false), 1500);
        if ((session.streak + 1) % 5 === 0) { sfx('streak', session.streak); celebrate('streak'); }
      } else {
        massBurst(burstOrigin(document.querySelector('.runner-options .radio-item.selected') || document.querySelector('.runner-options')), 'bad');
      }
      void apiPost('/api/practice/attempts', {
        questionId: question.id,
        topicId: topicForQuestion(question, topics),
        selectedIndex: optionIndex,
        correct,
        source: 'sprint',
      }).then(() => refresh()).catch(() => {});
    } catch (error) {
      setPicked(null);
      toast({ text: (error as Error).message || 'That answer could not be graded.', tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const next = () => {
    setVerdict(null);
    setPicked(null);
    if (index + 1 >= total) { onExit(); return; }
    setIndex((value) => value + 1);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (verdict) {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); next(); }
        return;
      }
      const map: Record<string, number> = { a: 0, b: 1, c: 2, d: 3, '1': 0, '2': 1, '3': 2, '4': 3 };
      const choice = map[event.key.toLowerCase()];
      if (choice !== undefined && choice < (question?.options.length || 0)) { event.preventDefault(); void grade(choice); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (loading) {
    return (
      <div className="runner">
        <div className="runner-card stack" style={{ gap: 14 }}>
          <Skeleton kind="title" />
          <Skeleton kind="line" /><Skeleton kind="line" />
          <Skeleton kind="card" />
        </div>
      </div>
    );
  }

  if (!question) {
    return (
      <div className="runner">
        <div className="runner-card">
          <EmptyState
            icon={<Check size={22} />}
            title="Sprint complete"
            text={`${session.correct} of ${session.answered} correct${session.best > 1 ? ` · best run ${session.best} in a row` : ''}. Misses are already in the repair queue.`}
            action={<div className="row" style={{ gap: 8 }}><Button variant="primary" onClick={onExit}>Back to the lab</Button></div>}
          />
        </div>
      </div>
    );
  }

  const accuracy = session.answered ? Math.round((session.correct / session.answered) * 100) : null;

  return (
    <div className="runner">
      <header className="runner-head">
        <button type="button" className="icon-btn" onClick={onExit} aria-label="Leave the sprint"><ArrowLeft size={18} /></button>
        <div className="runner-progress">
          <Orb size={30} state={charged ? 'charged' : verdict ? (verdict.correct ? 'charged' : 'flat') : 'idle'} />
          <span className="runner-progress-bar"><i style={{ width: `${((index + (verdict ? 1 : 0)) / total) * 100}%` }} /></span>
          <small className="mono">{index + 1} / {total}</small>
        </div>
        <div className="runner-session">
          {session.streak > 1 && <Chip tone="citron"><Flame size={11} /> {session.streak} in a row</Chip>}
          {accuracy !== null && <span className="mono">{accuracy}%</span>}
          {blitz && !verdict && (
            <span className={cx('runner-clock', clock <= 5 && 'urgent')} role="timer" aria-live="off">
              <Timer size={13} /> {clock}s
            </span>
          )}
          <button
            type="button"
            className={cx('runner-blitz', blitz && 'on')}
            onClick={() => { setBlitz((value) => !value); sfx('tap'); haptic('select'); }}
            aria-pressed={blitz}
            title="Twenty seconds a question"
          >
            <Timer size={13} /> Blitz
          </button>
        </div>
      </header>

      <motion.article key={question.id} className="runner-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={SPRING.gentle}>
        <div className="runner-meta">
          <Chip tone="outline">{question.subject}</Chip>
          <Chip tone="outline">{question.topic}</Chip>
          <Chip tone="outline">{question.difficulty}</Chip>
          {question.year && <Chip tone="outline">{question.year}</Chip>}
          <span className="grow" />
          <span className="mono">{question.marks} mark{question.marks === 1 ? '' : 's'}</span>
        </div>

        <h2 className="runner-question"><PlainText text={question.question} /></h2>

        <RadioGroup
          label="Answer options"
          className="runner-options"
          value={picked === null ? null : String(picked)}
          onChange={(value) => { if (!verdict) void grade(Number(value)); }}
          options={question.options.map((option, optionIndex) => {
            const isCorrect = verdict?.answer !== undefined && verdict.answer === optionIndex;
            const isPicked = picked === optionIndex;
            return {
              value: String(optionIndex),
              disabled: Boolean(verdict),
              tone: verdict
                ? isCorrect ? 'good' : isPicked ? 'bad' : undefined
                : undefined,
              label: (
                <span className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
                  <span className="option-key mono">{String.fromCharCode(65 + optionIndex)}</span>
                  <span className="grow"><PlainText text={option} /></span>
                </span>
              ),
            };
          })}
        />

        <AnimatePresence>
          {verdict && (
            <motion.div
              className={cx('verdict', verdict.correct ? 'ok' : 'bad')}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={SPRING.snappy}
              role="status"
            >
              <div className="row" style={{ gap: 8 }}>
                <span className="verdict-mark" aria-hidden>{verdict.correct ? <Check size={14} /> : <X size={14} />}</span>
                <b>{verdict.correct ? 'Correct' : 'Not quite'}</b>
                {!verdict.correct && verdict.answer !== undefined && (
                  <span className="dim" style={{ fontSize: 13 }}>Answer: {String.fromCharCode(65 + verdict.answer)}</span>
                )}
              </div>
              {verdict.explanation && <p className="verdict-why">{verdict.explanation}</p>}
            </motion.div>
          )}
        </AnimatePresence>

        <footer className="runner-foot">
          <span className="dim" style={{ fontSize: 12 }}>
            {verdict ? <><kbd className="kbd">↵</kbd> next</> : <><kbd className="kbd">A</kbd>–<kbd className="kbd">D</kbd> to answer</>}
          </span>
          <Button variant="primary" iconRight={<ArrowRight size={15} />} onClick={next} disabled={!verdict}>
            {index + 1 >= total ? 'Finish' : 'Next'}
          </Button>
        </footer>
      </motion.article>
    </div>
  );
}

/* ================================================================= CARDS */

function CardsStation() {
  const { topics, user, refresh, dashboard } = useApp();
  const { toast } = useToast();
  const reduced = useReducedMotion();
  const [queue, setQueue] = useState<Card[]>([]);
  const [total, setTotal] = useState(0);
  const [done, setDone] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [deckTopic, setDeckTopic] = useState(topics[0]?.id || '');

  const load = useCallback(() => {
    setLoading(true);
    setDone(0);
    setFlipped(false);
    apiGet('/api/flashcards/due?limit=30')
      .then((data) => {
        setQueue(data.due || []);
        setTotal((data.dueCount || 0) + (data.freshCount || 0));
      })
      .catch(() => setQueue([]))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  const card = queue[0];
  const topicTitle = useMemo(() => topics.find((topic) => topic.id === card?.topicId)?.title, [topics, card?.topicId]);
  const forecast = dashboard?.memory?.examForecast;

  const grade = useCallback(async (quality: number) => {
    if (!card || busy || !flipped) return;
    setBusy(true);
    setQueue((prev) => prev.slice(1));
    setDone((value) => value + 1);
    setFlipped(false);
    haptic(quality < 3 ? 'medium' : 'success');
    try {
      await apiPost('/api/flashcards/review', { cardKey: card.cardKey, topicId: card.topicId, question: card.question, answer: card.answer, quality });
      void refresh();
    } catch (error) {
      setQueue((prev) => [card, ...prev]);
      setDone((value) => Math.max(0, value - 1));
      setFlipped(true);
      toast({ text: (error as Error).message || 'That grade did not save.', tone: 'error' });
    } finally {
      setBusy(false);
    }
  }, [busy, card, flipped, refresh, toast]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (!card || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === ' ' || event.key === 'Enter') {
        if (target?.closest('button, a')) return;
        event.preventDefault();
        setFlipped((value) => !value);
        return;
      }
      const choice = GRADES.find((item) => item.key === event.key);
      if (choice && flipped) { event.preventDefault(); void grade(choice.quality); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [card, flipped, grade]);

  const studyTopic = async () => {
    if (!deckTopic || busy) return;
    setBusy(true);
    try {
      const pack = await apiGet(`/api/learning/content/${encodeURIComponent(deckTopic)}`);
      const cards: Card[] = (pack.flashcards || []).map((item: { question: string; answer: string }) => ({
        cardKey: `${deckTopic}:${item.question}`, topicId: deckTopic, question: item.question, answer: item.answer, fresh: true,
      }));
      if (!cards.length) { toast({ text: 'That chapter has no cards yet.', tone: 'error' }); return; }
      setQueue(cards);
      setTotal(cards.length);
      setDone(0);
      setFlipped(false);
    } catch (error) {
      toast({ text: (error as Error).message || 'That deck could not open.', tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="card card-pad"><Skeleton kind="card" /><Skeleton kind="line" style={{ marginTop: 12 }} /></div>;
  }

  if (!card) {
    return (
      <div className="cards-station">
        <div className="cards-empty">
          <Orb size={84} state="idle" />
          <h2>{done ? 'Deck cleared' : 'Nothing due'}</h2>
          <p className="dim" style={{ maxWidth: '42ch' }}>
            {done ? `${done} card${done === 1 ? '' : 's'} graded. They will return exactly when recall would start to fade.` : 'Your recall schedule is satisfied. Pull a chapter’s cards in to add more.'}
          </p>
          <div className="row" style={{ gap: 8 }}>
            <Button variant="soft" icon={<RotateCcw size={15} />} onClick={load}>Check again</Button>
          </div>
          <div className="deck-pick">
            <Select label="Pull a chapter’s cards" value={deckTopic} onChange={(event) => setDeckTopic(event.target.value)}>
              {topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.module} · {topic.title}</option>)}
            </Select>
            <Button variant="primary" icon={<Layers size={15} />} onClick={() => void studyTopic()} disabled={busy || !deckTopic}>Open deck</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="cards-station">
      <header className="cards-head">
        <div className="row" style={{ gap: 8 }}>
          <Chip tone={card.fresh ? 'accent' : 'citron'}>{card.fresh ? 'New' : 'Due'}</Chip>
          {topicTitle && <span className="dim truncate" style={{ fontSize: 13 }}>{topicTitle}</span>}
        </div>
        <span className="mono">{done} / {Math.max(total, done + queue.length)}</span>
      </header>

      {forecast && forecast.projectedRetention !== null && (
        <p className="cards-forecast">
          Exam-day recall <b>{forecast.projectedRetention}%</b>
          {forecast.dueToday > 0 && <> → <b>{forecast.projectedIfDueCleared}%</b> once today’s {forecast.dueToday} are cleared</>}
        </p>
      )}

      <motion.div
        key={card.cardKey}
        className="deck"
        drag={reduced || !flipped || busy ? false : 'x'}
        dragMomentum={false}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.5}
        onDragEnd={(_, info) => {
          if (info.offset.x > 110 || info.velocity.x > 700) void grade(4);
          else if (info.offset.x < -110 || info.velocity.x < -700) void grade(1);
        }}
      >
        <button
          type="button"
          className={cx('flip-card', flipped && 'flipped')}
          onClick={() => { haptic('select'); setFlipped((value) => !value); }}
          aria-pressed={flipped}
          aria-label={flipped ? `Answer: ${card.answer}. Activate to see the question again.` : `Question: ${card.question}. Activate to reveal the answer.`}
        >
          <span className="flip-inner">
            <span className={cx('flip-face flip-front', card.question.length > 150 && 'long')} aria-hidden={flipped}>
              <span className="mono">Prompt</span>
              <strong><PlainText text={card.question} /></strong>
              <span className="flip-hint">Say it out loud, then tap</span>
            </span>
            <span className={cx('flip-face flip-back', card.answer.length > 150 && 'long')} aria-hidden={!flipped}>
              <span className="mono">Answer</span>
              <strong><PlainText text={card.answer} /></strong>
              <span className="flip-hint">How honest was that?</span>
            </span>
          </span>
        </button>
      </motion.div>

      <div className="grade-row" role="group" aria-label="Grade your recall">
        {GRADES.map((item) => (
          <button
            key={item.label}
            type="button"
            className={cx('grade', item.tone)}
            disabled={!flipped || busy}
            onClick={() => void grade(item.quality)}
          >
            <span className="grade-key mono">{item.key}</span>
            <b>{item.label}</b>
            <small>{formatInterval(fsrsPreviewIntervalDays(card, item.quality))}</small>
          </button>
        ))}
      </div>
      <p className="dim" style={{ fontSize: 12, textAlign: 'center' }}>
        <kbd className="kbd">Space</kbd> flip · <kbd className="kbd">1</kbd>–<kbd className="kbd">4</kbd> grade{flipped && !reduced ? ' · or swipe' : ''}
      </p>
    </div>
  );
}

/* ================================================================== EXAM */

type MockSummary = {
  id: string; course: string; status: string; totalQuestions: number;
  score: number | null; maxMarks: number | null; accuracy: number | null; createdAt: string; submittedAt: string | null;
};
type Mock = {
  id: string; course: string; status: string; createdAt: string;
  config: { count: number; minutes: number; totalMarks: number; negative: string };
  questions: CatalogQuestion[];
};
type MockResult = { score: number; maxMarks: number; correct: number; wrong: number; skipped: number; accuracy: number; pct: number; timeUsedSec: number };

const SUBJECTS: Record<string, string[]> = {
  'gate-cs': ['Operating Systems', 'DBMS', 'Algorithms', 'Computer Networks', 'Theory of Computation', 'Digital Logic', 'Computer Organization', 'Engineering Mathematics', 'Compiler Design', 'Data Structures'],
  'web-dev': ['HTML & CSS', 'JavaScript', 'TypeScript', 'React', 'Node.js', 'Databases', 'System Design'],
  'ai-ml': ['Mathematics', 'Classical ML', 'Deep Learning', 'NLP', 'Computer Vision', 'MLOps'],
};

function ExamStation() {
  const { goal } = useApp();
  const { toast } = useToast();
  const [list, setList] = useState<MockSummary[]>([]);
  const [subject, setSubject] = useState(SUBJECTS[goal]?.[0] || '');
  const [count, setCount] = useState(10);
  const [minutes, setMinutes] = useState(20);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState<Mock | null>(null);
  const [result, setResult] = useState<MockResult | null>(null);
  const questions = SUBJECTS[goal] || SUBJECTS['gate-cs'];

  const load = useCallback(() => {
    apiGet('/api/mock-exams').then((data) => setList(data.mocks || [])).catch(() => setList([]));
  }, []);
  useEffect(() => { load(); }, [load]);

  const create = async () => {
    setBusy(true);
    try {
      const mock: Mock = await apiPost('/api/mock-exams', { course: goal, subject, count });
      setActive(mock);
    } catch (error) {
      toast({ text: (error as Error).message || 'That paper could not be set.', tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const resume = async (id: string) => {
    try {
      const data = await apiGet(`/api/mock-exams/${id}`);
      setActive((data.mock || data) as Mock);
    } catch (error) {
      toast({ text: (error as Error).message || 'That paper could not open.', tone: 'error' });
    }
  };

  if (active) {
    return (
      <MockRunner
        mock={active}
        minutes={active.config?.minutes || minutes}
        onExit={() => { setActive(null); setResult(null); load(); }}
        onResult={(value) => setResult(value)}
        result={result}
      />
    );
  }

  return (
    <div className="exam-station">
      <div className="pad-grid">
        <article className="pad plate-pad-exam" style={{ gridColumn: 'span 2' }}>
          <div className="pad-glow warm" aria-hidden />
          <p className="mono">New paper</p>
          <h2 className="pad-title">Set the conditions</h2>
          <div className="exam-form">
            <Select label="Subject" value={subject} onChange={(event) => setSubject(event.target.value)}>
              {questions.map((item) => <option key={item} value={item}>{item}</option>)}
            </Select>
            <Select label="Questions" value={count} onChange={(event) => setCount(Number(event.target.value))}>
              {[5, 10, 15, 20].map((value) => <option key={value} value={value}>{value}</option>)}
            </Select>
            <Select label="Minutes" value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}>
              {[10, 20, 30, 45, 60].map((value) => <option key={value} value={value}>{value}</option>)}
            </Select>
          </div>
          <div className="row" style={{ gap: 12, marginTop: 4, flexWrap: 'wrap' }}>
            <Button variant="primary" icon={<Timer size={15} />} onClick={() => void create()} disabled={busy} loading={busy}>Sit the paper</Button>
            <span className="dim" style={{ fontSize: 12 }}>−⅓ per wrong answer · skipping is free · the clock submits for you</span>
          </div>
        </article>
      </div>

      <article className="queue-plate">
        <header><p className="mono">History</p><h3>Papers you have sat</h3></header>
        {list.length ? (
          <ul className="recent-list">
            {list.slice(0, 8).map((mock) => (
              <li key={mock.id}>
                <span className={cx('recent-mark', mock.status === 'submitted' ? 'ok' : 'pending')} aria-hidden>{mock.status === 'submitted' ? <Check size={12} /> : <Clock size={12} />}</span>
                <span className="grow">
                  <b style={{ fontSize: 13 }}>{mock.course?.replace('gate-cs', 'GATE CSE')} · {mock.totalQuestions} questions</b>
                  <small className="dim" style={{ display: 'block' }}>
                    {mock.submittedAt ? `${mock.score}/${mock.maxMarks} marks · ${Math.round((mock.accuracy || 0) * 100)}%` : `Started ${timeAgo(mock.createdAt)}`}
                  </small>
                </span>
                <Button size="sm" variant="soft" onClick={() => void resume(mock.id)}>
                  {mock.status === 'submitted' ? 'Review' : 'Resume'}
                </Button>
              </li>
            ))}
          </ul>
        ) : <p className="dim" style={{ fontSize: 13 }}>No papers yet. A paper is the honest test — set one above.</p>}
      </article>
    </div>
  );
}

function MockRunner({ mock, minutes, onExit, onResult, result }: {
  mock: Mock;
  minutes: number;
  onExit: () => void;
  onResult: (result: MockResult) => void;
  result: MockResult | null;
}) {
  const { toast } = useToast();
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [flag, setFlag] = useState<Set<string>>(new Set());
  const [index, setIndex] = useState(0);
  const [left, setLeft] = useState((mock.config?.minutes || minutes) * 60);
  const [submitting, setSubmitting] = useState(false);
  const [palette, setPalette] = useState(false);
  const answersRef = useRef<Record<string, number>>({});
  answersRef.current = answers;

  const submit = useCallback(async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const data = await apiPost(`/api/mock-exams/${mock.id}/submit`, { answers: answersRef.current, timeUsedSec: (mock.config?.minutes || minutes) * 60 - left });
      onResult(data.result || data);
      haptic('success');
    } catch (error) {
      toast({ text: (error as Error).message || 'Submission failed — your paper is still open.', tone: 'error' });
      setSubmitting(false);
    }
  }, [left, minutes, mock.config?.minutes, mock.id, onResult, submitting, toast]);

  useEffect(() => {
    if (result) return undefined;
    const timer = window.setInterval(() => {
      setLeft((value) => {
        if (value <= 1) { window.clearInterval(timer); void submit(); return 0; }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [result, submit]);

  if (result) {
    return (
      <div className="mock-result">
        <Orb size={80} state="idle" />
        <p className="mono">Paper closed</p>
        <h2 className="mock-score">{result.score}<span>/{result.maxMarks}</span></h2>
        <div className="mock-grid">
          <div><b className="num">{result.correct}</b><small>Correct</small></div>
          <div><b className="num">{result.wrong}</b><small>Wrong</small></div>
          <div><b className="num">{result.skipped}</b><small>Skipped</small></div>
          <div><b className="num">{Math.round(result.pct)}%</b><small>Score</small></div>
          <div><b className="num">{formatClock(result.timeUsedSec)}</b><small>Time</small></div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <Button variant="primary" onClick={onExit}>Back to the lab</Button>
        </div>
      </div>
    );
  }

  const question = mock.questions[index];
  const answered = Object.keys(answers).length;

  return (
    <div className="mock">
      <header className="mock-head">
        <button type="button" className="icon-btn" onClick={onExit} aria-label="Leave the paper"><ArrowLeft size={18} /></button>
        <div className="mock-timer" role="timer" aria-live="off">
          <Timer size={15} />
          <b className="num">{formatClock(left)}</b>
        </div>
        <span className="mono">{answered}/{mock.questions.length} answered</span>
        <Button size="sm" variant="soft" onClick={() => setPalette(true)}>Palette</Button>
      </header>

      {question && (
        <article className="runner-card">
          <div className="runner-meta">
            <span className="mono">Q{index + 1} / {mock.questions.length}</span>
            <Chip tone="outline">{question.subject}</Chip>
            <Chip tone="outline">{question.difficulty}</Chip>
            <span className="grow" />
            <Button size="sm" variant="ghost" icon={<Flame size={13} />} onClick={() => setFlag((prev) => { const next = new Set(prev); if (next.has(question.id)) next.delete(question.id); else next.add(question.id); return next; })}>
              {flag.has(question.id) ? 'Flagged' : 'Flag'}
            </Button>
          </div>
          <h2 className="runner-question"><PlainText text={question.question} /></h2>
          <RadioGroup
            label="Answer options"
            value={answers[question.id] === undefined ? null : String(answers[question.id])}
            onChange={(value) => setAnswers((prev) => ({ ...prev, [question.id]: Number(value) }))}
            options={question.options.map((option, optionIndex) => ({
              value: String(optionIndex),
              label: (
                <span className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
                  <span className="option-key mono">{String.fromCharCode(65 + optionIndex)}</span>
                  <span className="grow"><PlainText text={option} /></span>
                </span>
              ),
            }))}
          />
          <footer className="runner-foot">
            <Button variant="ghost" icon={<ArrowLeft size={15} />} onClick={() => setIndex((value) => Math.max(0, value - 1))} disabled={index === 0}>Previous</Button>
            <div className="row" style={{ gap: 8 }}>
              {index + 1 < mock.questions.length
                ? <Button variant="primary" iconRight={<ArrowRight size={15} />} onClick={() => setIndex((value) => value + 1)}>Next</Button>
                : <Button variant="primary" loading={submitting} onClick={() => void submit()}>Submit paper</Button>}
            </div>
          </footer>
        </article>
      )}

      <Sheet open={palette} onClose={() => setPalette(false)} title="Question palette" eyebrow={`${answered} answered · ${flag.size} flagged`}>
        <div className="palette-grid">
          {mock.questions.map((item, itemIndex) => (
            <button
              key={item.id}
              type="button"
              className={cx('palette-cell', answers[item.id] !== undefined && 'answered', flag.has(item.id) && 'flagged', itemIndex === index && 'current')}
              onClick={() => { setIndex(itemIndex); setPalette(false); }}
            >
              {itemIndex + 1}
            </button>
          ))}
        </div>
        <Button block variant="primary" style={{ marginTop: 16 }} loading={submitting} onClick={() => void submit()}>Submit now</Button>
      </Sheet>
    </div>
  );
}
