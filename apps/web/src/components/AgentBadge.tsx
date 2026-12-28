/**
 * AgentBadge — the Dean/swarm mascot rendered as a paper-and-ink medallion.
 *
 * The mascot illustration is the artwork; the badge supplies only a warm paper
 * field, an ink edge and a thin gold rim so it reads clearly on the light
 * dock, the dark dock, the sidebar rail and the live Swarm card. No legacy
 * glyph, gold sphere or orbit chrome is layered behind it.
 */
import { motion, useReducedMotion } from 'framer-motion';
import { cx } from '../lib/format';

export function AgentBadge({ awake = false, className, shellId, companionState }: {
  awake?: boolean; className?: string;
  shellId?: string; companionState?: string;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.span
      className={cx('agent-badge', awake && 'awake', className)}
      aria-hidden="true"
      data-shell={shellId}
      data-state={companionState}
      animate={awake && !reduceMotion ? { scale: [1, 1.055, 1] } : undefined}
      transition={awake && !reduceMotion ? { duration: 1.8, repeat: Infinity, ease: 'easeInOut' } : undefined}
    >
      <span className="agent-badge-art" />
    </motion.span>
  );
}
