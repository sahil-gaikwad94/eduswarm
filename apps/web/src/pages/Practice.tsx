/**
 * Practice drills + place-quiz runner. The Hub (Skirmish sprints and timed
 * mock papers) is embedded as the Drills tab of the ONE Practice page
 * (pages/Agora.tsx); KitPractice is the embedded runner in its Quests tab.
 * This file's own Practice() shell now only serves as a fallback route.
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, Check, Clock, Eraser, EyeOff, Flag, Flame, Layers, Lock, Sparkles, Swords, Target, Timer, Wrench, X, Zap,
} from 'lucide-react';
import { preselectPractice, useApp } from '../app/store';
import { MODEL_TIMEOUT_MS, apiGet, apiPost } from '../lib/api';
import { loadCatalog, topicForQuestion, type CatalogFilters, type CatalogQuestion } from '../lib/catalog';
import { cx, formatClock, timeAgo } from '../lib/format';
import { haptic } from '../lib/haptics';
import { universeById } from '../lib/theme';
import { celebrate } from '../motion/celebrate';
import { Bar, HoldButton, Ring, Segmented } from '../motion/primitives';
import { Banner, Button, Card, Empty, RadioGroup, Skeleton, useToast } from '../components/primitives';
import { PlainText } from '../components/RichText';
import { ArtStage } from '../components/ArtStage';
import { TideStage } from '../components/TideStage';
import { tzOffsetMinutes } from '../features/profile/types';

type Session = { answered: number; correct: number; streak: number; best: number };
const EMPTY_SESSION: Session = { answered: 0, correct: 0, streak: 0, best: 0 };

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
type Autopsy = {
  quadrants: Record<string, number>; negativeLeakage: number; scoreIfWrongSkipped: number | null;
  repairTopics: string[]; recommendations: string[]; paceAvailable: boolean;
  perQuestion: Array<{ id: string; quadrant: string; timeSpentSec: number | null; subject: string; topic: string; marksLost?: number }>;
};
type MockSelection = number | number[] | null;
type ReviewRow = CatalogQuestion & { selected: MockSelection; isCorrect: boolean; delta: number; correctAnswers?: number[] };
const hasSelection = (value: MockSelection | undefined): boolean =>
  value !== undefined && value !== null && !(Array.isArray(value) && value.length === 0);

export function Practice() {
  const { page } = useApp();
  if (page === 'kit-practice') return <KitPractice />;
  return <Hub />;
}

/** The Drills tab content on the merged Practice page. */
export { Hub as PracticeHub };

/* ------------------------------------------------------------------- hub */

function Hub() {
  const { goal, dashboard, navigate } = useApp();
  const [mode, setMode] = useState<'sprint' | 'mocks'>('sprint');
  const [session, setSession] = useState<Session>(EMPTY_SESSION);
  const [exam, setExam] = useState(false);
  const universe = universeById(goal);
  const accuracy = session.answered ? Math.round((session.correct / session.answered) * 100) : 0;
  const sprint = mode === 'sprint';

  // A paper in progress owns the whole screen: no stage, no mode switcher.
  // Still-water poster only (canvas=false): the Practice page hero already
  // carries the one live tide canvas on this screen.
  return (
    <>
      {!exam && (
        <TideStage variant="chop" canvas={false} className="practice-stage">
          <p className="tide-kicker">Drills · {universe.short}</p>
          <h2 className="tide-title">{sprint ? 'Practice drills' : 'Timed papers'}</h2>
          <p className="tide-sub">
            {sprint
              ? 'One question at a time, graded straight away. Every attempt feeds mastery, XP and your repair list.'
              : 'A real paper against the clock, with negative marking. Every miss joins the repair list.'}
          </p>
          <div className="tide-chips">
            {sprint ? (
              <>
                <span className="tide-chip"><Target size={15} aria-hidden /> {session.answered} attempts</span>
                <span className="tide-chip"><Flame size={15} aria-hidden /> {session.streak} in a row</span>
                <span className="tide-chip"><Check size={15} aria-hidden /> {session.answered ? `${accuracy}% accuracy` : 'No attempts yet'}</span>
              </>
            ) : (
              <>
                <span className="tide-chip"><Timer size={15} aria-hidden /> <PlainText text="−⅓ for a wrong answer" /></span>
                <span className="tide-chip"><Clock size={15} aria-hidden /> The clock submits for you</span>
                <span className="tide-chip"><Check size={15} aria-hidden /> Skipping is free</span>
              </>
            )}
          </div>
        </TideStage>
      )}

      {!exam && (
        <div className="practice-modes">
          <Segmented
            label="Drills mode"
            value={mode}
            onChange={(id) => setMode(id as 'sprint' | 'mocks')}
            items={[
              { id: 'sprint', label: 'Drills', icon: <Zap size={16} /> },
              { id: 'mocks', label: 'Timed papers', icon: <Swords size={16} /> },
            ]}
          />
        </div>
      )}

      {/* Rockpool/undertow gates live in the Practice page head (Agora.tsx). */}

      {sprint ? <Sprint onSession={setSession} /> : <Mocks onExam={setExam} />}
    </>
  );
}

/* ---------------------------------------------------------------- sprint */

