/**
 * Progress — the honest picture: what you have finished, how accurate you
 * are, where the week went, and every question you solved with its
 * step-by-step solution.
 */
import { useEffect, useMemo, useState } from 'react';
import { Award, Check, Flame, Lock, Star, Target, TrendingUp, X } from 'lucide-react';
import { useApp } from '../app/store';
import { apiGet } from '../lib/api';
import { cx, masteryBand, shortWeekday } from '../lib/format';
import { Bar, Ring, Segmented } from '../motion/primitives';
import { Button, Card, Empty, Skeleton } from '../components/primitives';
import { PlainText } from '../components/RichText';
import { Stage3D } from '../components/Stage3D';

type Attempt = {
  id: string; questionId: string; subject: string; topic: string; question: string;
  selectedAnswer: string; correctAnswer: string; correct: boolean; answeredAt: string;
  solution?: { approach?: string; stepByStep?: string[]; whyItWorks?: string; commonMistake?: string };
};
type Achievement = { id: string; title: string; desc: string; current: number; target: number; unlocked: boolean };
type Day = { date: string; label: string; attempts: number; correct: number; xp: number; reviews: number };
type Metric = 'attempts' | 'xp' | 'reviews';

const METRICS: Array<{ id: Metric; label: string; unit: string }> = [
  { id: 'attempts', label: 'Attempts', unit: 'attempts' },
  { id: 'xp', label: 'XP', unit: 'XP' },
  { id: 'reviews', label: 'Card reviews', unit: 'reviews' },
];

