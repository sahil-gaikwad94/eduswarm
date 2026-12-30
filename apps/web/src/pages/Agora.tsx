/**
 * Arena — the ONE practice destination (`page === 'practice'`).
 *
 * Two modes: Practice (Concept Check, Bug Autopsy, Trace & Predict, Repairs
 * & Papers + guest-open ⚡ 3-Min Surge) and Contests (Coming Soon ticket while
 * Friendly Duels are being finished). Internal identifiers keep the old
 * Agora/Arena names (API routes, CSS, types); every visible label says Arena.
 *
 * Legacy preselect mapping keeps Lesson -> KitPractice, `?kitSlug=` and stored
 * page aliases working:
 *   quests     -> Practice · Concept Check (+ runner when runner === true)
 *   drills     -> Practice · Repairs & Papers
 *   challenges -> Practice · Bug Autopsy
 *   community  -> Practice · Concept Check
 */
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, Award, Bell, Check, CircleHelp, Gauge, ShieldCheck, Sparkles, Swords, Users, Wrench,
} from 'lucide-react';
import {
  clearPracticePreselect, readPracticePreselect, useApp, type PracticeTabId,
} from '../app/store';
import { KitPractice } from './Practice';
import { cx } from '../lib/format';
import { apiPatch } from '../lib/api';
import { Button, useToast } from '../components/primitives';
import { Pixel } from '../components/Pixel';
import { Peep } from '../components/Peep';
import { ArenaHeader, type ArenaMode } from '../components/ArenaHeader';
import { isArenaMuted, setArenaMuted } from '../lib/arenaSound';
import { universeById } from '../lib/theme';
import { ConceptCheck } from '../features/arena/ConceptCheck';
import { BugAutopsy } from '../features/arena/BugAutopsy';
import { TracePredict } from '../features/arena/TracePredict';
import { SurgeRunner } from '../features/arena/SurgeRunner';
import { KitsSheet } from '../features/arena/KitsSheet';
import { RepairsPapers } from '../features/arena/RepairsPapers';
import { FriendlyDuelStudio } from '../features/arena/FriendlyDuelStudio';

type ArenaSub = 'concept' | 'autopsy' | 'trace' | 'repairs';

const SUBS: Array<{ id: ArenaSub; label: string; short: string; icon: React.ReactNode }> = [
  { id: 'concept', label: 'Concept Check', short: 'Concept', icon: <Sparkles size={15} aria-hidden /> },
  { id: 'autopsy', label: 'Bug Autopsy', short: 'Autopsy', icon: <Wrench size={15} aria-hidden /> },
  { id: 'trace', label: 'Trace & Predict', short: 'Trace', icon: <Gauge size={15} aria-hidden /> },
  { id: 'repairs', label: 'Repairs & Papers', short: 'Repairs', icon: <CircleHelp size={15} aria-hidden /> },
];

const NOTIFY_KEY = 'eduswarm.arena.contests_notify';

function subFromLegacy(tab: PracticeTabId | null): ArenaSub {
  if (tab === 'drills') return 'repairs';
  if (tab === 'challenges') return 'autopsy';
  return 'concept';
}

function initialArenaBoot() {
  const preselect = readPracticePreselect();
  let slug = '';
  try { slug = new URLSearchParams(window.location.search).get('kitSlug') || ''; } catch { /* non-browser */ }
  return {
    sub: subFromLegacy(preselect.tab),
    runner: preselect.runner,
    slug,
    kitOpen: Boolean(slug) && !preselect.runner,
  };
}

/* ------------------------------------------------------ contests ticket */

