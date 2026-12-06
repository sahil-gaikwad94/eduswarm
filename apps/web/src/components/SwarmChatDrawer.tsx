/**
 * Ctrl+J slide-over: the Dean is available from every lesson, blog and mock
 * review without leaving the page. Non-modal on purpose — the learner can keep
 * reading the chapter behind it.
 */
import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Maximize2, X } from 'lucide-react';
import { useApp } from '../app/store';
import { SPRING } from '../motion/primitives';
import { DeanChat } from './SwarmChat';

export function SwarmChatDrawer() {
  const { chatOpen, chatContext, closeChat, clearChatPassage, clearChatContext, setChatTutorials, chatSessionId, setChatSession, navigate, guest, requireAccount, topics } = useApp();
  const topicTitle = chatContext?.topicId ? topics.find((topic) => topic.id === chatContext.topicId)?.title : undefined;
  const panel = useRef<HTMLDivElement>(null);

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
          ref={panel}
          className="chat-drawer"
          role="dialog"
          aria-label="The Dean, your study co-pilot"
          initial={{ x: '104%', opacity: 0.6 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: '104%', opacity: 0.6 }}
          transition={SPRING.gentle}
        >
          <header className="chat-drawer-head">
            <div>
              <p className="eyebrow">Swarm Chat · Ctrl+J</p>
              <h2>The Dean</h2>
            </div>
            <div className="chat-drawer-actions">
              <button type="button" className="icon-btn" onClick={() => { closeChat(); navigate('chat'); }} aria-label="Open full-screen chat" title="Open full-screen">
                <Maximize2 size={15} />
              </button>
              <button type="button" className="icon-btn" onClick={closeChat} aria-label="Close chat" title="Close (Esc)">
                <X size={16} />
              </button>
            </div>
          </header>
          {guest ? (
            <div className="chat-drawer-guest">
              <p>The Dean keeps your chat history, hints and drills on your account. Reading stays free without one.</p>
              <button type="button" className="btn btn-primary" onClick={() => requireAccount()}>Sign in free</button>
            </div>
          ) : (
            <DeanChat
              topicId={chatContext?.topicId}
              topicTitle={topicTitle}
              passage={chatContext?.passage}
              initialTutorialIds={chatContext?.tutorialIds}
              sessionId={chatSessionId}
              onSession={setChatSession}
              onClearPassage={clearChatPassage}
              onClearContext={clearChatContext}
              onTutorialsChange={setChatTutorials}
              autoFocus={chatOpen}
              className="chat-drawer-body"
            />
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
