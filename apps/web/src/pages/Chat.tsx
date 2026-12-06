/**
 * Swarm Chat — full-screen Dean studio.
 *
 * One unified co-pilot with three tactile modes (Coach · Solve · Quiz Me), a
 * persistent, searchable, pinnable session rail, and the same conversation
 * surface the Ctrl+J drawer uses. No persona dropdown: routing happens
 * invisibly in the runtime.
 */
import { useEffect, useMemo, useState } from 'react';
import { MessagesSquare, Pin, Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../app/store';
import { apiDelete, apiGet } from '../lib/api';
import { cx } from '../lib/format';
import { DeanChat } from '../components/SwarmChat';
import { Button, Card, Empty } from '../components/primitives';

type SessionSummary = {
  id: string; title: string; mode: string; topicId?: string | null;
  pinned?: boolean; messageCount: number; preview?: string; updatedAt: string;
};

export function SwarmChatPage() {
  const { guest, requireAccount, selected, chatSessionId, setChatSession } = useApp();
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    if (guest) { setLoading(false); return; }
    let alive = true;
    setLoading(true);
    apiGet('/api/chat/sessions?limit=50')
      .then((data) => { if (alive) setSessions(data.sessions || []); })
      .catch(() => { if (alive) setSessions([]); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [guest, refreshTick]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return sessions;
    return sessions.filter((session) => `${session.title} ${session.preview || ''}`.toLowerCase().includes(needle));
  }, [sessions, query]);

  const startNew = () => {
    setChatSession('');
    setRefreshTick((value) => value + 1);
  };

  const remove = async (id: string) => {
    try {
      await apiDelete(`/api/chat/sessions/${encodeURIComponent(id)}`);
      setSessions((prev) => prev.filter((session) => session.id !== id));
      if (chatSessionId === id) startNew();
    } catch { /* keep the row; the learner can retry */ }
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

  return (
    <div className="chat-page">
      <aside className="chat-rail" aria-label="Your chats">
        <div className="chat-rail-head">
          <p className="eyebrow">Swarm Chat</p>
          <Button size="sm" variant="soft" icon={<Plus size={14} />} onClick={startNew}>New chat</Button>
        </div>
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
          {!loading && !visible.length && (
            <p className="muted chat-rail-note">{query ? 'No chats match that search.' : 'No chats yet. Ask the Dean your first question.'}</p>
          )}
          {visible.map((session) => (
            <div key={session.id} className={cx('chat-session-row', chatSessionId === session.id && 'active')}>
              <button
                type="button"
                className="chat-session-main"
                onClick={() => setChatSession(session.id)}
                aria-current={chatSessionId === session.id ? 'true' : undefined}
              >
                <span className="chat-session-title">
                  {session.pinned && <Pin size={11} aria-label="Pinned" />}
                  {session.title}
                </span>
                <small>{session.preview || `${session.messageCount} messages`}</small>
              </button>
              <button type="button" className="icon-btn chat-session-delete" onClick={() => void remove(session.id)} aria-label={`Delete chat ${session.title}`}>
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
        <p className="muted chat-rail-foot"><kbd className="kbd">Ctrl+J</kbd> opens the Dean anywhere.</p>
      </aside>

      <Card className="chat-stage">
        <DeanChat
          topicId={selected?.id}
          sessionId={chatSessionId}
          onSession={(id) => { setChatSession(id); if (id) setRefreshTick((value) => value + 1); }}
          className="chat-page-body"
        />
      </Card>
    </div>
  );
}
