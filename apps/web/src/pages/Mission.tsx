/**
 * Mission — today's quest, time-boxed. One screen, one job: start the next leg
 * and finish it. Ranked actions, the daily skirmish and the mastery map
 * support that; they never compete with it.
 */
import type React from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, BookOpen, Check, CheckCircle2, Compass, Flame, Layers, Pause, Play, RotateCcw, Sparkles, Timer, Wrench, Zap,
} from 'lucide-react';
import { useApp } from '../app/store';
import { BookCover } from '../components/SubjectShelf';
import { universeById } from '../lib/theme';
import type { NextAction, PlanBlock } from '../app/types';
import { useFocus } from '../app/useFocus';
import { apiGet, apiPost } from '../lib/api';
import { loadCatalog, type CatalogQuestion } from '../lib/catalog';
import { cx, formatClock, longDate, masteryBand, shortWeekday } from '../lib/format';
import { haptic } from '../lib/haptics';
import { celebrate } from '../motion/celebrate';
import { Bar, Odometer, Ring, Stagger, StaggerItem } from '../motion/primitives';
import { Button, Card, Skeleton, useToast } from '../components/primitives';
import { PlainText } from '../components/RichText';
import { ArtStage } from '../components/ArtStage';
import { tzOffsetMinutes } from '../features/profile/types';

const DONE_KEY = 'eduswarm.mission';

function readDone(goal: string, date: string): Record<string, boolean> {
  try {
    const all = JSON.parse(localStorage.getItem(DONE_KEY) || '{}') as Record<string, Record<string, boolean>>;
    return all[`${goal}:${date}`] || {};
  } catch { return {}; }
}

function writeDone(goal: string, date: string, value: Record<string, boolean>): void {
  try {
    const all = JSON.parse(localStorage.getItem(DONE_KEY) || '{}') as Record<string, Record<string, boolean>>;
    // Keep only today's missions; yesterday's checkmarks are history.
    const next: Record<string, Record<string, boolean>> = { [`${goal}:${date}`]: value };
    for (const [key, entry] of Object.entries(all)) if (key.endsWith(`:${date}`)) next[key] = entry;
    localStorage.setItem(DONE_KEY, JSON.stringify(next));
  } catch { /* private mode */ }
}

const ACTION_ICON: Record<NextAction['kind'], typeof Zap> = {
  review: Layers, repair: Wrench, learn: BookOpen, drill: Zap, mock: Timer, explore: Compass,
};
/** The same kinds, named the way the world names them. */
const KIND_LABEL: Record<string, string> = {
  review: 'loot', repair: 'rematch', learn: 'place', drill: 'skirmish', mock: 'boss', explore: 'scout', recall: 'recite',
};

type Daily = {
  date: string;
  topicId: string;
  question: { id: string; question: string; options: string[]; subject: string; topic: string; difficulty: string; year?: number; marks?: number };
};

