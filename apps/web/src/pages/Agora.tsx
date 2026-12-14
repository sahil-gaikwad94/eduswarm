/**
 * Practice — the ONE practice destination (merged 2026-12-10): Quests
 * (shared kits + place quizzes, with the quiz runner embedded), Drills
 * (Sprint/Mocks hub from Practice.tsx), Challenges (Spot-the-Flaw, Concept
 * Blitz, Code Duels), and Community (bounty posts + peer threads). Page
 * value is 'practice'; legacy stored values (agora/quest/arena/kit-practice)
 * boot-alias here in store.tsx. A ?kitSlug= deep link lands on Quests with
 * the shared kit highlighted. Internal names keep the old Agora/Arena
 * identifiers (API routes, CSS classes, types) — no user-visible copy does.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, Check, CircleHelp, Clock, Code2, Flag, Flame, Gauge, Layers, Lock, MessageSquare, Play, Plus, Sparkles, Swords, Target, Trophy, Wrench, X, Zap,
} from 'lucide-react';
import { TideStage } from '../components/TideStage';
import { clearPracticePreselect, preselectPractice, readPracticePreselect, useApp, type PracticeTabId } from '../app/store';
import { KitPractice, PracticeHub } from './Practice';
import { apiGet, apiPost } from '../lib/api';
import { cx, formatClock } from '../lib/format';
import { Tabs } from '../motion/primitives';
import { Button, Card, Empty, Skeleton, useToast } from '../components/primitives';
import { CodeBlock } from '../components/RichText';
import { runCode } from '../lib/sandbox';
import { universeById } from '../lib/theme';

type MasteryBadge = { title: string; score: number } | null;
type Flaw = {
  id: string; title: string; lines: string[]; authorName: string; kind: string; topicId: string;
  attempted: boolean; pickedLine: number | null; correct: boolean | null;
  buggyLine?: number; explanation?: string; peersCaughtPct: number | null; attempts: number;
  masteryBadge?: MasteryBadge;
};
type BlitzQuestion =
  | { id: string; kind: 'pyq'; question: string; options: string[]; subject?: string; topic?: string; difficulty?: string; marks?: number }
  | { id: string; kind: 'flaw'; title: string; lines: string[]; topicId?: string };
type BlitzData = {
  goal: string; date: string; questions: BlitzQuestion[];
  ghost: { medianCumulativeSec: number[]; completions: number };
  alreadySubmitted: { score: number; pct: number; durationSec: number } | null;
};
type Duel = {
  id: string; title: string; language: string; code: string; problem: string;
  authorName: string; topicId?: string; verifiedCount: number; masteryBadge?: MasteryBadge;
};
type AgoraPost = {
  id: string; title: string; body: string; authorName: string; ownerId?: string;
  bountyXp: number; bestCommentId?: string | null; masteryBadge?: MasteryBadge;
  comments: Array<{ id: string; authorName: string; body: string; authorId?: string }>;
};
type Kit = { id: string; slug: string; title: string; topicId: string; authorName: string; forkCount: number; cards: unknown[] };

function Badge({ badge }: { badge?: MasteryBadge }) {
  if (!badge) return null;
  return <span className="pill pill-accent agora-badge">{badge.title} · {badge.score}% mastery</span>;
}

export function Agora() {
  const { goal, guest, openSignIn, dashboard, navigate } = useApp();
  // Tab preselect from deep links (store.tsx aliases / callers write it before
  // navigating here). Read in the initializer, cleared after mount so a later
  // plain visit opens on the default Quests tab. A ?kitSlug= deep link also
  // lands on Quests with the shared kit highlighted.
  const [tab, setTab] = useState<PracticeTabId>(() => {
    const preselect = readPracticePreselect();
    if (preselect.tab) return preselect.tab;
    try {
      return new URLSearchParams(window.location.search).get('kitSlug') ? 'quests' : 'quests';
    } catch { return 'quests'; }
  });
  const [runner, setRunner] = useState<boolean>(() => readPracticePreselect().runner);
  useEffect(() => { clearPracticePreselect(); }, []);
  const [challengeTab, setChallengeTab] = useState<'flaws' | 'blitz' | 'duels'>('flaws');
  const universe = universeById(goal);

  const due = dashboard?.dueReviews ?? 0;
  const mistakes = dashboard?.mistakes ?? 0;
  const practiceHead = (
    <>
      <TideStage variant="chop" amplitude={Math.min(1, 0.35 + due / 18)} className="animate-rise">
        <p className="tide-kicker">Practice · {universe.short} · {universe.world}</p>
        <h1 className="tide-title">Open water</h1>
        <p className="tide-sub">Short swims, timed crossings, and repairs — every attempt tells the tide what to bring back.</p>
        <div className="tide-chips">
          <button type="button" className="tide-chip" onClick={() => navigate('flashcards')} aria-label={`${due} cards due. Open flashcards.`}>
            <Clock size={15} aria-hidden /> {due} due {due === 1 ? 'card' : 'cards'}
          </button>
          <button type="button" className="tide-chip" onClick={() => navigate('mistakes')} aria-label={`${mistakes} mistakes to repair. Open mistake notebook.`}>
            <Wrench size={15} aria-hidden /> {mistakes} in the undertow
          </button>
          <span className="tide-chip"><Flame size={15} aria-hidden /> {dashboard?.streak?.current ?? 0}-day streak</span>
        </div>
      </TideStage>
      <div className="tide-gates" style={{ marginTop: 14 }}>
        <button type="button" className="tide-gate" onClick={() => navigate('flashcards')}>
          <span className="tg-icon" aria-hidden><Layers size={20} /></span>
          <span><b>Rockpool checks</b><small>{due ? `${due} still held since the last tide` : 'Spaced review — nothing due right now'}</small></span>
          <span className="tg-code" aria-hidden>RP-01</span>
        </button>
        <button type="button" className="tide-gate" onClick={() => navigate('mistakes')}>
          <span className="tg-icon" aria-hidden><Wrench size={20} /></span>
          <span><b>Undertow repairs</b><small>{mistakes ? `${mistakes} misses pulling sideways` : 'All clear — no undertow'}</small></span>
          <span className="tg-code" aria-hidden>RP-02</span>
        </button>
      </div>
    </>
  );

  // Guests keep the free drills hub (the old Practice page behaviour); the
  // XP-writing tabs ask for an account. The place-quiz runner also works for
  // guests (server-graded), so it stays reachable from a Lesson deep link.
  if (guest && !runner) {
    return (
      <>
        {practiceHead}
        <PracticeHub />
      </>
    );
  }

  const guestLock = (
    <Card>
      <Empty
        icon={<Lock size={26} />}
        title="Practice needs an account"
        text="Challenges, shared kits and bounties write XP to your learner state. Sign in to join in — drills and place quizzes stay open."
        action={<Button onClick={() => openSignIn(true)}>Sign in free</Button>}
      />
    </Card>
  );

  return (
    <>
      {practiceHead}
      <Tabs
        id="practice-tabs"
        label="Practice"
        value={tab}
        onChange={(id) => setTab(id as typeof tab)}
        items={[
          { id: 'quests', label: 'Quests', icon: <Target size={16} /> },
          { id: 'drills', label: 'Drills', icon: <Zap size={16} /> },
          { id: 'challenges', label: 'Challenges', icon: <Swords size={16} /> },
          { id: 'community', label: 'Community', icon: <MessageSquare size={16} /> },
        ]}
      />
      {tab === 'challenges' && !guest && (
        <div role="tabpanel" id="practice-tabs-panel-challenges" aria-labelledby="practice-tabs-tab-challenges">
          <div className="arena-subrow">
            <Tabs
              id="practice-challenge-tabs"
              label="Challenges"
              value={challengeTab}
              onChange={(id) => setChallengeTab(id as typeof challengeTab)}
              items={[
                { id: 'flaws', label: 'Spot the flaw', icon: <CircleHelp size={16} /> },
                { id: 'blitz', label: 'Blitz', icon: <Gauge size={16} /> },
                { id: 'duels', label: 'Code duels', icon: <Swords size={16} /> },
              ]}
            />
            <Button variant="soft" icon={<Zap size={15} />} onClick={() => setTab('drills')}>
              Open drills
            </Button>
          </div>
          {challengeTab === 'flaws' && (
            <div role="tabpanel" id="practice-challenge-tabs-panel-flaws" aria-labelledby="practice-challenge-tabs-tab-flaws">
              <FlawsTab goal={goal} />
            </div>
          )}
          {challengeTab === 'blitz' && (
            <div role="tabpanel" id="practice-challenge-tabs-panel-blitz" aria-labelledby="practice-challenge-tabs-tab-blitz">
              <BlitzTab goal={goal} />
            </div>
          )}
          {challengeTab === 'duels' && (
            <div role="tabpanel" id="practice-challenge-tabs-panel-duels" aria-labelledby="practice-challenge-tabs-tab-duels">
              <DuelsTab goal={goal} />
            </div>
          )}
        </div>
      )}
      {tab === 'quests' && (
        <div role="tabpanel" id="practice-tabs-panel-quests" aria-labelledby="practice-tabs-tab-quests">
          {runner ? (
            <>
              <div className="arena-subrow">
                <Button variant="ghost" icon={<ArrowLeft size={15} />} onClick={() => setRunner(false)}>Back to quests</Button>
              </div>
              <KitPractice onOpenDrills={() => { setRunner(false); setTab('drills'); }} />
            </>
          ) : guest ? guestLock : (
            <KitsTab goal={goal} />
          )}
        </div>
      )}
      {tab === 'drills' && (
        <div role="tabpanel" id="practice-tabs-panel-drills" aria-labelledby="practice-tabs-tab-drills">
          <PracticeHub />
        </div>
      )}
      {tab === 'challenges' && guest && (
        <div role="tabpanel" id="practice-tabs-panel-challenges" aria-labelledby="practice-tabs-tab-challenges">
          {guestLock}
        </div>
      )}
      {tab === 'community' && (
        <div role="tabpanel" id="practice-tabs-panel-community" aria-labelledby="practice-tabs-tab-community">
          {guest ? guestLock : <AskTab goal={goal} />}
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ flaws */


