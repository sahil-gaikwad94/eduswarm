/**
 * Orbit — the learner's sky.
 *
 * One screen, one question: *what does my mind need tonight?* The sky header
 * carries the state (orb + due ideas + instruments), the Today capsule morphs
 * into the real study plan, the focus plate names the next chapter, the
 * subject plates are the courses, and the constellation is the whole map.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight, BookOpen, ChevronRight, Clock, Layers, Plus, Sparkles, Target, Wrench, X,
} from 'lucide-react';
import { useApp } from '../app/store';
import type { Topic } from '../app/types';
import { apiGet } from '../lib/api';
import { universeById } from '../lib/theme';
import { BAND_LABEL, cx, firstName, formatMinutes, formatNumber, greeting, masteryBand } from '../lib/format';
import { SPRING } from '../motion/primitives';
import { Button, Chip, Segmented, Sheet, Skeleton, Status } from '../components/ui';
import { ArtPlate, Constellation, Dither, Orb, Pulse, RingLabel, type Star } from '../components/noosphere';
import { SkyMoon } from '../components/SkyMoon';
import { SwarmAsk } from '../components/SwarmAsk';

type Subject = { module: string; topics: Topic[]; done: number; mastery: number };

export function Orbit() {
  const {
    user, goal, topics, completed, mastery, dashboard, progress, plan, choose, navigate, guest, openChat,
  } = useApp();
  const universe = universeById(goal);
  const [openSubject, setOpenSubject] = useState<string | null>(null);
  const [view, setView] = useState<'sky' | 'list'>('sky');
  const [dueIds, setDueIds] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (guest) return undefined;
    let alive = true;
    apiGet('/api/flashcards/due?limit=60')
      .then((data) => { if (alive) setDueIds(new Set((data.due || []).map((card: { topicId: string }) => card.topicId))); })
      .catch(() => {});
    return () => { alive = false; };
  }, [guest]);

  const due = dashboard?.dueReviews || 0;
  const xp = dashboard?.xp || 0;
  const level = dashboard?.level;
  const streak = dashboard?.streak;
  const done = completed.size;

  const resume = useMemo(() => {
    if (progress.length) {
      const last = topics.find((topic) => topic.id === progress[progress.length - 1].topicId);
      if (last && !completed.has(last.id)) return last;
    }
    return topics.find((topic) => !completed.has(topic.id)) || topics[0] || null;
  }, [progress, topics, completed]);

  const subjects = useMemo<Subject[]>(() => {
    const byModule = new Map<string, Topic[]>();
    for (const topic of topics) {
      const list = byModule.get(topic.module) || [];
      list.push(topic);
      byModule.set(topic.module, list);
    }
    return Array.from(byModule.entries()).map(([module, list]) => {
      const scores = list.map((topic) => mastery.get(topic.id)?.score || 0);
      const lit = list.filter((topic) => completed.has(topic.id)).length;
      return {
        module,
        topics: list,
        done: lit,
        mastery: Math.round(scores.reduce((sum, score) => sum + score, 0) / Math.max(1, scores.length)),
      };
    });
  }, [topics, completed, mastery]);

  const stars = useMemo<Star[]>(() => {
    const byId = new Map(topics.map((topic) => [topic.id, topic]));
    const depthMemo = new Map<string, number>();
    const depthOf = (id: string, seen: Set<string>): number => {
      if (depthMemo.has(id)) return depthMemo.get(id) as number;
      if (seen.has(id)) return 0;
      seen.add(id);
      const topic = byId.get(id);
      const prereqs = (topic?.prerequisites || []).filter((p) => byId.has(p));
      const depth = prereqs.length ? 1 + Math.max(...prereqs.map((p) => depthOf(p, seen))) : 0;
      seen.delete(id);
      depthMemo.set(id, depth);
      return depth;
    };
    return topics.map((topic) => ({
      id: topic.id,
      label: topic.title,
      mastery: mastery.get(topic.id)?.score || 0,
      due: dueIds.has(topic.id),
      done: completed.has(topic.id),
      depth: depthOf(topic.id, new Set()),
      prereqs: topic.prerequisites || [],
    }));
  }, [topics, mastery, dueIds, completed]);

  const week = dashboard?.week || [];
  const weekDays = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    if (week.length) {
      return week.map((day) => ({
        date: day.date,
        value: day.xp,
        today: day.date === today,
        label: `${day.date}: ${day.xp} XP · ${day.attempts} attempts`,
      }));
    }
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - index));
      const key = date.toISOString().slice(0, 10);
      return { date: key, value: 0, today: key === today, label: `${key}: no activity yet` };
    });
  }, [week]);

  /** Chapters lit today — the moon's tide reads from this. */
  const litToday = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return progress.filter((row) => String(row.updatedAt || '').slice(0, 10) === today).length;
  }, [progress]);

  const planBlocks = (plan?.blocks || plan?.items || []) as Array<{ id?: string; title: string; detail?: string; minutes?: number; page?: string; done?: boolean; kind?: string; topicId?: string }>;
  const totalMinutes = planBlocks.reduce((sum, block) => sum + (block.minutes || 0), 0) || (user?.dailyMinutes || 60);

  const orbDots = useMemo(() => {
    const picks = topics.slice(0, 12).map((topic) => ({ id: topic.id, due: dueIds.has(topic.id) }));
    return picks;
  }, [topics, dueIds]);

  const openSubjectData = subjects.find((subject) => subject.module === openSubject) || null;
  const openChatWith = useCallback((context: string) => {
    openChat({ passage: context });
  }, [openChat]);

  if (!topics.length) {
    return (
      <div className="orbit">
        <div className="sky-head">
          <div className="sky-copy">
            <p className="mono">Orbit</p>
            <Skeleton kind="title" />
            <Skeleton kind="line" style={{ marginTop: 12, width: '60%' }} />
          </div>
        </div>
        <div className="grid-2" style={{ marginTop: 24 }}>
          <Skeleton kind="card" />
          <Skeleton kind="card" />
        </div>
      </div>
    );
  }

  return (
    <div className="orbit">
      {/* ------------------------------------------------------- sky head */}
      <section
        className="sky-head"
        aria-label="Your sky"
        onPointerMove={(event) => {
          // The sky leans toward the pointer. One CSS variable, no re-render.
          const node = event.currentTarget;
          const rect = node.getBoundingClientRect();
          node.style.setProperty('--sky-x', `${((event.clientX - rect.left) / rect.width - 0.5) * 14}px`);
          node.style.setProperty('--sky-y', `${((event.clientY - rect.top) / rect.height - 0.5) * 12}px`);
        }}
        onPointerLeave={(event) => {
          event.currentTarget.style.setProperty('--sky-x', '0px');
          event.currentTarget.style.setProperty('--sky-y', '0px');
        }}
      >
        <div className="sky-copy">
          <p className="mono">{greeting()} · {universe.short}</p>
          <h1>
            <span className="serif">{firstName(user?.name)}</span>
            <span className="sky-h1-tail">’s sky</span>
          </h1>
          <p className="sky-sub">
            {due > 0
              ? `${due} idea${due === 1 ? '' : 's'} drifting out of orbit. A short review pulls ${due === 1 ? 'it' : 'them'} back.`
              : streak?.current
                ? `Nothing is due. ${done} of ${topics.length} chapters lit — the sky is yours tonight.`
                : 'A clean sky. Pick a chapter and give the first idea some mass.'}
          </p>
          <div className="sky-instruments">
            <span className="instrument"><b className="num">{formatNumber(xp)}</b><small>XP</small></span>
            <span className="sky-rule" aria-hidden />
            <span className="instrument"><b className="num">L{level?.level ?? 1}</b><small>Level</small></span>
            <span className="sky-rule" aria-hidden />
            <span className="instrument"><b className="num">{streak?.current || 0}</b><small>Day streak</small></span>
            <span className="sky-rule" aria-hidden />
            <span className="instrument"><b className="num">{dashboard?.accuracy ? `${Math.round(dashboard.accuracy)}%` : '—'}</b><small>Accuracy</small></span>
          </div>
        </div>
        <div className="sky-orb">
          <Dither />
          <motion.div
            animate={{ y: [0, -9, 0] }}
            transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
          >
            <Orb size={196} dots={orbDots} state={due > 0 ? 'thinking' : 'idle'} />
          </motion.div>
          <span className="sky-orb-caption mono">
            {done}/{topics.length} lit
          </span>
          <SkyMoon lit={litToday} total={topics.length} compact className="sky-moon-in-head" />
        </div>
      </section>

      {/* --------------------------------------------------- today capsule */}
      <section className="today-zone" aria-label="Today">
        <motion.div layout className={cx('capsule', expanded ? 'capsule-expanded' : 'capsule-idle')} transition={SPRING.gentle}>
          <button
            type="button"
            className="capsule-trigger"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            aria-controls="today-plan"
          >
            <span className="capsule-orb" aria-hidden><Orb size={30} state="idle" /></span>
            <span className="capsule-summary">
              <b>{expanded ? 'Today' : 'Today’s orbit'}</b>
              <span className="capsule-metrics">
                <span className="capsule-metric"><Clock size={12} /> {formatMinutes(totalMinutes)}</span>
                <i className="capsule-dot" aria-hidden />
                <span className="capsule-metric"><Layers size={12} /> {due} due</span>
                <i className="capsule-dot" aria-hidden />
                <span className="capsule-metric">{planBlocks.length} step{planBlocks.length === 1 ? '' : 's'}</span>
              </span>
            </span>
            <span className={cx('capsule-chevron', expanded && 'open')} aria-hidden><ChevronRight size={16} /></span>
          </button>

          <AnimatePresence initial={false}>
            {expanded && (
              <motion.div
                id="today-plan"
                key="plan"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={SPRING.gentle}
                style={{ overflow: 'hidden' }}
              >
                <div className="capsule-body">
                  <div className="capsule-plan">
                    {(planBlocks.length ? planBlocks : fallbackPlan(due, resume)).map((block, index) => (
                      <button
                        key={block.id || `${block.title}-${index}`}
                        type="button"
                        className="capsule-row"
                        onClick={() => {
                          if (block.page === 'practice' || block.kind === 'drill' || block.kind === 'mock') navigate('practice');
                          else if (block.kind === 'review') navigate('flashcards');
                          else if (block.page === 'lesson' && block.topicId) {
                            const topic = topics.find((item) => item.id === block.topicId);
                            if (topic) choose(topic);
                          } else if (resume) choose(resume);
                        }}
                      >
                        <span className={cx('capsule-step', block.done && 'done')}>{block.done ? '✓' : String(index + 1).padStart(2, '0')}</span>
                        <span className="grow" style={{ textAlign: 'left' }}>
                          <b style={{ display: 'block', fontSize: 14, fontWeight: 540 }}>{block.title}</b>
                          {block.detail && <small className="dim" style={{ display: 'block', fontSize: 12 }}>{block.detail}</small>}
                        </span>
                        <small className="mono" style={{ flex: 'none' }}>{block.minutes ? `${block.minutes}m` : ''}</small>
                      </button>
                    ))}
                  </div>
                  <div className="row" style={{ gap: 8, marginTop: 12 }}>
                    <Button size="sm" variant="primary" iconRight={<ArrowRight size={14} />} onClick={() => { if (resume) choose(resume); }}>
                      Begin
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => navigate('practice')}>Open the lab</Button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        <SwarmAsk />
      </section>

      {/* ------------------------------------------------------- focus plate */}
      {resume && (
        <section className="focus-zone" aria-label="Continue">
          <article className="focus-plate">
            <Dither corner />
            <div className="focus-body">
              <p className="mono">{done ? 'Next in line' : 'Start here'}</p>
              <h2 className="focus-title">{resume.title}</h2>
              <p className="focus-meta">
                {resume.module} <span aria-hidden>·</span> {resume.minutes} min <span aria-hidden>·</span>{' '}
                {BAND_LABEL[masteryBand(mastery.get(resume.id)?.score ?? 0)]}
              </p>
              <div className="focus-actions">
                <Button variant="primary" iconRight={<ArrowRight size={16} />} onClick={() => choose(resume)}>Enter orbit</Button>
                <Button variant="ghost" icon={<Sparkles size={15} />} onClick={() => openChatWith(resume.title)}>Ask about it</Button>
              </div>
            </div>
            <div className="focus-dial">
              <RingLabel value={mastery.get(resume.id)?.score ?? 0} size={92} stroke={4} />
              <small className="mono">mass</small>
            </div>
          </article>

          {due > 0 && (
            <article className="decay-plate">
              <span className="decay-orb" aria-hidden><Orb size={54} state="thinking" /></span>
              <div className="grow">
                <p className="mono">Orbit decay</p>
                <h3>{due} card{due === 1 ? '' : 's'} due</h3>
                <p className="dim" style={{ fontSize: 13 }}>Recall fades fastest in the first 48 hours.</p>
              </div>
              <Button size="sm" variant="soft" onClick={() => navigate('flashcards')}>Review</Button>
            </article>
          )}
        </section>
      )}

      {/* ---------------------------------------------------------- courses */}
      <section aria-label="Courses" className="section">
        <header className="section-head">
          <div>
            <p className="mono">Courses · {subjects.length}</p>
            <h2>Your subjects</h2>
          </div>
          <div className="row" style={{ gap: 10 }}>
            <Segmented
              label="Subject view"
              value={view}
              onChange={(id) => setView(id as 'sky' | 'list')}
              items={[{ id: 'sky', label: 'Plates' }, { id: 'list', label: 'List' }]}
            />
          </div>
        </header>

        {view === 'sky' ? (
          <div className="flow" role="list">
            {subjects.map((subject, index) => (
              <button
                key={subject.module}
                type="button"
                role="listitem"
                className={cx('plate', index % 3 === 1 && 'v-moss', index % 3 === 2 && 'v-violet')}
                onClick={() => setOpenSubject(subject.module)}
              >
                <span className="glint" aria-hidden />
                <span className="plate-body">
                  <span className="plate-num">{String(index + 1).padStart(2, '0')}</span>
                  <span className="plate-title">{subject.module}</span>
                  <span className="plate-meta">
                    <span>{subject.done}/{subject.topics.length} ch.</span>
                    <span>{Math.round(subject.mastery)}%</span>
                  </span>
                </span>
                <span className="plate-ring"><RingLabel value={subject.mastery} size={40} stroke={2.5} tone="ink" /></span>
              </button>
            ))}
            <button type="button" className="plate plate-ghost" onClick={() => navigate('practice')} aria-label="Open the practice lab">
              <span className="plate-body" style={{ alignItems: 'flex-start', justifyContent: 'center', gap: 10 }}>
                <Plus size={22} />
                <span className="plate-title" style={{ marginTop: 0 }}>Sharpen<br />in the lab</span>
                <span className="plate-meta">Sprint · Cards · Exam</span>
              </span>
            </button>
          </div>
        ) : (
          <div className="subject-list">
            {subjects.map((subject) => (
              <button key={subject.module} type="button" className="subject-row" onClick={() => setOpenSubject(subject.module)}>
                <RingLabel value={subject.mastery} size={38} stroke={2.5} />
                <span className="grow">
                  <b>{subject.module}</b>
                  <small className="dim">{subject.done} of {subject.topics.length} chapters lit</small>
                </span>
                <ChevronRight size={16} className="dim" />
              </button>
            ))}
          </div>
        )}
      </section>

      {/* ---------------------------------------------------- constellation */}
      <section aria-label="Your sky map" className="section">
        <header className="section-head">
          <div>
            <p className="mono">Constellation · {stars.length} ideas</p>
            <h2>Your sky</h2>
            <p className="section-sub dim">Every dot is a chapter. Bigger means heavier — mastery you can feel. Dashed lines are prerequisites.</p>
          </div>
          <ArtPlate name="gyroscope" className="sky-map-art" />
          <div className="legend row" style={{ gap: 14 }}>
            <Status tone="moss">Mastered</Status>
            <span className="legend-dot" style={{ background: 'var(--citron)' }} aria-hidden /> <span className="dim">Due</span>
            <span className="legend-dot" style={{ background: 'var(--cobalt)' }} aria-hidden /> <span className="dim">In orbit</span>
          </div>
        </header>
        <Constellation
          stars={stars}
          onOpen={(id) => { const topic = topics.find((item) => item.id === id); if (topic) choose(topic); }}
        />
      </section>

      {/* ------------------------------------------------------ instruments */}
      <section aria-label="This week" className="section week-zone">
        <article className="week-card">
          <header className="row" style={{ justifyContent: 'space-between' }}>
            <div>
              <p className="mono">Momentum</p>
              <h3 style={{ marginTop: 2 }}>Last seven days</h3>
            </div>
            <span className="chip chip-outline">{dashboard?.streak?.longest ? `longest ${dashboard.streak.longest}d` : 'new sky'}</span>
          </header>
          <Pulse days={weekDays} />
          <div className="row" style={{ justifyContent: 'space-between', marginTop: 8 }}>
            {weekDays.map((day) => <span key={day.date} className="mono" style={{ fontSize: 9 }}>{new Date(`${day.date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'narrow' })}</span>)}
          </div>
        </article>
        <article className="week-card">
          <header><p className="mono">Focus</p><h3 style={{ marginTop: 2 }}>Where mass is missing</h3></header>
          <div className="weak-list">
            {dashboard?.mastery?.slice().sort((a, b) => a.score - b.score).slice(0, 3).map((module) => (
              <button key={module.module} type="button" className="weak-row" onClick={() => setOpenSubject(module.module)}>
                <span className="grow truncate">{module.module}</span>
                <span className="bar" style={{ width: 74 }}><i style={{ width: `${module.score}%` }} /></span>
                <small className="num dim" style={{ width: 34, textAlign: 'right' }}>{Math.round(module.score)}%</small>
              </button>
            )) || <p className="dim" style={{ fontSize: 13 }}>Answer a few questions and your weak fields appear here.</p>}
          </div>
          <div className="row" style={{ gap: 8, marginTop: 12 }}>
            <Button size="sm" variant="soft" icon={<Target size={14} />} onClick={() => navigate('practice')}>Train these</Button>
            <Button size="sm" variant="ghost" icon={<Wrench size={14} />} onClick={() => navigate('practice')}>Repair mistakes</Button>
          </div>
        </article>
      </section>

      {/* ------------------------------------------------------ subject sheet */}
      <Sheet
        open={Boolean(openSubjectData)}
        onClose={() => setOpenSubject(null)}
        eyebrow="Subject"
        title={openSubjectData?.module}
      >
        {openSubjectData && (
          <div className="stack" style={{ gap: 16 }}>
            <div className="row" style={{ gap: 16 }}>
              <RingLabel value={openSubjectData.mastery} size={64} stroke={3.5} />
              <div>
                <p className="mono">Mass</p>
                <p style={{ fontSize: 13 }} className="dim">
                  {openSubjectData.mastery === 0 ? 'Untouched — every idea here is still dust.' : `${BAND_LABEL[masteryBand(openSubjectData.mastery)]} · ${openSubjectData.done}/${openSubjectData.topics.length} chapters lit`}
                </p>
              </div>
            </div>
            <ol className="chapter-path">
              {openSubjectData.topics.map((topic) => {
                const score = mastery.get(topic.id)?.score || 0;
                const isDone = completed.has(topic.id);
                return (
                  <li key={topic.id}>
                    <button
                      type="button"
                      className="chapter-row"
                      onClick={() => { setOpenSubject(null); choose(topic); }}
                    >
                      <span className={cx('chapter-dot', isDone && 'done', dueIds.has(topic.id) && 'due')} aria-hidden />
                      <span className="grow">
                        <b>{topic.title}</b>
                        <small className="dim">{topic.minutes} min · {score > 0 ? `${Math.round(score)}%` : 'unexplored'}</small>
                      </span>
                      {isDone ? <Chip tone="moss">Lit</Chip> : <ChevronRight size={15} className="dim" />}
                    </button>
                  </li>
                );
              })}
            </ol>
            <Button
              block
              variant="primary"
              iconRight={<ArrowRight size={16} />}
              onClick={() => {
                const next = openSubjectData.topics.find((topic) => !completed.has(topic.id)) || openSubjectData.topics[0];
                setOpenSubject(null);
                if (next) choose(next);
              }}
            >
              {openSubjectData.done === openSubjectData.topics.length ? 'Read it again' : 'Continue this subject'}
            </Button>
          </div>
        )}
      </Sheet>

      {/* guest nudge */}
      {guest && (
        <div className="orbit-guest">
          <BookOpen size={16} />
          <span>You are reading as a visitor — this sky is a demo. Sign in to keep it.</span>
          <button type="button" className="link" onClick={() => navigate('dashboard')}><X size={14} style={{ display: 'none' }} />ok</button>
        </div>
      )}
    </div>
  );
}

function fallbackPlan(due: number, resume: Topic | null) {
  const items: Array<{ id: string; title: string; detail?: string; minutes?: number; page?: string; kind?: string; topicId?: string; done?: boolean }> = [];
  if (due > 0) items.push({ id: 'review', title: 'Clear the due queue', detail: `${due} cards drifting`, minutes: Math.min(12, due * 2), page: 'flashcards', kind: 'review' });
  if (resume) items.push({ id: 'learn', title: resume.title, detail: `${resume.module} · read it once, recall it twice`, minutes: resume.minutes, page: 'lesson', kind: 'learn', topicId: resume.id });
  items.push({ id: 'drill', title: 'One adaptive sprint', detail: 'Ten questions, repaired as you go', minutes: 10, page: 'practice', kind: 'drill' });
  return items;
}