export function Mission() {
  const { dashboard, plan, goal, topics, completed, guest, navigate, choose, openSignIn, companionName } = useApp();
  const { toast } = useToast();
  const blocks = useMemo(() => plan?.blocks || [], [plan]);
  const date = plan?.date || new Date().toISOString().slice(0, 10);
  const [done, setDone] = useState<Record<string, boolean>>(() => readDone(goal, date));

  useEffect(() => { setDone(readDone(goal, date)); }, [goal, date]);

  const blockKey = useCallback((index: number) => `${goal}:${date}:${index}`, [goal, date]);

  const markDone = useCallback((key: string) => {
    setDone((prev) => {
      const next = { ...prev, [key]: true };
      writeDone(goal, date, next);
      return next;
    });
  }, [goal, date]);

  const toggleDone = useCallback((key: string) => {
    setDone((prev) => {
      const next = { ...prev };
      if (next[key]) delete next[key];
      else next[key] = true;
      writeDone(goal, date, next);
      return next;
    });
  }, [goal, date]);

  const { focus, start, toggle, reset, stop } = useFocus((key) => {
    markDone(key);
    celebrate('streak');
    toast({ text: 'Leg complete — the day is won.', tone: 'success', icon: <Check size={16} /> });
  });

  const doneCount = blocks.filter((_, i) => done[blockKey(i)]).length;
  const activeIndex = focus ? blocks.findIndex((_, i) => blockKey(i) === focus.key) : -1;
  const activeBlock = activeIndex >= 0 ? blocks[activeIndex] : null;
  const nextIndex = blocks.findIndex((_, i) => !done[blockKey(i)]);
  const nextBlock = nextIndex >= 0 ? blocks[nextIndex] : null;
  const openBlock = (block: PlanBlock) => { if (block.page) navigate(block.page, block.topicId); };
  const streak = dashboard?.streak?.current || 0;
  const totalMinutes = plan?.totalMinutes || blocks.reduce((sum, block) => sum + (block.minutes || 0), 0);

  return (
    <>
      <ArtStage art="quest" view="right" className="mission-stage">
        <div className="stage-content mission-hero">
          <div className="mission-hero-text">
            <p className="stage-eyebrow">{companionName}’s briefing · {longDate()}</p>
            <h1 className="stage-title">Today’s plan</h1>
            <p className="stage-sub">
              {plan
                ? `A ${plan.intensity || 'steady'} pace. Finish the first block to complete today.`
                : 'A ranked route for today, built from what you missed, what is due and what comes next.'}
            </p>
          </div>
          <p className="stage-num">{plan ? totalMinutes : blocks.length}<span>{plan ? 'min today' : 'legs'}</span></p>
          <div className="stage-chips">
            <span className="stage-chip"><Timer size={15} /> {blocks.length} blocks</span>
            <span className="stage-chip"><CheckCircle2 size={15} /> {doneCount}/{blocks.length} done</span>
            <span className="stage-chip"><Flame size={15} /> {streak}-day streak</span>
          </div>
        </div>
      </ArtStage>

      <div className="stage-overlap mission-overlap animate-rise">
        <Card className="mission-console">
          {activeBlock && focus ? (
            <>
              <div className="console-clock">
                <p className="eyebrow">Focus · {KIND_LABEL[activeBlock.kind || ''] || 'leg'}</p>
                <p className="console-time" aria-live="off">{formatClock(focus.remaining)}</p>
                <Bar value={1 - focus.remaining / Math.max(1, focus.total)} label="Block progress" />
              </div>
              <div className="console-copy">
                <b>{activeBlock.title}</b>
                <small>{activeBlock.detail}</small>
                <div className="console-actions">
                  <Button variant={focus.running ? 'secondary' : undefined} icon={focus.running ? <Pause size={16} /> : <Play size={16} />} onClick={toggle}>
                    {focus.running ? 'Pause' : 'Resume'}
                  </Button>
                  <Button variant="secondary" icon={<RotateCcw size={15} />} onClick={reset}>Reset</Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      const key = focus.key;
                      stop();
                      markDone(key);
                      celebrate('streak');
                    }}
                  >
                    Finish block
                  </Button>
                </div>
              </div>
            </>
          ) : nextBlock ? (
            <>
              <div className="console-clock">
                <p className="eyebrow">Up next · {nextBlock.minutes || 15} min</p>
                <p className="console-time">{nextBlock.minutes || 15}<span>min</span></p>
                <Bar value={doneCount / Math.max(1, blocks.length)} label="Today progress" />
              </div>
              <div className="console-copy">
                <b>{nextBlock.title}</b>
                <small>{nextBlock.detail}</small>
                <div className="console-actions">
                  <Button icon={<Play size={16} />} onClick={() => { haptic('medium'); start(blockKey(nextIndex), nextBlock.minutes || 15); }}>
                    Set out
                  </Button>
                  {nextBlock.page && <Button variant="secondary" onClick={() => openBlock(nextBlock)}>Open</Button>}
                </div>
              </div>
            </>
          ) : (
            <div className="console-copy">
              <b>Every block is done for today.</b>
              <small>Rest, or scout a new place while the streak is warm.</small>
              <div className="console-actions">
                <Button variant="secondary" onClick={() => navigate('dashboard')}>Back to the map</Button>
              </div>
            </div>
          )}
        </Card>
      </div>

      {!guest && <MissionFocusCard />}

      {guest ? (
        <Card className="mission-guest">
          <div className="empty">
            <div className="empty-icon"><Timer size={26} /></div>
            <h3>Today needs an account</h3>
            <p>Sign in to get a ranked route, a focus timer that remembers your legs, and a daily skirmish that feeds your streak.</p>
            <div className="row">
              <Button onClick={() => openSignIn(true)}>Sign in free</Button>
              <Button variant="secondary" onClick={() => navigate('dashboard')}>Browse the map</Button>
            </div>
          </div>
        </Card>
      ) : !plan && !dashboard ? (
        <div className="mission-grid" aria-busy="true" aria-label="Building today’s plan">
          <div className="mission-main">
            <Skeleton kind="card" /><Skeleton kind="card" />
          </div>
          <div className="mission-side">
            <Skeleton kind="card" /><Skeleton kind="card" />
          </div>
        </div>
      ) : (
        <div className="mission-grid">
          <div className="mission-main">
            {blocks.length > 0 && (
              <section aria-label="The route">
                <div className="section-head">
                  <div>
                    <p className="eyebrow">The route</p>
                    <h2>{totalMinutes} minutes, {blocks.length} blocks</h2>
                  </div>
                  <span className="pill pill-accent">{String(plan?.intensity || 'steady')} pace</span>
                </div>
                <Stagger className="plan-list">
                  {blocks.map((block, i) => {
                    const key = blockKey(i);
                    const isDone = Boolean(done[key]);
                    const isActive = focus?.key === key;
                    return (
                      <StaggerItem key={key}>
                        <Card className={cx('plan-block', isDone && 'done', isActive && 'active')}>
                          <button
                            type="button"
                            className={cx('plan-check', isDone && 'checked')}
                            aria-pressed={isDone}
                            aria-label={isDone ? `Mark "${block.title}" as not done` : `Mark "${block.title}" as done`}
                            onClick={() => { haptic('select'); toggleDone(key); if (isActive) stop(); }}
                          >
                            {isDone ? <Check size={15} /> : <i />}
                          </button>
                          <div className="plan-copy">
                            <span className="sky-mono-code" aria-hidden="true">FL-{String(i + 1).padStart(2, '0')}</span>
                            <span className="pill">{KIND_LABEL[block.kind || ''] || 'leg'}</span>
                            <span className="sky-plan-status" data-state={isDone ? 'done' : isActive ? 'now' : i === nextIndex ? 'next' : 'later'}>{isDone ? 'Done' : isActive ? 'Now' : i === nextIndex ? 'Next' : 'Later'}</span>
                            <b>{block.title}</b>
                            {block.detail && <small>{block.detail}</small>}
                            {isActive && focus && <Bar value={1 - focus.remaining / Math.max(1, focus.total)} label="Block progress" />}
                          </div>
                          <span className="plan-minutes">{block.minutes || 15}m</span>
                          <div className="plan-actions">
                            {!isDone && !isActive && (
                              <Button size="sm" variant="soft" icon={<Play size={13} />} onClick={() => { haptic('medium'); start(key, block.minutes || 15); }}>
                                Focus
                              </Button>
                            )}
                            {isActive && (
                              <Button size="sm" variant="soft" icon={focus?.running ? <Pause size={13} /> : <Play size={13} />} onClick={toggle}>
                                {focus?.running ? 'Pause' : 'Resume'}
                              </Button>
                            )}
                            {block.page && (
                              <button type="button" className="icon-btn" onClick={() => openBlock(block)} aria-label={`Open ${block.title}`}>
                                <ArrowRight size={16} />
                              </button>
                            )}
                          </div>
                        </Card>
                      </StaggerItem>
                    );
                  })}
                </Stagger>
              </section>
            )}

            {dashboard?.nextActions?.length ? (
              <section aria-label="Ranked next actions">
                <div className="section-head">
                  <div>
                    <p className="eyebrow">Do next</p>
                    <h2>Ranked by impact</h2>
                  </div>
                </div>
                <div className="action-list">
                  {dashboard.nextActions.map((action, i) => {
                    const Icon = ACTION_ICON[action.kind] || Zap;
                    return (
                      <button key={`${action.kind}-${i}`} type="button" className="action-row card card-interactive" onClick={() => navigate(action.page, action.topicId)}>
                        <span className={cx('action-icon', action.kind)}><Icon size={18} /></span>
                        <span className="action-copy">
                          <b>{action.title}</b>
                          <small>{action.detail}</small>
                        </span>
                        <ArrowRight className="action-go" size={16} />
                      </button>
                    );
                  })}
                </div>
              </section>
            ) : null}

            {dashboard?.insights?.length ? (
              <Card className="mission-insights">
                <p className="eyebrow">Insights</p>
                <ul>
                  {dashboard.insights.map((line) => (
                    <li key={line}><Sparkles size={15} /> {line}</li>
                  ))}
                </ul>
              </Card>
            ) : null}
          </div>

          <aside className="mission-side" aria-label="Mission details">
            <DailyChallenge goal={goal} />

            {dashboard?.week?.length ? <Momentum week={dashboard.week} /> : null}

            {dashboard?.mastery?.length ? (
              <Card>
                <div className="section-head">
                  <div>
                    <p className="eyebrow">Mastery map</p>
                    <h3>Where you stand</h3>
                  </div>
                  <button type="button" className="link" onClick={() => navigate('dashboard')}>Map</button>
                </div>
                <div className="mastery-rows">
                  {dashboard.mastery.slice(0, 8).map((item, i) => (
                    <div key={item.module} className="mastery-row">
                      <BookCover
                        module={item.module}
                        index={i}
                        glyph={universeById(goal).glyph}
                        universe={universeById(goal).short}
                        total={item.topics}
                        size="xs"
                      />
                      <div>
                        <b>{item.module}</b>
                        <small>{item.score}% mastery · {item.completed}/{item.topics} places lit</small>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            ) : null}

            {topics.length > 0 && (
              <Card className="mission-next-topic">
                <p className="eyebrow">Next best place</p>
                <h3>{(topics.find((topic) => !completed.has(topic.id)) || topics[0]).title}</h3>
                <p className="muted">{(topics.find((topic) => !completed.has(topic.id)) || topics[0]).description}</p>
                <Button variant="secondary" iconRight={<ArrowRight size={15} />} onClick={() => choose(topics.find((topic) => !completed.has(topic.id)) || topics[0])}>
                  Set out
                </Button>
              </Card>
            )}
          </aside>
        </div>
      )}
    </>
  );
}

/** Part III: the next mission step, when one exists. Silent failure hides the card. */
function MissionFocusCard() {
  const { navigate } = useApp();
  const [focus, setFocus] = useState<{ id: string; outcome: string; nextStep: { title: string; kind: string } } | null>(null);
  useEffect(() => {
    let alive = true;
    apiGet('/api/missions?summary=next&limit=20')
      .then((data) => {
        if (!alive) return;
        const items = Array.isArray(data?.items) ? data.items : [];
        const next = items.find((item: { nextStep?: unknown }) => Boolean(item?.nextStep)) || null;
        if (next) setFocus({ id: next.id, outcome: next.outcome, nextStep: next.nextStep });
      })
      .catch(() => { /* no card when Missions is unavailable */ });
    return () => { alive = false; };
  }, []);
  if (!focus) return null;
  const continueMission = () => {
    try { sessionStorage.setItem('eduswarm.pendingMissionId', focus.id); } catch { /* private mode */ }
    navigate('missions');
  };
  return (
    <Card className="sm-hero-next sky-postcard" style={{ marginTop: 16 }}>
      <span className="sky-stamp sky-stamp-gold sky-stamp-corner" aria-hidden="true">Mission focus</span>
      <div className="grow" style={{ minWidth: 0 }}>
        <p className="eyebrow">Mission focus</p>
        <h2 className="clamp-2">{focus.outcome}</h2>
        <p className="muted">Next step: <b>{focus.nextStep.title}</b> · {focus.nextStep.kind}</p>
      </div>
      <Button iconRight={<ArrowRight size={16} />} onClick={continueMission}>Continue</Button>
    </Card>
  );
}

/** One MCQ a day. Answering is a real strike: it earns XP and files a rematch when it misses. */
function DailyChallenge({ goal }: { goal: string }) {
  const { requireAccount, refresh } = useApp();
  const [daily, setDaily] = useState<Daily | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [result, setResult] = useState<{ correct: boolean | null; why?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [bank, setBank] = useState<CatalogQuestion[] | null>(null);

  useEffect(() => {
    let alive = true;
    setDaily(null);
    setPicked(null);
    setResult(null);
    apiGet(`/api/challenge/daily?goal=${encodeURIComponent(goal)}`)
      .then((data) => { if (alive) setDaily(data); })
      .catch(() => {});
    // The bank carries the authored explanation the public daily payload strips.
    loadCatalog(goal).then((questions) => { if (alive) setBank(questions); }).catch(() => {});
    return () => { alive = false; };
  }, [goal]);

  const answer = async (index: number) => {
    if (!daily || picked !== null || busy) return;
    if (!requireAccount()) return;
    setPicked(index);
    setBusy(true);
    try {
      const explanation = bank?.find((item) => item.id === daily.question.id)?.explanation;
      const saved = await apiPost('/api/practice/attempts', {
        topicId: daily.topicId, questionId: daily.question.id, selectedAnswer: daily.question.options[index], explanation,
        tzOffsetMinutes: tzOffsetMinutes(),
      });
      const correct = Boolean(saved.attempt?.correct);
      setResult({ correct, why: saved.attempt?.solution?.whyItWorks });
      if (correct) haptic('success');
      else haptic('error');
      void refresh();
    } catch {
      setResult({ correct: null });
    } finally {
      setBusy(false);
    }
  };

  if (!daily?.question) {
    return (
      <Card className="daily-card" aria-busy="true" aria-label="Loading the daily challenge">
        <Skeleton kind="pill" />
        <Skeleton kind="title" />
        <Skeleton /><Skeleton /><Skeleton /><Skeleton />
      </Card>
    );
  }

  const q = daily.question;
  return (
    <Card className="daily-card">
      <div className="daily-head">
        <p className="eyebrow">Daily skirmish</p>
        <span className="pill pill-gold">{q.difficulty}</span>
      </div>
      <h3><PlainText text={q.question} /></h3>
      <p className="muted">{q.subject} · {q.topic}{q.year ? ` · ${q.year}` : ''}</p>
      <div className="daily-options" role="group" aria-label="Answer options">
        {q.options.map((option, i) => {
          const state = picked === null ? '' : i === picked ? (result?.correct ? 'correct' : result?.correct === false ? 'incorrect' : 'selected') : '';
          return (
            <button key={option} type="button" className={cx('option', state)} aria-disabled={picked !== null} onClick={() => void answer(i)}>
              <span className="option-key">{String.fromCharCode(65 + i)}</span>
              <PlainText text={option} />
            </button>
          );
        })}
      </div>
      {result && result.correct !== null && (
        <p className={cx('daily-feedback', result.correct ? 'good' : 'bad')} role="status">
          <b>{result.correct ? 'Correct — XP banked, streak fed.' : 'Not quite — filed for a rematch.'}</b>
          {result.why && <span><PlainText text={result.why} /></span>}
        </p>
      )}
      {result && result.correct === null && <p className="daily-feedback bad" role="status">We could not save that attempt. Try again in a moment.</p>}
    </Card>
  );
}

function Momentum({ week }: { week: Array<{ date: string; attempts: number; correct: number; xp: number }> }) {
  const max = Math.max(1, ...week.map((day) => day.xp));
  const total = week.reduce((sum, day) => sum + day.xp, 0);
  const today = new Date().toISOString().slice(0, 10);
  return (
    <Card>
      <div className="section-head">
        <div>
          <p className="eyebrow">This week</p>
          <h3><Odometer value={total} /> XP</h3>
        </div>
        <span className="pill pill-lime">{week.reduce((sum, day) => sum + day.attempts, 0)} strikes</span>
      </div>
      <div className="week-bars" role="img" aria-label={`XP over the last 7 days: ${week.map((day) => `${day.date} ${day.xp}`).join(', ')}`}>
        {week.map((day) => (
          <div key={day.date} className={cx('week-bar', day.date === today && 'today')} title={`${day.date}: ${day.xp} XP`}>
            <span><i className="sky-heat-tile" data-level={day.xp ? Math.min(4, Math.max(1, Math.ceil((day.xp / max) * 4))) : 0} style={{ height: `${Math.max(6, Math.round((day.xp / max) * 100))}%` }} /></span>
            <small>{shortWeekday(day.date)}</small>
          </div>
        ))}
      </div>
    </Card>
  );
}
