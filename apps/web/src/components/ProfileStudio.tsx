/**
 * ProfileStudio — the customisation surface.
 *
 * A sheet cannot do this job: customisation is a comparison, you judge a cover
 * by looking at it next to your name. So the studio is a full-height two-pane
 * editor — controls on the left, the real profile card (the same Cover, the
 * same Portrait, the same type) on the right — and the preview is not a
 * mock-up, it is the component the page renders.
 *
 * Save model: the cover commits as you touch it (debounced), the text commits
 * on Done. That is the honest split — a banner is a picture, a bio is a draft.
 */
import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, Eye, EyeOff, Loader2, Lock, X } from 'lucide-react';
import { apiPatch } from '../lib/api';
import { cx } from '../lib/format';
import { useApp } from '../app/store';
import type { AvatarSpec, CoverSpec, User } from '../app/types';
import { Button, Chip, Input, Switch, Textarea, useToast } from './ui';
import { Portrait } from './Portrait';
import { AvatarStudio } from './Portrait';
import { Cover, CoverStudio, coverOf } from './Cover';

type Draft = {
  name: string;
  handle: string;
  bio: string;
  private: boolean;
  avatar: AvatarSpec;
  cover: CoverSpec;
};

type Tab = 'cover' | 'identity' | 'about';

const TABS: Array<{ id: Tab; label: string; hint: string }> = [
  { id: 'cover', label: 'Cover', hint: 'The sky behind your profile' },
  { id: 'identity', label: 'Portrait', hint: 'Your mark, or a photo' },
  { id: 'about', label: 'About', hint: 'Name, handle, one honest line' },
];

function draftOf(user: User | null): Draft {
  return {
    name: user?.name || '',
    handle: (user?.handle || '').replace(/^@/, ''),
    bio: user?.bio || '',
    private: Boolean(user?.private),
    avatar: user?.avatar || { base: 'owl', color: 'ember', accessory: 'none' },
    cover: coverOf(user?.cover),
  };
}

