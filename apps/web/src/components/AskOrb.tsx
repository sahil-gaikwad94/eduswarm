/**
 * AskOrb — the centre agent action (REDESIGN-5.0 §3).
 *
 * Research-backed shape: a raised, filled, never-selected verb button
 * (TikTok/Popl centre-action pattern; Material FAB guidance). It opens
 * the Dean chat drawer and the current tab stays selected behind it.
 * The orb carries six orbiting dots for the six agents. `variant="rail"`
 * is the wide desktop-sidebar card; `variant="dock"` is the centre item.
 */
import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { useApp } from '../app/store';
import { Magnetic } from '../motion/primitives';
import { cx } from '../lib/format';

const AGENTS = ['Dean', 'Researcher', 'Notes', 'Practice', 'Fact-checker', 'Publisher'];

function OrbCore({ awake = false }: { awake?: boolean }) {
  return (
    <motion.span
      className="ask-orb-core"
      aria-hidden="true"
      animate={awake ? { scale: [1, 1.07, 1] } : { scale: 1 }}
      transition={awake ? { duration: 1.6, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 }}
    >
      <span className="ask-orb-ring" style={awake ? { animationDuration: '6s' } : undefined}>
        {AGENTS.map((name, i) => (
          <i key={name} className="ask-orb-dot" style={{ transform: `rotate(${i * 60}deg) translateY(-21px)` }} title={name} />
        ))}
      </span>
      <Sparkles size={20} />
    </motion.span>
  );
}

export function AskOrb({ variant = 'dock' }: { variant?: 'dock' | 'rail' }) {
  const { openChat, selected, chatOpen } = useApp();
  const onAsk = () => openChat({ topicId: selected?.id });

  if (variant === 'rail') {
    return (
      <Magnetic block>
      <button
        type="button"
        className="ask-rail"
        onClick={onAsk}
        aria-label="Ask the Dean"
        aria-haspopup="dialog"
        aria-expanded={chatOpen}
        title="Ask the Dean · Ctrl+J"
      >
        <OrbCore awake={chatOpen} />
        <span className="ask-rail-copy">
          <b>Ask the Dean</b>
          <small>Doubts, hints, a plan — the swarm answers.</small>
        </span>
        <kbd className="kbd ask-rail-kbd" aria-hidden="true">Ctrl+J</kbd>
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
      aria-haspopup="dialog"
      aria-expanded={chatOpen}
      title="Ask the Dean · Ctrl+J"
    >
      <OrbCore awake={chatOpen} />
      <span>Ask</span>
    </motion.button>
  );
}
