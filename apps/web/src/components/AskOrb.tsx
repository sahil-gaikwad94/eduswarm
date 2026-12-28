/**
 * AskOrb — the centre companion action.
 *
 * A raised, never-selected verb button that opens the full Ask page. The
 * learner's named companion (with its chosen shell) is the mark; a warm
 * gold dot pulses when a telemetry Idea is waiting (`nudging` state).
 */
import { motion } from 'framer-motion';
import { useEffect } from 'react';
import { useApp } from '../app/store';
import { Magnetic } from '../motion/primitives';
import { cx, formatShortcut } from '../lib/format';
import { AgentCompanion } from './AgentCompanion';
import { dismissJobBubble, ensureJobBubblePolling, useJobBubble } from '../lib/agentJobBubble';

export function AskOrb({ variant = 'dock' }: { variant?: 'dock' | 'rail' }) {
  const { openChat, selected, page, companion, companionName, companionNudge, guest, setChatSession, navigate } = useApp();
  const chatOpen = page === 'chat';
  const bubble = useJobBubble();
  useEffect(() => {
    if (!guest) ensureJobBubblePolling();
  }, [guest]);
  const onAsk = () => openChat({ topicId: selected?.id });
  const state = (companionNudge || bubble.bubble) && !chatOpen ? 'nudging' : 'idle';
  const openBubble = async () => {
    const sessionId = bubble.bubble?.sessionId;
    await dismissJobBubble();
    if (sessionId) setChatSession(sessionId);
    navigate('chat');
  };
  const label = `Ask ${companionName}`;
  const title = `${label} · ${formatShortcut('J')}`;

  const bubbleEl = bubble.visible && bubble.bubble && !chatOpen ? (
    <div className="ask-job-bubble" role="status">
      <button type="button" className="ask-job-bubble-main" onClick={() => void openBubble()}>
        {bubble.bubble.summary}
      </button>
      <button type="button" className="ask-job-bubble-x" aria-label="Dismiss" onClick={() => void dismissJobBubble()}>×</button>
    </div>
  ) : null;

  if (variant === 'rail') {
    return (
      <>
      {bubbleEl}
      <Magnetic block>
        <button
          type="button"
          className="ask-rail"
          onClick={onAsk}
          aria-label={label}
          title={title}
        >
          <AgentCompanion state={state} name={companionName} shellId={companion?.shellId || 'medallion'} showPill={false} />
          <span className="ask-rail-copy">
            <b>{companion ? `Ask ${companionName}` : 'Ask your companion'}</b>
            <small>{companionNudge ? 'An idea is ready for you.' : 'Doubts, hints, a plan — answered in context.'}</small>
          </span>
        </button>
      </Magnetic>
      </>
    );
  }

  return (
    <>
    {bubbleEl}
    <motion.button
      type="button"
      whileTap={{ scale: 0.9 }}
      className={cx('dock-item', 'ask-center')}
      onClick={onAsk}
      aria-label={label}
      title={title}
    >
      <AgentCompanion state={state} name={companionName} shellId={companion?.shellId || 'medallion'} showPill={false} />
      <span>Ask</span>
    </motion.button>
    </>
  );
}
