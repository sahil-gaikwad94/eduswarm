/**
 * The Studio's right drawer (Sprint 3): Swarm Chat, Peer Notes (inline
 * annotations anchored to this lesson), and the private Scratchpad — one
 * surface, always one tap from the text. On phones it becomes a bottom sheet.
 */
import { useCallback, useEffect, useState } from 'react';
import { GraduationCap, MessageSquare, NotebookPen, Send, Trash2, X } from 'lucide-react';
import { useApp } from '../app/store';
import { apiDelete, apiGet, apiPost } from '../lib/api';
import { cx, timeAgo } from '../lib/format';
import { DeanChat } from './SwarmChat';
import { Button, Empty, useToast } from './primitives';

export type StudioTab = 'chat' | 'notes' | 'scratchpad';

type Annotation = {
  id: string; ownerId?: string; authorName: string; anchorId: string; passage: string; body: string;
  createdAt: string; masteryBadge?: { title: string; score: number } | null;
};

export function StudioDrawer({
  topicId, topicTitle, passage, activeSection, notes, noteState, onNotesChange,
  tab, onTabChange, onClose,
}: {
  topicId: string;
  topicTitle: string;
  passage?: string;
  activeSection: number;
  notes: string;
  noteState: string;
  onNotesChange: (value: string) => void;
  tab: StudioTab;
  onTabChange: (tab: StudioTab) => void;
  onClose: () => void;
}) {
  const { user, guest } = useApp();
  const { toast } = useToast();
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (guest) return;
    apiGet(`/api/agora/annotations?anchorType=lesson&anchorId=${encodeURIComponent(topicId)}`)
      .then((data) => setAnnotations(data.annotations || []))
      .catch(() => {});
  }, [topicId, guest]);

  useEffect(() => { load(); }, [load, topicId]);

  const addNote = async () => {
    const body = draft.trim();
    if (!body || busy) return;
    setBusy(true);
    try {
      await apiPost('/api/agora/annotations', {
        anchorType: 'lesson',
        anchorId: passage ? `${topicId}#s${activeSection}` : topicId,
        passage: passage || '',
        body,
      });
      setDraft('');
      load();
    } catch (e) {
      toast({ text: (e as Error).message || 'That note could not be posted.', tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    setAnnotations((prev) => prev.filter((a) => a.id !== id));
    await apiDelete(`/api/agora/annotations/${encodeURIComponent(id)}`).catch(() => {});
  };

  const tabs: Array<{ id: StudioTab; label: string; icon: React.ReactNode }> = [
    { id: 'chat', label: 'Dean', icon: <GraduationCap size={14} /> },
    { id: 'notes', label: `Peer notes${annotations.length ? ` (${annotations.length})` : ''}`, icon: <MessageSquare size={14} /> },
    { id: 'scratchpad', label: 'Scratchpad', icon: <NotebookPen size={14} /> },
  ];

  return (
    <aside className="studio-drawer" aria-label="Studio drawer">
      <div className="studio-head">
        <div className="studio-tabs" role="tablist" aria-label="Studio panels">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={cx('chip chip-sm', tab === item.id && 'active')}
              onClick={() => onTabChange(item.id)}
            >
              {item.icon} {item.label}
            </button>
          ))}
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close studio drawer">
          <X size={16} />
        </button>
      </div>

      {tab === 'chat' && (
        <DeanChat topicId={topicId} topicTitle={topicTitle} passage={passage} className="studio-chat" />
      )}

      {tab === 'notes' && (
        <div className="studio-notes">
          {guest ? (
            <Empty title="Peer notes need an account" text="Sign in to talk inside the text with other learners." />
          ) : (
            <>
              <div className="studio-note-list">
                {annotations.length === 0 ? (
                  <p className="muted">No peer notes on this place yet — select a passage and leave the first one.</p>
                ) : annotations.map((note) => (
                  <article className="studio-note" key={note.id}>
                    <header>
                      <b>{note.authorName}</b>
                      {note.masteryBadge && <span className="pill pill-accent">{note.masteryBadge.title} · {note.masteryBadge.score}%</span>}
                      <span className="dim">{timeAgo(note.createdAt)}</span>
                      {user && note.ownerId === user.id && (
                        <button type="button" className="icon-btn" aria-label="Delete note" onClick={() => void remove(note.id)}>
                          <Trash2 size={13} />
                        </button>
                      )}
                    </header>
                    {note.passage && <blockquote>{note.passage}</blockquote>}
                    <p>{note.body}</p>
                  </article>
                ))}
              </div>
              <label className="field">
                <span className="field-label">
                  {passage ? `Note on your selection (part ${activeSection + 1})` : 'Note on this whole place'}
                </span>
                <textarea
                  className="textarea"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  rows={3}
                  maxLength={1000}
                  placeholder="Ask, answer, or leave the trap you fell into…"
                  aria-label="Your peer note"
                />
              </label>
              <Button icon={<Send size={14} />} disabled={busy || draft.trim().length < 2} onClick={() => void addNote()}>
                {busy ? 'Posting…' : 'Drop note in the margin'}
              </Button>
            </>
          )}
        </div>
      )}

      {tab === 'scratchpad' && (
        <div className="studio-scratch">
          <p className="eyebrow">My scratchpad · private</p>
          <span className="note-state" aria-live="polite">
            {noteState === 'saving' ? 'Saving…' : noteState === 'saved' ? 'Saved' : noteState === 'dirty' ? 'Unsaved' : ''}
          </span>
          {guest ? (
            <p className="muted">Sign in and your scratchpad follows you across devices.</p>
          ) : (
            <textarea
              className="textarea studio-scratch-area"
              value={notes}
              onChange={(event) => onNotesChange(event.target.value)}
              rows={14}
              placeholder="Traces, half-proofs, questions for the Dean…"
              aria-label="Your scratchpad for this place"
            />
          )}
        </div>
      )}
    </aside>
  );
}
