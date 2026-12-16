/**
 * Swarm working state — the live "mission control" card while the agent team
 * researches and writes a chapter. Paper identity, rendered in ink + gold:
 * the mascot medallion, the current agent's message, and a six-step rail
 * that fills as stages advance. Motion is decorative only and stops under
 * prefers-reduced-motion; the timer is aria-hidden so aria-live never reads it.
 */
import { useEffect, useRef, useState } from 'react';
import { Check, GraduationCap, PenLine, Search, Send, ShieldCheck, Target } from 'lucide-react';
import type { Job } from '../app/types';
import { cx } from '../lib/format';
import { AgentBadge } from './AgentBadge';
import { Card } from './primitives';

export const SWARM_STAGES = [
  { name: 'Dean', icon: GraduationCap },
  { name: 'Researcher', icon: Search },
  { name: 'Notes Author', icon: PenLine },
  { name: 'Practice Team', icon: Target },
  { name: 'Fact-Checker', icon: ShieldCheck },
  { name: 'Publisher', icon: Send },
] as const;

// Runtime agent names drift from pill labels ('Practice Author' vs
// 'Practice Team', 'Runtime'/'Provider' fallbacks) — alias them so the
// progress rail lights the right step instead of resetting to Dean.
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
  const [elapsed, setElapsed] = useState(0);
  const startedAt = useRef(Date.now());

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

  return (
    <Card className="sj-card" role="status" aria-live="polite" aria-busy={job.status !== 'completed'}>
      <div className="sj-head">
        <AgentBadge awake={job.status === 'running'} className="sj-orb" />
        <div className="sj-copy">
          <span className="sj-kicker">
            <i className="sj-live" aria-hidden />
            Swarm live
            <i className="sj-slash" aria-hidden>/</i>
            Step {stageIndex + 1} of {SWARM_STAGES.length}
            <span className="sj-timer" aria-hidden>{clockLabel(elapsed)}</span>
          </span>
          <b className="sj-title">
            <span key={current.name} className="sj-swap">{current.name}</span> is on it
          </b>
          <small key={job.message || 'assembling'} className="sj-msg sj-swap">
            {job.message || 'Assembling the team and opening the brief…'}
          </small>
        </div>
      </div>

      <div
        className="sj-track"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={SWARM_STAGES.length}
        aria-valuenow={stageIndex + 1}
        aria-label={`Swarm progress: step ${stageIndex + 1} of ${SWARM_STAGES.length}, ${current.name}`}
      >
        <div className="sj-rail" aria-hidden>
          <i style={{ width: `${(stageIndex / (SWARM_STAGES.length - 1)) * 100}%` }} />
        </div>
        <ol className="sj-steps">
          {SWARM_STAGES.map((stage, i) => {
            const StageIcon = stage.icon;
            const state = i < stageIndex ? 'done' : i === stageIndex ? 'now' : 'todo';
            return (
              <li
                key={stage.name}
                className={cx('sj-step', state)}
                aria-current={i === stageIndex ? 'step' : undefined}
                aria-label={`${stage.name}${state === 'done' ? ', done' : state === 'now' ? ', now' : ''}`}
                title={stage.name}
              >
                <span className="sj-dot" aria-hidden>
                  {state === 'done' ? <Check size={11} strokeWidth={3} /> : state === 'now' ? <StageIcon size={12} /> : <span className="sj-dot-num">{i + 1}</span>}
                </span>
                <span className="sj-label" aria-hidden>{stage.name}</span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="sj-foot">
        <span className="sj-bars" aria-hidden><i /><i /><i /><i /><i /></span>
        <p>The chapter below stays readable while it generates.</p>
      </div>
    </Card>
  );
}