type FlawComment = { id: string; authorName: string; body: string; createdAt: string; masteryBadge?: MasteryBadge };

function FlawThread({ flawId }: { flawId: string }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<FlawComment[] | null>(null);
  const [commentsError, setCommentsError] = useState('');
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setCommentsError('');
    apiGet(`/api/agora/flaws/${encodeURIComponent(flawId)}/comments`)
      .then((d) => setComments(d.comments || []))
      .catch((e: Error) => setCommentsError(e?.message || 'This thread could not be loaded.'));
  }, [flawId]);

  useEffect(() => { if (open && comments === null) load(); }, [open, comments, load]);

  const post = async () => {
    const body = draft.trim();
    if (!body || busy) return;
    setBusy(true);
    try {
      const data = await apiPost(`/api/agora/flaws/${encodeURIComponent(flawId)}/comments`, { body });
      setComments((prev) => [...(prev || []), data.comment]);
      setDraft('');
    } catch (e) {
      toast({ text: (e as Error).message || 'That intuition did not post.', tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flaw-thread">
      <Button size="sm" variant="ghost" icon={<MessageSquare size={14} />} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {open ? 'Hide intuition thread' : `Peer intuition${comments ? ` (${comments.length})` : ''}`}
      </Button>
      {open && (
        <>
          {comments === null && commentsError ? (
            <span className="row wrap" role="alert">
              <span className="composer-notice">{commentsError}</span>
              <Button size="sm" variant="secondary" onClick={load}>Retry</Button>
            </span>
          ) : comments === null ? (
            <p className="muted">Loading the thread…</p>
          ) : comments.length === 0 ? (
            <p className="muted">No intuitions yet — why does that line break? Be the first voice.</p>
          ) : (
            <ul className="agora-comments">
              {comments.map((comment) => (
                <li key={comment.id}>
                  <b>{comment.authorName}</b> <Badge badge={comment.masteryBadge} />
                  <p>{comment.body}</p>
                </li>
              ))}
            </ul>
          )}
          <form className="row" onSubmit={(e) => { e.preventDefault(); void post(); }}>
            <input
              className="input grow"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Share the intuition that spots it…"
              aria-label="Your intuition on this flaw card"
              maxLength={2000}
            />
            <Button type="submit" disabled={busy || draft.trim().length < 2}>{busy ? 'Posting…' : 'Post'}</Button>
          </form>
        </>
      )}
    </div>
  );
}

function FlawsTab({ goal }: { goal: string }) {
  const { topics, refresh } = useApp();
  const { toast } = useToast();
  const [flaws, setFlaws] = useState<Flaw[]>([]);
  const [flawsError, setFlawsError] = useState('');
  const [loading, setLoading] = useState(true);
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [results, setResults] = useState<Record<string, { correct: boolean; buggyLine: number; explanation: string; peersCaughtPct: number | null }>>({});
  const [showComposer, setShowComposer] = useState(false);
  const [title, setTitle] = useState('');
  const [codeText, setCodeText] = useState('');
  const [buggyLine, setBuggyLine] = useState(1);
  const [explanation, setExplanation] = useState('');
  const [topicId, setTopicId] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setFlawsError('');
    apiGet(`/api/agora/flaws?goal=${encodeURIComponent(goal)}`)
      .then((data) => {
        setFlaws(data.flaws || []);
        const seeded: Record<string, { correct: boolean; buggyLine: number; explanation: string; peersCaughtPct: number | null }> = {};
        for (const flaw of data.flaws || []) {
          if (flaw.attempted && flaw.buggyLine) {
            seeded[flaw.id] = { correct: Boolean(flaw.correct), buggyLine: flaw.buggyLine, explanation: flaw.explanation || '', peersCaughtPct: flaw.peersCaughtPct };
          }
        }
        setResults(seeded);
      })
      .catch((e: Error) => setFlawsError(e?.message || 'Spot-the-flaw cards could not be loaded.'))
      .finally(() => setLoading(false));
  }, [goal]);

  useEffect(() => { load(); }, [load]);

  const attempt = async (flaw: Flaw, line: number) => {
    if (flaw.attempted || results[flaw.id]) return;
    setPicked((prev) => ({ ...prev, [flaw.id]: line }));
    try {
      const data = await apiPost(`/api/agora/flaws/${encodeURIComponent(flaw.id)}/attempt`, { line });
      setResults((prev) => ({ ...prev, [flaw.id]: data }));
      setFlaws((prev) => prev.map((f) => f.id === flaw.id ? { ...f, attempted: true, correct: data.correct, pickedLine: line } : f));
      void refresh();
    } catch (e) {
      toast({ text: (e as Error).message || 'That tap did not register.', tone: 'error' });
    }
  };

  const submitFlaw = async () => {
    const lines = codeText.split('\n').map((l) => l.trimEnd()).filter((l) => l.trim());
    try {
      await apiPost('/api/agora/flaws', { goal, title: title.trim(), lines, buggyLine, explanation: explanation.trim(), topicId: topicId || undefined });
      toast({ text: 'Flaw card published.', tone: 'success' });
      setShowComposer(false);
      setTitle(''); setCodeText(''); setExplanation(''); setBuggyLine(1);
      load();
    } catch (e) {
      toast({ text: (e as Error).message || 'That card could not be published.', tone: 'error' });
    }
  };

  if (loading) return <div className="agora-grid" aria-busy="true"><Skeleton kind="card" /><Skeleton kind="card" /></div>;

  return (
    <div className="agora-stack">
      <div className="row wrap">
        <Button variant="soft" icon={<Plus size={15} />} onClick={() => setShowComposer((v) => !v)}>
          {showComposer ? 'Close composer' : 'Publish a flaw card'}
        </Button>
      </div>
      {showComposer && (
        <Card className="agora-composer">
          <label className="field"><span className="field-label">Title</span>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. The overflow in the middle" maxLength={160} />
          </label>
          <label className="field"><span className="field-label">Code / proof (one line per row)</span>
            <textarea className="textarea code-input" value={codeText} onChange={(e) => setCodeText(e.target.value)} rows={6} spellCheck={false} placeholder={'lo = 0\nhi = n - 1\nmid = (lo + hi) / 2'} aria-label="Flaw card lines" />
          </label>
          <div className="agora-composer-row">
            <label className="field"><span className="field-label">Broken line</span>
              <select className="select" value={buggyLine} onChange={(e) => setBuggyLine(Number(e.target.value))}>
                {codeText.split('\n').filter((l) => l.trim()).map((_, i) => <option key={i} value={i + 1}>Line {i + 1}</option>)}
              </select>
            </label>
            <label className="field"><span className="field-label">Place</span>
              <select className="select" value={topicId} onChange={(e) => setTopicId(e.target.value)}>
                <option value="">First place in this universe</option>
                {topics.map((t) => <option key={t.id} value={t.id}>{t.module} · {t.title}</option>)}
              </select>
            </label>
          </div>
          <label className="field"><span className="field-label">Why it breaks (the reveal)</span>
            <textarea className="textarea" value={explanation} onChange={(e) => setExplanation(e.target.value)} rows={3} maxLength={1000} placeholder="The invariant it violates…" />
          </label>
          <Button icon={<Sparkles size={15} />} disabled={!title.trim() || !codeText.trim() || !explanation.trim()} onClick={() => void submitFlaw()}>
            Publish card
          </Button>
        </Card>
      )}

      {flawsError ? (
        <Card><Empty icon={<CircleHelp size={26} />} title="Spot-the-flaw could not be loaded" text={flawsError} action={<Button variant="secondary" onClick={load}>Retry</Button>} /></Card>
      ) : flaws.length === 0 ? (
        <Card><Empty icon={<CircleHelp size={26} />} title="No flaw cards today" text="Publish the first one — a broken line you found in the wild teaches faster than a lecture." /></Card>
      ) : flaws.map((flaw) => {
        const result = results[flaw.id];
        const myPick = picked[flaw.id] ?? flaw.pickedLine ?? null;
        return (
          <Card className="flaw-card" key={flaw.id}>
            <header className="flaw-head">
              <div>
                <h3>{flaw.title}</h3>
                <p className="muted">by {flaw.authorName}{flaw.kind === 'seed' ? ' · daily card' : ''}</p>
              </div>
              <Badge badge={flaw.masteryBadge} />
            </header>
            <p className="muted">Tap the exact broken line.</p>
            <ol className="chat-flaw-lines">
              {flaw.lines.map((line, i) => {
                const n = i + 1;
                const revealed = Boolean(result);
                return (
                  <li key={i}>
                    <button
                      type="button"
                      className={cx('chat-flaw-line', revealed && result && n === result.buggyLine && 'buggy', revealed && myPick === n && result && n !== result.buggyLine && 'miss')}
                      disabled={revealed}
                      aria-pressed={myPick === n}
                      onClick={() => void attempt(flaw, n)}
                    >
                      <span className="chat-flaw-num">{n}</span>
                      <code>{line}</code>
                    </button>
                  </li>
                );
              })}
            </ol>
            {result && (
              <div className={cx('flaw-reveal', result.correct ? 'ok' : 'bad')} role="status">
                <b>{result.correct ? 'Caught it — +15 XP.' : 'Not that line.'}</b>
                <p>{result.explanation}</p>
                {result.peersCaughtPct !== null && <p className="muted">{result.peersCaughtPct}% of peers caught it.</p>}
              </div>
            )}
            {!result && flaw.attempts > 0 && <p className="muted">{flaw.attempts} learner{flaw.attempts === 1 ? '' : 's'} tried this card.</p>}
            <FlawThread flawId={flaw.id} />
          </Card>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ blitz */

function BlitzTab({ goal }: { goal: string }) {
  const { refresh } = useApp();
  const { toast } = useToast();
  const [data, setData] = useState<BlitzData | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [pace, setPace] = useState<number[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<{ pct: number; score: number; beatPct: number | null; peers: number } | null>(null);
  const qStartRef = useRef<number>(Date.now());
  const startRef = useRef<number>(Date.now());

  useEffect(() => {
    setLoading(true);
    apiGet(`/api/agora/blitz?goal=${encodeURIComponent(goal)}`)
      .then((d) => setData(d))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [goal]);

  useEffect(() => {
    if (!running) return undefined;
    const timer = window.setInterval(() => setElapsed(Math.round((Date.now() - startRef.current) / 1000)), 500);
    return () => window.clearInterval(timer);
  }, [running]);

  const start = () => {
    setRunning(true);
    setIndex(0);
    setAnswers({});
    setPace([]);
    setResult(null);
    setElapsed(0);
    startRef.current = Date.now();
    qStartRef.current = Date.now();
  };

  const settle = (value: number) => {
    if (!data) return;
    const question = data.questions[index];
    if (!question) return;
    const nowMs = Date.now();
    const nextPace = [...pace, Math.max(1, Math.round((nowMs - qStartRef.current) / 1000))];
    const nextAnswers = { ...answers, [question.id]: value };
    setAnswers(nextAnswers);
    setPace(nextPace);
    qStartRef.current = nowMs;
    if (index + 1 < data.questions.length) {
      setIndex(index + 1);
      return;
    }
    setRunning(false);
    void (async () => {
      try {
        const submitted = await apiPost('/api/agora/blitz/submit', {
          goal, answers: nextAnswers, paceSec: nextPace,
          durationSec: Math.round((nowMs - startRef.current) / 1000),
        });
        setResult(submitted.blitz ? { pct: submitted.blitz.pct, score: submitted.blitz.score, beatPct: submitted.beatPct, peers: submitted.peers } : null);
        void refresh();
      } catch (e) {
        toast({ text: (e as Error).message || 'Score could not be saved.', tone: 'error' });
      }
    })();
  };

  if (loading) return <Card aria-busy="true"><Skeleton kind="card" /></Card>;
  if (!data) return <Card><Empty title="No blitz today" text="This universe has no blitz questions yet — the flaw cards are still playable." /></Card>;

  const mine = data.alreadySubmitted;
  const question = data.questions[index];
  const ghostAt = data.ghost.medianCumulativeSec[index];
  const myCumulative = pace.reduce((a, b) => a + b, 0);

  return (
    <Card className="blitz-card">
      <p className="eyebrow">Daily 5-minute Concept Blitz · {data.date}</p>
      {!running && !result && !mine && (
        <>
          <h2>Three traps and a flaw. Five minutes. Go.</h2>
          <p className="muted">
            Race the ghost pace of {data.ghost.completions} learner{data.ghost.completions === 1 ? '' : 's'} who finished today
            {data.ghost.completions ? ' — beat their median split on every question.' : ' — be among the first finishers and set today’s ghost.'}
          </p>
          <Button icon={<Play size={16} />} onClick={start}>Start the blitz</Button>
        </>
      )}

      {mine && !running && !result && (
        <div role="status">
          <h2>Today’s blitz: {mine.pct}% ({mine.score} marks)</h2>
          <p className="muted">Finished in {formatClock(mine.durationSec)}. Your pace is in today’s ghost pack — tomorrow brings a fresh one.</p>
        </div>
      )}

      {running && question && (
        <div className="blitz-run" aria-live="polite">
          <div className="blitz-top">
            <span className="pill pill-accent">Question {index + 1} of {data.questions.length}</span>
            <span className="num">{formatClock(elapsed)}</span>
          </div>
          <div className="blitz-ghost" aria-label="Pace versus ghost">
            <span>You {myCumulative}s</span>
            <span>Ghost {ghostAt !== undefined ? `${ghostAt}s` : '—'}</span>
          </div>
          {question.kind === 'pyq' ? (
            <>
              <h3>{question.question}</h3>
              <div className="options" role="group" aria-label="Blitz options">
                {question.options.map((option, i) => (
                  <button key={i} type="button" className="option" onClick={() => settle(i)}>
                    <span className="option-key">{String.fromCharCode(65 + i)}</span>
                    <span>{option}</span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <h3>Spot the flaw: {question.title}</h3>
              <ol className="chat-flaw-lines">
                {question.lines.map((line, i) => (
                  <li key={i}>
                    <button type="button" className="chat-flaw-line" onClick={() => settle(i + 1)}>
                      <span className="chat-flaw-num">{i + 1}</span>
                      <code>{line}</code>
                    </button>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      )}

      {result && (
        <div role="status" className="blitz-result">
          <h2>{result.pct}% — {result.score} marks</h2>
          {result.beatPct !== null
            ? <p>You beat {result.beatPct}% of today’s finishers. Screenshot-worthy.</p>
            : <p>You set today’s early ghost pace. Later learners will race you.</p>}
          <Button variant="secondary" onClick={start}>Run it again for pace (scored once)</Button>
        </div>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ duels */

function DuelsTab({ goal }: { goal: string }) {
  const { topics, refresh } = useApp();
  const { toast } = useToast();
  const [duels, setDuels] = useState<Duel[]>([]);
  const [loading, setLoading] = useState(true);
  const [showComposer, setShowComposer] = useState(false);
  const [title, setTitle] = useState('');
  const [language, setLanguage] = useState<'python' | 'javascript'>('python');
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState('');
  const [topicId, setTopicId] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    apiGet('/api/agora/duels')
      .then((d) => setDuels(d.duels || []))
      .catch(() => setDuels([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const publish = async () => {
    try {
      await apiPost('/api/agora/duels', { goal, title: title.trim(), language, code, problem: problem.trim(), topicId: topicId || undefined });
      toast({ text: 'Duel posted — may your counterexamples be ever true.', tone: 'success' });
      setShowComposer(false);
      setTitle(''); setCode(''); setProblem('');
      load();
    } catch (e) {
      toast({ text: (e as Error).message || 'That duel could not be posted.', tone: 'error' });
    }
  };

  if (loading) return <Card aria-busy="true"><Skeleton kind="card" /></Card>;

  return (
    <div className="agora-stack">
      <div className="row wrap">
        <Button variant="soft" icon={<Plus size={15} />} onClick={() => setShowComposer((v) => !v)}>
          {showComposer ? 'Close composer' : 'Post a duel'}
        </Button>
      </div>
      {showComposer && (
        <Card className="agora-composer">
          <label className="field"><span className="field-label">Claim</span>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Break quicksort on duplicates" maxLength={160} />
          </label>
          <label className="field"><span className="field-label">Intended behavior</span>
            <input className="input" value={problem} onChange={(e) => setProblem(e.target.value)} placeholder="What should correct code do?" maxLength={500} />
          </label>
          <div className="agora-composer-row">
            <label className="field"><span className="field-label">Language</span>
              <select className="select" value={language} onChange={(e) => setLanguage(e.target.value as 'python' | 'javascript')}>
                <option value="python">Python (input() reads stdin)</option>
                <option value="javascript">JavaScript (STDIN global)</option>
              </select>
            </label>
            <label className="field"><span className="field-label">Place</span>
              <select className="select" value={topicId} onChange={(e) => setTopicId(e.target.value)}>
                <option value="">No place tag</option>
                {topics.map((t) => <option key={t.id} value={t.id}>{t.module} · {t.title}</option>)}
              </select>
            </label>
          </div>
          <label className="field"><span className="field-label">Code</span>
            <textarea className="textarea code-input" value={code} onChange={(e) => setCode(e.target.value)} rows={8} spellCheck={false} aria-label="Duel code" />
          </label>
          <Button icon={<Swords size={15} />} disabled={!title.trim() || !code.trim() || !problem.trim()} onClick={() => void publish()}>
            Post duel
          </Button>
        </Card>
      )}

      {duels.length === 0 ? (
        <Card><Empty icon={<Code2 size={26} />} title="No duels yet" text="Post runnable code with a claim — peers will try to break it in their sandbox." /></Card>
      ) : duels.map((duel) => <DuelCard key={duel.id} duel={duel} onVerified={() => { load(); void refresh(); }} />)}
    </div>
  );
}

function DuelCard({ duel, onVerified }: { duel: Duel; onVerified: () => void }) {
  const { toast } = useToast();
  const [stdin, setStdin] = useState('');
  const [expected, setExpected] = useState('');
  const [busy, setBusy] = useState(false);
  const [verdict, setVerdict] = useState('');

  const test = async () => {
    if (busy) return;
    setBusy(true);
    setVerdict('');
    try {
      const result = await runCode(duel.language, duel.code, stdin);
      const status = result.status === 'timeout' ? 'timeout' : result.status === 'completed' ? 'completed' : 'error';
      const data = await apiPost(`/api/agora/duels/${encodeURIComponent(duel.id)}/tests`, {
        input: stdin, status, observedOutput: result.stdout,
        expectedOutput: expected.trim() ? expected : null,
      });
      // Item 2: execution ran in THIS browser; the server records a
      // self-report (no verification, no XP). Copy says so honestly.
      if (data.verification === 'self_reported' && data.breaksReported) {
        setVerdict('Self-reported break recorded — unverified (it ran in your browser sandbox).');
        onVerified();
      } else if (data.alreadyReported) {
        setVerdict('You already reported a break on this duel.');
      } else {
        setVerdict(status === 'completed' ? 'It survived that input.' : 'Reported, but not counted as a break.');
      }
    } catch (e) {
      setVerdict((e as Error).message || 'That test could not be recorded.');
      toast({ text: (e as Error).message || 'That test failed.', tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="duel-card">
      <header className="flaw-head">
        <div>
          <h3>{duel.title}</h3>
          <p className="muted">by {duel.authorName} · {duel.problem}</p>
        </div>
        <span className="pill pill-warning">{duel.verifiedCount} self-reported break{duel.verifiedCount === 1 ? '' : 's'}</span>
        <Badge badge={duel.masteryBadge} />
      </header>
      <CodeBlock title={`${duel.title}.${duel.language === 'python' ? 'py' : 'js'}`} language={duel.language} code={duel.code} />
      <div className="duel-test-row">
        <label className="field"><span className="field-label">Your attacking input (stdin)</span>
          <textarea className="textarea code-input" value={stdin} onChange={(e) => setStdin(e.target.value)} rows={2} spellCheck={false} aria-label="Attacking input" />
        </label>
        <label className="field"><span className="field-label">Expected output (optional)</span>
          <textarea className="textarea code-input" value={expected} onChange={(e) => setExpected(e.target.value)} rows={2} spellCheck={false} aria-label="Expected output" />
        </label>
      </div>
      <div className="row wrap">
        <Button icon={<Zap size={15} />} disabled={busy} onClick={() => void test()}>
          {busy ? 'Running in sandbox…' : 'Test this input'}
        </Button>
        {verdict && <span role="status" className={cx('duel-verdict', verdict.startsWith('✓') && 'ok')}>{verdict}</span>}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ ask */

function AskTab({ goal }: { goal: string }) {
  const { topics, user, refresh } = useApp();
  const { toast } = useToast();
  const [posts, setPosts] = useState<AgoraPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [topicId, setTopicId] = useState('');
  const [bountyXp, setBountyXp] = useState(0);
  const [replies, setReplies] = useState<Record<string, string>>({});

  const load = useCallback(() => {
    setLoading(true);
    apiGet(`/api/agora/posts?goal=${encodeURIComponent(goal)}`)
      .then((d) => setPosts(d.posts || []))
      .catch(() => setPosts([]))
      .finally(() => setLoading(false));
  }, [goal]);

  useEffect(() => { load(); }, [load]);

  const ask = async () => {
    try {
      await apiPost('/api/agora/posts', { goal, title: title.trim(), body: body.trim(), topicId: topicId || undefined, bountyXp });
      setTitle(''); setBody(''); setBountyXp(0);
      load();
    } catch (e) {
      toast({ text: (e as Error).message || 'That doubt could not be posted.', tone: 'error' });
    }
  };

  const reply = async (post: AgoraPost) => {
    const text = (replies[post.id] || '').trim();
    if (!text) return;
    try {
      const data = await apiPost(`/api/agora/posts/${encodeURIComponent(post.id)}/comments`, { body: text });
      setPosts((prev) => prev.map((p) => p.id === post.id ? data.post : p));
      setReplies((prev) => ({ ...prev, [post.id]: '' }));
    } catch (e) {
      toast({ text: (e as Error).message || 'That reply did not post.', tone: 'error' });
    }
  };

  const markBest = async (post: AgoraPost, commentId: string) => {
    try {
      const data = await apiPost(`/api/agora/posts/${encodeURIComponent(post.id)}/best`, { commentId });
      setPosts((prev) => prev.map((p) => p.id === post.id ? data.post : p));
      if (data.xpAwarded) toast({ text: `Bounty paid: +${data.xpAwarded} XP to the best reply.`, tone: 'success' });
      void refresh();
    } catch (e) {
      toast({ text: (e as Error).message || 'The best reply could not be marked.', tone: 'error' });
    }
  };

  if (loading) return <Card aria-busy="true"><Skeleton kind="card" /></Card>;

  return (
    <div className="agora-stack">
      <Card className="agora-composer">
        <h3>Ask with a bounty</h3>
        <p className="muted">The best reply earns your bounty XP when you mark it. The Dean gives hints in Swarm Chat meanwhile.</p>
        <label className="field"><span className="field-label">Question</span>
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="Why does this invariant hold?" />
        </label>
        <label className="field"><span className="field-label">Details</span>
          <textarea className="textarea" value={body} onChange={(e) => setBody(e.target.value)} rows={3} maxLength={3000} placeholder="What you tried, where it broke…" />
        </label>
        <div className="agora-composer-row">
          <label className="field"><span className="field-label">Place</span>
            <select className="select" value={topicId} onChange={(e) => setTopicId(e.target.value)}>
              <option value="">No place tag</option>
              {topics.map((t) => <option key={t.id} value={t.id}>{t.module} · {t.title}</option>)}
            </select>
          </label>
          <label className="field"><span className="field-label">Bounty</span>
            <select className="select" value={bountyXp} onChange={(e) => setBountyXp(Number(e.target.value))}>
              <option value={0}>No bounty</option>
              <option value={20}>20 XP</option>
              <option value={50}>50 XP</option>
            </select>
          </label>
        </div>
        <Button icon={<Flag size={15} />} disabled={title.trim().length < 4 || body.trim().length < 10} onClick={() => void ask()}>
          Post doubt
        </Button>
      </Card>

      {posts.length === 0 ? (
        <Card><Empty icon={<MessageSquare size={26} />} title="No doubts yet" text="Be the first to ask — a good question with a bounty pulls answers fast." /></Card>
      ) : posts.map((post) => (
        <Card className="agora-post" key={post.id}>
          <header className="flaw-head">
            <div>
              <h3>{post.title}</h3>
              <p className="muted">by {post.authorName} · {post.body}</p>
            </div>
            <span className="row wrap">
              <Badge badge={post.masteryBadge} />
              {post.bountyXp > 0 && <span className="pill pill-gold"><Trophy size={12} /> {post.bountyXp} XP bounty</span>}
            </span>
          </header>
          <ul className="agora-comments">
            {(post.comments || []).map((comment) => (
              <li key={comment.id} className={cx(post.bestCommentId === comment.id && 'best')}>
                <b>{comment.authorName}</b>
                {post.bestCommentId === comment.id && <span className="pill pill-success"><Check size={11} /> best</span>}
                <p>{comment.body}</p>
                {user && post.ownerId === user.id && post.bestCommentId !== comment.id && (
                  <Button size="sm" variant="ghost" onClick={() => void markBest(post, comment.id)}>Mark best{post.bountyXp ? ` · pay ${post.bountyXp} XP` : ''}</Button>
                )}
              </li>
            ))}
          </ul>
          <form className="row" onSubmit={(e) => { e.preventDefault(); void reply(post); }}>
            <input
              className="input grow"
              value={replies[post.id] || ''}
              onChange={(e) => setReplies((prev) => ({ ...prev, [post.id]: e.target.value }))}
              placeholder="Reply with a counterexample or the invariant…"
              aria-label={`Reply to ${post.title}`}
              maxLength={2000}
            />
            <Button type="submit" disabled={!(replies[post.id] || '').trim()}>Reply</Button>
          </form>
        </Card>
      ))}

    </div>
  );
}

/* ------------------------------------------------------------------ kits */

function KitsTab({ goal }: { goal: string }) {
  const [highlightSlug] = useState(() => {
    try { return new URLSearchParams(window.location.search).get('kitSlug') || ''; } catch { return ''; }
  });
  const { topics, selected, refresh, navigate, choose } = useApp();
  const { toast } = useToast();
  const [kits, setKits] = useState<Kit[]>([]);
  const [loading, setLoading] = useState(true);
  const [shareTopic, setShareTopic] = useState(selected?.id || '');
  const [shareTitle, setShareTitle] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    apiGet('/api/agora/kits')
      .then((d) => setKits(d.kits || []))
      .catch(() => setKits([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (selected?.id) setShareTopic(selected.id); }, [selected?.id]);

  const share = async () => {
    try {
      const data = await apiPost('/api/agora/kits', { topicId: shareTopic, title: shareTitle.trim() || undefined, goal });
      toast({ text: `Kit shared: ${data.kit.title}`, tone: 'success' });
      setShareTitle('');
      load();
    } catch (e) {
      toast({ text: (e as Error).message || 'That kit could not be shared.', tone: 'error' });
    }
  };

  const fork = async (kit: Kit) => {
    try {
      const data = await apiPost(`/api/agora/kits/${encodeURIComponent(kit.slug)}/fork`, {});
      toast({ text: `Forked — ${data.minted} card${data.minted === 1 ? '' : 's'} minted into your deck.`, tone: 'success' });
      load();
      void refresh();
    } catch (e) {
      toast({ text: (e as Error).message || 'That kit could not be forked.', tone: 'error' });
    }
  };

  const objectives = useMemo(() => topics, [topics]);

  // Existing place-quiz contract (Lesson "Quiz this place"): choose() loads
  // the topic pack, then the Practice preselect opens the embedded runner in
  // the same tick — the quiz renders as soon as the pack arrives.
  const startQuiz = (topicId: string) => {
    const topic = topics.find((item) => item.id === topicId);
    preselectPractice('quests', true);
    if (topic) {
      choose(topic);
      navigate('practice', topic.id);
    } else {
      navigate('practice', topicId);
    }
  };

  if (loading) return <Card aria-busy="true"><Skeleton kind="card" /></Card>;

  return (
    <div className="agora-stack">
      <Card className="agora-composer">
        <h3>Share a repair deck</h3>
        <p className="muted">Forkable kits mint a topic’s flashcards straight into a peer’s SRS deck.</p>
        <div className="agora-composer-row">
          <label className="field"><span className="field-label">Place</span>
            <select className="select" value={shareTopic} onChange={(e) => setShareTopic(e.target.value)}>
              {objectives.map((t) => <option key={t.id} value={t.id}>{t.module} · {t.title}</option>)}
            </select>
          </label>
          <label className="field"><span className="field-label">Title (optional)</span>
            <input className="input" value={shareTitle} onChange={(e) => setShareTitle(e.target.value)} maxLength={160} placeholder="Complexity repair deck" />
          </label>
        </div>
        <Button icon={<Layers size={15} />} disabled={!shareTopic} onClick={() => void share()}>Share kit</Button>
      </Card>

      {kits.length === 0 ? (
        <Card><Empty icon={<Layers size={26} />} title="No shared kits yet" text="Share the first repair deck from a place you just lit." /></Card>
      ) : kits.map((kit) => (
        <Card className={cx('kit-row-card', highlightSlug === kit.slug && 'kit-highlight')} key={kit.id} data-slug={kit.slug}>
          <div>
            <h3>{kit.title}</h3>
            <p className="muted">by {kit.authorName} · {(kit.cards || []).length} cards · forked {kit.forkCount}×</p>
          </div>
          <span className="row wrap">
            <Button variant="ghost" size="sm" onClick={async () => {
              try {
                await navigator.clipboard.writeText(`${window.location.origin}/?kitSlug=${encodeURIComponent(kit.slug)}`);
                toast({ text: 'Kit link copied — anyone with it lands here.', tone: 'success' });
              } catch { toast({ text: 'Copy failed — the kit is listed in Practice.', tone: 'error' }); }
            }}>
              Copy link
            </Button>
            <Button variant="soft" icon={<Plus size={14} />} onClick={() => void fork(kit)}>Fork to my deck</Button>
            <Button icon={<Target size={14} />} onClick={() => startQuiz(kit.topicId)}>Start quiz</Button>
          </span>
        </Card>
      ))}
      <h2>Place quizzes</h2>
      <p className="muted">Every place quiz from your current universe — start one now, or open the place first and it will be waiting.</p>
      {objectives.map((topic) => (
        <Card className="arena-quest-row" key={topic.id}>
          <div>
            <h3>{topic.title}</h3>
            <p className="muted">{topic.module} · {topic.minutes} min</p>
          </div>
          <span className="row wrap">
            <Button variant="secondary" size="sm" onClick={() => navigate('lesson', topic.id)}>Open place</Button>
            <Button icon={<Target size={14} />} onClick={() => startQuiz(topic.id)}>Start quiz</Button>
          </span>
        </Card>
      ))}
    </div>
  );
}