function Sprint({ onSession }: { onSession: (session: Session) => void }) {
  const { goal, topics, selected, guest, openSignIn, requireAccount, refresh } = useApp();
  const { toast } = useToast();
  const [questions, setQuestions] = useState<CatalogQuestion[]>([]);
  const [filters, setFilters] = useState<CatalogFilters>({ subjects: [], topics: [], years: [], difficulties: [] });
  const [subject, setSubject] = useState('all');
  const [topic, setTopic] = useState('all');
  const [year, setYear] = useState('all');
  const [difficulty, setDifficulty] = useState('all');
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [verdicts, setVerdicts] = useState<Record<string, { correct: boolean; correctIndex: number | null; explanation: string }>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [adaptive, setAdaptive] = useState<string | null>(null);
  const [adaptiveSeen, setAdaptiveSeen] = useState<string[]>([]);
  const [session, setSession] = useState<Session>(EMPTY_SESSION);

  useEffect(() => { onSession(session); }, [session, onSession]);

  // One Sparks summary per completed sprint. The API qualifies, caps and
  // credits the streak; the browser only reports what it observed.
  const sessionStartRef = useRef(Date.now());
  const sessionDoneRef = useRef(false);
  const sessionIdRef = useRef(`sprint-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  useEffect(() => {
    if (guest || sessionDoneRef.current || !questions.length || session.answered < questions.length) return;
    sessionDoneRef.current = true;
    void apiPost('/api/practice/attempts', {
      sessionComplete: true,
      activity: 'practice',
      sessionId: sessionIdRef.current,
      answered: session.answered,
      correct: session.correct,
      elapsedMs: Date.now() - sessionStartRef.current,
      tzOffsetMinutes: tzOffsetMinutes(),
    }).then(() => refresh()).catch(() => undefined);
  }, [guest, questions.length, refresh, session]);

  const load = useCallback(async (next: { subject: string; topic: string; year: string; difficulty: string }) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ course: goal, source: 'all', subject: next.subject, topic: next.topic, year: next.year, difficulty: next.difficulty });
      const data = await apiGet(`/api/quiz/catalog?${params}`);
      // Multi-select (MSQ) items need the Concept Check / Arena surfaces; the
      // single-answer Sprint runner keeps MCQ items only until MSQ lands here.
      setQuestions((data.questions || []).filter((item: CatalogQuestion) => item.kind !== 'msq'));
      setFilters(data.filters || { subjects: [], topics: [], years: [], difficulties: [] });
      setIndex(0);
      setAnswers({});
      setVerdicts({});
      setAdaptive(null);
      setSession(EMPTY_SESSION);
      sessionDoneRef.current = false;
      sessionStartRef.current = Date.now();
      sessionIdRef.current = `sprint-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    } catch (e) {
      setError((e as Error).message || 'Unable to load questions.');
    } finally {
      setLoading(false);
    }
  }, [goal]);

  useEffect(() => {
    setSubject('all');
    setTopic('all');
    setYear('all');
    setDifficulty('all');
    void load({ subject: 'all', topic: 'all', year: 'all', difficulty: 'all' });
  }, [load]);

  const q = questions[index];
  const picked = q ? answers[q.id] : undefined;
  const verdict = q ? verdicts[q.id] : undefined;

  const go = useCallback((delta: number) => {
    setIndex((current) => Math.min(questions.length - 1, Math.max(0, current + delta)));
  }, [questions.length]);

  // Grading is server-side (audit M2): the catalog carries no answers.
  // Guests grade statelessly; signed-in learners persist an attempt and
  // render the verdict the server returns.
  const answer = useCallback(async (option: number) => {
    if (!q || picked !== undefined) return;
    setAnswers((prev) => ({ ...prev, [q.id]: option }));
    let result: { correct: boolean; correctIndex: number | null; explanation: string } | null = null;
    try {
      if (guest) {
        const graded = await apiPost('/api/quiz/grade', { questionId: q.id, selectedIndex: option });
        result = { correct: Boolean(graded.correct), correctIndex: typeof graded.correctIndex === 'number' ? graded.correctIndex : null, explanation: String(graded.explanation || '') };
      } else {
        const saved = await apiPost('/api/practice/attempts', {
          topicId: topicForQuestion(q, topics, selected?.id),
          questionId: q.id,
          selectedAnswer: q.options[option],
          tzOffsetMinutes: tzOffsetMinutes(),
        });
        const attempt = saved.attempt || {};
        result = {
          correct: Boolean(attempt.correct),
          correctIndex: typeof attempt.correctIndex === 'number' ? attempt.correctIndex : null,
          explanation: String(attempt.solution?.whyItWorks || saved.explanation || ''),
        };
        void refresh();
      }
    } catch (e) {
      // Grading failed (e.g. the server rejected the attempt): un-pick so
      // the learner can retry instead of sitting on a dead selection.
      setAnswers((prev) => { const next = { ...prev }; delete next[q.id]; return next; });
      toast({ text: (e as Error).message || 'That answer could not be graded — try again.', tone: 'error' });
      return;
    }
    if (!result) return;
    const settled = result;
    setVerdicts((prev) => ({ ...prev, [q.id]: settled }));
    setSession((prev) => {
      const streak = settled.correct ? prev.streak + 1 : 0;
      return { answered: prev.answered + 1, correct: prev.correct + (settled.correct ? 1 : 0), streak, best: Math.max(prev.best, streak) };
    });
    if (settled.correct) haptic('success');
    else haptic('error');
    if (settled.correct) {
      const streak = session.streak + 1;
      if (streak === 3 || streak === 5 || streak === 10) celebrate('streak');
    }
  }, [guest, picked, q, refresh, selected?.id, session.streak, topics, toast]);

  const nextBest = async () => {
    if (!requireAccount()) return;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ course: goal, subject, topic });
      if (adaptiveSeen.length) params.set('exclude', adaptiveSeen.join(','));
      const data = await apiGet(`/api/practice/adaptive?${params}`);
      if (!data.question) {
        setQuestions([]);
        setError(data.reason || 'No adaptive question is available for these filters.');
        return;
      }
      setQuestions([data.question]);
      setAdaptiveSeen((prev) => [...prev, data.question.id]);
      setIndex(0);
      setAnswers({});
      setVerdicts({});
      setAdaptive(data.strategy || 'build-recall');
    } catch (e) {
      setError((e as Error).message || 'Unable to find a next question.');
    } finally {
      setLoading(false);
    }
  };

  // 1–4 answer, arrows move. Never while the learner is typing or choosing a filter.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (event.metaKey || event.ctrlKey || event.altKey || !q) return;
      const number = Number(event.key);
      if (number >= 1 && number <= q.options.length) { event.preventDefault(); answer(number - 1); return; }
      if (event.key === 'Enter' && target?.closest('button, a')) return; // let the focused control act
      if (event.key === 'ArrowRight' || event.key === 'Enter') { event.preventDefault(); go(1); }
      if (event.key === 'ArrowLeft') { event.preventDefault(); go(-1); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [answer, go, q]);

  const select = (kind: 'subject' | 'topic' | 'year' | 'difficulty', value: string) => {
    const next = { subject, topic, year, difficulty, [kind]: value };
    if (kind === 'subject') next.topic = 'all';
    setSubject(next.subject);
    setTopic(next.topic);
    setYear(next.year);
    setDifficulty(next.difficulty);
    void load(next);
  };

  const accuracy = session.answered ? Math.round((session.correct / session.answered) * 100) : 0;

  return (
    <div className="practice-layout">
      <div className="practice-main">
        {guest && (
          <Banner
            icon={<Lock size={18} />}
            title="Guest preview — the question bank is open."
            action={<Button size="sm" onClick={() => openSignIn(true)}>Sign in free</Button>}
          >
            Sign in to save streaks, earn XP and build your rematch list.
          </Banner>
        )}

        {error && !loading ? (
          <Card>
            <Empty
              title="Questions could not load"
              text={error}
              action={<Button variant="secondary" onClick={() => void load({ subject, topic, year, difficulty })}>Try again</Button>}
            />
          </Card>
        ) : loading ? (
          <Card className="question-card" aria-busy="true" aria-label="Loading questions">
            <Skeleton kind="pill" />
            <Skeleton kind="title" />
            <Skeleton /><Skeleton /><Skeleton /><Skeleton />
          </Card>
        ) : q ? (
          <Card className="question-card animate-rise">
            <div className="q6-top">
              <span className="q6-kicker">Drill — {q.subject}</span>
              {session.streak > 0 && <span className="q6-streak"><Flame size={13} aria-hidden /> {session.streak} in a row</span>}
            </div>
            <Bar value={questions.length ? (index + 1) / questions.length : 0} label={`Question ${index + 1} of ${questions.length}`} />
            <div className="q6-countrow">
              <span className="q6-count">Question {index + 1} of {questions.length}</span>
              <span className="q6-facts">{q.source === 'gate-pyq' ? `${`PYQ ${q.year || ''}`.trim()} · ` : ''}{q.topic} · {q.marks || 1} mark{(q.marks || 1) > 1 ? 's' : ''} · {q.difficulty}</span>
            </div>
            {adaptive && (
              <p className="adaptive-note">
                <Sparkles size={14} />
                {adaptive === 'repair-repeated-mistake' ? 'Rematch: a question you missed before.' : 'Chosen to build recall in this filter.'}
              </p>
            )}
            <h2 className="question-text"><PlainText text={q.question} /></h2>
            <div className="options" role="group" aria-label="Answer options">
              {q.options.map((option, i) => {
                const state = picked === undefined ? '' : verdict ? (i === verdict.correctIndex ? 'correct' : i === picked ? 'incorrect' : '') : '';
                return (
                  <button key={option} type="button" className={cx('option', state)} aria-disabled={picked !== undefined} onClick={() => void answer(i)}>
                    <span className="option-key">{String.fromCharCode(65 + i)}</span>
                    <PlainText text={option} />
                  </button>
                );
              })}
            </div>
            {picked === undefined && (
              <p className="muted" style={{ fontFamily: 'var(--font-serif)', fontStyle: 'italic', marginTop: 14 }}>Pick an answer. Wrong ones join your repair set.</p>
            )}
            {picked !== undefined && verdict && (
              <div className={cx('feedback', verdict.correct ? 'good' : 'bad')} role="status">
                <b>{verdict.correct ? 'Correct.' : 'Not quite — here is why.'}</b>
                <p><PlainText text={verdict.explanation} /></p>
                {!verdict.correct && !guest && <small>Filed for a rematch.</small>}
                {guest && (
                  <small>
                    <button type="button" className="link" onClick={() => openSignIn(true)}>Sign in</button> to save this attempt.
                  </small>
                )}
              </div>
            )}
            <div className="question-actions">
              <Button variant="secondary" icon={<ArrowLeft size={16} />} disabled={index === 0} onClick={() => go(-1)}>Previous</Button>
              <span className="grow" />
              {picked === undefined && !adaptive && (
                <Button variant="secondary" disabled={index >= questions.length - 1} onClick={() => go(1)}>Skip</Button>
              )}
              {adaptive ? (
                <Button icon={<Sparkles size={16} />} onClick={() => void nextBest()}>Next best question</Button>
              ) : picked !== undefined ? (
                <Button iconRight={<ArrowRight size={16} />} disabled={index >= questions.length - 1} onClick={() => go(1)}>Next</Button>
              ) : null}
            </div>
          </Card>
        ) : (
          <Card>
            <Empty
              title="No questions match these filters"
              text="Try another subject, topic or difficulty."
              action={<Button variant="secondary" onClick={() => select('subject', 'all')}>Reset filters</Button>}
            />
          </Card>
        )}
      </div>

      <aside className="practice-side" aria-label="Practice details">
        <Card className="filter-card">
          <p className="eyebrow">Filter</p>
          <Filter label="Subject" value={subject} onChange={(value) => select('subject', value)} options={filters.subjects} all="All subjects" />
          <Filter label="Topic" value={topic} onChange={(value) => select('topic', value)} options={filters.topics} all="All topics" />
          <Filter label="Year" value={year} onChange={(value) => select('year', value)} options={filters.years.map(String)} all="All years" />
          <Filter label="Difficulty" value={difficulty} onChange={(value) => select('difficulty', value)} options={filters.difficulties} all="All levels" />
          <Button variant="soft" block icon={<Sparkles size={16} />} onClick={() => void nextBest()}>Next best question</Button>
          <small className="muted">Adaptive: the question that helps most right now.</small>
        </Card>

        <Card>
          <p className="eyebrow">This session</p>
          <div className="session-stats">
            <div><b>{session.answered}</b><small>attempts</small></div>
            <div><b>{session.answered ? `${accuracy}%` : '—'}</b><small>accuracy</small></div>
            <div><b>{session.best}</b><small>best streak</small></div>
          </div>
          <p className="muted keys-hint">
            Keys: <kbd className="kbd">1</kbd>–<kbd className="kbd">4</kbd> answer · <kbd className="kbd"><ArrowLeft size={11} /></kbd> <kbd className="kbd"><ArrowRight size={11} /></kbd> move
          </p>
        </Card>
      </aside>
    </div>
  );
}

