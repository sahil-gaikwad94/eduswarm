/**
 * Home — the learner's universe. One screen, one job: see where you are and
 * pick the next topic. The stage carries the headline numbers; the syllabus
 * below is the map.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, BookOpen, Check, CheckCircle2, ChevronDown, Clock, Flame, Layers, MessagesSquare, NotebookPen, Search, Target, Zap,
} from 'lucide-react';
import { useApp } from '../app/store';
import type { Topic } from '../app/types';
import { apiGet } from '../lib/api';
import { UNIVERSES, universeById } from '../lib/theme';
import { BAND_LABEL, cx, firstName, formatMinutes, formatNumber, greeting, longDate, masteryBand } from '../lib/format';
import { Bar, Collapse, NumberTicker, Ring, Stagger, StaggerItem } from '../motion/primitives';
import { Button, Card } from '../components/primitives';
import { Stage3D } from '../components/Stage3D';

const PAGE_SIZE = 6;

export function Home() {
  const { user, goal, topics, completed, mastery, dashboard, progress, switching, switchUniverse, choose, navigate } = useApp();
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState('');
  const [open, setOpen] = useState<Record<string, boolean>>({});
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
  const modules = useMemo(() => [...new Set(visible.map((topic) => topic.module))], [visible]);

  const resume = useMemo(() => {
    const touched = progress.length ? topics.find((topic) => topic.id === progress[progress.length - 1].topicId) : null;
    return touched || topics.find((topic) => !completed.has(topic.id)) || topics[0] || null;
  }, [progress, topics, completed]);

  const level = dashboard?.level;
  const streak = dashboard?.streak?.current || 0;
  const xp = dashboard?.xp || 0;
  const done = completed.size;
  const isOpen = (module: string, index: number) => (query ? true : open[module] ?? index === 0);

  return (
    <>
      <Stage3D scene="home" view="right" className="home-stage">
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
                {level ? ` · ${formatNumber(Math.max(0, level.needed - level.into))} XP to level ${level.level + 1}` : ' · finish a topic to earn XP'}
              </small>
            </div>
          </div>
          <div className="stage-chips home-hero-chips">
            <span className="stage-chip"><Flame size={15} /> {streak}-day streak</span>
            <span className="stage-chip"><Target size={15} /> {dashboard?.totalAttempts ? `${dashboard.accuracy}% accuracy` : 'No attempts yet'}</span>
            <span className="stage-chip"><Layers size={15} /> {dashboard?.dueReviews ?? 0} cards due</span>
            <span className="stage-chip"><CheckCircle2 size={15} /> {done}/{topics.length} done</span>
          </div>
        </div>
      </Stage3D>

      {resume && (
        <div className="stage-overlap">
          <Card className="continue-card">
            <span className="continue-icon"><BookOpen size={22} /></span>
            <div className="grow">
              <p className="eyebrow">{done ? 'Continue where you left off' : 'Start here'}</p>
              <h2>{resume.title}</h2>
              <p className="muted">{resume.module} · {resume.minutes} min · {BAND_LABEL[masteryBand(mastery.get(resume.id)?.score ?? 0)]}</p>
            </div>
            <div className="continue-actions">
              <Button variant="secondary" onClick={() => navigate('plan')}>Today’s mission</Button>
              <Button iconRight={<ArrowRight size={17} />} onClick={() => choose(resume)}>Open lesson</Button>
            </div>
          </Card>
        </div>
      )}

      <section className="home-universes" aria-label="Learning universes">
        <div className="section-head">
          <div>
            <p className="eyebrow">Universes</p>
            <h2>Switch what you are studying</h2>
          </div>
          {switching && <span className="muted row-tight"><span className="spinner" /> Loading syllabus…</span>}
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
                  <span className="num">{counts[item.id] ?? (active ? topics.length : '—')} topics</span>
                  <span className={cx('pill', active ? 'pill-accent' : '')}>{active ? 'Active' : 'Switch'}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="syllabus" aria-label="Syllabus">
        <div className="section-head">
          <div>
            <p className="eyebrow">Syllabus</p>
            <h2>{topics.length} topics across {new Set(topics.map((topic) => topic.module)).size} modules</h2>
            <p className="muted">Every topic is open. Mastery grows as you read, practise and review.</p>
          </div>
          <label className="input-icon syllabus-search">
            <Search size={17} />
            <input
              className="input input-pill"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              placeholder={`Filter ${universe.short} topics…`}
              aria-label="Filter topics"
            />
          </label>
        </div>

        <Stagger className="module-list">
          {modules.map((module, index) => {
            const group = visible.filter((topic) => topic.module === module);
            const expanded = isOpen(module, index);
            const shown = group.slice(0, cap[module] ?? PAGE_SIZE);
            const doneInModule = group.filter((topic) => completed.has(topic.id)).length;
            const summary = dashboard?.mastery?.find((item) => item.module === module);
            const score = summary?.score ?? Math.round(group.reduce((sum, topic) => sum + (mastery.get(topic.id)?.score ?? 0), 0) / Math.max(1, group.length));
            const minutes = group.reduce((sum, topic) => sum + (topic.minutes || 0), 0);
            return (
              <StaggerItem key={module}>
                <Card className={cx('module-card', expanded && 'open')}>
                  <button
                    type="button"
                    className="module-head"
                    aria-expanded={expanded}
                    onClick={() => setOpen((prev) => ({ ...prev, [module]: !expanded }))}
                  >
                    <span className="module-index">{String(index + 1).padStart(2, '0')}</span>
                    <span className="module-title">
                      <b>{module}</b>
                      <small>{doneInModule} of {group.length} done · {formatMinutes(minutes)}</small>
                    </span>
                    <Ring value={score / 100} size={46} stroke={5} tone={masteryBand(score)} label={`${module} mastery ${score}%`}>
                      <b>{score}</b>
                    </Ring>
                    <ChevronDown className={cx('module-chevron', expanded && 'open')} size={20} />
                  </button>
                  <Collapse open={expanded}>
                    <div className="topic-list">
                      {shown.map((topic) => <TopicRow key={topic.id} topic={topic} onOpen={choose} done={completed.has(topic.id)} score={mastery.get(topic.id)?.score ?? 0} />)}
                      {group.length > shown.length && (
                        <button type="button" className="module-more" onClick={() => setCap((prev) => ({ ...prev, [module]: shown.length + PAGE_SIZE }))}>
                          Show {Math.min(PAGE_SIZE, group.length - shown.length)} more of {group.length}
                        </button>
                      )}
                    </div>
                  </Collapse>
                </Card>
              </StaggerItem>
            );
          })}
        </Stagger>

        {!modules.length && (
          <Card className="empty">
            <div className="empty-icon"><Search size={22} /></div>
            <h2>No topic matches “{filter}”</h2>
            <p>Try a broader word, or clear the filter to see the whole syllabus.</p>
            <Button variant="secondary" onClick={() => setFilter('')}>Clear filter</Button>
          </Card>
        )}
      </section>

      <section className="home-shortcuts" aria-label="Shortcuts">
        <button type="button" className="shortcut card card-interactive" onClick={() => navigate('practice')}>
          <span className="shortcut-icon flame"><Zap size={20} /></span>
          <b>Practice</b>
          <small>{dashboard?.totalAttempts ? `${dashboard.accuracy}% accuracy over ${dashboard.totalAttempts} attempts` : 'PYQ sprints and timed mocks'}</small>
          <ArrowRight className="shortcut-go" size={16} />
        </button>
        <button type="button" className="shortcut card card-interactive" onClick={() => navigate('flashcards')}>
          <span className="shortcut-icon accent"><Layers size={20} /></span>
          <b>Flashcards</b>
          <small>{dashboard?.dueReviews ? `${dashboard.dueReviews} due right now` : 'Nothing due — review anyway'}</small>
          <ArrowRight className="shortcut-go" size={16} />
        </button>
        <button type="button" className="shortcut card card-interactive" onClick={() => navigate('library')}>
          <span className="shortcut-icon gold"><NotebookPen size={20} /></span>
          <b>Reading Room</b>
          <small>Curated depth, read in-app</small>
          <ArrowRight className="shortcut-go" size={16} />
        </button>
        <button type="button" className="shortcut card card-interactive" onClick={() => navigate('discussions')}>
          <span className="shortcut-icon lime"><MessagesSquare size={20} /></span>
          <b>Discussions</b>
          <small>Ask, answer and compare approaches</small>
          <ArrowRight className="shortcut-go" size={16} />
        </button>
      </section>
    </>
  );
}

function TopicRow({ topic, done, score, onOpen }: { topic: Topic; done: boolean; score: number; onOpen: (topic: Topic) => void }) {
  const band = masteryBand(score);
  return (
    <button type="button" className={cx('topic-row', done && 'done')} onClick={() => onOpen(topic)}>
      <span className={cx('topic-status', done ? 'done' : band)} aria-hidden>
        {done ? <Check size={15} /> : <i />}
      </span>
      <span className="topic-copy">
        <b>{topic.title}</b>
        <small className="clamp-2">{topic.description}</small>
      </span>
      <span className="topic-meta">
        <span className={cx('pill', done ? 'pill-success' : band === 'mastered' || band === 'strong' ? 'pill-lime' : '')}>
          {done ? 'Done' : score > 0 ? `${BAND_LABEL[band]} ${score}` : 'New'}
        </span>
        <span className="topic-minutes"><Clock size={13} /> {topic.minutes}m</span>
      </span>
      <ArrowRight className="topic-go" size={16} />
    </button>
  );
}
