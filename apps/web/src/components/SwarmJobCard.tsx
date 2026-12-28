/**
 * Swarm working state — the live agent desk while the swarm researches and
 * writes a chapter. A contrast paper card (ink in light, chalk in dark) with
 * the mascot medallion wrapped in a live progress ring, a streaming "thinking"
 * console, an animated six-agent relay, and a desk log of what has shipped.
 *
 * Motion is decorative and stops under prefers-reduced-motion; the timer and
 * thinking ticker are aria-hidden so aria-live never reads them.
 */
import { useEffect, useRef, useState } from 'react';
import { Check, GraduationCap, PenLine, Search, Send, ShieldCheck, Target } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import type { Job } from '../app/types';
import { cx } from '../lib/format';
import { AgentBadge } from './AgentBadge';
import { Card } from './primitives';

export const SWARM_STAGES = [
  {
    name: 'Companion',
    short: 'Companion',
    role: 'Planner',
    headline: 'Your companion is mapping the plan',
    icon: GraduationCap,
    thoughts: [
      'Splitting the chapter into 16 readable parts…',
      'Checking prerequisites a GATE aspirant already knows…',
      'Briefing the Researcher on the cleanest angle…',
    ],
    done: 'Scope locked · 16 parts',
  },
  {
    name: 'Researcher',
    short: 'Research',
    role: 'Source scout',
    headline: 'Researcher is reading sources',
    icon: Search,
    thoughts: [
      'Skimming candidate sources for the clearest explanation…',
      'Comparing paging, segmentation and TLBs side by side…',
      'Keeping the best worked example for the notes author…',
    ],
    done: 'Sources checked · best pick',
  },
  {
    name: 'Notes Author',
    short: 'Notes',
    role: 'Chapter writer',
    headline: 'Notes Author is writing the chapter',
    icon: PenLine,
    thoughts: [
      'Shaping the hotel-desk analogy into the opening…',
      'Working through a page-table walk step by step…',
      'Linking every key term back to its source…',
    ],
    done: 'Chapter drafted · examples in',
  },
  {
    name: 'Practice Team',
    short: 'Practice',
    role: 'Question setter',
    headline: 'Practice Team is writing questions',
    icon: Target,
    thoughts: [
      'Drafting one GATE-style question per concept…',
      'Pairing recall checks with a page-replacement trap…',
      'Writing hints that nudge without giving it away…',
    ],
    done: 'Practice set drafted · hints',
  },
  {
    name: 'Fact-Checker',
    short: 'Check',
    role: 'Claim verifier',
    headline: 'Fact-Checker is checking claims',
    icon: ShieldCheck,
    thoughts: [
      'Cross-checking every claim against the source list…',
      'Re-deriving the Belady optimality example…',
      'Signing off the chapter with a source trail…',
    ],
    done: 'Claims verified',
  },
  {
    name: 'Publisher',
    short: 'Publish',
    role: 'Typesetter',
    headline: 'Publisher is setting the page',
    icon: Send,
    thoughts: [
      'Setting type, formulas and section anchors…',
      'Stamping reading time and page count…',
      'Opening the finished chapter in your reader…',
    ],
    done: 'Chapter published',
  },
] as const;

const FALLBACK_MESSAGES = [
  'Mapping the place and the prerequisite edges.',
  'Reading sources and picking the cleanest explanation.',
  'Writing parts, examples and a cheat sheet.',
  'Drafting questions from the notes.',
  'Checking every claim against the source list.',
  'Typesetting the final chapter.',
];

const RING_CIRCUMFERENCE = 2 * Math.PI * 29;

// Runtime agent names drift from pill labels ('Practice Author' vs
// 'Practice Team', 'Runtime'/'Provider' fallbacks) — alias them so the
// relay lights the right step instead of resetting to partner.
const ALIASES: Record<string, string> = {
  'practice author': 'practice team',
  runtime: 'dean',
  provider: 'notes author',
};

export function swarmStageIndex(stage?: string): number {
  const raw = String(stage || '').toLowerCase();
  const key = ALIASES[raw] || raw;
  const found = SWARM_STAGES.findIndex((item) => item.name.toLowerCase() === key);
  return found >= 0 ? found : 0;
}

function clockLabel(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  return `${mins}:${String(seconds % 60).padStart(2, '0')}`;
}

