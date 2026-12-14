/**
 * Home — today's tide table (5.0). One screen, one job: see what the tide
 * is bringing back today and set out on the next stretch of coast.
 * The hero's wave height encodes this week's tidal range (real XP data);
 * below it, ranked next actions arrive as "returning tides".
 */
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, BookOpen, Brain, CheckCircle2, Clock, Compass, Flame, Layers, Search, Swords, Wrench, Zap,
} from 'lucide-react';
import { useApp } from '../app/store';
import { apiGet } from '../lib/api';
import { UNIVERSES, universeById } from '../lib/theme';
import { BAND_LABEL, cx, firstName, greeting, longDate, masteryBand, shortWeekday } from '../lib/format';
import { Odometer, Segmented, Sheet } from '../motion/primitives';
import { Button, Card } from '../components/primitives';
import { SubjectShelf, buildSubjects } from '../components/SubjectShelf';
import { KnowledgeGraph } from '../components/KnowledgeGraph';
import { BookPage } from './Book';

const ACTION_ICONS: Record<string, React.ReactNode> = {
  review: <Layers size={19} />,
  repair: <Wrench size={19} />,
  learn: <BookOpen size={19} />,
  drill: <Zap size={19} />,
  mock: <Swords size={19} />,
  explore: <Compass size={19} />,
};