function Filter({ label, value, onChange, options, all }: { label: string; value: string; onChange: (value: string) => void; options: string[]; all: string }) {
  const id = useId();
  return (
    <label className="field" htmlFor={id}>
      <span className="field-label">{label}</span>
      <select id={id} className="select" value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="all">{all}</option>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </label>
  );
}

/* ----------------------------------------------------------------- mocks */

function Mocks({ onExam }: { onExam: (active: boolean) => void }) {
  const { goal, guest, openSignIn, requireAccount, refresh, navigate, topics, selected } = useApp();
  const { toast } = useToast();
  const [list, setList] = useState<MockSummary[]>([]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [subject, setSubject] = useState('all');
  const [count, setCount] = useState(10);
  const [active, setActive] = useState<Mock | null>(null);
  const [answers, setAnswers] = useState<Record<string, MockSelection>>({});
  const [flagged, setFlagged] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [deadline, setDeadline] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [result, setResult] = useState<MockResult | null>(null);
  const [review, setReview] = useState<ReviewRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [autopsy, setAutopsy] = useState<Autopsy | null>(null);
  const [rebalanceBusy, setRebalanceBusy] = useState(false);
  const [rebalancePlan, setRebalancePlan] = useState<Array<{ title: string; minutes?: number }> | null>(null);
  // Blind mode hides marks, syllabus tags and palette state while the paper
  // runs, so the attempt is judged on the question alone. Persisted per device.
  const [blind, setBlind] = useState<boolean>(() => {
    try { return localStorage.getItem('eduswarm.arena.blind_papers') === '1'; } catch { return false; }
  });
  const toggleBlind = () => setBlind((prev) => {
    try { localStorage.setItem('eduswarm.arena.blind_papers', prev ? '0' : '1'); } catch { /* private mode */ }
    return !prev;
  });
  const [mintBusy, setMintBusy] = useState(false);
  const autoSubmitted = useRef(false);
  // Per-question pace for the exam autopsy: settled on every clock tick.
  const paceRef = useRef<Record<string, number>>({});
  const currentQidRef = useRef<string | null>(null);
  const lastTickRef = useRef<number>(Date.now());
  const settlePace = useCallback(() => {
    const nowMs = Date.now();
    const delta = Math.min(15, Math.max(0, (nowMs - lastTickRef.current) / 1000));
    lastTickRef.current = nowMs;
    const qid = currentQidRef.current;
    if (qid && delta > 0) paceRef.current[qid] = (paceRef.current[qid] || 0) + delta;
  }, []);

  const loadList = useCallback(() => {
    if (guest) return;
    apiGet('/api/mock-exams').then((data) => setList(data.mocks || [])).catch(() => {});
  }, [guest]);

  useEffect(() => {
    loadList();
    loadCatalog(goal)
      .then((questions) => setSubjects([...new Set(questions.map((question) => question.subject))].sort()))
      .catch(() => {});
  }, [goal, loadList]);

  useEffect(() => {
    currentQidRef.current = active?.questions[index]?.id ?? null;
  }, [active, index]);

  const begin = (mock: Mock) => {
    autoSubmitted.current = false;
    paceRef.current = {};
    lastTickRef.current = Date.now();
    currentQidRef.current = mock.questions[0]?.id ?? null;
    setAutopsy(null);
    setRebalancePlan(null);
    setActive(mock);
    setAnswers({});
    setFlagged([]);
    setIndex(0);
    setResult(null);
    setReview([]);
    setOpen(null);
    const total = (mock.config?.minutes || 20) * 60;
    setDeadline(Date.now() + total * 1000);
    setSecondsLeft(total);
  };

  // The latest answers and the clock live in refs so the ticking interval can
  // auto-submit at zero without being torn down and rebuilt every second.
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const leftRef = useRef(secondsLeft);
  leftRef.current = secondsLeft;
  const submitting = useRef(false);

  const submit = useCallback(async () => {
    if (!active || result || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    try {
      settlePace();
      const total = (active.config?.minutes || 20) * 60;
      const data = await apiPost(`/api/mock-exams/${active.id}/submit`, { answers: answersRef.current, timeUsedSec: total - leftRef.current, timeSpentSec: { ...paceRef.current } });
      setResult(data.result);
      setAutopsy(data.autopsy || data.result?.autopsy || null);
      setReview(data.review || []);
      loadList();
      void refresh();
      if (data.result?.pct >= 60) celebrate('level');
      else haptic('success');
    } catch (e) {
      autoSubmitted.current = false;
      toast({ text: (e as Error).message || 'We could not submit that paper.', tone: 'error' });
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }, [active, loadList, refresh, result, toast]);

  useEffect(() => {
    if (!active || result) return undefined;
    const timer = window.setInterval(() => {
      settlePace();
      const left = Math.max(0, Math.round((deadline - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left <= 0 && !autoSubmitted.current) {
        autoSubmitted.current = true;
        void submit();
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [active, deadline, result, submit]);

  const create = async () => {
    if (!requireAccount()) return;
    setBusy(true);
    try {
      const mock: Mock = await apiPost('/api/mock-exams', { course: goal, subject, count });
      begin(mock);
    } catch (e) {
      toast({ text: (e as Error).message || 'We could not build that paper.', tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const openPast = async (id: string) => {
    const data = await apiGet(`/api/mock-exams/${id}`).catch(() => null);
    if (!data) return;
    if (data.status === 'submitted') {
      setActive(data);
      setResult(data.result);
      setAutopsy(data.result?.autopsy || null);
      if (!data.result?.autopsy) {
        apiGet(`/api/mock-exams/${id}/autopsy`).then((a) => setAutopsy(a.autopsy || null)).catch(() => {});
      }
      setRebalancePlan(null);
      setReview(data.review || []);
      setAnswers(data.answers || {});
      setIndex(0);
      setOpen(null);
    } else {
      begin(data);
    }
  };

  const rebalance = async () => {
    if (!active || rebalanceBusy) return;
    setRebalanceBusy(true);
    try {
      const data = await apiPost(`/api/mock-exams/${active.id}/rebalance`, {}, { timeoutMs: MODEL_TIMEOUT_MS });
      setAutopsy(data.autopsy || autopsy);
      setRebalancePlan(data.plan?.blocks || []);
      toast({ text: 'Your week is rebalanced — today’s quest is updated.', tone: 'success' });
      void refresh();
    } catch (e) {
      toast({ text: (e as Error).message || 'Could not rebalance this week.', tone: 'error' });
    } finally {
      setRebalanceBusy(false);
    }
  };

  // Every wrong, attempted question becomes one minted Undertow card (the
  // FSRS-6 repair queue). Idempotent server-side: re-sending is a no-op.
  const misses = review.filter((row) => !row.isCorrect && hasSelection(row.selected));
  const sendMissesToUndertow = async () => {
    if (mintBusy || !misses.length) return;
    setMintBusy(true);
    let added = 0;
    try {
      for (const row of misses) {
        const key = row.correctAnswers?.length ? row.correctAnswers : typeof row.answer === 'number' ? [row.answer] : [];
        const answerText = key.map((i) => row.options[i]).filter(Boolean).join(' · ');
        const topicId = topicForQuestion(row, topics, selected?.id);
        if (!answerText || !topicId) continue;
        const saved = await apiPost('/api/flashcards/mint', {
          cardKey: `paper:${row.id}`,
          topicId,
          question: row.question,
          answer: answerText,
        });
        if (saved.created) added += 1;
      }
      toast({
        text: added ? `${added} miss${added === 1 ? '' : 'es'} sent to Undertow.` : 'Those misses are already in Undertow.',
        tone: 'success',
      });
    } catch (e) {
      toast({ text: (e as Error).message || 'Could not mint repair cards.', tone: 'error' });
    } finally {
      setMintBusy(false);
    }
  };

  const questions = active?.questions || [];
  const current = questions[index];
  const total = (active?.config?.minutes || 20) * 60;

  // Tell the hub to clear the stage while a paper (or its result) is on screen.
  useEffect(() => {
    onExam(Boolean(active));
    return () => onExam(false);
  }, [active, onExam]);

  /* ---- an exam in progress: one question, one clock, no distractions ---- */
  if (active && current && !result) {
    const answeredCount = questions.filter((question) => hasSelection(answers[question.id])).length;
    const low = secondsLeft < 60;
    const standing = questions.length - answeredCount;
    const isMsq = current.kind === 'msq';
    const msqPicks = Array.isArray(answers[current.id]) ? answers[current.id] as number[] : [];
    const toggleMsqOption = (optionIndex: number) => {
      haptic('select');
      setAnswers((prev) => {
        const mine = Array.isArray(prev[current.id]) ? prev[current.id] as number[] : [];
        const next = mine.includes(optionIndex) ? mine.filter((i) => i !== optionIndex) : [...mine, optionIndex].sort((a, b) => a - b);
        return { ...prev, [current.id]: next.length ? next : null };
      });
    };
    return (
      <div className="mock-exam">
        <div className="mock-top">
          <button type="button" className="back-link" onClick={() => { setActive(null); loadList(); }}>
            <ArrowLeft size={16} /> Retreat (answers are not submitted)
          </button>
          <div className="mock-top-tools">
            <button type="button" className="blind-toggle" aria-pressed={blind} onClick={toggleBlind} title="Hide marks, syllabus tags and palette state until you submit">
              <EyeOff size={14} aria-hidden /> Blind mode
            </button>
            <div className="mock-clock">
              <Ring value={secondsLeft / Math.max(1, total)} size={56} stroke={6} tone={low ? 'flame' : ''} label="Time remaining" />
              <div>
                <b className={cx(low && 'danger')}>{formatClock(secondsLeft)}</b>
                <small>Question {index + 1} of {questions.length}{blind ? '' : ` · ${answeredCount} answered`}</small>
              </div>
            </div>
          </div>
        </div>

        <div className="boss">
          <span className="boss-face" aria-hidden>
            <img src={`${import.meta.env.BASE_URL}art/boss.webp`} width={549} height={538} alt="" />
          </span>
          <div className="boss-copy">
            <b>{universeById(active.course).title} paper</b>
            <small>
              {standing
                ? `${standing} question${standing === 1 ? '' : 's'} left · ${flagged.length} flagged`
                : `Every question answered · ${flagged.length} flagged — submit when ready`}
            </small>
          </div>
          <Bar className="boss-hp" value={standing / Math.max(1, questions.length)} label="Questions left" />
        </div>

        <div className="mock-layout">
          <Card className="question-card">
            <div className="question-meta">
              {!blind && <span>{current.subject} · {current.topic}</span>}
              {!blind && <span>{current.marks || 1} mark{(current.marks || 1) > 1 ? 's' : ''}</span>}
              <span className={cx('pill', isMsq ? 'pill-accent' : 'pill-warning')}>
                {isMsq ? <PlainText text="MSQ · select all · no negative" /> : <PlainText text="−⅓ if wrong" />}
              </span>
            </div>
            <h2 className="question-text">{current.question}</h2>
            {isMsq ? (
              <div className="options" role="group" aria-label="Select all correct answers">
                {current.options.map((option, i) => {
                  const picked = msqPicks.includes(i);
                  return (
                    <button
                      key={i}
                      type="button"
                      role="checkbox"
                      aria-checked={picked}
                      className={cx('option', picked && 'selected')}
                      onClick={() => toggleMsqOption(i)}
                    >
                      <span className={cx('option-key', 'square')}>{picked ? <Check size={12} aria-hidden /> : String.fromCharCode(65 + i)}</span>
                      <PlainText text={option} />
                    </button>
                  );
                })}
              </div>
            ) : (
              <RadioGroup
                className="options"
                ariaLabel="Answer options"
                options={current.options.map((option, i) => ({ value: String(i), label: option }))}
                value={typeof answers[current.id] === 'number' ? String(answers[current.id]) : ''}
                onChange={(value) => { haptic('select'); setAnswers((prev) => ({ ...prev, [current.id]: Number(value) })); }}
                optionClassName={(_option, selected) => cx('option', selected && 'selected')}
                renderOption={(option) => (
                  <>
                    <span className="option-key">{String.fromCharCode(65 + Number(option.value))}</span>
                    <PlainText text={option.label as string} />
                  </>
                )}
              />
            )}
            <div className="question-actions">
              <Button
                variant="ghost"
                icon={<Eraser size={16} />}
                disabled={!hasSelection(answers[current.id])}
                onClick={() => setAnswers((prev) => ({ ...prev, [current.id]: null }))}
              >
                Clear
              </Button>
              <Button
                variant="secondary"
                icon={<Flag size={16} />}
                onClick={() => setFlagged((prev) => (prev.includes(current.id) ? prev.filter((id) => id !== current.id) : [...prev, current.id]))}
              >
                {flagged.includes(current.id) ? 'Flagged' : 'Flag for review'}
              </Button>
              <span className="grow" />
              <Button variant="secondary" icon={<ArrowLeft size={16} />} disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>Previous</Button>
              <Button iconRight={<ArrowRight size={16} />} disabled={index >= questions.length - 1} onClick={() => setIndex((i) => i + 1)}>Save & next</Button>
            </div>
          </Card>

          <aside className="mock-palette card" aria-label="Question palette">
            <p className="eyebrow">Palette</p>
            <div className="palette-grid">
              {questions.map((question, i) => (
                <button
                  key={question.id}
                  type="button"
                  className={cx(
                    'palette-dot',
                    i === index && 'current',
                    !blind && hasSelection(answers[question.id]) && 'answered',
                    !blind && flagged.includes(question.id) && 'flagged',
                  )}
                  onClick={() => setIndex(i)}
                  aria-label={`Question ${i + 1}${!blind && flagged.includes(question.id) ? ', flagged' : ''}`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            {!blind && (
              <ul className="palette-legend">
                <li><i className="answered" /> Answered</li>
                <li><i className="flagged" /> Flagged</li>
                <li><i /> Not visited</li>
              </ul>
            )}
            <HoldButton className="btn-ink" onConfirm={() => void submit()} disabled={busy}>
              {busy ? 'Submitting…' : 'Hold to submit'}
            </HoldButton>
            <small className="muted">{questions.length - answeredCount} unanswered · the clock submits for you at zero.</small>
          </aside>
        </div>
      </div>
    );
  }

  /* ------------------------------- result ------------------------------- */
  if (active && result) {
    return (
      <div className="mock-result">
        <button type="button" className="back-link" onClick={() => { setActive(null); setResult(null); setReview([]); loadList(); }}>
          <ArrowLeft size={16} /> Back to drills
        </button>
        <ArtStage art={result.pct >= 60 ? 'win' : 'retreat'} view="right" className="result-stage">
          <div className="stage-content result-hero">
            <div>
              <p className="stage-eyebrow">Result</p>
              <h1 className="stage-title">{result.pct >= 60 ? 'Paper complete' : 'Below the line'}</h1>
              <p className="stage-sub">
                {result.pct >= 60
                  ? `${result.score} of ${result.maxMarks} marks — the paper is yours.`
                  : `${Math.max(1, Math.round(result.maxMarks * 0.6 - result.score))} marks short of the 60% line.`}
              </p>
            </div>
            <p className="stage-num">{result.pct}<span>%</span></p>
            <Bar className="boss-hp" tone="on-stage" value={Math.max(0, 1 - result.pct / 60)} label="Marks short of the 60% line" />
          </div>
        </ArtStage>
        <Card className="result-card">
          <Ring value={result.pct / 100} size={132} stroke={12} tone={result.pct >= 60 ? 'mastered' : result.pct >= 35 ? 'developing' : 'nascent'} label={`Score ${result.pct}%`}>
            <div className="result-ring-label">
              <b>{result.score}</b>
              <small>of {result.maxMarks}</small>
            </div>
          </Ring>
          <div className="result-copy">
            <p className="eyebrow">Scorecard</p>
            <h2>{result.pct >= 60 ? 'Solid paper.' : result.pct >= 35 ? 'Close to the line.' : 'This is where the marks are.'}</h2>
            <p className="muted">
              {result.correct} correct · {result.wrong} wrong · {result.skipped} skipped · {result.accuracy}% accuracy
              {result.timeUsedSec ? ` · ${formatClock(result.timeUsedSec)} used` : ''}. Wrong answers joined your rematch list.
            </p>
            <div className="row wrap">
              <Button variant="secondary" onClick={() => { setActive(null); setResult(null); setReview([]); loadList(); }}>Back to drills</Button>
              <Button variant="soft" onClick={() => { setActive(null); setResult(null); setReview([]); }}>New crossing</Button>
            </div>
          </div>
        </Card>

        {autopsy && (
          <Card className="autopsy-card">
            <p className="eyebrow">Exam autopsy</p>
            <h2>Where the marks leaked</h2>
            <div className="autopsy-grid" role="group" aria-label="Pace by outcome">
              {([
                ['fast-correct', 'Fast · right', 'automatic — keep'],
                ['slow-correct', 'Slow · right', 'expensive wins'],
                ['fast-wrong', 'Fast · wrong', 'careless leaks'],
                ['slow-wrong', 'Slow · wrong', 'concept gaps'],
              ] as const).map(([key, label, hint]) => (
                <div className={cx('autopsy-cell', key)} key={key}>
                  <b>{autopsy.quadrants[key] ?? 0}</b>
                  <span>{label}</span>
                  <small>{hint}</small>
                </div>
              ))}
            </div>
            <p className="muted">
              Negative-mark leakage: <b>−{autopsy.negativeLeakage}</b>
              {autopsy.scoreIfWrongSkipped !== null ? <> — skipping every wrong guess would have scored {autopsy.scoreIfWrongSkipped}</> : ''}
              {!autopsy.paceAvailable ? ' · pace quadrants use the paper’s fair pace (per-question timing unavailable)' : ''}.
            </p>
            <ul className="autopsy-recs">
              {autopsy.recommendations.map((line, i) => <li key={i}>{line}</li>)}
            </ul>
            {rebalancePlan ? (
              <div className="autopsy-plan" role="status">
                <b>Rebalanced today:</b>
                <ul>
                  {rebalancePlan.map((block, i) => <li key={i}>{block.title} · {block.minutes || 15}m</li>)}
                </ul>
                <Button variant="soft" onClick={() => navigate('plan')}>Open today’s plan</Button>
              </div>
            ) : (
              <div className="row wrap" style={{ gap: 8 }}>
                <Button variant="secondary" icon={<Wrench size={16} />} disabled={rebalanceBusy} onClick={() => void rebalance()}>
                  {rebalanceBusy ? 'Rebalancing…' : 'Rebalance my week'}
                </Button>
                <Button
                  variant="soft"
                  icon={<Layers size={16} />}
                  disabled={mintBusy || !misses.length}
                  onClick={() => void sendMissesToUndertow()}
                >
                  {mintBusy
                    ? 'Sending…'
                    : misses.length
                      ? `Send ${misses.length} miss${misses.length === 1 ? '' : 'es'} to Undertow`
                      : 'No misses to send'}
                </Button>
              </div>
            )}
          </Card>
        )}

        <div className="review-list">
          {review.map((row, i) => {
            const correctSet = new Set(row.correctAnswers?.length ? row.correctAnswers : typeof row.answer === 'number' ? [row.answer] : []);
            const mineSet = new Set(Array.isArray(row.selected) ? row.selected : row.selected === null ? [] : [row.selected]);
            const skipped = row.selected === null;
            return (
              <Card className="review-row" key={row.id}>
                <button type="button" className="review-toggle" aria-expanded={open === row.id} onClick={() => setOpen(open === row.id ? null : row.id)}>
                  <span className={cx('result-dot', row.isCorrect ? 'correct' : skipped ? 'skipped' : 'wrong')}>
                    {row.isCorrect ? <Check size={15} /> : skipped ? '–' : <X size={15} />}
                  </span>
                  <span className="review-copy">
                    <b>Q{i + 1}. <PlainText text={row.question} /></b>
                    <small>
                      {row.isCorrect
                        ? `+${row.marks || 1}`
                        : skipped
                          ? 'Skipped · 0'
                          : row.correctAnswers?.length
                            ? '0 (MSQ · no negative marking)'
                            : `${row.delta} (negative marking)`} · {row.subject} · {row.topic}
                    </small>
                  </span>
                  <ArrowRight className={cx('review-chevron', open === row.id && 'open')} size={16} />
                </button>
                {open === row.id && (
                  <div className="review-detail">
                    <div className="options">
                      {row.options.map((option, j) => (
                        <div
                          key={j}
                          className={cx('option', correctSet.has(j) && 'correct', mineSet.has(j) && !correctSet.has(j) && 'incorrect')}
                        >
                          <span className="option-key">{String.fromCharCode(65 + j)}</span>
                          <PlainText text={option} />
                        </div>
                      ))}
                    </div>
                    <p className="review-why"><b>Why:</b> <PlainText text={row.explanation || ''} /></p>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </div>
    );
  }

  /* --------------------------------- hub -------------------------------- */
  return (
    <div className="practice-layout">
      <div className="practice-main">
        {guest ? (
          <Card>
            <Empty
              icon={<Lock size={26} />}
              title="Crossings need an account"
              text="Timed papers save attempts, XP and rematches. Sign in to take one."
              action={<Button onClick={() => openSignIn(true)}>Sign in free</Button>}
            />
          </Card>
        ) : (
          <Card className="mock-setup">
            <p className="eyebrow">Chart a crossing</p>
            <h2>Exam temperament, on demand</h2>
            <p className="muted">GATE negative marking applies: one-third of the marks for a wrong MCQ. MSQ items score +marks or 0 (never negative). Skipping is free.</p>
            <div className="mock-setup-grid">
              <Filter label="Subject" value={subject} onChange={setSubject} options={subjects} all="All subjects (mixed)" />
              <label className="field">
                <span className="field-label">Questions</span>
                <select className="select" value={count} onChange={(event) => setCount(Number(event.target.value))}>
                  <option value={5}>5 · warm-up</option>
                  <option value={10}>10 · standard</option>
                  <option value={15}>15 · deep</option>
                  <option value={25}>25 · full stretch</option>
                </select>
              </label>
            </div>
            <Button icon={<Timer size={16} />} disabled={busy} onClick={() => void create()}>{busy ? 'Summoning…' : 'Start paper'}</Button>
          </Card>
        )}
      </div>

      <aside className="practice-side" aria-label="Practice details">
        <Card className="mock-history">
          <p className="eyebrow">Past crossings</p>
          {list.length === 0 ? (
            <p className="muted">No papers yet — your first timed paper is one click away.</p>
          ) : (
            <div className="mock-list">
              {list.map((mock) => (
                <button key={mock.id} type="button" className="mock-row" onClick={() => void openPast(mock.id)}>
                  <span>
                    <b>{mock.course.toUpperCase()} · {mock.totalQuestions} questions</b>
                    <small>{timeAgo(mock.createdAt)} · {mock.status === 'submitted' ? 'submitted' : 'in progress'}</small>
                  </span>
                  <span className="mock-score">{mock.score === null || mock.score === undefined ? 'Resume' : `${mock.score}/${mock.maxMarks}`}</span>
                </button>
              ))}
            </div>
          )}
        </Card>
      </aside>
    </div>
  );
}

/* ----------------------------------------------------------- kit practice */

/** Timed Papers runner embedded by Repairs & Papers (Arena Step 4). */
export { Mocks as PapersRunner };

type KitQuestion = { id?: string; question: string; options: string[]; answer?: number; explanation?: string };
type KitVerdict = { correct: boolean; correctIndex: number | null; explanation: string };

/** The quiz that ships inside the lesson you just read. */
export function KitPractice({ onOpenDrills }: { onOpenDrills?: () => void } = {}) {
  const { selected, pack, topics, guest, openSignIn, refresh, navigate } = useApp();
  const { toast } = useToast();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [verdicts, setVerdicts] = useState<Record<number, KitVerdict>>({});
  const quiz: KitQuestion[] = useMemo(() => pack?.quiz || [], [pack]);
  const q = quiz[index];
  const picked = answers[index];

  useEffect(() => { setIndex(0); setAnswers({}); setVerdicts({}); }, [pack?.topicId]);

  if (!selected || !quiz.length) {
    const first = topics.find((topic) => topic.id === selected?.id) || topics[0];
    return (
      <Card>
        <Empty
          title="The quiz unlocks with a place"
          text="Open a place and its quiz will be waiting here."
          action={first ? <Button onClick={() => navigate('lesson', first.id)}>Open {first.title}</Button> : undefined}
        />
      </Card>
    );
  }

  // Item 8a: grading is server-side. Pack quiz questions carry bank ids and
  // NO answer key; guests grade via /api/quiz/grade, signed-in learners via
  // a persisted bank attempt — both return the verdict (never shipped keys).
  const answer = async (option: number) => {
    if (picked !== undefined || verdicts[index]) return;
    setAnswers((prev) => ({ ...prev, [index]: option }));
    let verdict: KitVerdict | null = null;
    try {
      if (q.id) {
        if (guest) {
          const graded = await apiPost('/api/quiz/grade', { questionId: q.id, selectedIndex: option });
          verdict = { correct: Boolean(graded.correct), correctIndex: typeof graded.correctIndex === 'number' ? graded.correctIndex : null, explanation: String(graded.explanation || '') };
        } else {
          const saved = await apiPost('/api/practice/attempts', {
            topicId: selected.id,
            questionId: q.id,
            selectedAnswer: q.options[option],
            tzOffsetMinutes: tzOffsetMinutes(),
          });
          const attempt = saved.attempt || {};
          verdict = {
            correct: Boolean(attempt.correct),
            correctIndex: typeof attempt.correctIndex === 'number' ? attempt.correctIndex : null,
            explanation: String(attempt.solution?.whyItWorks || saved.explanation || ''),
          };
          void refresh();
        }
      } else if (typeof q.answer === 'number') {
        // Legacy cached pack (pre-verdict contract): grade locally + record
        // an explicit unverified kit attempt (earns no XP/mastery).
        const correct = option === q.answer;
        verdict = { correct, correctIndex: q.answer, explanation: q.explanation || '' };
        if (!guest) {
          void apiPost('/api/practice/attempts', {
            topicId: selected.id,
            questionId: `${selected.id}:${index}`,
            source: 'kit',
            subject: selected.module,
            topic: selected.title,
            question: q.question,
            selectedAnswer: q.options[option],
            correctAnswer: q.options[q.answer],
            correct,
            explanation: q.explanation,
          }).then(() => refresh()).catch(() => {});
        }
      }
    } catch (e) {
      // Attempt persistence failed: un-pick so the learner can retry.
      setAnswers((prev) => { const next = { ...prev }; delete next[index]; return next; });
      toast({ text: (e as Error).message || 'That answer could not be saved — try again.', tone: 'error' });
    }
    if (verdict) {
      setVerdicts((prev) => ({ ...prev, [index]: verdict as KitVerdict }));
      if ((verdict as KitVerdict).correct) haptic('success');
      else haptic('error');
    }
  };

  const verdict = verdicts[index];
  const correctCount = Object.values(verdicts).filter((v) => v.correct).length;

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Place quiz · {selected.module}</p>
          <h1>{selected.title}</h1>
          <p className="lead">Questions from the chapter you just read. Immediate feedback, full explanation.</p>
        </div>
        <Button variant="secondary" icon={<ArrowLeft size={16} />} onClick={() => navigate('lesson')}>Back to the place</Button>
      </div>

      <Card className="question-card animate-rise">
        <div className="q6-top">
          <span className="q6-kicker">Place quiz — {selected.module}</span>
        </div>
        <Bar value={quiz.length ? (index + 1) / quiz.length : 0} label={`Question ${index + 1} of ${quiz.length}`} />
        <div className="q6-countrow">
          <span className="q6-count">Question {index + 1} of {quiz.length}</span>
          <span className="q6-facts">{Object.keys(answers).length} answered · {correctCount} correct</span>
        </div>
        <h2 className="question-text"><PlainText text={q.question} /></h2>
        <div className="options" role="group" aria-label="Answer options">
          {q.options.map((option, i) => {
            const state = !verdict ? '' : i === verdict.correctIndex ? 'correct' : i === picked ? 'incorrect' : '';
            return (
              <button key={option} type="button" className={cx('option', state)} aria-disabled={picked !== undefined} onClick={() => answer(i)}>
                <span className="option-key">{String.fromCharCode(65 + i)}</span>
                {option}
              </button>
            );
          })}
        </div>
        {picked !== undefined && verdict && (
          <div className={cx('feedback', verdict.correct ? 'good' : 'bad')} role="status">
            <b>{verdict.correct ? 'Nice work.' : 'Not quite yet.'}</b>
            {verdict.explanation && <p><PlainText text={verdict.explanation} /></p>}
            {guest && (
              <small>
                <button type="button" className="link" onClick={() => openSignIn(true)}>Sign in</button> to save this attempt.
              </small>
            )}
          </div>
        )}
        <div className="question-actions">
          <Button variant="secondary" icon={<ArrowLeft size={16} />} disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>Previous</Button>
          <span className="grow" />
          {picked === undefined && <Button variant="secondary" disabled={index >= quiz.length - 1} onClick={() => setIndex((i) => i + 1)}>Skip</Button>}
          {picked !== undefined && <Button iconRight={<ArrowRight size={16} />} disabled={index >= quiz.length - 1} onClick={() => setIndex((i) => i + 1)}>Next</Button>}
        </div>
      </Card>

      {Object.keys(answers).length === quiz.length && (
        <Card className="kit-summary">
          <Clock size={18} />
          <p><b>{correctCount} of {quiz.length} correct.</b> {correctCount === quiz.length ? 'Full marks — recall is solid.' : 'Re-read the sections behind the misses, then run a skirmish.'}</p>
          <Button variant="soft" onClick={() => { if (onOpenDrills) onOpenDrills(); else { preselectPractice('drills'); navigate('practice'); } }}>Open drills</Button>
        </Card>
      )}
    </>
  );
}