export function SwarmJobCard({ job }: { job: Job }) {
  const stageIndex = swarmStageIndex(job.stage);
  const current = SWARM_STAGES[stageIndex];
  const total = SWARM_STAGES.length;
  const isFailed = job.status === 'failed';
  const isDone = job.status === 'completed';
  const isRunning = !isFailed && !isDone;
  const reduceMotion = useReducedMotion();

  const [elapsed, setElapsed] = useState(0);
  const startedAt = useRef(Date.now());
  const [thoughtIndex, setThoughtIndex] = useState(0);
  const [showLog, setShowLog] = useState(false);

  useEffect(() => {
    startedAt.current = Date.now();
    setElapsed(0);
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setElapsed(Math.floor((Date.now() - startedAt.current) / 1000));
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [job.id, job.topicId]);

  // Cycle the "thinking" line within a stage. Pauses across stage changes and
  // stays on the first line when the user prefers reduced motion.
  useEffect(() => {
    setThoughtIndex(0);
    if (!isRunning || reduceMotion) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setThoughtIndex((n) => n + 1);
      }
    }, 2800);
    return () => window.clearInterval(id);
  }, [stageIndex, isRunning, reduceMotion]);

  // Reveal the desk log after the first stage so the card stays calm on arrival.
  useEffect(() => {
    if (stageIndex > 0 || isDone) setShowLog(true);
  }, [stageIndex, isDone]);

  const message = job.message || FALLBACK_MESSAGES[stageIndex];
  const headline = isDone ? 'Chapter is ready to read' : isFailed ? 'The swarm hit a snag' : current.headline;
  const thought = isFailed
    ? message
    : isDone
      ? 'All six agents signed off — opening your chapter…'
      : current.thoughts[thoughtIndex % current.thoughts.length];

  const completedCount = isDone ? total : stageIndex;
  const completedStages = SWARM_STAGES.slice(Math.max(0, completedCount - 3), completedCount);
  const ringProgress = isDone ? 1 : isFailed ? (stageIndex + 0.15) / total : Math.min(1, (stageIndex + 0.55) / total);
  const railPct = isDone ? 100 : (stageIndex / (total - 1)) * 100;
  const stepNow = isDone ? total : stageIndex + 1;

  return (
    <Card
      className={cx('sj-card', isDone && 'is-done', isFailed && 'is-failed')}
      role="status"
      aria-live="polite"
      aria-busy={isRunning}
    >
      <div className="sj-head">
        <span className="sj-badge-wrap" aria-hidden>
          <svg className="sj-ring" viewBox="0 0 64 64">
            <circle className="sj-ring-track" cx="32" cy="32" r="29" />
            <circle
              className="sj-ring-fill"
              cx="32"
              cy="32"
              r="29"
              style={{
                strokeDasharray: RING_CIRCUMFERENCE,
                strokeDashoffset: RING_CIRCUMFERENCE * (1 - ringProgress),
              }}
            />
          </svg>
          <AgentBadge awake={isRunning} />
        </span>
        <div className="sj-copy">
          <span className="sj-kicker">
            <i className="sj-live" aria-hidden />
            {isDone ? 'Swarm done' : isFailed ? 'Swarm stopped' : 'Swarm live'}
            <i className="sj-slash" aria-hidden>/</i>
            Step {stageIndex + 1} of {total}
            <span className="sj-timer" aria-hidden>{clockLabel(elapsed)}</span>
          </span>
          <b className="sj-title">
            <span key={headline} className="sj-swap">{headline}</span>
          </b>
          <small key={message} className="sj-msg sj-swap">{message}</small>
        </div>
      </div>

      <div className="sj-think" aria-hidden>
        <div className="sj-think-head">
          <span className="sj-think-tag">
            {isFailed ? (
              <span className="sj-stop-mark" />
            ) : isDone ? (
              <Check size={12} strokeWidth={3} />
            ) : (
              <span className="sj-eq"><i /><i /><i /><i /></span>
            )}
            {isFailed ? 'Stopped' : isDone ? 'Complete' : 'Thinking'}
            {isRunning && <span className="sj-typing"><i /><i /><i /></span>}
          </span>
          <span className="sj-think-role">{current.name} · {current.role}</span>
        </div>
        <p className="sj-thought-line">
          <span key={thought} className="sj-thought sj-swap">{thought}</span>
        </p>
      </div>

      <div className="sj-relay">
        <div className="sj-relay-head" aria-hidden>
          <span>Agent relay</span>
          <b>{stepNow}<i> / {total}</i></b>
        </div>
        <div
          className="sj-progress"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={stepNow}
          aria-label={`Swarm progress: step ${stepNow} of ${total}, ${isDone ? 'complete' : current.name}`}
        >
          <div className="sj-rail" aria-hidden>
            <i style={{ width: `${railPct}%` }} />
          </div>
          <ol className="sj-steps">
            {SWARM_STAGES.map((stage, i) => {
              const StageIcon = stage.icon;
              const state = isDone || i < stageIndex ? 'done' : i === stageIndex ? 'now' : 'todo';
              return (
                <li
                  key={stage.name}
                  className={cx('sj-step', state)}
                  aria-current={i === stageIndex && !isDone ? 'step' : undefined}
                  aria-label={`${stage.name}${state === 'done' ? ', done' : state === 'now' ? ', now' : ''}`}
                  title={stage.name}
                >
                  <span className="sj-dot" aria-hidden>
                    {state === 'done' ? <Check size={13} strokeWidth={3} /> : <StageIcon size={14} />}
                  </span>
                  <span className="sj-label" aria-hidden>{stage.short}</span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      {showLog && completedStages.length > 0 && (
        <div className="sj-log">
          <span className="sj-log-label" aria-hidden>Desk log</span>
          <ul aria-label="Completed stages">
            {completedStages.map((stage, i) => (
              <li key={stage.name} className="sj-log-row" style={{ animationDelay: `${i * 70}ms` }}>
                <span className="sj-log-check" aria-hidden><Check size={10} strokeWidth={3} /></span>
                <b>{stage.name}</b>
                <span>{stage.done}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="sj-foot">
        <span className="sj-bars" aria-hidden><i /><i /><i /><i /><i /><i /></span>
        <p>
          {isFailed
            ? 'The swarm stopped before finishing this chapter.'
            : isDone
              ? 'Chapter ready — opening it now.'
              : 'The chapter below stays readable while it generates.'}
        </p>
      </div>
    </Card>
  );
}