export function Progress() {
  const { dashboard, progress, navigate } = useApp();
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [days, setDays] = useState<Day[]>([]);
  const [mocks, setMocks] = useState(0);
  const [loading, setLoading] = useState(true);
  const [metric, setMetric] = useState<Metric>('attempts');
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.allSettled([
      apiGet('/api/practice/attempts'),
      apiGet('/api/achievements'),
      apiGet('/api/analytics/weekly'),
    ]).then(([attemptResult, achievementResult, weeklyResult]) => {
      if (!alive) return;
      if (attemptResult.status === 'fulfilled') setAttempts(attemptResult.value.attempts || []);
      if (achievementResult.status === 'fulfilled') setAchievements(achievementResult.value.achievements || []);
      if (weeklyResult.status === 'fulfilled') {
        setDays(weeklyResult.value.days || []);
        setMocks(Number(weeklyResult.value.totals?.mocks || 0));
      }
      setLoading(false);
    });
    return () => { alive = false; };
  }, []);

  const grouped = useMemo(() => {
    const map = new Map<string, Attempt[]>();
    for (const attempt of attempts) {
      const key = `${attempt.subject || 'General'} · ${attempt.topic || 'Topic'}`;
      map.set(key, [...(map.get(key) || []), attempt]);
    }
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [attempts]);

  const max = Math.max(1, ...days.map((day) => day[metric]));
  const total = days.reduce((sum, day) => sum + day[metric], 0);
  const today = new Date().toISOString().slice(0, 10);
  const activeDays = days.filter((day) => day.attempts > 0 || day.reviews > 0).length;
  const unlocked = achievements.filter((item) => item.unlocked).length;
  const cardsReviewed = progress.reduce((sum, row) => sum + (row.reviewedFlashcards || 0), 0);
  const unit = METRICS.find((item) => item.id === metric)?.unit || '';

  return (
    <>
      <Stage3D scene="progress" view="right" className="hub-stage">
        <div className="stage-content hub-hero">
          <div className="hub-hero-text">
            <p className="stage-eyebrow">Your learning rhythm</p>
            <h1 className="stage-title">Progress you can see</h1>
            <p className="stage-sub">Finished topics, accuracy, the week’s momentum and every solved question — with the reasoning that got you there.</p>
          </div>
          <div className="stage-chips">
            <span className="stage-chip"><TrendingUp size={15} /> Level {dashboard?.level.level ?? 1}</span>
            <span className="stage-chip"><Flame size={15} /> {dashboard?.streak.current ?? 0}-day streak</span>
            <span className="stage-chip"><Target size={15} /> {dashboard?.accuracy ?? 0}% accuracy</span>
          </div>
        </div>
      </Stage3D>

      <div className="progress-stats">
        <Card className="stat-card">
          <span className="stat-label">Topics complete</span>
          <b className="stat-value">{dashboard?.completedTopics ?? 0}</b>
          <Bar value={(dashboard?.completedTopics || 0) / Math.max(1, dashboard?.totalTopics || 1)} label="Syllabus completed" />
          <small className="muted">of {dashboard?.totalTopics ?? 0} in this universe</small>
        </Card>
        <Card className="stat-card">
          <span className="stat-label">Questions attempted</span>
          <b className="stat-value">{dashboard?.totalAttempts ?? 0}</b>
          <small className="muted">{dashboard?.accuracy ?? 0}% correct · {dashboard?.mistakes ?? 0} in the notebook</small>
        </Card>
        <Card className="stat-card">
          <span className="stat-label">Cards reviewed</span>
          <b className="stat-value">{cardsReviewed}</b>
          <small className="muted">{dashboard?.dueReviews ?? 0} due right now</small>
        </Card>
        <Card className="stat-card">
          <span className="stat-label">Mocks submitted</span>
          <b className="stat-value">{mocks}</b>
          <small className="muted">{unlocked} of {achievements.length} achievements</small>
        </Card>
      </div>

      <div className="progress-grid">
        <Card className="progress-week">
          <div className="section-head">
            <div>
              <p className="eyebrow">Last 7 days</p>
              <h3>{total} {unit}</h3>
            </div>
            <Segmented
              label="Chart metric"
              value={metric}
              onChange={(id) => setMetric(id as Metric)}
              items={METRICS.map((item) => ({ id: item.id, label: item.label }))}
            />
          </div>
          {days.length ? (
            <div className="week-bars tall" role="img" aria-label={`${unit} over the last 7 days: ${days.map((day) => `${day.label} ${day[metric]}`).join(', ')}`}>
              {days.map((day) => (
                <div key={day.date} className={cx('week-bar', day.date === today && 'today')} title={`${day.label}: ${day[metric]} ${unit}`}>
                  <span><i style={{ height: `${day[metric] ? Math.max(6, Math.round((day[metric] / max) * 100)) : 0}%` }} /></span>
                  <small>{day.label || shortWeekday(day.date)}</small>
                </div>
              ))}
            </div>
          ) : <Skeleton kind="card" />}
          <div className="progress-week-foot">
            <span className="muted">
              {activeDays} active {activeDays === 1 ? 'day' : 'days'}
            </span>
            <button type="button" className="link" onClick={() => navigate('practice')}>Keep the rhythm →</button>
          </div>
        </Card>

        <Card className="progress-mastery">
          <div className="section-head">
            <div>
              <p className="eyebrow">Mastery</p>
              <h3>By module</h3>
            </div>
            <button type="button" className="link" onClick={() => navigate('dashboard')}>Syllabus</button>
          </div>
          <div className="mastery-rows">
            {(dashboard?.mastery || []).map((item) => (
              <div key={item.module} className="mastery-row">
                <Ring value={item.score / 100} size={38} stroke={5} tone={masteryBand(item.score)} label={`${item.module} mastery ${item.score}%`}>
                  <b>{item.score}</b>
                </Ring>
                <div>
                  <b>{item.module}</b>
                  <small>{item.completed}/{item.topics} topics done</small>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <section className="progress-section">
        <div className="section-head">
          <div>
            <p className="eyebrow">Proof of work</p>
            <h2>Achievements</h2>
          </div>
          <span className="pill pill-gold"><Award size={14} /> {unlocked} unlocked</span>
        </div>
        {loading ? (
          <div className="badge-grid"><Skeleton kind="card" /><Skeleton kind="card" /><Skeleton kind="card" /></div>
        ) : (
          <div className="badge-grid">
            {achievements.map((item) => (
              <div key={item.id} className={cx('badge', item.unlocked && 'unlocked')}>
                <span className="badge-icon">{item.unlocked ? <Star size={18} /> : <Lock size={16} />}</span>
                <b>{item.title}</b>
                <small>{item.desc}</small>
                <Bar value={Math.min(1, item.current / Math.max(1, item.target))} label={`${item.title}: ${item.current} of ${item.target}`} />
                <small className="num">{item.current}/{item.target}</small>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="progress-section">
        <div className="section-head">
          <div>
            <p className="eyebrow">Revisit your thinking</p>
            <h2>Solved questions &amp; solutions</h2>
          </div>
          <span className="pill">{attempts.length} saved</span>
        </div>
        {loading ? (
          <div className="review-list"><Skeleton kind="card" /><Skeleton kind="card" /></div>
        ) : grouped.length === 0 ? (
          <Card>
            <Empty
              icon={<Target size={26} />}
              title="Your solved questions will appear here"
              text="Answer a sprint or a kit quiz and EduSwarm saves the question, your result and the step-by-step solution for revision."
              action={<Button onClick={() => navigate('practice')}>Open the sprint</Button>}
            />
          </Card>
        ) : (
          <div className="solution-groups">
            {grouped.map(([group, items]) => (
              <Card className="solution-group" key={group}>
                <h3>{group}</h3>
                <div className="review-list">
                  {items.map((attempt) => (
                    <div className="review-row" key={attempt.id}>
                      <button type="button" className="review-toggle" aria-expanded={open === attempt.id} onClick={() => setOpen(open === attempt.id ? null : attempt.id)}>
                        <span className={cx('result-dot', attempt.correct ? 'correct' : 'wrong')}>
                          {attempt.correct ? <Check size={15} /> : <X size={15} />}
                        </span>
                        <span className="review-copy">
                          <b><PlainText text={attempt.question} /></b>
                          <small>{attempt.correct ? 'Correct' : 'Needs review'} · you chose {attempt.selectedAnswer}</small>
                        </span>
                      </button>
                      {open === attempt.id && (
                        <div className="review-detail solution-detail">
                          <p><b>Approach:</b> {attempt.solution?.approach}</p>
                          <ol className="solution-steps">
                            {(attempt.solution?.stepByStep || []).map((step) => <li key={step}>{step}</li>)}
                          </ol>
                          {attempt.solution?.whyItWorks && <p><b>Why it works:</b> <PlainText text={attempt.solution.whyItWorks} /></p>}
                          {attempt.solution?.commonMistake && <p className="muted"><b>Common mistake:</b> {attempt.solution.commonMistake}</p>}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
