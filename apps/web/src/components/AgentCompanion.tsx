/**
 * AgentCompanion — the living presence every surface shares (Phase 1).
 *
 * Seven behavioral states driven by chat SSE events and telemetry:
 *   idle             calm 4s breath, hairline ring
 *   reading          rotating gold dashed arc + status pill
 *   coding           segmented accent ring
 *   verifying        sweeping verdict-good ring (browser CodeAct running)
 *   celebrating      one SPRING.pop bounce + spark ring, settles in ~900ms
 *   nudging          warm gold dot (an Idea is waiting)
 *   needs_approval   steady double ring (a Sentinel ticket awaits)
 *
 * The status pill cross-fades (140ms) between states; tapping it expands
 * the reasoning trace via the parent. Motion honors reduced-motion through
 * both framer-motion and the CSS media query in chat.css.
 */
import { motion, useReducedMotion } from 'framer-motion';
import { SPRING } from '../motion/primitives';
import { cx } from '../lib/format';
import type { CompanionShellId } from '../lib/companion';
import { AgentBadge } from './AgentBadge';

export type CompanionState =
  | 'idle' | 'reading' | 'coding' | 'verifying' | 'celebrating' | 'nudging' | 'needs_approval';

export function AgentCompanion({
  state = 'idle',
  name = 'Companion',
  shellId = 'medallion',
  statusText,
  onClick,
  onStatusClick,
  className,
  showPill = true,
}: {
  state?: CompanionState;
  name?: string;
  shellId?: CompanionShellId | string;
  statusText?: string;
  onClick?: () => void;
  onStatusClick?: () => void;
  className?: string;
  showPill?: boolean;
}) {
  const reduced = Boolean(useReducedMotion());
  const pillText = statusText || (state === 'idle' ? name : `${name} · ${stateLabel(state)}`);

  const core = (
    <span
      className={cx('agent-companion', `agent-companion-${state}`, className)}
      data-state={state}
      data-shell={shellId}
    >
      <span className="agent-companion-ring" aria-hidden />
      <AgentBadge
        awake={state === 'reading' || state === 'coding' || state === 'verifying'}
        shellId={shellId}
        companionState={state}
        className="agent-companion-badge"
      />
      {state === 'nudging' && <span className="agent-companion-dot" aria-hidden />}
    </span>
  );

  return (
    <span className="agent-companion-wrap">
      {onClick ? (
        <button
          type="button"
          className="agent-companion-button"
          onClick={onClick}
          aria-label={`${name} — ${stateLabel(state)}. Open companion options.`}
        >
          {core}
        </button>
      ) : core}
      {showPill && (
        onStatusClick ? (
          <button type="button" className="agent-companion-pill" onClick={onStatusClick} aria-label="Show companion activity">
            <CompanionPillText text={pillText} reduced={reduced} />
          </button>
        ) : (
          <span className="agent-companion-pill agent-companion-pill-static" aria-live="polite">
            <CompanionPillText text={pillText} reduced={reduced} />
          </span>
        )
      )}
    </span>
  );
}

function CompanionPillText({ text, reduced }: { text: string; reduced: boolean }) {
  return (
    <motion.span
      key={text}
      className="agent-companion-pill-text"
      initial={reduced ? false : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduced ? { duration: 0.01 } : SPRING.settle}
    >
      {text}
    </motion.span>
  );
}

export function stateLabel(state: CompanionState): string {
  switch (state) {
    case 'reading': return 'Reading your chapters…';
    case 'coding': return 'Tracing logic…';
    case 'verifying': return 'Verifying in the browser…';
    case 'celebrating': return 'Nice — verified.';
    case 'nudging': return 'An idea is ready';
    case 'needs_approval': return 'Needs your approval';
    default: return 'Ready';
  }
}