function ContestsComingSoon() {
  const { guest, user, setUser } = useApp();
  const { toast } = useToast();
  const [notify, setNotify] = useState<boolean>(() => {
    if (typeof user?.contestNotify === 'boolean') return user.contestNotify;
    try { return localStorage.getItem(NOTIFY_KEY) === '1'; } catch { return false; }
  });

  const toggleNotify = () => {
    const next = !notify;
    setNotify(next);
    // Signed-in learners persist the opt-in on their account; guests keep it
    // on this device only (never pretend a local flag syncs).
    if (guest) {
      try {
        if (next) localStorage.setItem(NOTIFY_KEY, '1');
        else localStorage.removeItem(NOTIFY_KEY);
      } catch { /* private mode: this session still remembers the choice */ }
    } else {
      void apiPatch('/api/me', { contestNotify: next })
        .then((updated) => setUser(updated))
        .catch(() => {});
    }
    toast({
      text: next
        ? guest
          ? 'Saved on this device — sign in later to keep it across devices.'
          : 'Saved to your account — the first Sunday Regatta will be flagged here.'
        : 'Notifications off.',
      tone: 'success',
    });
  };

  return (
    <section className="arena-contests" aria-label="Contests">
      <div className="arena-ticket-wrap animate-rise">
        <article className="arena-ticket">
          <div className="arena-ticket-pad">
            <p className="arena-ticket-eyebrow">Coming soon <i aria-hidden>·</i> Weekly sync</p>
            <span className="arena-ticket-buddies" aria-hidden>
              <Peep id="mix-6" size={52} variant="bust" tape={false} />
              <Pixel name="trophy" size={34} />
            </span>
            <h2 className="arena-ticket-title">Sunday Regatta &amp; Cohort Leagues</h2>
            <p className="arena-ticket-sub">
              Timed, seeded contests for your cohort. We are building the practice floor first — no fake seats, no countdown.
            </p>
          </div>
          <div className="arena-ticket-perf" aria-hidden />
          <div className="arena-ticket-pad">
            <ul className="arena-contest-promises">
              <li><ShieldCheck size={15} aria-hidden /> Anti-cheat seeded rounds — every learner climbs the same ladder.</li>
              <li><Users size={15} aria-hidden /> 30-person weekly leagues with clear promotion and relegation.</li>
              <li><Award size={15} aria-hidden /> Earned profile collectibles — no pay-to-win trinkets.</li>
            </ul>
            <button
              type="button"
              className="arena-notify-btn"
              aria-pressed={notify}
              onClick={toggleNotify}
            >
              {notify ? <Check size={14} aria-hidden /> : <Bell size={14} aria-hidden />}
              {notify ? 'You’re on the list' : 'Notify me when live'}
            </button>
          </div>
        </article>
      </div>
      <p className="arena-inline-note">
        <Swords size={15} aria-hidden />
        <span>Friendly Duels are live above. Weekly leagues open once the practice floor has enough players — everything in Practice stays open without an account.</span>
      </p>
    </section>
  );
}

/* ---------------------------------------------------------------- Agora */