export function ProfileStudio({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, setUser } = useApp();
  const { toast } = useToast();
  const reduced = useReducedMotion();
  const [tab, setTab] = useState<Tab>('cover');
  const [draft, setDraft] = useState<Draft>(() => draftOf(user));
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(true);
  const [error, setError] = useState('');

  // Reopening the studio must always show what is actually saved.
  useEffect(() => {
    if (open) { setDraft(draftOf(user)); setError(''); }
  }, [open, user]);

  // Escape closes; body scroll is locked while open.
  useEffect(() => {
    if (!open) return undefined;
    const scroll = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = scroll;
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((prev) => ({ ...prev, [key]: value }));

  /* covers and portraits commit immediately — a picture is not a form field */
  const commitLook = async (patch: { cover?: CoverSpec; avatar?: AvatarSpec }) => {
    if (!user) return;
    try {
      const saved = await apiPatch('/api/me', patch);
      setUser(saved);
    } catch {
      toast({ text: 'That did not save — try again.', tone: 'error' });
    }
  };

  const handleOk = /^[a-z0-9_]{3,24}$/.test(draft.handle.trim().toLowerCase());

  const done = async () => {
    if (!user) return;
    const handle = draft.handle.trim().toLowerCase();
    if (!handleOk) { setError('A handle is 3–24 letters, numbers or underscores.'); setTab('about'); return; }
    setBusy(true);
    setError('');
    try {
      const saved = await apiPatch('/api/me', {
        name: draft.name.trim() || user.name,
        handle,
        bio: draft.bio.trim(),
        private: draft.private,
        avatar: draft.avatar,
        cover: draft.cover,
      });
      setUser(saved);
      toast({ text: 'Your profile is live.', tone: 'success' });
      onClose();
    } catch (e) {
      setError((e as Error)?.message || 'That did not save.');
    } finally {
      setBusy(false);
    }
  };

  /* the preview object is a User, so Portrait and Cover render exactly as live */
  const previewUser: User = {
    id: user?.id || 'preview',
    name: draft.name || 'Your name',
    handle: draft.handle || 'your-handle',
    bio: draft.bio,
    private: draft.private,
    skillLevel: user?.skillLevel || 'beginner',
    dailyMinutes: user?.dailyMinutes || 60,
    avatar: draft.avatar,
    cover: draft.cover,
    goals: [],
    createdAt: user?.createdAt || new Date().toISOString(),
    updatedAt: user?.updatedAt || new Date().toISOString(),
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="studio" role="dialog" aria-modal="true" aria-label="Customise your profile">
          <motion.div
            className="studio-backdrop"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />

          <motion.div
            className="studio-shell"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.995 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* ------------------------------------------------------- bar */}
            <header className="studio-bar">
              <div className="studio-bar-title">
                <p className="mono">Your profile</p>
                <h2>Make it unmistakably yours.</h2>
              </div>
              <div className="studio-bar-actions">
                <button
                  type="button"
                  className="studio-toggle"
                  onClick={() => setPreview((v) => !v)}
                  aria-pressed={preview}
                >
                  {preview ? <Eye size={14} /> : <EyeOff size={14} />}
                  <span>{preview ? 'Preview on' : 'Preview off'}</span>
                </button>
                <Button size="sm" variant="ghost" onClick={onClose} icon={<X size={14} />}>Close</Button>
                <Button size="sm" variant="primary" loading={busy} onClick={() => void done()}>Done</Button>
              </div>
            </header>

            <div className="studio-main">
              {/* ------------------------------------------- the controls */}
              <div className="studio-controls">
                <nav className="studio-tabs" aria-label="Customisation sections">
                  {TABS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={cx('studio-tab', tab === item.id && 'on')}
                      aria-current={tab === item.id}
                      onClick={() => setTab(item.id)}
                    >
                      <b>{item.label}</b>
                      <small>{item.hint}</small>
                    </button>
                  ))}
                </nav>

                <div className="studio-panel">
                  {tab === 'cover' && (
                    <CoverStudio
                      value={draft.cover}
                      onChange={(next) => { set('cover', next); void commitLook({ cover: next }); }}
                    />
                  )}

                  {tab === 'identity' && user && (
                    <AvatarStudio
                      user={{ ...user, avatar: draft.avatar }}
                      onSave={(next) => { set('avatar', next); void commitLook({ avatar: next }); }}
                    />
                  )}

                  {tab === 'about' && (
                    <div className="studio-fields">
                      <Input
                        label="Display name"
                        value={draft.name}
                        onChange={(event) => set('name', event.target.value)}
                        maxLength={60}
                        hint="The name on your profile and in the topbar."
                      />
                      <Input
                        label="Handle"
                        value={draft.handle}
                        onChange={(event) => set('handle', event.target.value.replace(/^@/, '').toLowerCase())}
                        maxLength={24}
                        error={draft.handle && !handleOk ? '3–24 letters, numbers or underscores.' : undefined}
                        hint={`Your public address: /#/u/${draft.handle || 'your-handle'}`}
                      />
                      <Textarea
                        label="About"
                        value={draft.bio}
                        onChange={(event) => set('bio', event.target.value.slice(0, 160))}
                        rows={3}
                        maxLength={160}
                        hint={`${draft.bio.length}/160 — one honest line beats a résumé.`}
                      />
                      <div className="studio-switch">
                        <div>
                          <b>Private profile</b>
                          <small>
                            Your share page shows a lock instead of your numbers. The app keeps working the same.
                          </small>
                        </div>
                        <Switch checked={draft.private} onChange={(next) => set('private', next)} label="Private profile" />
                      </div>
                    </div>
                  )}
                </div>

                {error && <p className="studio-error">{error}</p>}
              </div>

              {/* -------------------------------------------- the preview */}
              {preview && (
                <aside className="studio-preview" aria-label="Live preview">
                  <div className="studio-preview-head">
                    <p className="mono">Live preview</p>
                    <Chip tone="outline">{draft.private ? 'Private' : 'Public'}</Chip>
                  </div>

                  <div className="studio-card">
                    <div className="studio-card-hero">
                      <Cover spec={draft.cover} fade={0.5} drift={false} />
                      <span className="studio-card-avatar">
                        <Portrait user={previewUser} size={72} />
                      </span>
                    </div>
                    <div className="studio-card-body">
                      <h3>{draft.name || 'Your name'}</h3>
                      <p className="mono">@{draft.handle || 'your-handle'}</p>
                      {draft.bio
                        ? <p className="studio-card-bio">{draft.bio}</p>
                        : <p className="studio-card-bio is-empty">No about yet — one line is enough.</p>}
                      <div className="studio-card-tags">
                        <Chip tone="accent">L{1}</Chip>
                        <Chip tone="outline">{cap(user?.skillLevel || 'beginner')}</Chip>
                        <Chip tone="outline">{draft.private ? 'private' : 'shared'}</Chip>
                      </div>
                    </div>
                  </div>

                  <div className="studio-preview-notes">
                    <p><Check size={12} /> The cover dissolves into the page — there is no card edge.</p>
                    <p><Lock size={12} /> Nothing here shows your email, sessions or answers.</p>
                    {busy && <p><Loader2 size={12} className="spin" /> Saving…</p>}
                  </div>
                </aside>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function cap(text: string) {
  return text ? text[0].toUpperCase() + text.slice(1) : '';
}
