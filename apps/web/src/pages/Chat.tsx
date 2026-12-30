/**
 * Ask — full-screen companion studio.
 *
 * A searchable, pinnable session index that becomes a slide-in sheet on
 * phones, and the same conversation surface the Studio drawer uses. Guests
 * get the live interactive preview (proof chip, flashcard ticket, memory
 * sample) behind a contextual sign-in bar — never a dead gate.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Brain, Menu, MessagesSquare, Pencil, Pin, Plus, Search, Trash2, X } from 'lucide-react';
import { useApp } from '../app/store';
import { apiDelete, apiGet, apiPatch } from '../lib/api';
import { cx, formatShortcut } from '../lib/format';
import { AgentBadge } from '../components/AgentBadge';
import { AgentCompanion } from '../components/AgentCompanion';
import { FlashcardsConfirmWidget, VerificationProofChip } from '../components/ChatWidgets';
import { RichText } from '../components/RichText';
import { DeanChat } from '../components/SwarmChat';
import { Button } from '../components/primitives';

type SessionSummary = {
  id: string; title: string; mode: string; topicId?: string | null;
  pinned?: boolean; messageCount: number; preview?: string; updatedAt: string;
};

/** Guest walkthrough: real components, pre-rendered proof, zero LLM spend. */
function GuestAskPreview({ onSignIn }: { onSignIn: () => void }) {
  const [memoryOpen, setMemoryOpen] = useState(false);
  return (
    <div className="guest-preview">
      <header className="dean-head companion-head">
        <AgentCompanion state="idle" name="Nova" statusText="Nova · Preview — sign in to make her yours" showPill />
      </header>
      <div className="guest-preview-stream">
        <p className="guest-preview-note">
          This is the real companion canvas with a pre-rendered walkthrough — tap the proof chip,
          flip a flashcard, peek at a memory. Live answers start after a free sign-in.
        </p>
        <article className="dean-msg user">
          <div className="dean-msg-main">
            <div className="dean-bubble"><RichText text="What is 17 × 24 + 3? Prove it, don't guess." /></div>
          </div>
        </article>
        <article className="dean-msg assistant">
          <AgentBadge className="dean-avatar-badge" />
          <div className="dean-msg-main">
            <div className="dean-msg-meta"><b>Nova</b><span>Study companion</span></div>
            <VerificationProofChip proof={{
              callId: 'preview-proof', language: 'python',
              code: 'result = 17 * 24 + 3\nprint(result)',
              passed: true, stdout: '411', durationMs: 38, checksPassed: 1, checksTotal: 1,
            }} />
            <div className="dean-bubble">
              <RichText text={'17 × 24 = 408, and 408 + 3 = **411**. I ran that in your browser sandbox before answering — expand the chip above to see the exact script and output.'} />
            </div>
            <FlashcardsConfirmWidget
              preview
              onPreviewConfirm={onSignIn}
              widget={{
                type: 'flashcards',
                title: 'Cards worth keeping',
                cards: [{
                  topicId: 'algo-complexity',
                  question: 'Why does binary search need sorted input?',
                  answer: 'Halving only discards half the range safely when order guarantees the target survives in the kept half.',
                }],
              }}
            />
            <div>
              <button type="button" className="guest-memory-chip" onClick={() => setMemoryOpen((value) => !value)} aria-expanded={memoryOpen}>
                <Brain size={14} aria-hidden /> Sample memory: “Halving needs order”
              </button>
              {memoryOpen && (
                <p className="guest-preview-note">
                  After sign-in, this becomes your Memory Inspector: every preference, analogy and weak invariant
                  your companion keeps — readable, editable, forgettable in one tap.
                </p>
              )}
            </div>
          </div>
        </article>
      </div>
      <div className="guest-signin-bar">
        <p>Sign in free with Google to name your companion, ask anything, and build real projects together.</p>
        <Button onClick={onSignIn}>Sign in free</Button>
      </div>
    </div>
  );
}