export function Agora() {
  const app = useApp();
  const { goal, guest, dashboard, topics, navigate, choose } = app;
  const [boot] = useState(initialArenaBoot);
  const [mode, setMode] = useState<ArenaMode>('practice');
  const [sub, setSub] = useState<ArenaSub>(boot.sub);
  const [runner, setRunner] = useState(boot.runner);
  const [kitOpen, setKitOpen] = useState(boot.kitOpen);
  const [kitSlug, setKitSlug] = useState(boot.slug);
  const [surgeOpen, setSurgeOpen] = useState(false);
  const surgeBtnRef = useRef<HTMLButtonElement | null>(null);
  const [muted, setMuted] = useState(() => isArenaMuted());
  const universe = universeById(goal);

  useEffect(() => { clearPracticePreselect(); }, []);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setArenaMuted(next);
  };

  const changeMode = (next: ArenaMode) => {
    // Choosing either header mode always leaves the quiz runner.
    if (runner) setRunner(false);
    setMode(next);
  };

  const onSubKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const index = SUBS.findIndex((entry) => entry.id === sub);
    let next: number | null = null;
    if (event.key === 'ArrowRight') next = (index + 1) % SUBS.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + SUBS.length) % SUBS.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = SUBS.length - 1;
    if (next === null) return;
    event.preventDefault();
    const target = SUBS[next];
    setSub(target.id);
    event.currentTarget.querySelector<HTMLElement>(`[data-sub="${target.id}"]`)?.focus();
  };

  const setRunningQuiz = (topicId: string, topic: (typeof topics)[number] | undefined) => {
    // Open the runner directly (no sessionStorage preselect: the page stays mounted).
    if (topic) choose(topic);
    navigate('practice', topicId);
    setRunner(true);
  };

  const clearKitParam = () => {
    if (!window.location.search.includes('kitSlug=')) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('kitSlug');
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
    } catch { /* blocked history: the sheet still closes for this visit */ }
  };

  const closeKits = () => {
    setKitOpen(false);
    setKitSlug('');
    clearKitParam();
  };

  const startKitQuiz = (topicId: string) => {
    const topic = topics.find((item) => item.id === topicId);
    closeKits();
    setMode('practice');
    setRunningQuiz(topicId, topic);
  };

  const closeSurge = () => {
    setSurgeOpen(false);
    requestAnimationFrame(() => surgeBtnRef.current?.focus({ preventScroll: true }));
  };

  const due = dashboard?.dueReviews ?? 0;
  const accuracy = dashboard && Number.isFinite(dashboard.accuracy) ? `${Math.round(dashboard.accuracy)}%` : '—';
  const streak = dashboard?.streak?.current ?? 0;

  return (
    <div className="page arena-page">
      <h1 className="sr-only">Arena · {universe.title}</h1>
      <ArenaHeader
        mode={mode}
        onModeChange={changeMode}
        worldName={universe.title}
        muted={muted}
        onToggleMute={toggleMute}
      />

      {runner ? (
        <>
          <div className="arena-subrow" style={{ marginTop: 0 }}>
            <Button variant="ghost" icon={<ArrowLeft size={15} />} onClick={() => setRunner(false)}>
              Back to Arena
            </Button>
          </div>
          <KitPractice
            onOpenDrills={() => {
              setRunner(false);
              setMode('practice');
              setSub('repairs');
            }}
          />
        </>
      ) : mode === 'contests' ? (
        <>
          <FriendlyDuelStudio goal={goal} />
          <ContestsComingSoon />
        </>
      ) : (
        <>
          <section className="arena-readiness" aria-label="Readiness">
            <div className="arena-spec-grid">
              <div className="arena-spec-cell">
                <span className="arena-spec-label">Due today</span>
                <span className="arena-spec-val">{guest || !dashboard ? '—' : due}</span>
              </div>
              <div className="arena-spec-cell">
                <span className="arena-spec-label">Accuracy</span>
                <span className="arena-spec-val">{accuracy}</span>
              </div>
              <div className="arena-spec-cell">
                <span className="arena-spec-label">Streak</span>
                <span className="arena-spec-val">{guest || !dashboard ? '—' : `${streak}d`}</span>
              </div>
            </div>
            <button ref={surgeBtnRef} type="button" className="arena-surge-cta" onClick={() => setSurgeOpen(true)}>
              <Pixel name="bolt" size={17} /> <b>3-Min Surge</b>
            </button>
          </section>

          <div className="arena-subrail" role="tablist" aria-label="Practice modes" onKeyDown={onSubKeyDown}>
            {SUBS.map((entry) => {
              const active = sub === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  role="tab"
                  id={`arena-sub-tab-${entry.id}`}
                  aria-selected={active}
                  aria-controls="arena-sub-panel"
                  tabIndex={active ? 0 : -1}
                  data-sub={entry.id}
                  className={cx('arena-subrail-btn', active && 'active')}
                  onClick={() => setSub(entry.id)}
                >
                  {entry.icon}
                  {entry.label}
                </button>
              );
            })}
          </div>

          <section
            className="arena-panel"
            role="tabpanel"
            id="arena-sub-panel"
            aria-labelledby={`arena-sub-tab-${sub}`}
          >
            {sub === 'concept' && <ConceptCheck goal={goal} onStartSurge={() => setSurgeOpen(true)} />}
            {sub === 'autopsy' && <BugAutopsy goal={goal} />}
            {sub === 'trace' && <TracePredict goal={goal} />}
            {sub === 'repairs' && <RepairsPapers />}
          </section>
        </>
      )}

      <KitsSheet
        open={kitOpen}
        slug={kitSlug}
        onClose={closeKits}
        onStartQuiz={startKitQuiz}
      />

      {surgeOpen && <SurgeRunner goal={goal} onClose={closeSurge} />}
    </div>
  );
}
