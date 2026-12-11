/**
 * The swarm, wherever you are: a dock-anchored sheet on phones, a floating
 * panel on desktop. Non-modal on purpose — the chapter stays readable behind it.
 */
import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Maximize2, X } from 'lucide-react';
import { useApp } from '../app/store';
import { SPRING } from '../motion/primitives';
import { IconButton } from './ui';
import { Orb } from './noosphere';
import { Agent } from '../pages/Agent';

export function SwarmDrawer() {
  const { chatOpen, closeChat, navigate } = useApp();

  useEffect(() => {
    if (!chatOpen) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeChat();
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'j') { event.preventDefault(); closeChat(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [chatOpen, closeChat]);

  return (
    <AnimatePresence>
      {chatOpen && (
        <motion.aside
          className="agent-drawer"
          role="dialog"
          aria-label="The swarm"
          initial={{ opacity: 0, y: 28, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.985 }}
          transition={SPRING.gentle}
        >
          <header className="agent-drawer-head">
            <Orb size={26} state="idle" />
            <div className="grow">
              <p className="mono">swarm · ⌘J</p>
              <h2>The swarm</h2>
            </div>
            <IconButton label="Open full screen" onClick={() => { closeChat(); navigate('chat'); }}><Maximize2 size={16} /></IconButton>
            <IconButton label="Close" onClick={closeChat}><X size={17} /></IconButton>
          </header>
          <div className="agent-drawer-body">
            <Agent />
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