export function Home() {
  const { user, goal, topics, completed, mastery, dashboard, progress, switching, switchUniverse, choose, navigate, spaces, activeSpaceId, guest, openPalette } = useApp();
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState('');
  const [openBook, setOpenBook] = useState<string | null>(null);
  const [syllabusView, setSyllabusView] = useState<'list' | 'graph'>('list');
  const [dueTopicIds, setDueTopicIds] = useState<Set<string>>(new Set());
  const [selectedDay, setSelectedDay] = useState<{ date: string; xp: number; attempts: number; correct: number } | null>(null);

  useEffect(() => {
    if (syllabusView !== 'graph' || dueTopicIds.size) return undefined;
    let alive = true;
    apiGet('/api/flashcards/due?limit=50')
      .then((data) => {
        if (alive) setDueTopicIds(new Set((data.due || []).map((card: any) => card.topicId)));
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [syllabusView, dueTopicIds.size]);

  useEffect(() => {
    apiGet('/api/universes')
      .then((data) => setCounts(Object.fromEntries((data.universes || []).map((item: { goal: string; topics: number }) => [item.goal, item.topics]))))
      .catch(() => {});
  }, []);

  const universe = universeById(goal);
  const query = filter.trim().toLowerCase();
  const visible = useMemo(
    () => (query ? topics.filter((topic) => `${topic.title} ${topic.module} ${topic.description}`.toLowerCase().includes(query)) : topics),
    [topics, query],
  );
  const resume = useMemo(() => {
    const touched = progress.length ? topics.find((topic) => topic.id === progress[progress.length - 1].topicId) : null;
    return touched || topics.find((topic) => !completed.has(topic.id)) || topics[0] || null;
  }, [progress, topics, completed]);

  const level = dashboard?.level;
  const xp = dashboard?.xp || 0;
  const dueCount = dashboard?.dueReviews ?? dashboard?.memory?.examForecast?.dueToday ?? 0;
  const streakDays = dashboard?.streak?.current || 0;
  const week = dashboard?.week || [];
  const weekMax = Math.max(1, ...week.map((day) => day.xp));
  const weekXp = week.reduce((sum, day) => sum + day.xp, 0);
  const todayKey = new Date().toISOString().slice(0, 10);

  const subjects = useMemo(() => buildSubjects(visible, completed, mastery), [visible, completed, mastery]);
  const openSubject = subjects.find((item) => item.module === openBook) || null;
  const openIndex = openSubject ? subjects.indexOf(openSubject) : 0;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [openBook]);

  if (openSubject) {
    return (
      <BookPage
        subject={openSubject}
        index={openIndex}
        glyph={universe.glyph}
        universe={universe.short}
        resumeId={resume?.id}
        completed={completed}
        mastery={mastery}
        onOpen={choose}
        onBack={() => setOpenBook(null)}
      />
    );
  }

  const forecast = dashboard?.memory?.examForecast;

  const feedRows: Array<{ agent: string; text: string; onRun: () => void }> = [];
  if (dueCount > 0) {
    feedRows.push({ agent: 'Scheduler', text: `${dueCount} cards due — your review set is prepared`, onRun: () => navigate('flashcards') });
  }
  const firstAction = dashboard?.nextActions?.[0];
  if (firstAction) {
    feedRows.push({ agent: 'Scout', text: `Ranked first: ${firstAction.title}`, onRun: () => navigate(firstAction.page, firstAction.topicId) });
  }
  if (forecast && forecast.projectedRetention !== null) {
    feedRows.push({ agent: 'Dean', text: `Exam-day recall projected at ${forecast.projectedRetention}%`, onRun: () => navigate('progress') });
  }
  if (streakDays > 0 && dashboard && !dashboard.streak.activeToday) {
    feedRows.push({ agent: 'Dean', text: "Today's chain is still open — one crossing keeps it alive", onRun: () => navigate('plan') });
  }

  return (
    <>
      <div className="h6 animate-rise">
        <div className="h6-top">
          <div>
            <p className="eyebrow">{greeting()}, {firstName(user?.name)} — {longDate()} · {universe.world}</p>
            <h1 className="h6-title">The tide is bringing cards back.</h1>
            <p className="h6-sub">
              {dueCount > 0
                ? `${dueCount} ${dueCount === 1 ? 'card is' : 'cards are'} returning with today's tide.`
                : streakDays > 0 && dashboard && !dashboard.streak.activeToday
                  ? 'Keep today\'s streak alive with one short crossing.'
                  : 'The water is clear. Pick up the coast below.'}
            </p>
          </div>
          <span className="h6-streak"><Flame size={13} aria-hidden /> {streakDays}-day streak</span>
        </div>
        {resume && (
          <button type="button" className="h6-now" onClick={() => choose(resume)} aria-label={`${completed.size ? 'Continue' : 'Start'} ${resume.title}`}>
            <span className="lbl">Now studying · {resume.module}</span>
            <span className="h6-now-title">{resume.title}</span>
            <span className="h6-now-meta"><Clock size={12} aria-hidden /> {resume.minutes} min · {BAND_LABEL[masteryBand(mastery.get(resume.id)?.score ?? 0)]}</span>
            <span className="h6-bar" aria-hidden="true"><i style={{ width: `${Math.round((level?.progress ?? 0) * 100)}%` }} /></span>
          </button>
        )}
        <p className="muted" style={{ marginTop: 10, fontSize: '0.85rem' }}>
          Level {level?.level ?? 1} · <Odometer value={xp} /> XP{level ? ` · ${Math.max(0, level.needed - level.into)} XP to level ${level.level + 1}` : ''} · {weekXp.toLocaleString('en-IN')} XP this week · {dueCount} due today
        </p>
        <button type="button" className="h6-cmd" onClick={() => openPalette(true)} aria-label="Open command palette">
          <Search size={15} aria-hidden /> <span>Ask the swarm, or jump anywhere…</span> <kbd className="kbd">Ctrl K</kbd>
        </button>
        {feedRows.length > 0 && (
          <div className="h6-feed" aria-label="Swarm activity">
            <span className="lbl">Swarm activity</span>
            {feedRows.slice(0, 3).map((row, i) => (
              <button key={`${row.agent}:${i}`} type="button" className="h6-feed-row" onClick={row.onRun}>
                <span className={cx('h6-feed-dot', i === 0 && 'live')} aria-hidden />
                <span className="h6-feed-agent">{row.agent}</span>
                <span className="h6-feed-text">{row.text}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {dashboard?.nextActions && dashboard.nextActions.length > 0 && (
        <section className="animate-rise" aria-label="Returning tide" style={{ marginTop: 22 }}>
          <div className="section-head">
            <div>
              <p className="eyebrow">Returning tide</p>
              <h2>What&rsquo;s coming back today</h2>
              <p className="muted">Ranked by the current — reviews first, then repairs, then new water.</p>
            </div>
          </div>
          <div className="tide-rail">
            {dashboard.nextActions.slice(0, 6).map((action) => (
              <button
                key={`${action.kind}:${action.topicId || action.title}`}
                type="button"
                className="tide-action"
                data-kind={action.kind}
                onClick={() => navigate(action.page, action.topicId)}
                aria-label={`${action.title}. ${action.detail}`}
              >
                <span className="ta-icon" aria-hidden>{ACTION_ICONS[action.kind] || <Compass size={19} />}</span>
                <b>{action.title}</b>
                <p>{action.detail}</p>
                <span className="ta-go">Catch it <ArrowRight size={15} aria-hidden /></span>
              </button>
            ))}
          </div>
        </section>
      )}

      {forecast && forecast.projectedRetention !== null && (
        <Card className="continue-card forecast-card animate-rise" style={{ marginTop: 6 }}>
          <span className="continue-icon"><Brain size={22} /></span>
          <div className="grow">
            <p className="eyebrow">Exam-day recall forecast</p>
            <h2>
              {forecast.projectedRetention}% projected
              {forecast.dueToday > 0 && <> → {forecast.projectedIfDueCleared}% if you clear today&rsquo;s {forecast.dueToday} due cards</>}
            </h2>
            <p className="muted">{forecast.message}</p>
          </div>
          <div className="continue-actions">
            <Button iconRight={<ArrowRight size={17} />} onClick={() => navigate('flashcards')}>Review due cards</Button>
          </div>
        </Card>
      )}

      {week.length > 0 && (
        <Card className="animate-rise" style={{ marginTop: 18 }} aria-label="This week tidal range">
          <div className="section-head">
            <div>
              <p className="eyebrow">Tidal range · 7 days</p>
              <h3>{weekXp} XP this week</h3>
            </div>
            <button type="button" className="pill" onClick={() => navigate('flashcards')} aria-label={`${dueCount} cards due. Review due cards.`}>{dueCount} due</button>
          </div>
          <div className="tide-range" role="group" aria-label="XP per day this week">
            {week.map((day) => (
              <button
                key={day.date}
                type="button"
                className={cx(day.date === todayKey && 'today')}
                onClick={() => setSelectedDay(day)}
                aria-label={`${day.date}: ${day.xp} XP, ${day.attempts} attempts, ${day.correct} correct. Show day details.`}
                aria-haspopup="dialog"
              >
                <span
                  className={cx('tr-bar', day.xp === 0 && 'zero')}
                  style={{ height: `${day.xp ? Math.max(10, Math.round((day.xp / weekMax) * 44)) : 4}px` }}
                  aria-hidden="true"
                />
                <small>{shortWeekday(day.date)}</small>
              </button>
            ))}
          </div>
        </Card>
      )}

      {resume && (
        <Card className="continue-card animate-rise" style={{ marginTop: 18 }}>
          <span className="continue-icon"><BookOpen size={22} /></span>
          <div className="grow">
            <p className="eyebrow">{completed.size ? 'Next stretch of coast' : 'First stretch'}</p>
            <h2>{resume.title}</h2>
            <p className="muted">{resume.module} · {resume.minutes} min · {BAND_LABEL[masteryBand(mastery.get(resume.id)?.score ?? 0)]}</p>
          </div>
          <div className="continue-actions">
            <Button variant="secondary" onClick={() => navigate('plan')}>Today&rsquo;s plan</Button>
            <Button iconRight={<ArrowRight size={17} />} onClick={() => choose(resume)}>Set out</Button>
          </div>
        </Card>
      )}

      {!guest && <SpacesShortcut activeSpaceTitle={spaces.find((s) => s.id === activeSpaceId)?.title || null} />}

      <section className="home-universes animate-rise" aria-label="Seas" style={{ marginTop: 26 }}>
        <div className="section-head">
          <div>
            <p className="eyebrow">Seas</p>
            <h2>Sail a different sea</h2>
          </div>
          {switching && <span className="muted row-tight"><span className="spinner" /> Changing the water…</span>}
        </div>
        <div className="universe-cards">
          {UNIVERSES.map((item, universeIndex) => {
            const active = item.id === goal;
            return (
              <button
                key={item.id}
                type="button"
                style={{ '--i': universeIndex } as React.CSSProperties}
                className={cx('universe-card', active && 'active')}
                onClick={() => { void switchUniverse(item.id); }}
                aria-pressed={active}
              >
                <span className="universe-orb">{item.glyph}</span>
                <span className="universe-copy">
                  <b>{item.title}</b>
                  <small>{item.world} — {item.blurb}</small>
                </span>
                <span className="universe-foot">
                  <span className="num">{counts[item.id] ?? (active ? topics.length : '—')} places</span>
                  <span className={cx('pill', active && 'pill-accent')}>{active ? 'Here' : 'Sail'}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="syllabus animate-rise" aria-label="Your coastline" style={{ marginTop: 26 }}>
        <div className="section-head">
          <div>
            <p className="eyebrow">Your coastline</p>
            <h2>{subjects.length} books · {visible.length} chapters</h2>
            <p className="muted">Every subject is a stretch of coast. Pull a book off the shelf for its contents — or trace the current between topics.</p>
          </div>
          <Segmented
            label="Syllabus view"
            value={syllabusView}
            onChange={(id) => setSyllabusView(id as 'list' | 'graph')}
            items={[
              { id: 'list', label: 'Shelf' },
              { id: 'graph', label: 'Graph' },
            ]}
          />
          <label className="input-icon syllabus-search">
            <Search size={17} />
            <input
              className="input input-pill"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              placeholder={`Find a chapter in ${universe.short}…`}
              aria-label="Filter chapters"
            />
          </label>
        </div>

        {syllabusView === 'graph' ? (
          <KnowledgeGraph topics={visible} completed={completed} mastery={mastery} dueTopicIds={dueTopicIds} onOpen={choose} />
        ) : subjects.length ? (
          <SubjectShelf
            subjects={subjects}
            glyph={universe.glyph}
            universe={universe.short}
            onSelect={setOpenBook}
          />
        ) : (
          <Card className="empty">
            <div className="empty-icon"><Search size={22} /></div>
            <h2>No book matches “{filter}”</h2>
            <p>Try a broader word, or clear the filter to see the whole shelf.</p>
            <Button variant="secondary" onClick={() => setFilter('')}>Clear filter</Button>
          </Card>
        )}
      </section>

      <Sheet open={Boolean(selectedDay)} onClose={() => setSelectedDay(null)} title={selectedDay ? selectedDay.date : ''} eyebrow="Tidal range · day detail">
        {selectedDay && (
          <div className="sky-day-sheet">
            <div className="sky-day-stats">
              <div><b>{selectedDay.xp}</b><small>XP that day</small></div>
              <div><b>{selectedDay.attempts}</b><small>Attempts</small></div>
              <div><b>{selectedDay.correct}</b><small>Correct</small></div>
            </div>
            <p className="muted">Counts only — this is everything the week record keeps for that day.</p>
            <Button variant="secondary" iconRight={<CheckCircle2 size={16} />} onClick={() => { setSelectedDay(null); navigate('profile'); }}>See your shoreline</Button>
          </div>
        )}
      </Sheet>
    </>
  );
}

/** Active Space plus next mission step, when cheaply known. */
function SpacesShortcut({ activeSpaceTitle }: { activeSpaceTitle: string | null }) {
  const { navigate } = useApp();
  const [next, setNext] = useState<{ id: string; outcome: string; stepTitle: string; kind: string } | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let alive = true;
    apiGet('/api/missions?summary=next&limit=20')
      .then((data) => {
        if (!alive) return;
        const items = Array.isArray(data?.items) ? data.items : [];
        const found = items.find((item: { nextStep?: unknown }) => Boolean(item?.nextStep)) || null;
        if (found) setNext({ id: found.id, outcome: found.outcome, stepTitle: found.nextStep.title, kind: found.nextStep.kind });
        setLoaded(true);
      })
      .catch(() => { if (alive) setLoaded(true); });
    return () => { alive = false; };
  }, []);
  if (!loaded) return null;
  const continueMission = () => {
    if (!next) return;
    try { sessionStorage.setItem('eduswarm.pendingMissionId', next.id); } catch { /* private mode */ }
    navigate('missions');
  };
  return (
    <Card className="continue-card animate-rise" style={{ marginTop: 18 }}>
      <span className="continue-icon"><BookOpen size={22} /></span>
      <div className="grow">
        <p className="eyebrow">Spaces</p>
        <h2>{activeSpaceTitle || 'No Space yet'}</h2>
        <p className="muted">
          {next ? `Next: ${next.stepTitle} · ${next.kind} — ${next.outcome}` : 'Organize goals, missions and linked sources in one Space.'}
        </p>
      </div>
      <div className="continue-actions">
        <Button variant="secondary" onClick={() => navigate('spaces')}>Spaces</Button>
        {next && <Button iconRight={<ArrowRight size={17} />} onClick={continueMission}>Continue mission</Button>}
      </div>
    </Card>
  );
}
