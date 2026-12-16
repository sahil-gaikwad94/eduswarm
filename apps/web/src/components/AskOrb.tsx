/**
 * AskOrb — the centre agent action.
 *
 * A raised, never-selected verb button that opens the full Ask page. The
 * mascot medallion (`AgentBadge`) is the whole mark: `variant="dock"` is the
 * centre of the mobile dock; `variant="rail"` is the desktop sidebar card.
 */
import { motion } from 'framer-motion';
import { useApp } from '../app/store';
import { Magnetic } from '../motion/primitives';
import { cx } from '../lib/format';
import { AgentBadge } from './AgentBadge';

export function AskOrb({ variant = 'dock' }: { variant?: 'dock' | 'rail' }) {
  const { openChat, selected, page } = useApp();
  const chatOpen = page === 'chat';
  const onAsk = () => openChat({ topicId: selected?.id });

  if (variant === 'rail') {
    return (
      <Magnetic block>
      <button
        type="button"
        className="ask-rail"
        onClick={onAsk}
        aria-label="Ask the Dean"
        title="Ask the Dean · Ctrl+J"
      >
        <AgentBadge awake={chatOpen} />
        <span className="ask-rail-copy">
          <b>Ask the Dean</b>
          <small>Doubts, hints, a plan — the swarm answers.</small>
        </span>
      </button>
      </Magnetic>
    );
  }

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.9 }}
      className={cx('dock-item', 'ask-center')}
      onClick={onAsk}
      aria-label="Ask the Dean"
      title="Ask the Dean · Ctrl+J"
    >
      <AgentBadge awake={chatOpen} />
      <span>Ask</span>
    </motion.button>
  );
}