export function SwarmChatPage() {
  const {
    guest, requireAccount, selected, topics, chatSessionId, setChatSession,
    chatContext, clearChatPassage, clearChatContext, clearChatCraft, setChatTutorials, backFromChat,
    companion, companionName,
  } = useApp();
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [railOpen, setRailOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState('');
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const committingRename = useRef<string | null>(null);
  const cancelledRename = useRef<string | null>(null);

  useEffect(() => {
    if (guest) { setLoading(false); return; }
    let alive = true;
    setLoading(true);
    apiGet('/api/chat/sessions?limit=50')
      .then((data) => {
        if (!alive) return;
        setSessions(data.sessions || []);
        setLoadError(false);
      })
      .catch(() => { if (alive) setLoadError(true); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [guest, refreshTick]);

  // Phone history sheet: Escape closes, and the page behind doesn't scroll.
  useEffect(() => {
    if (!railOpen) return undefined;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setRailOpen(false); };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [railOpen]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return sessions;
    return sessions.filter((session) => `${session.title} ${session.preview || ''}`.toLowerCase().includes(needle));
  }, [sessions, query]);

  const pinnedSessions = visible.filter((session) => session.pinned);
  const recentSessions = visible.filter((session) => !session.pinned);

  const closeRail = () => setRailOpen(false);

  const startNew = () => {
    setChatSession('');
    setRailOpen(false);
    setRefreshTick((value) => value + 1);
  };

  const noteRowError = (id: string, message: string) => {
    setRowErrors((prev) => ({ ...prev, [id]: message }));
  };
  const clearRowError = (id: string) => {
    setRowErrors((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const togglePin = async (session: SessionSummary) => {
    const next = !session.pinned;
    clearRowError(session.id);
    setSessions((prev) => prev.map((item) => (item.id === session.id ? { ...item, pinned: next } : item)));
    try {
      await apiPatch(`/api/chat/sessions/${encodeURIComponent(session.id)}`, { pinned: next });
    } catch {
      setSessions((prev) => prev.map((item) => (item.id === session.id ? { ...item, pinned: session.pinned } : item)));
      noteRowError(session.id, 'Could not update this chat — try again.');
    }
  };

  const startRename = (session: SessionSummary) => {
    setRenameId(session.id);
    setRenameValue(session.title);
    setRenameError('');
    clearRowError(session.id);
  };

  const cancelRename = (id?: string) => {
    committingRename.current = null;
    if (id) cancelledRename.current = id;
    setRenameId(null);
    setRenameError('');
  };

  const commitRename = async (session: SessionSummary) => {
    if (committingRename.current === session.id) return;
    const title = renameValue.trim();
    if (!title) { setRenameError('Give this chat a name first.'); return; }
    if (title === session.title) { cancelRename(); return; }
    committingRename.current = session.id;
    const previous = session.title;
    setRenameId(null);
    setRenameError('');
    setSessions((prev) => prev.map((item) => (item.id === session.id ? { ...item, title } : item)));
    try {
      await apiPatch(`/api/chat/sessions/${encodeURIComponent(session.id)}`, { title });
      clearRowError(session.id);
    } catch {
      setSessions((prev) => prev.map((item) => (item.id === session.id ? { ...item, title: previous } : item)));
      noteRowError(session.id, 'That name could not be saved — try again.');
    } finally {
      committingRename.current = null;
    }
  };

  const remove = async (id: string) => {
    clearRowError(id);
    try {
      await apiDelete(`/api/chat/sessions/${encodeURIComponent(id)}`);
      setSessions((prev) => prev.filter((session) => session.id !== id));
      setConfirmDeleteId(null);
      if (chatSessionId === id) startNew();
    } catch {
      setConfirmDeleteId(null);
      noteRowError(id, 'Could not delete this chat — try again.');
    }
  };

  if (guest) {
    return (
      <div className="chat-page">
        <div className="chat-shell">
          <header className="chat-page-head">
            <button type="button" className="icon-btn chat-back-btn" onClick={backFromChat} aria-label="Back">
              <ArrowLeft size={19} />
            </button>
            <AgentBadge className="chat-head-badge" />
            <div className="chat-page-head-copy">
              <h1>Ask your companion</h1>
              <small>Interactive preview — no account needed to look around</small>
            </div>
          </header>
          <section className="chat-stage" aria-label="Companion preview">
            <GuestAskPreview onSignIn={() => { requireAccount(); }} />
          </section>
        </div>
      </div>
    );
  }

  const effectiveTopicId = chatContext?.topicId || selected?.id;
  const topicTitle = topics.find((topic) => topic.id === effectiveTopicId)?.title
    || (selected && selected.id === effectiveTopicId ? selected.title : undefined);

  const renderSession = (session: SessionSummary) => {
    const renaming = renameId === session.id;
    const confirming = confirmDeleteId === session.id;
    return (
      <div key={session.id} className="chat-session-item">
        <div className={cx('chat-session-row', chatSessionId === session.id && 'active')}>
          {renaming ? (
            <form
              className="chat-rename-form"
              onSubmit={(event) => { event.preventDefault(); void commitRename(session); }}
            >
              <input
                className="input chat-rename-input"
                value={renameValue}
                onChange={(event) => { setRenameValue(event.target.value); setRenameError(''); }}
                onBlur={() => {
                  if (cancelledRename.current === session.id) { cancelledRename.current = null; return; }
                  if (renameId === session.id) void commitRename(session);
                }}
                onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); cancelRename(session.id); } }}
                aria-label={`Rename chat ${session.title}`}
                aria-invalid={Boolean(renameError)}
                autoFocus
                onFocus={(event) => event.target.select()}
                maxLength={120}
              />
            </form>
          ) : (
            <button
              type="button"
              className="chat-session-main"
              onClick={() => { setChatSession(session.id); closeRail(); }}
              aria-current={chatSessionId === session.id ? 'true' : undefined}
            >
              <span className="chat-session-title">
                {session.pinned && <Pin size={11} aria-label="Pinned" />}
                {session.title}
              </span>
              <small>
                <span className="chat-session-mode">{session.updatedAt ? new Date(session.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''}</span>
                {session.preview || `${session.messageCount} messages`}
              </small>
            </button>
          )}
          {!renaming && (
            <span className="chat-session-tools">
              <button
                type="button"
                className="icon-btn chat-session-action"
                onClick={() => void togglePin(session)}
                aria-pressed={Boolean(session.pinned)}
                aria-label={session.pinned ? `Unpin chat ${session.title}` : `Pin chat ${session.title}`}
                title={session.pinned ? 'Unpin chat' : 'Pin chat'}
              >
                <Pin size={14} />
              </button>
              <button
                type="button"
                className="icon-btn chat-session-action"
                onClick={() => startRename(session)}
                aria-label={`Rename chat ${session.title}`}
                title="Rename chat"
              >
                <Pencil size={13} />
              </button>
              <button
                type="button"
                className="icon-btn chat-session-delete"
                onClick={() => setConfirmDeleteId(session.id)}
                aria-label={`Delete chat ${session.title}`}
              >
                <Trash2 size={14} />
              </button>
            </span>
          )}
        </div>
        {renaming && renameError && <p className="chat-row-error" role="alert">{renameError}</p>}
        {confirming && !renaming && (
          <p className="chat-delete-confirm">
            Delete this chat?{' '}
            <button type="button" className="btn btn-danger btn-sm" onClick={() => void remove(session.id)}>Delete</button>{' '}
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmDeleteId(null)}>Keep</button>
          </p>
        )}
        {rowErrors[session.id] && <p className="chat-row-error" role="alert">{rowErrors[session.id]}</p>}
      </div>
    );
  };

  return (
    <div className="chat-page">
      {railOpen && <button type="button" className="chat-rail-backdrop" aria-label="Close chats list" onClick={closeRail} />}
      <aside className={cx('chat-rail', railOpen && 'open')} aria-label="Your chats">
        <div className="chat-rail-brand">
          <AgentBadge />
          <div className="chat-rail-brand-copy">
            <span className="eyebrow">Ask</span>
            <b>{companionName}</b>
          </div>
          <button type="button" className="icon-btn chat-rail-close" onClick={closeRail} aria-label="Close chats">
            <X size={17} />
          </button>
        </div>
        <Button className="chat-rail-new" variant="primary" icon={<Plus size={16} />} onClick={startNew}>
          New chat
        </Button>
        <div className="chat-rail-body">
          <div className="input-icon chat-search">
            <Search size={15} />
            <input
              className="input"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search chats…"
              aria-label="Search chats"
            />
          </div>
          <div className="chat-session-list">
            {loading && <p className="muted chat-rail-note">Loading your chats…</p>}
            {!loading && loadError && (
              <p className="chat-row-error chat-rail-note" role="alert">
                Your chats could not be loaded.{' '}
                <button type="button" className="link" onClick={() => setRefreshTick((value) => value + 1)}>Retry</button>
              </p>
            )}
            {!loading && !loadError && !visible.length && (
              <p className="muted chat-rail-note">
                {query ? 'No chats match that search.' : `No chats yet. Ask ${companionName} your first question.`}
                {query && (
                  <> <button type="button" className="link" onClick={() => setQuery('')}>Clear search</button></>
                )}
              </p>
            )}
            {!loading && !loadError && pinnedSessions.length > 0 && (
              <>
                <p className="chat-session-group">Pinned</p>
                {pinnedSessions.map(renderSession)}
              </>
            )}
            {!loading && !loadError && recentSessions.length > 0 && (
              <>
                {pinnedSessions.length > 0 && <p className="chat-session-group">Recent</p>}
                {recentSessions.map(renderSession)}
              </>
            )}
            {!loading && !loadError && sessions.length >= 50 && (
              <p className="muted chat-rail-note">Showing 50 most recent chats.</p>
            )}
          </div>
          <p className="muted chat-rail-foot"><kbd className="kbd">{formatShortcut('J')}</kbd> opens Ask anywhere.</p>
        </div>
      </aside>

      <div className="chat-shell">
        <header className="chat-page-head">
          <button type="button" className="icon-btn chat-menu-btn" onClick={() => setRailOpen(true)} aria-label="Open chats dashboard" title="Chats, history and options" aria-expanded={railOpen}>
            <Menu size={20} />
          </button>
          <button type="button" className="icon-btn chat-back-btn" onClick={backFromChat} aria-label="Back">
            <ArrowLeft size={19} />
          </button>
          <AgentBadge className="chat-head-badge" shellId={companion?.shellId} />
          <div className="chat-page-head-copy">
            <h1>{companion ? companionName : 'Ask your companion'}</h1>
            <small>{topicTitle ? `Grounded in · ${topicTitle}` : 'Your companion · grounded in your chapters'}</small>
          </div>
          <div className="chat-head-actions">
            <button type="button" className="icon-btn chat-head-new" onClick={startNew} aria-label="New chat" title="New chat">
              <Plus size={18} />
            </button>
            <button
              type="button"
              className="icon-btn chat-rail-toggle2"
              onClick={() => setRailOpen((open) => !open)}
              aria-expanded={railOpen}
              aria-label="Your chats"
              title="Your chats"
            >
              <MessagesSquare size={18} />
              {sessions.length > 0 && <span className="chat-rail-count" aria-hidden>{sessions.length > 99 ? '99+' : sessions.length}</span>}
            </button>
          </div>
        </header>

        <section className="chat-stage" aria-label={`Conversation with ${companionName}`}>
          <DeanChat
            topicId={effectiveTopicId}
            topicTitle={topicTitle}
            passage={chatContext?.passage}
            initialTutorialIds={chatContext?.tutorialIds}
            sessionId={chatSessionId}
            onSession={(id) => { setChatSession(id); if (id) setRefreshTick((value) => value + 1); }}
            onClearPassage={clearChatPassage}
            onClearContext={clearChatContext}
            onTutorialsChange={setChatTutorials}
            craftContext={chatContext?.craft}
            workspaceContext={chatContext?.workspace}
            onClearCraft={clearChatCraft}
            className="chat-page-body"
          />
        </section>
      </div>
    </div>
  );
}
