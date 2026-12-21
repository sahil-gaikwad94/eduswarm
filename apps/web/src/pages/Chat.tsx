/**
 * Swarm Chat — full-screen Dean studio.
 *
 * A single study co-pilot with three tactile modes (Coach · Solve · Quiz Me),
 * a searchable, pinnable session index that becomes a slide-in sheet on
 * phones, and the same conversation surface the Studio drawer uses.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, MessagesSquare, Pencil, Pin, Plus, Search, Trash2, X } from 'lucide-react';
import { useApp } from '../app/store';
import { apiDelete, apiGet, apiPatch } from '../lib/api';
import { cx } from '../lib/format';
import { AgentBadge } from '../components/AgentBadge';
import { DeanChat } from '../components/SwarmChat';
import { Button, Card, Empty } from '../components/primitives';

type SessionSummary = {
  id: string; title: string; mode: string; topicId?: string | null;
  pinned?: boolean; messageCount: number; preview?: string; updatedAt: string;
};

const MODE_LABEL: Record<string, string> = { coach: 'Coach', solve: 'Solve', quiz: 'Quiz Me' };

export function SwarmChatPage() {
  const {
    guest, requireAccount, selected, topics, chatSessionId, setChatSession,
    chatContext, clearChatPassage, clearChatContext, clearChatCraft, setChatTutorials, backFromChat,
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
      <Card>
        <Empty
          icon={<MessagesSquare size={26} />}
          title="The Dean keeps your chats with your account"
          text="Sign in free to ask, get Socratic hints, and drill PYQs that adapt to your mastery."
          action={<Button onClick={() => requireAccount()}>Sign in free</Button>}
        />
      </Card>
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
                <span className="chat-session-mode">{MODE_LABEL[session.mode] || session.mode}</span>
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
            <span className="eyebrow">Swarm chat</span>
            <b>Ask the Dean</b>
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
                {query ? 'No chats match that search.' : 'No chats yet. Ask the Dean your first question.'}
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
          <p className="muted chat-rail-foot"><kbd className="kbd">Ctrl+J</kbd> opens Ask anywhere.</p>
        </div>
      </aside>

      <div className="chat-shell">
        <header className="chat-page-head">
          <button type="button" className="icon-btn chat-back-btn" onClick={backFromChat} aria-label="Back">
            <ArrowLeft size={19} />
          </button>
          <AgentBadge className="chat-head-badge" />
          <div className="chat-page-head-copy">
            <h1>Ask the Dean</h1>
            <small>{topicTitle ? `Grounded in · ${topicTitle}` : 'Study co-pilot · grounded in your chapters'}</small>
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

        <section className="chat-stage" aria-label="Conversation with the Dean">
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
            onClearCraft={clearChatCraft}
            className="chat-page-body"
          />
        </section>
      </div>
    </div>
  );
}
