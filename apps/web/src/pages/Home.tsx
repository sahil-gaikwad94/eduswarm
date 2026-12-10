/**
 * Home — the camp. One screen, one job: see where you stand in the world and
 * pick the next place. The stage carries the headline numbers; below it the
 * world map lays every region out as a route of stops.
 */
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, BookOpen, Brain, ChevronDown, Search, Zap,
} from 'lucide-react';
import { useApp } from '../app/store';
import type { Topic } from '../app/types';
import { apiGet } from '../lib/api';
import { UNIVERSES, universeById } from '../lib/theme';
import { BAND_LABEL, cx, firstName, formatNumber, greeting, longDate, masteryBand } from '../lib/format';
import { Bar, NumberTicker, Segmented } from '../motion/primitives';
import { Button, Card } from '../components/primitives';
import { SubjectShelf, buildSubjects } from '../components/SubjectShelf';
import { KnowledgeGraph } from '../components/KnowledgeGraph';
import { ArtStage } from '../components/ArtStage';
import { BookPage } from './Book';


export function Home() {
  const { user, goal, topics, completed, mastery, dashboard, progress, switching, switchUniverse, choose, navigate, spaces, activeSpaceId, guest } = useApp();
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState('');
  // A pulled book takes over the screen (its own page); the shelf is the hub.
  const [openBook, setOpenBook] = useState<string | null>(null);
  const [syllabusView, setSyllabusView] = useState<'list' | 'graph'>('list');
  const [dueTopicIds, setDueTopicIds] = useState<Set<string>>(new Set());

  // FSRS-due topics paint amber on the graph; fetch once when it first opens.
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
  const weekMax = Math.max(1, ...(dashboard?.week || []).map((day) => day.xp));
  const done = completed.size;

  const subjects = useMemo(() => buildSubjects(visible, completed, mastery), [visible, completed, mastery]);
  const openSubject = subjects.find((item) => item.module === openBook) || null;
  const openIndex = openSubject ? subjects.indexOf(openSubject) : 0;
  const pullBook = (module: string) => setOpenBook(module);
  const stowBook = () => setOpenBook(null);

  // (SpacesShortcut below fetches its own next-step summary.)

  // Opening a book is a screen change, even though the page stays Home.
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
        onBack={stowBook}
      />
    );
  }

  return (
    <>
      <ArtStage art="camp" view="right" className="home-stage">
        <div className="stage-content home-hero">
          <div className="home-hero-text">
            <p className="stage-eyebrow">{greeting()}, {firstName(user?.name)} · {longDate()}</p>
            <h1 className="stage-title">{universe.title}</h1>
            <p className="stage-sub">{universe.blurb}</p>
          </div>
          <div className="home-hero-xp">
            <p className="stage-num"><NumberTicker value={xp} /><span>XP</span></p>
            <div className="home-level">
              <Bar value={level?.progress ?? 0} tone="on-stage" label="Progress to next level" />
              <small>
                Level {level?.level ?? 1}
                {level ? ` · ${formatNumber(Math.max(0, level.needed - level.into))} XP to level ${level.level + 1}` : ' · light a place to earn XP'}
              </small>
            </div>
          </div>
        </div>
      </ArtStage>

      {dashboard?.memory?.examForecast && dashboard.memory.examForecast.projectedRetention !== null && (
        <div className="stage-overlap animate-rise" style={{ '--d': '60ms' } as React.CSSProperties}>
          <Card className="continue-card forecast-card">
            <span className="continue-icon"><Brain size={22} /></span>
            <div className="grow">
              <p className="eyebrow">Exam-day recall forecast</p>
              <h2>
                {dashboard.memory.examForecast.projectedRetention}% projected
                {dashboard.memory.examForecast.dueToday > 0 && (
                  <> → {dashboard.memory.examForecast.projectedIfDueCleared}% if you clear today’s {dashboard.memory.examForecast.dueToday} due cards</>
                )}
              </h2>
              <p className="muted">
                {dashboard.memory.examForecast.message}
                {' '}{dashboard.memory.targetRetention ? `Target retention ${(dashboard.memory.targetRetention * 100).toFixed(0)}%.` : ''}
              </p>
            </div>
            <div className="continue-actions">
              <Button iconRight={<ArrowRight size={17} />} onClick={() => navigate('flashcards')}>Review due cards</Button>
            </div>
          </Card>
        </div>
      )}

      {resume && (
        <div className="stage-overlap animate-rise" style={{ '--d': '140ms' } as React.CSSProperties}>
          <svg className="sky-flight-path draw sky-home-flight" viewBox="0 0 600 44" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <path d="M4 38 C 180 6, 380 4, 596 30" />
            <circle className="node" cx="18" cy="35" r="4" />
            <circle className="node" cx="582" cy="29" r="4" />
          </svg>
          <Card className="continue-card sky-postcard">
            <span className="continue-icon"><BookOpen size={22} /></span>
            <div className="grow">
              <p className="eyebrow">{done ? 'Next stop' : 'Start here'}</p>
              <h2>{resume.title}</h2>
              <p className="muted">{resume.module} · {resume.minutes} min · {BAND_LABEL[masteryBand(mastery.get(resume.id)?.score ?? 0)]}</p>
            </div>
            <span className="sky-postcard-stub">
              <span>Due<b>{dueCount}</b></span>
              <span>{streakDays}-day streak</span>
              {(dashboard?.week?.length ?? 0) > 0 && (
                <span className="sky-skyline" aria-hidden="true">
                  {(dashboard?.week || []).map((day) => (
                    <span key={day.date} className={cx('sky-heat-tile', day.date === new Date().toISOString().slice(0, 10) && 'today')} data-level={day.xp > 0 ? Math.min(4, Math.max(1, Math.ceil((day.xp / weekMax) * 4))) : 0} />
                  ))}
                </span>
              )}
              <span className="sr-only">This week: {(dashboard?.week || []).reduce((sum, day) => sum + day.xp, 0)} XP across {(dashboard?.week || []).filter((day) => day.xp > 0).length} active days.</span>
            </span>
            <div className="continue-actions">
              <Button variant="secondary" onClick={() => navigate('plan')}>Today’s plan</Button>
              <Button iconRight={<ArrowRight size={17} />} onClick={() => choose(resume)}>Set out</Button>
            </div>
          </Card>
        </div>
      )}

      {!guest && <SpacesShortcut activeSpaceTitle={spaces.find((s) => s.id === activeSpaceId)?.title || null} />}

      <section className="home-universes animate-rise" style={{ '--d': '200ms' } as React.CSSProperties} aria-label="Worlds">
        <div className="section-head">
          <div>
            <p className="eyebrow">Worlds</p>
            <h2>Choose your world</h2>
          </div>
          {switching && <span className="muted row-tight"><span className="spinner" /> Unrolling the map…</span>}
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
                  <small>{item.blurb}</small>
                </span>
                <span className="universe-foot">
                  <span className="num">{counts[item.id] ?? (active ? topics.length : '—')} places</span>
                  <span className={cx('pill', active ? 'pill-accent' : '')}>{active ? 'Here' : 'Travel'}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="syllabus animate-rise" style={{ '--d': '280ms' } as React.CSSProperties} aria-label="Your shelf">
        <div className="section-head">
          <div>
            <p className="eyebrow">Your shelf</p>
            <h2>{subjects.length} books · {visible.length} chapters</h2>
            <p className="muted">Every subject is a book. Pull one off the shelf to read its contents — or trace the prerequisite graph.</p>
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
            onSelect={pullBook}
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
    </>
  );
}

/** Part III shortcut: active Space plus the next mission step, when cheaply known. On failure it still renders the generic card — only the next-step line is hidden. */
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
      .catch(() => { if (alive) setLoaded(true); /* generic card below; next-step line stays hidden */ });
    return () => { alive = false; };
  }, []);
  if (!loaded) return null;
  const continueMission = () => {
    if (!next) return;
    try { sessionStorage.setItem('eduswarm.pendingMissionId', next.id); } catch { /* private mode */ }
    navigate('missions');
  };
  return (
    <div className="stage-overlap animate-rise" style={{ '--d': '170ms', marginTop: 16 } as React.CSSProperties}>
      <Card className="continue-card">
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
    </div>
  );
}
