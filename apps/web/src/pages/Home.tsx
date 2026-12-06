/**
 * Home — the camp. One screen, one job: see where you stand in the world and
 * pick the next place. The stage carries the headline numbers; below it the
 * world map lays every region out as a route of stops.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, BookOpen, Check, ChevronDown, Clock, Flag, Flame, Layers, MapPin, MessagesSquare, NotebookPen, Search, Swords, Target, Zap,
} from 'lucide-react';
import { useApp } from '../app/store';
import type { Topic } from '../app/types';
import { apiGet } from '../lib/api';
import { UNIVERSES, universeById } from '../lib/theme';
import { BAND_LABEL, cx, firstName, formatMinutes, formatNumber, greeting, longDate, masteryBand } from '../lib/format';
import { Bar, NumberTicker } from '../motion/primitives';
import { Button, Card } from '../components/primitives';
import { BookCover, SubjectShelf, buildSubjects } from '../components/SubjectShelf';
import { ArtStage } from '../components/ArtStage';

const PAGE_SIZE = 6;
/** Sentinel: the reader closed the book on purpose, so don't reopen the resume one. */
const STOWED = '-';

export function Home() {
  const { user, goal, topics, completed, mastery, dashboard, progress, switching, switchUniverse, choose, navigate } = useApp();
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState('');
  // '' follows the resume card; STOWED keeps every book closed.
  const [openBook, setOpenBook] = useState<string>('');
  const [cap, setCap] = useState<Record<string, number>>({});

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
  const streak = dashboard?.streak?.current || 0;
  const xp = dashboard?.xp || 0;
  const done = completed.size;

  const subjects = useMemo(() => buildSubjects(visible, completed, mastery), [visible, completed, mastery]);
  const activeBook = openBook || resume?.module || '';
  const openSubject = subjects.find((item) => item.module === activeBook) || null;
  const shownInBook = openSubject ? openSubject.topics.slice(0, cap[openSubject.module] ?? PAGE_SIZE) : [];
  const nextInBook = openSubject ? openSubject.topics.find((topic) => !completed.has(topic.id)) || openSubject.topics[0] : null;
  const pullBook = (module: string) => {
    setOpenBook(activeBook === module ? STOWED : module);
    setCap({});
  };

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
          <div className="stage-chips home-hero-chips">
            <span className="stage-chip"><Flame size={15} /> {streak}-day streak</span>
            <span className="stage-chip"><Target size={15} /> {dashboard?.totalAttempts ? `${dashboard.accuracy}% accuracy` : 'No strikes yet'}</span>
            <span className="stage-chip"><Layers size={15} /> {dashboard?.dueReviews ?? 0} loot due</span>
            <span className="stage-chip"><MapPin size={15} /> {done}/{topics.length} places lit</span>
          </div>
        </div>
      </ArtStage>

      {resume && (
        <div className="stage-overlap">
          <Card className="continue-card">
            <span className="continue-icon"><BookOpen size={22} /></span>
            <div className="grow">
              <p className="eyebrow">{done ? 'Next stop' : 'Start here'}</p>
              <h2>{resume.title}</h2>
              <p className="muted">{resume.module} · {resume.minutes} min · {BAND_LABEL[masteryBand(mastery.get(resume.id)?.score ?? 0)]}</p>
            </div>
            <div className="continue-actions">
              <Button variant="secondary" onClick={() => navigate('plan')}>Today’s quest</Button>
              <Button iconRight={<ArrowRight size={17} />} onClick={() => choose(resume)}>Set out</Button>
            </div>
          </Card>
        </div>
      )}

      <section className="home-universes" aria-label="Worlds">
        <div className="section-head">
          <div>
            <p className="eyebrow">Worlds</p>
            <h2>Choose your world</h2>
          </div>
          {switching && <span className="muted row-tight"><span className="spinner" /> Unrolling the map…</span>}
        </div>
        <div className="universe-cards">
          {UNIVERSES.map((item) => {
            const active = item.id === goal;
            return (
              <button
                key={item.id}
                type="button"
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

      <section className="syllabus" aria-label="Your shelf">
        <div className="section-head">
          <div>
            <p className="eyebrow">Your shelf</p>
            <h2>{subjects.length} books · {visible.length} chapters</h2>
            <p className="muted">Every subject is a book. Pull one off the shelf to read its contents.</p>
          </div>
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

        {subjects.length ? (
          <SubjectShelf
            subjects={subjects}
            active={activeBook || undefined}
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

        {openSubject && (
          <div className="book-open">
            <div className="book-open-head">
              <BookCover
                size="xs"
                module={openSubject.module}
                index={Math.max(0, subjects.findIndex((item) => item.module === openSubject.module))}
                glyph={universe.glyph}
                universe={universe.short}
              />
              <div className="book-open-copy">
                <p className="eyebrow">Contents</p>
                <h3>{openSubject.module}</h3>
                <small>
                  {openSubject.done} of {openSubject.total} lit · {formatMinutes(openSubject.minutes)} · {openSubject.score}% mastery
                </small>
              </div>
              <div className="book-open-actions">
                {nextInBook && (
                  <Button size="sm" iconRight={<ArrowRight size={16} />} onClick={() => choose(nextInBook)}>
                    {openSubject.done ? 'Continue reading' : 'Start this book'}
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => { setOpenBook(STOWED); setCap({}); }}>Stow</Button>
              </div>
            </div>

            <div className="route">
              {shownInBook.map((topic) => (
                <Stop
                  key={topic.id}
                  topic={topic}
                  onOpen={choose}
                  done={completed.has(topic.id)}
                  score={mastery.get(topic.id)?.score ?? 0}
                  next={resume?.id === topic.id}
                />
              ))}
              {openSubject.topics.length > shownInBook.length && (
                <button
                  type="button"
                  className="module-more"
                  onClick={() => setCap((prev) => ({ ...prev, [openSubject.module]: shownInBook.length + PAGE_SIZE }))}
                >
                  Show {Math.min(PAGE_SIZE, openSubject.topics.length - shownInBook.length)} more chapters
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      <section className="home-shortcuts" aria-label="Quick travel">
        <button type="button" className="shortcut card card-interactive" onClick={() => navigate('practice')}>
          <span className="shortcut-icon flame"><Swords size={20} /></span>
          <b>Arena</b>
          <small>{dashboard?.totalAttempts ? `${dashboard.accuracy}% accuracy over ${dashboard.totalAttempts} strikes` : 'Skirmishes and boss fights'}</small>
          <ArrowRight className="shortcut-go" size={16} />
        </button>
        <button type="button" className="shortcut card card-interactive" onClick={() => navigate('flashcards')}>
          <span className="shortcut-icon accent"><Layers size={20} /></span>
          <b>Loot</b>
          <small>{dashboard?.dueReviews ? `${dashboard.dueReviews} chests due right now` : 'Nothing due — crack a stash anyway'}</small>
          <ArrowRight className="shortcut-go" size={16} />
        </button>
        <button type="button" className="shortcut card card-interactive" onClick={() => navigate('library')}>
          <span className="shortcut-icon gold"><NotebookPen size={20} /></span>
          <b>Archive</b>
          <small>Curated depth, read in-app</small>
          <ArrowRight className="shortcut-go" size={16} />
        </button>
        <button type="button" className="shortcut card card-interactive" onClick={() => navigate('discussions')}>
          <span className="shortcut-icon lime"><MessagesSquare size={20} /></span>
          <b>Campfire</b>
          <small>Ask, answer and compare approaches</small>
          <ArrowRight className="shortcut-go" size={16} />
        </button>
      </section>
    </>
  );
}

/** One place on the route: a token on the trail and the card that names it. */
function Stop({ topic, done, score, next, onOpen }: { topic: Topic; done: boolean; score: number; next: boolean; onOpen: (topic: Topic) => void }) {
  const band = masteryBand(score);
  return (
    <button type="button" className={cx('stop', done ? 'done' : band, next && 'next')} onClick={() => onOpen(topic)}>
      <span className="stop-node" aria-hidden>
        {done ? <Check size={20} /> : next ? <Flag size={18} /> : <MapPin size={18} />}
      </span>
      <span className="stop-card">
        <span className="stop-copy">
          <b>{topic.title}</b>
          <small>{topic.description}</small>
        </span>
        <span className="stop-meta">
          <span className={cx('pill', done ? 'pill-success' : band === 'mastered' || band === 'strong' ? 'pill-lime' : '')}>
            {done ? 'Lit' : score > 0 ? `${BAND_LABEL[band]} ${score}` : 'Unexplored'}
          </span>
          <span className="stop-minutes"><Clock size={13} /> {topic.minutes}m</span>
          <ArrowRight className="stop-go" size={16} />
        </span>
      </span>
    </button>
  );
}
