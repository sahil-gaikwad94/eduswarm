/**
 * You — the archive.
 *
 * Identity plate (portrait inside an aura orb, level ring, universe), the
 * instruments that actually exist server-side (XP, streak, mastery, accuracy),
 * the constellation of achievement badges, the archive of what you have lit,
 * and settings as grouped hairline rows.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight, Award, Bookmark, Camera, Check, Flame, Layers, LogOut, Moon, Share2, Shield, Sun, Target, User as UserIcon, Copy,
} from 'lucide-react';
import { useApp } from '../app/store';
import { apiGet, apiPatch } from '../lib/api';
import { UNIVERSES, universeById, useTheme } from '../lib/theme';
import { cx, formatMinutes, formatNumber, humanDate, initials } from '../lib/format';
import { SPRING, NumberTicker } from '../motion/primitives';
import { Button, Chip, Field, Input, Segmented, Select, Sheet, Skeleton, Status, Switch, Textarea, useToast } from '../components/ui';
import { Orb, Pulse, RingLabel } from '../components/noosphere';
import { AvatarStudio, Portrait } from '../components/Portrait';
import { Cover, CoverStudio, coverOf, userCover } from '../components/Cover';
import type { CoverSpec, SkillLevel, User } from '../app/types';
import type { SavedItem } from '../components/discover/types';

type Achievement = { id: string; title: string; desc: string; current: number; target: number; unlocked: boolean };

const SKILLS: Array<{ id: SkillLevel; label: string }> = [
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
];

export function You() {
  const { user, setUser, dashboard, goal, switchUniverse, topics, completed, navigate, signOut, guest, openSignIn, sound, setSound, zen, setZen } = useApp();
  const { mode, setMode } = useTheme();
  const { toast } = useToast();
  const universe = universeById(goal);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [saved, setSaved] = useState<SavedItem[]>([]);
  const [savedLoading, setSavedLoading] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [identityOpen, setIdentityOpen] = useState(false);
  const [identity, setIdentity] = useState({
    name: user?.name || '',
    handle: (user?.handle || '').replace(/^@/, ''),
    bio: user?.bio || '',
    private: Boolean(user?.private),
  });
  const [draftAvatar, setDraftAvatar] = useState<User['avatar']>(user?.avatar || { base: 'owl', color: 'ember', accessory: 'none' });
  const [draftCover, setDraftCover] = useState<CoverSpec>(() => coverOf(user?.cover));
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    name: user?.name || '',
    handle: (user?.handle || '').replace(/^@/, ''),
    bio: user?.bio || '',
    skillLevel: (user?.skillLevel || 'beginner') as SkillLevel,
    dailyMinutes: user?.dailyMinutes || 60,
    targetDate: user?.targetDate || '',
    private: Boolean(user?.private),
  });

  useEffect(() => {
    let alive = true;
    apiGet('/api/achievements').then((data) => { if (alive) setAchievements(data.achievements || []); }).catch(() => {});
    apiGet('/api/discover/saved?limit=24')
      .then((data) => { if (alive) setSaved((data.items || []).filter((item: SavedItem) => item.candidate)); })
      .catch(() => {})
      .finally(() => { if (alive) setSavedLoading(false); });
    return () => { alive = false; };
  }, [goal]);

  const masteryScores = Array.from(new Map(topics.map((topic) => [topic.id, topic])).values())
    .map((topic) => ({ topic, score: dashboard?.topicMastery?.find((row) => row.topicId === topic.id)?.score || 0 }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score);
  const avgMastery = masteryScores.length ? Math.round(masteryScores.reduce((sum, row) => sum + row.score, 0) / masteryScores.length) : 0;
  const unlocked = achievements.filter((item) => item.unlocked);
  const xp = dashboard?.xp || 0;
  const level = dashboard?.level;

  const week = useMemo(() => {
    const days = dashboard?.week || [];
    const today = new Date().toISOString().slice(0, 10);
    if (days.length) return days.map((day) => ({ date: day.date, value: day.xp, today: day.date === today }));
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - index));
      const key = date.toISOString().slice(0, 10);
      return { date: key, value: 0, today: key === today };
    });
  }, [dashboard?.week]);

  const saveSettings = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || busy) return;
    setBusy(true);
    try {
      const updated = await apiPatch('/api/me', {
        name: form.name.trim() || user.name,
        handle: form.handle.trim().replace(/^@/, '') || undefined,
        bio: form.bio.trim(),
        skillLevel: form.skillLevel,
        dailyMinutes: form.dailyMinutes,
        targetDate: form.targetDate || null,
        private: form.private,
      });
      setUser(updated);
      toast({ text: 'Saved.', tone: 'success' });
      setSettingsOpen(false);
    } catch (error) {
      toast({ text: (error as Error).message || 'Those settings did not save.', tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  /** One save for the whole identity: name, handle, bio, privacy, avatar. */
  const saveIdentity = async () => {
    if (!user) return;
    const handle = identity.handle.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(handle)) {
      toast({ text: 'A handle is 3–24 letters, numbers or underscores.', tone: 'error' });
      return;
    }
    setBusy(true);
    try {
      const saved = await apiPatch('/api/me', {
        name: identity.name.trim() || user.name,
        handle,
        bio: identity.bio.trim(),
        private: identity.private,
        avatar: draftAvatar,
        cover: draftCover,
      });
      setUser(saved);
      setIdentityOpen(false);
      toast({ text: 'Your identity is live.', tone: 'success' });
    } catch (error) {
      toast({ text: (error as Error).message || 'That did not save.', tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  /** Every way into the studio starts from what is actually saved. */
  const openIdentity = () => {
    const spec = user?.avatar || { base: 'owl', color: 'ember', accessory: 'none' };
    setDraftAvatar(spec);
    setDraftCover(coverOf(user?.cover));
    setIdentity({
      name: user?.name || '',
      handle: (user?.handle || '').replace(/^@/, ''),
      bio: user?.bio || '',
      private: Boolean(user?.private),
    });
    setIdentityOpen(true);
  };

  /** Covers save on their own, debounced — a banner is a picture, not a form.
   *  Picking six swatches in a row is one save, not six. */
  const coverTimer = useRef<number | null>(null);
  const saveCover = (cover: CoverSpec) => {
    setDraftCover(cover);
    if (!user) return;
    if (coverTimer.current) window.clearTimeout(coverTimer.current);
    coverTimer.current = window.setTimeout(() => {
      apiPatch('/api/me', { cover })
        .then((saved) => setUser(saved))
        .catch(() => toast({ text: 'That cover did not save — try again.', tone: 'error' }));
    }, 700);
  };
  useEffect(() => () => { if (coverTimer.current) window.clearTimeout(coverTimer.current); }, []);

  const saveAvatar = async (avatar: User['avatar']) => {
    if (!user) return;
    const optimistic = { ...user, avatar };
    setUser(optimistic);
    try {
      const saved = await apiPatch('/api/me', { avatar });
      setUser(saved);
      toast({ text: 'Identity saved.', tone: 'success' });
    } catch {
      toast({ text: 'That identity did not save — try again.', tone: 'error' });
    }
  };

  if (guest) {
    return (
      <div className="you">
        <div className="you-guest">
          <Orb size={100} state="idle" />
          <h1>This is where your sky lives</h1>
          <p className="dim" style={{ maxWidth: '48ch' }}>
            Your instruments, achievements and archive appear here once you have an account.
            Reading stays free either way.
          </p>
          <div className="row" style={{ gap: 8 }}>
            <Button onClick={() => openSignIn(true)}>Sign in free</Button>
            <Button variant="ghost" onClick={() => navigate('dashboard')}>Keep exploring</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="you">
      {/* ---------------------------------------------------- identity plate.
          No card, no border, no wash rectangle: the cover is painted behind
          the whole block and dissolved into the page by a mask, so the profile
          starts as colour bleeding out of the ground rather than as a panel. */}
      <motion.section className="identity" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={SPRING.gentle}>
        <Cover spec={userCover(user)} fade={0.55} />
        <button type="button" className="identity-cover-edit" onClick={() => openIdentity()} aria-label="Change your cover">
          <Camera size={12} />
          <span>Cover</span>
        </button>
        <div className="identity-aura">
          <button type="button" className="identity-edit" onClick={() => openIdentity()} aria-label="Customise your profile">
          <Orb size={168} state="idle" />
          <span className="identity-edit-badge" aria-hidden><UserIcon size={13} /></span>
        </button>
          <span className="identity-portrait">
            {user?.avatar?.photo
              ? <img src={user.avatar.photo} alt="" />
              : <span className="identity-mono">{initials(user?.name)}</span>}
          </span>
        </div>
        <div className="identity-copy">
          <p className="mono">{universe.short} · member since {humanDate(user?.createdAt, { year: false })}</p>
          <h1>{user?.name || 'Learner'}</h1>
          <p className="identity-handle">
            @{user?.handle || 'learner'}
            {user?.private && <Chip tone="outline"><Shield size={11} /> Private</Chip>}
          </p>
          {user?.bio && <p className="identity-bio">{user.bio}</p>}
          <div className="identity-level">
            <span className="instrument"><b className="num">L{level?.level ?? 1}</b><small>Level</small></span>
            <span className="identity-bar"><i style={{ width: `${level?.progress ?? 0}%` }} /></span>
            <small className="dim">{level ? `${formatNumber(Math.max(0, level.needed - level.into))} XP to L${level.level + 1}` : 'light a chapter to begin'}</small>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <Button size="sm" variant="soft" icon={<UserIcon size={14} />} onClick={() => openIdentity()}>Customise</Button>
            <Button size="sm" variant="soft" icon={<Share2 size={14} />} onClick={() => { window.location.hash = `#/u/${user?.handle || 'demo_learner_user'}`; }}>Share profile</Button>
            <Button size="sm" variant="ghost" icon={<LogOut size={14} />} onClick={() => void signOut()}>Sign out</Button>
          </div>
        </div>
        <div className="identity-score">
          <RingLabel value={avgMastery} size={104} stroke={5} />
          <small className="mono">average mass</small>
        </div>
      </motion.section>

      {/* ------------------------------------------------------- instruments */}
      <section className="instrument-grid" aria-label="Instruments">
        <div className="instrument-tile">
          <Flame size={16} className="dim" />
          <b className="num">{dashboard?.streak?.current || 0}</b>
          <small>day streak</small>
          <span className="instrument-sub">longest {dashboard?.streak?.longest || 0}</span>
        </div>
        <div className="instrument-tile">
          <Target size={16} className="dim" />
          <b className="num">{dashboard?.totalAttempts ? `${Math.round(dashboard.accuracy)}%` : '—'}</b>
          <small>accuracy</small>
          <span className="instrument-sub">{dashboard?.totalAttempts || 0} attempts</span>
        </div>
        <div className="instrument-tile">
          <Layers size={16} className="dim" />
          <b className="num">{completed.size}</b>
          <small>chapters lit</small>
          <span className="instrument-sub">of {topics.length}</span>
        </div>
        <div className="instrument-tile">
          <Award size={16} className="dim" />
          <b className="num">{unlocked.length}</b>
          <small>badges</small>
          <span className="instrument-sub">of {achievements.length}</span>
        </div>
        <div className="instrument-tile pulse-tile">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <small>this week</small>
            <span className="mono">{formatNumber(xp)} xp</span>
          </div>
          <Pulse days={week} mini />
        </div>
      </section>

      {/* ------------------------------------------------------ achievements */}
      <section className="you-section">
        <header className="section-head">
          <div><p className="mono">Constellation of badges</p><h2>Achievements</h2></div>
          <span className="dim" style={{ fontSize: 13 }}>{unlocked.length} earned</span>
        </header>
        <div className="badge-field">
          {achievements.map((achievement) => (
            <div key={achievement.id} className={cx('badge', achievement.unlocked && 'unlocked')} title={achievement.desc}>
              <span className="badge-dot" aria-hidden>
                {achievement.unlocked ? <Check size={12} /> : <span className="badge-progress">{Math.round((achievement.current / Math.max(1, achievement.target)) * 100)}%</span>}
              </span>
              <b>{achievement.title}</b>
              <small>{achievement.desc}</small>
            </div>
          ))}
          {!achievements.length && <Skeleton kind="card" style={{ height: 120 }} />}
        </div>
      </section>

      {/* --------------------------------------------------------- mastery */}
      <section className="you-section">
        <header className="section-head">
          <div><p className="mono">Heaviest ideas</p><h2>Your mastery</h2></div>
          <Button size="sm" variant="ghost" icon={<ArrowRight size={14} />} onClick={() => navigate('practice')}>Test it</Button>
        </header>
        {masteryScores.length ? (
          <div className="mastery-table">
            {masteryScores.slice(0, 10).map(({ topic, score }) => (
              <div key={topic.id} className="mastery-row">
                <span className="mastery-name truncate">{topic.title}</span>
                <span className="bar" style={{ width: 140 }}><i style={{ width: `${score}%` }} /></span>
                <span className="num dim" style={{ width: 40, textAlign: 'right' }}>{Math.round(score)}%</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="dim" style={{ fontSize: 13 }}>No mass yet. Answer a few questions and this table fills in.</p>
        )}
      </section>

      {/* ---------------------------------------------------------- archive */}
      <section className="you-section">
        <header className="section-head">
          <div><p className="mono">The archive</p><h2>Saved reading</h2></div>
          <Button size="sm" variant="ghost" onClick={() => navigate('discover')}>Reads</Button>
        </header>
        {savedLoading ? <div className="grid-2"><Skeleton kind="card" /><Skeleton kind="card" /></div> : saved.length ? (
          <div className="archive-strip">
            {saved.slice(0, 6).map((item) => (
              <article key={item.id} className="archive-card">
                <Bookmark size={14} className="dim" />
                <h3 className="clamp-3">{item.candidate?.title}</h3>
                <small className="mono">{item.candidate?.publisher}</small>
              </article>
            ))}
          </div>
        ) : <p className="dim" style={{ fontSize: 13 }}>Nothing saved yet — anything you save in Reads lands here.</p>}
      </section>

      {/* -------------------------------------------------------------- universe */}
      <section className="you-section">
        <header className="section-head">
          <div><p className="mono">Universe</p><h2>Where you are studying</h2></div>
        </header>
        <div className="universe-cards">
          {UNIVERSES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={cx('universe-card', item.id === goal && 'active')}
              onClick={() => { if (item.id !== goal) void switchUniverse(item.id); }}
            >
              <span className="uni-glyph" aria-hidden>{item.glyph}</span>
              <span className="grow" style={{ textAlign: 'left' }}>
                <b>{item.title}</b>
                <small className="dim">{item.blurb}</small>
              </span>
              {item.id === goal && <Chip tone="accent">Active</Chip>}
            </button>
          ))}
        </div>
      </section>

      {/* ----------------------------------------------------------- settings */}
      <section className="you-section settings-strip">
        <div className="settings-row">
          <div><b>Appearance</b><small className="dim">Light or dark — the sky follows you.</small></div>
          <Segmented
            label="Theme"
            value={mode === 'dark' ? 'dark' : 'light'}
            onChange={(id) => setMode(id as 'light' | 'dark')}
            items={[
              { id: 'light', label: 'Light', icon: <Sun size={14} /> },
              { id: 'dark', label: 'Dark', icon: <Moon size={14} /> },
            ]}
          />
        </div>
        <div className="settings-row">
          <div><b>Private profile</b><small className="dim">Hide your handle and archive from the shared surfaces.</small></div>
          <Switch
            label="Private profile"
            checked={Boolean(user?.private)}
            onChange={(next) => {
              setForm((prev) => ({ ...prev, private: next }));
              if (user) {
                setUser({ ...user, private: next });
                void apiPatch('/api/me', { private: next }).catch(() => toast({ text: 'That did not save.', tone: 'error' }));
              }
            }}
          />
        </div>
        <div className="settings-row">
          <div><b>Daily rhythm</b><small className="dim">How long you can honestly give a day.</small></div>
          <strong className="num">{formatMinutes(user?.dailyMinutes || 60)}</strong>
        </div>
        <div className="settings-row">
          <div><b>Target date</b><small className="dim">Exam day, or the day you want to be ready.</small></div>
          <strong className="num">{user?.targetDate ? humanDate(user.targetDate, { year: true }) : 'not set'}</strong>
        </div>
      </section>

      {/* ------------------------------------------------- identity studio */}
      <Sheet open={identityOpen} onClose={() => setIdentityOpen(false)} title="Your identity" eyebrow="Make it yours" footer={(
        <div className="row" style={{ justifyContent: 'space-between', width: '100%', gap: 8 }}>
          <Button size="sm" variant="ghost" icon={<Share2 size={13} />} onClick={() => { setIdentityOpen(false); window.location.hash = `#/u/${user?.handle || ''}`; }}>Public preview</Button>
          <div className="row" style={{ gap: 8 }}>
            <Button size="sm" variant="ghost" onClick={() => setIdentityOpen(false)}>Close</Button>
            <Button size="sm" variant="primary" onClick={() => void saveIdentity()} loading={busy}>Save</Button>
          </div>
        </div>
      )}>
        <div className="stack" style={{ gap: 16 }}>
          <div>
            <p className="mono field-cap">Cover</p>
            <CoverStudio value={draftCover} onChange={saveCover} />
          </div>
          <AvatarStudio user={{ ...user!, avatar: draftAvatar }} onSave={(next) => setDraftAvatar(next)} />
          <Input label="Display name" value={identity.name} onChange={(event) => setIdentity((prev) => ({ ...prev, name: event.target.value }))} maxLength={60} />
          <Input
            label="Handle"
            value={identity.handle}
            onChange={(event) => setIdentity((prev) => ({ ...prev, handle: event.target.value.replace(/^@/, '').toLowerCase() }))}
            hint={`Your public address: /#/u/${identity.handle || 'your-handle'}`}
            maxLength={24}
          />
          <Textarea label="Bio" value={identity.bio} onChange={(event) => setIdentity((prev) => ({ ...prev, bio: event.target.value }))} rows={3} maxLength={160} hint={`${identity.bio.length}/160`} />
          <div className="comfort-item" style={{ borderRadius: 'var(--r-lg)', boxShadow: 'inset 0 0 0 1px var(--line)' }}>
            <div><b>Private profile</b><small className="dim">Your share page shows a lock instead of your numbers. The app keeps working exactly the same.</small></div>
            <Switch checked={identity.private} onChange={(next) => setIdentity((prev) => ({ ...prev, private: next }))} label="Private profile" />
          </div>
        </div>
      </Sheet>

      <Sheet open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Edit you" eyebrow="Profile">
        <section className="comfort-row" aria-label="Atmosphere">
          <div className="comfort-item">
            <div><b>Instrument</b><small className="dim">A voice for correct answers, misses and levels. Synthesised, never sampled.</small></div>
            <Switch checked={sound} onChange={setSound} label="Sound" />
          </div>
          <div className="comfort-item">
            <div><b>Zen mode</b><small className="dim">Strips the rail back to icons and hides the chrome. ⌘K works from anywhere.</small></div>
            <Switch checked={zen} onChange={setZen} label="Zen mode" />
          </div>
        </section>
        <form className="stack" style={{ gap: 16 }} onSubmit={saveSettings}>
          <AvatarStudio user={user!} onSave={saveAvatar} />
          <Input label="Name" value={form.name} onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))} maxLength={60} />
          <Input label="Handle" value={form.handle} onChange={(event) => setForm((prev) => ({ ...prev, handle: event.target.value.replace(/^@/, '') }))} hint="Shown on the shared surfaces." maxLength={30} />
          <Textarea label="Bio" value={form.bio} onChange={(event) => setForm((prev) => ({ ...prev, bio: event.target.value }))} rows={3} maxLength={240} />
          <Field label="Level">
            <Segmented label="Skill level" value={form.skillLevel} onChange={(id) => setForm((prev) => ({ ...prev, skillLevel: id as SkillLevel }))} items={SKILLS.map((item) => ({ id: item.id, label: item.label }))} />
          </Field>
          <Select label="Daily minutes" value={form.dailyMinutes} onChange={(event) => setForm((prev) => ({ ...prev, dailyMinutes: Number(event.target.value) }))}>
            {[20, 30, 45, 60, 90, 120, 180].map((minutes) => <option key={minutes} value={minutes}>{formatMinutes(minutes)}</option>)}
          </Select>
          <Input label="Target date" type="date" value={form.targetDate} onChange={(event) => setForm((prev) => ({ ...prev, targetDate: event.target.value }))} />
          <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="ghost" type="button" onClick={() => setSettingsOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={busy}>Save</Button>
          </div>
        </form>
      </Sheet>
    </div>
  );
}
