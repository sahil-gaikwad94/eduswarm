/**
 * MemoryInspectorSheet (Phase 1): everything the companion remembers, in
 * the open. Grouped by kind — Preferences, Active Projects, Analogies That
 * Click, Weak Invariants, Goals — each row expandable to Edit, Pin, or
 * Forget. Server rows are the truth; edits mirror into the local
 * IndexedDB store so the Awareness Strip stays instant.
 */
import { useEffect, useState } from 'react';
import { Brain, Check, Pencil, Pin, Trash2, X } from 'lucide-react';
import { apiDelete, apiGet, apiPatch } from '../lib/api';
import { haptic } from '../lib/haptics';
import { Sheet } from '../motion/primitives';
import { cx } from '../lib/format';
import { deleteLocalMemory, loadLocalMemories, replaceLocalMemories, upsertLocalMemory, type AgentMemory } from '../lib/localMemory';

const GROUPS: Array<{ kind: AgentMemory['kind']; title: string; empty: string }> = [
  { kind: 'preference', title: 'Preferences', empty: 'No preferences saved yet — tell your companion how you like to learn.' },
  { kind: 'project', title: 'Active Projects', empty: 'No active projects remembered yet.' },
  { kind: 'analogy', title: 'Analogies That Click', empty: 'No analogies saved yet — teach-backs that land well get remembered here.' },
  { kind: 'misconception', title: 'Weak Invariants', empty: 'No weak spots on record. Arena misses will surface here.' },
  { kind: 'goal', title: 'Goals', empty: 'No goals remembered yet.' },
];

export function MemoryInspectorSheet({
  open, onClose, companionName = 'Companion',
}: {
  open: boolean;
  onClose: () => void;
  companionName?: string;
}) {
  const [memories, setMemories] = useState<AgentMemory[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setLoading(true);
    setError('');
    loadLocalMemories().then((local) => { if (alive && local.length) setMemories(local); }).catch(() => undefined);
    apiGet('/api/agent/memories?limit=200')
      .then((data) => {
        if (!alive) return;
        const rows: AgentMemory[] = Array.isArray(data?.memories) ? data.memories : [];
        setMemories(rows);
        void replaceLocalMemories(rows).catch(() => undefined);
      })
      .catch(() => { if (alive) setError('Memories could not be loaded — showing what is stored locally.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [open]);

  const patch = async (memory: AgentMemory, patchBody: Record<string, unknown>) => {
    setBusyId(memory.id);
    try {
      const data = await apiPatch(`/api/agent/memories/${encodeURIComponent(memory.id)}`, patchBody);
      const next: AgentMemory = data?.memory || { ...memory, ...patchBody } as AgentMemory;
      setMemories((prev) => prev.map((m) => (m.id === memory.id ? next : m)));
      void upsertLocalMemory(next).catch(() => undefined);
      haptic('select');
    } catch {
      setError('That memory change could not be saved — try again.');
    } finally {
      setBusyId(null);
    }
  };

  const forget = async (memory: AgentMemory) => {
    setBusyId(memory.id);
    try {
      await apiDelete(`/api/agent/memories/${encodeURIComponent(memory.id)}`);
      setMemories((prev) => prev.filter((m) => m.id !== memory.id));
      void deleteLocalMemory(memory.id).catch(() => undefined);
      haptic('success');
    } catch {
      setError('That memory could not be forgotten — try again.');
    } finally {
      setBusyId(null);
    }
  };

  const saveEdit = (memory: AgentMemory) => {
    const summary = draft.replace(/\s+/g, ' ').trim();
    if (!summary || summary === memory.summary) { setEditingId(null); return; }
    setEditingId(null);
    void patch(memory, { summary });
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      eyebrow={`${companionName}'s memory`}
      title="What I remember"
      className="memory-inspector"
    >
      <p className="muted memory-inspector-lede">
        Everything visible, editable, and forgettable in one tap. Nothing is remembered anywhere you cannot see.
      </p>
      {loading && <p className="muted">Loading memories…</p>}
      {error && <p className="chat-row-error" role="alert">{error}</p>}
      {GROUPS.map((group) => {
        const rows = memories.filter((m) => m.kind === group.kind);
        return (
          <section key={group.kind} className="memory-group" aria-label={group.title}>
            <h3>
              <Brain size={14} aria-hidden /> {group.title}
              {rows.length > 0 && <span className="memory-group-count">{rows.length}</span>}
            </h3>
            {rows.length === 0 ? (
              <p className="muted memory-group-empty">{group.empty}</p>
            ) : rows.map((memory) => (
              <article key={memory.id} className={cx('memory-row', memory.pinned && 'pinned')}>
                {editingId === memory.id ? (
                  <div className="memory-edit">
                    <textarea
                      className="textarea"
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      rows={3}
                      maxLength={600}
                      aria-label="Edit memory"
                      autoFocus
                    />
                    <div className="memory-row-actions">
                      <button type="button" className="btn btn-primary btn-sm" disabled={busyId === memory.id} onClick={() => saveEdit(memory)}>
                        <Check size={13} /> Save
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingId(null)}>
                        <X size={13} /> Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="memory-summary">{memory.summary}</p>
                    {memory.invariantBroken && <p className="memory-invariant">Breaks: {memory.invariantBroken}</p>}
                    <div className="memory-row-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        aria-pressed={Boolean(memory.pinned)}
                        disabled={busyId === memory.id}
                        onClick={() => void patch(memory, { pinned: !memory.pinned })}
                      >
                        <Pin size={13} /> {memory.pinned ? 'Pinned' : 'Pin'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={busyId === memory.id}
                        onClick={() => { setEditingId(memory.id); setDraft(memory.summary); }}
                      >
                        <Pencil size={13} /> Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm memory-forget"
                        disabled={busyId === memory.id}
                        onClick={() => void forget(memory)}
                        aria-label="Forget this memory"
                      >
                        <Trash2 size={13} /> Forget
                      </button>
                    </div>
                  </>
                )}
              </article>
            ))}
          </section>
        );
      })}
    </Sheet>
  );
}
