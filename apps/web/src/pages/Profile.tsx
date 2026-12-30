/**
 * Profile — your shoreline (5.0): the shape the tide has left behind.
 * Identity first (avatar, goal line, proof strip), artefacts next
 * (week tides, medals, photo), settings exiled to their tab, and a
 * Collections gate so Progress/Spaces/Missions stay one tap away.
 * Saved-reads logic is unchanged from the pre-5.0 page.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, ChevronRight, ExternalLink, ImagePlus, ListChecks, LogOut, Palette, Share2, Sparkles, Star, Target, Trophy, User as UserIcon, Wrench, Zap } from 'lucide-react';
import { useApp } from '../app/store';
import { apiDelete, apiGet, apiPatch, apiPost } from '../lib/api';
import { migrateLegacySaves, readLegacySaveIds, removeLegacySaveId } from '../lib/discoverMigration';
import { cx, safeExternalHref, shortWeekday } from '../lib/format';
import { haptic } from '../lib/haptics';
import { Bar, Ring, Segmented, Sheet } from '../motion/primitives';
import { Button, Card, Empty, Field, Switch, useToast } from '../components/primitives';
import { PhotoPicker, UserAvatar, monogram } from '../components/UserAvatar';
import { PROFILE_COVERS, ProfileCoverArt, ProfileCoverPreview, parseProfileCover, readCoverPhoto, serializeProfileCover, type ProfileCoverValue } from '../components/ProfileCover';
import { FACES, FaceArt, faceById } from '../components/AvatarFaces';
import { universeById } from '../lib/theme';
import type { SkillLevel } from '../app/types';
import type { SavedItem } from '../components/discover/types';
import { customizeCosmetics, useCosmetics } from '../features/profile/cosmeticsStore';
import { FramedAvatar, StreakTotemIcon } from '../features/profile/FramedAvatar';
import { LivingCover } from '../features/profile/LivingCover';
import { TitlePlaque, TITLE_META } from '../features/profile/TitlePlaque';
import { Pixel } from '../components/Pixel';
import { PIXEL_ART } from '../components/pixelArt';
import { TRANSHUMANS, TranshumanAvatar } from '../components/Transhuman';
import { PeelSticker } from '../components/fx';
import { EvolvingMedal } from '../features/profile/EvolvingMedal';
import { AtelierSheet, type AtelierTab } from '../features/profile/AtelierSheet';
import { CornerBadgeEditor } from '../features/profile/CornerBadge';
import { shareProfileCard } from '../features/profile/ExportProfileCard';
import { formatStat, metricLabel, statValue, STAT_METRICS, type CatalogItem } from '../features/profile/types';

type Resource = { id: string; title: string; publisher: string; url: string; kind: string };
type Achievement = { id: string; title: string; desc: string; current: number; target: number; unlocked: boolean };

const LEVELS: Array<{ id: SkillLevel; label: string }> = [
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
];
const READLIST_KEY = 'eduswarm.readingList';
/** The ten metrics the server accepts in a 2×2 grid. */
const STAT_OPTIONS = STAT_METRICS.filter((metric) => metric.id !== 'sparks_lifetime');

export function Profile() {
  const { user, setUser, dashboard, goal, signOut, navigate } = useApp();
  const { toast } = useToast();
  const [editOpen, setEditOpen] = useState(false);
  const [savedOpen, setSavedOpen] = useState(false);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [saved, setSaved] = useState<string[]>(readLegacySaveIds);
  const [discoverSaved, setDiscoverSaved] = useState<SavedItem[] | null>(null);
  const [savedLoadFailed, setSavedLoadFailed] = useState(false);
  const [savedCapped, setSavedCapped] = useState(false);
  const [legacyAdding, setLegacyAdding] = useState<string | null>(null);
  const busyRef = useRef<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [faceOpen, setFaceOpen] = useState(false);
  const [coverOpen, setCoverOpen] = useState(false);
  const [coverDraft, setCoverDraft] = useState<ProfileCoverValue>({ kind: 'art', id: 'ink' });
  const [coverBusy, setCoverBusy] = useState(false);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const [faceDraft, setFaceDraft] = useState('rook');
  const [faceTab, setFaceTab] = useState<'faces' | 'mono' | 'photo'>('faces');
  const [error, setError] = useState('');
  const [atelierOpen, setAtelierOpen] = useState(false);
  const [atelierTab, setAtelierTab] = useState<AtelierTab>('avatar');
  const [cornerOpen, setCornerOpen] = useState(false);
  const [cornerStamps, setCornerStamps] = useState<CatalogItem[]>([]);
  const [statOpen, setStatOpen] = useState(false);
  const [statDraft, setStatDraft] = useState<string[]>([]);
  const [sharingCard, setSharingCard] = useState(false);
  const [form, setForm] = useState({
    name: user?.name || '',
    handle: (user?.handle || '').replace(/^@/, ''),
    bio: user?.bio || '',
    skillLevel: (user?.skillLevel || 'beginner') as SkillLevel,
    dailyMinutes: user?.dailyMinutes || 60,
    targetDate: user?.targetDate || '',
    private: Boolean(user?.private),
  });

  const loadDiscoverSaved = async () => {
    const items: SavedItem[] = [];
    let cursor: string | null = null;
    let capped = false;
    try {
      while (items.length < 500) {
        const page = (await apiGet(cursor ? `/api/discover/saved?limit=100&cursor=${encodeURIComponent(cursor)}` : '/api/discover/saved?limit=100')) as { items: SavedItem[]; nextCursor: string | null };
        items.push(...(page.items || []));
        cursor = page.nextCursor || null;
        if (!cursor) break;
        if (items.length >= 500) capped = true;
      }
      setDiscoverSaved(items.slice(0, 500));
      setSavedCapped(capped || items.length >= 500);
      setSavedLoadFailed(false);
    } catch {
      setSavedLoadFailed(true);
    }
  };

  useEffect(() => {
    let alive = true;
    apiGet('/api/achievements').then((data) => { if (alive) setAchievements(data.achievements || []); }).catch(() => {});
    apiGet(`/api/resources?goal=${encodeURIComponent(goal)}`).then((data) => { if (alive) setResources(data.resources || []); }).catch(() => {});
    void loadDiscoverSaved();
    if (user?.id) {
      void (async () => {
        const outcome = await migrateLegacySaves(user.id);
        if (!alive) return;
        if (outcome.kind === 'migrated' && outcome.migrated > 0) {
          toast({ text: `Imported ${outcome.migrated} saved ${outcome.migrated === 1 ? 'read' : 'reads'} from this device.` });
          await loadDiscoverSaved();
        }
      })();
    }
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goal, user?.id]);

  const savePhoto = async (photo: string | undefined) => {
    if (!user) return;
    haptic('select');
    const optimistic = { ...user, avatar: { ...user.avatar, photo, base: photo ? 'photo' : user.avatar.base } };
    setUser(optimistic);
    try {
      setUser(await apiPatch('/api/me', { avatar: optimistic.avatar }));
      toast({ text: photo ? 'Photo saved' : 'Photo removed' });
    } catch {
      toast({ text: 'That photo did not save — try a smaller image.', tone: 'error' });
    }
  };

  const saveFace = async (id: string | null) => {
    if (!user) return;
    haptic('select');
    const avatar = id
      ? { ...user.avatar, base: id === 'mono' ? 'mono' : `face:${id}`, color: '#D9A62E', photo: undefined }
      : { ...user.avatar, base: 'egg', photo: undefined };
    setUser({ ...user, avatar });
    try {
      setUser(await apiPatch('/api/me', { avatar: { ...avatar, photo: null } }));
      toast({ text: id ? `Face set — hello, ${faceById(id)?.label}` : 'Back to the egg' });
    } catch {
      toast({ text: 'That face did not save — try again.', tone: 'error' });
    }
    setFaceOpen(false);
  };

  const savePixBase = async (base: string) => {
    if (!user) return;
    haptic('select');
    const avatar = { ...user.avatar, base, photo: undefined };
    setUser({ ...user, avatar });
    try {
      setUser(await apiPatch('/api/me', { avatar: { ...avatar, photo: null } }));
      toast({ text: 'Profile picture saved' });
    } catch {
      toast({ text: 'That picture did not save — try again.', tone: 'error' });
    }
    setFaceOpen(false);
  };

  const openCover = () => {
    setCoverDraft(parseProfileCover(user?.profileCover));
    setCoverOpen(true);
  };

  const uploadCover = async (file: File | undefined) => {
    if (!file) return;
    setCoverBusy(true);
    try {
      setCoverDraft({ kind: 'photo', photo: await readCoverPhoto(file) });
    } catch (err) {
      toast({ text: err instanceof Error ? err.message : 'That photo could not be read.', tone: 'error' });
    } finally {
      setCoverBusy(false);
    }
  };

  const saveCover = async () => {
    if (!user) return;
    haptic('select');
    const serialized = serializeProfileCover(coverDraft);
    setUser({ ...user, profileCover: serialized });
    setCoverOpen(false);
    try {
      setUser(await apiPatch('/api/me', { profileCover: serialized }));
      toast({ text: coverDraft.kind === 'photo' ? 'Cover photo set' : 'Cover updated' });
    } catch {
      toast({ text: 'That cover did not save — try again.', tone: 'error' });
    }
  };

  const saveSettings = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || busy) return;
    setBusy(true);
    setError('');
    try {
      const updated = await apiPatch('/api/me', {
        name: form.name.trim() || user.name,
        handle: form.handle.trim().replace(/^@/, ''),
        bio: form.bio.trim(),
        skillLevel: form.skillLevel,
        dailyMinutes: form.dailyMinutes,
        targetDate: form.targetDate || null,
        private: form.private,
      });
      setUser(updated);
      haptic('success');
      toast({ text: 'Settings saved.', icon: <Check size={16} /> });
      setEditOpen(false);
    } catch (e) {
      setError((e as Error).message || 'Those settings could not be saved.');
    } finally {
      setBusy(false);
    }
  };

  const unsave = (id: string) => {
    setSaved((prev) => {
      const next = prev.filter((item) => item !== id);
      try { localStorage.setItem(READLIST_KEY, JSON.stringify(next)); } catch { /* private mode */ }
      return next;
    });
  };

  const unsaveApi = async (item: SavedItem) => {
    if (busyRef.current.has(item.candidateId)) return;
    busyRef.current.add(item.candidateId);
    const index = discoverSaved?.findIndex((row) => row.candidateId === item.candidateId) ?? -1;
    setDiscoverSaved((prev) => (prev ? prev.filter((row) => row.candidateId !== item.candidateId) : prev));
    try {
      await apiDelete(`/api/discover/items/${encodeURIComponent(item.candidateId)}/save`);
    } catch {
      setDiscoverSaved((prev) => {
        if (!prev || prev.some((row) => row.candidateId === item.candidateId)) return prev;
        const next = [...prev];
        next.splice(Math.max(0, Math.min(index < 0 ? next.length : index, next.length)), 0, item);
        return next;
      });
      toast({ text: 'That item could not be removed — try again.', tone: 'error' });
    } finally {
      busyRef.current.delete(item.candidateId);
    }
  };

  const addLegacyToAccount = async (id: string) => {
    if (legacyAdding) return;
    setLegacyAdding(id);
    try {
      await apiPost('/api/discover/migrate-saved', { ids: [id] });
      removeLegacySaveId(id);
      setSaved((prev) => prev.filter((v) => v !== id));
      await loadDiscoverSaved();
      toast({ text: 'Added to your account saved reads.' });
    } catch (e) {
      toast({ text: (e as Error)?.message || 'That read could not be added to your account — try again.', tone: 'error' });
    } finally {
      setLegacyAdding(null);
    }
  };

  const shareCard = async () => {
    if (!user || sharingCard) return;
    setSharingCard(true);
    try {
      const stats = [
        { label: 'Chapters lit', value: String(dashboard?.completedTopics ?? 0) },
        { label: 'Attempts', value: String(dashboard?.totalAttempts ?? 0) },
        { label: 'Accuracy', value: `${dashboard?.accuracy ?? 0}%` },
        { label: 'Total XP', value: String(dashboard?.xp ?? 0) },
      ];
      const outcome = await shareProfileCard({
        name: user.name,
        handle: user.handle || 'learner',
        titleLabel: null,
        titleId: null,
        titleSilhouette: null,
        frameId: undefined,
        coverId: undefined,
        streak: dashboard?.streak.current ?? 0,
        sparks: undefined,
        stats,
        avatarUrl: user.avatar.photo || null,
        theme: document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light',
      });
      if (outcome === 'downloaded') toast({ text: 'Share card downloaded.', icon: <Share2 size={15} /> });
      if (outcome === 'failed') toast({ text: 'The card could not be rendered here.', tone: 'error' });
    } finally {
      setSharingCard(false);
    }
  };

  const week = dashboard?.week || [];
  const maxWeek = Math.max(1, ...week.map((day) => day.xp));
  const today = new Date().toISOString().slice(0, 10);
  const unlocked = useMemo(() => achievements.filter((item) => item.unlocked), [achievements]);
  const savedResources = useMemo(() => resources.filter((resource) => saved.includes(resource.id)), [resources, saved]);
  const legacyOnly = useMemo(() => {
    if (!discoverSaved) return savedResources;
    const serverIds = new Set<string>();
    for (const item of discoverSaved) {
      serverIds.add(item.candidateId);
      if (item.candidate?.providerItemId) serverIds.add(item.candidate.providerItemId);
    }
    return savedResources.filter((resource) => !serverIds.has(resource.id));
  }, [discoverSaved, savedResources]);
  const savedCount = discoverSaved ? discoverSaved.length + legacyOnly.length : savedResources.length;
  const joined = user?.createdAt ? new Date(user.createdAt).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) : '';
  const universe = universeById(goal);

  const currentFaceId = user?.avatar.base?.startsWith('face:') ? user.avatar.base.slice(5) : undefined;
  const draftFace = faceById(faceDraft) ?? FACES[0];
  const nowAction = dashboard?.nextActions?.[0];
  const faceNavBtn: React.CSSProperties = { width: 34, height: 34, borderRadius: 10, border: '1px solid var(--line-2)', background: 'var(--surface)', display: 'grid', placeItems: 'center', color: 'var(--ink)' };

  if (!user) return null;

  const proof = [
    { label: 'Chapters lit', value: dashboard?.completedTopics ?? 0, action: () => navigate('progress') },
    { label: 'Attempts', value: dashboard?.totalAttempts ?? 0, action: () => navigate('progress') },
    { label: 'Accuracy', value: `${dashboard?.accuracy ?? 0}%`, action: () => navigate('progress') },
    { label: 'Total XP', value: dashboard?.xp ?? 0, action: () => navigate('progress') },
  ];

  const openFace = () => {
    setFaceDraft(currentFaceId && faceById(currentFaceId) ? currentFaceId : 'rook');
    setFaceTab('faces');
    setFaceOpen(true);
  };
  const levelLabel = LEVELS.find((level) => level.id === user.skillLevel)?.label || 'Learner';
  const characterSub = currentFaceId && faceById(currentFaceId)
    ? `Face · ${faceById(currentFaceId)?.label}`
    : user.avatar.photo ? 'Photo' : user.avatar.base?.startsWith('trans:') ? 'Transhuman' : 'Pixel avatar';

  return (
    <>
      <div className="pf-hero animate-rise">
        <div className="pf-hero-cover">
          <ProfileCoverArt value={parseProfileCover(user.profileCover)} name={user.name} />
          <span className="pf-since">SINCE {joined ? joined.toUpperCase() : '2026'}</span>
          <div className="pf-cover-actions">
            <button type="button" className="pf-cover-pill" onClick={() => void shareCard()} disabled={sharingCard}>
              <Share2 size={12} aria-hidden /> {sharingCard ? 'Rendering…' : 'Share card'}
            </button>
          </div>
        </div>
        <div className="pf-hero-avatar-row">
          <button type="button" className="pf-avatar pf-avatar-btn" style={{ width: 92, height: 92 }} onClick={openFace} aria-label="Change profile picture">
            <UserAvatar avatar={user.avatar} name={user.name} size={92} className="profile-avatar" />
          </button>
          <span className="pf-sticker pf-sticker-a" aria-hidden><Pixel name="emoji-party" size={36} /></span>
          <span className="pf-sticker pf-sticker-b" aria-hidden><Pixel name="trophy" size={34} /></span>
          <span className="pf-sticker pf-sticker-c" aria-hidden><Pixel name="flame" size={30} /></span>
        </div>
        <div className="pf-hero-identity">
          <div className="pf-name-row">
            <h1 className="pf-name">{user.name}</h1>
          </div>
          <p className="pf-handle">@{user.handle || 'learner'} · {levelLabel}</p>
          <p className="pf-bio">{user.bio || `Learning ${universe.title}${joined ? ` · since ${joined}` : ''}`}</p>
          <div className="pf-chips">
            <button type="button" className="pf-chip pf-chip-spark" onClick={() => navigate('progress')} aria-label={`${dashboard?.xp ?? 0} XP. Open progress.`}>
              <Pixel name="bolt" size={15} /> {dashboard?.xp ?? 0} XP
            </button>
            <button type="button" className="pf-chip" onClick={() => navigate('progress')} aria-label={`${dashboard?.streak.current ?? 0} day streak. Open progress.`}>
              <Pixel name="flame" size={17} />
              {dashboard?.streak.current ?? 0}-day streak
            </button>
          </div>
          <PeelSticker emoji="emoji-joy" label="Proof of work" sub="drag · peel" tone="#8ec9ff" className="pf-peel" />
        </div>
      </div>

      <div className="proof-strip animate-rise" style={{ marginTop: 16 }} role="group" aria-label="Proof of work">
        {proof.map((cell) => (
          <button key={cell.label} type="button" className="proof-cell" onClick={cell.action} aria-label={`${cell.label}: ${cell.value}. Open progress.`}>
            <b>{cell.value}</b>
            <small>{cell.label}</small>
          </button>
        ))}
      </div>

      <Card className="profile-level-row animate-rise">
        <Ring value={dashboard?.level.progress ?? 0} size={64} stroke={7} tone="lime" label={`Level ${dashboard?.level.level ?? 1}`}>
          <b>{dashboard?.level.level ?? 1}</b>
        </Ring>
        <div className="grow">
          <b>Level {dashboard?.level.level ?? 1}</b>
          <small className="muted" style={{ display: 'block' }}>{dashboard ? `${dashboard.level.needed - dashboard.level.into} XP to level ${dashboard.level.level + 1}` : 'XP grows with every attempt'} · {dashboard?.completedTopics ?? 0} of {dashboard?.totalTopics ?? 0} chapters lit</small>
          <Bar value={(dashboard?.completedTopics || 0) / Math.max(1, dashboard?.totalTopics || 1)} label="Syllabus progress" />
        </div>
      </Card>

      {nowAction && (
        <button type="button" className="prof6-tile2 ink prof-now animate-rise" onClick={() => navigate(nowAction.page, nowAction.topicId)}>
          <span className="lbl">Now studying</span>
          <span className="prof6-tile-title">{nowAction.title}</span>
          <span className="prof6-tile-sub">{nowAction.detail}</span>
        </button>
      )}

      <nav className="prof-nav card animate-rise" aria-label="Profile and library">
        <button type="button" className="prof-nav-row" onClick={() => setEditOpen(true)}>
          <span className="prof-nav-icon" aria-hidden><UserIcon size={17} /></span>
          <span className="prof-nav-copy"><b>Edit profile</b><small>@{user.handle || 'learner'} · {levelLabel} · {form.dailyMinutes} min a day</small></span>
          <ChevronRight size={16} className="prof-nav-chev" aria-hidden />
        </button>
        <button type="button" className="prof-nav-row" onClick={openFace}>
          <span className="prof-nav-icon" aria-hidden><Sparkles size={17} /></span>
          <span className="prof-nav-copy"><b>Profile picture</b><small>{characterSub}</small></span>
          <ChevronRight size={16} className="prof-nav-chev" aria-hidden />
        </button>
        <button type="button" className="prof-nav-row" onClick={() => setSavedOpen(true)}>
          <span className="prof-nav-icon" aria-hidden><BookOpen size={17} /></span>
          <span className="prof-nav-copy"><b>Saved reads</b><small>{savedCount} saved</small></span>
          <ChevronRight size={16} className="prof-nav-chev" aria-hidden />
        </button>
        <button type="button" className="prof-nav-row" onClick={() => navigate('progress')}>
          <span className="prof-nav-icon" aria-hidden><Trophy size={17} /></span>
          <span className="prof-nav-copy"><b>Progress</b><small>{dashboard?.streak.current ?? 0}-day streak · {dashboard?.accuracy ?? 0}% accuracy</small></span>
          <ChevronRight size={16} className="prof-nav-chev" aria-hidden />
        </button>
        <button type="button" className="prof-nav-row" onClick={() => navigate('mistakes')}>
          <span className="prof-nav-icon" aria-hidden><Wrench size={17} /></span>
          <span className="prof-nav-copy"><b>Mistakes to repair</b><small>{dashboard?.mistakes ? `${dashboard.mistakes} misses to repair` : 'Nothing waiting'}</small></span>
          <ChevronRight size={16} className="prof-nav-chev" aria-hidden />
        </button>
        <button type="button" className="prof-nav-row" onClick={() => navigate('plan')}>
          <span className="prof-nav-icon" aria-hidden><ListChecks size={17} /></span>
          <span className="prof-nav-copy"><b>Today&rsquo;s plan</b><small>Today, block by block</small></span>
          <ChevronRight size={16} className="prof-nav-chev" aria-hidden />
        </button>
        <button type="button" className="prof-nav-row" onClick={() => navigate('missions')}>
          <span className="prof-nav-icon" aria-hidden><Target size={17} /></span>
          <span className="prof-nav-copy"><b>Missions</b><small>Quests planned from your goals</small></span>
          <ChevronRight size={16} className="prof-nav-chev" aria-hidden />
        </button>
      </nav>

      <Card className="profile-week animate-rise" style={{ marginTop: 16 }}>
        <div className="section-head">
          <div>
            <p className="eyebrow">This week</p>
            <h3>{week.reduce((sum, day) => sum + day.xp, 0)} XP</h3>
          </div>
          <span className="pill pill-lime">{week.reduce((sum, day) => sum + day.attempts, 0)} attempts</span>
        </div>
        <div className="tide-range" role="group" aria-label={`XP over the last 7 days: ${week.map((day) => `${day.date} ${day.xp}`).join(', ')}`}>
          {week.map((day) => (
            <button key={day.date} type="button" className={cx(day.date === today && 'today')} onClick={() => navigate('progress')} aria-label={`${day.date}: ${day.xp} XP. Open progress.`}>
              <span className={cx('tr-bar', day.xp === 0 && 'zero')} style={{ height: `${day.xp ? Math.max(10, Math.round((day.xp / maxWeek) * 44)) : 4}px` }} aria-hidden="true" />
              <small>{shortWeekday(day.date)}</small>
            </button>
          ))}
        </div>
      </Card>

      <Card className="profile-achievements animate-rise" style={{ marginTop: 16 }}>
        <div className="section-head">
          <div>
            <p className="eyebrow">Achievements</p>
            <h3>Medals</h3>
          </div>
          <button type="button" className="link" onClick={() => navigate('progress')}>See all</button>
        </div>
          <div className="profile-badges">
            {unlocked.slice(0, 4).map((item) => (
              <div key={item.id} className="badge unlocked">
                <span className="badge-icon"><Star size={18} /></span>
                <b>{item.title}</b>
                <small>{item.desc}</small>
              </div>
            ))}
            {unlocked.length === 0 && <p className="muted">Chart a place or land a few attempts — the first medal is close.</p>}
          </div>
      </Card>

      <Sheet open={editOpen} onClose={() => setEditOpen(false)} title="Edit profile" eyebrow="Profile">
        <form onSubmit={saveSettings}>
          <div className="settings-grid">
            <Field label="Name">
              <input className="input" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} maxLength={80} autoComplete="name" />
            </Field>
            <Field label="Handle" hint="3–24 letters, numbers or underscores.">
              <input className="input" value={form.handle} onChange={(event) => setForm({ ...form, handle: event.target.value })} maxLength={24} autoComplete="username" />
            </Field>
            <Field label="Bio" className="settings-wide">
              <textarea className="textarea" value={form.bio} onChange={(event) => setForm({ ...form, bio: event.target.value })} maxLength={160} rows={3} />
            </Field>
            <div className="field settings-wide">
              <span className="field-label">Level</span>
              <Segmented label="Skill level" value={form.skillLevel} onChange={(id) => setForm({ ...form, skillLevel: id as SkillLevel })} items={LEVELS} />
            </div>
            <Field label={`Daily budget · ${form.dailyMinutes} min`} hint="The plan is built to fit this.">
              <input className="range" type="range" min={15} max={240} step={5} value={form.dailyMinutes} onChange={(event) => setForm({ ...form, dailyMinutes: Number(event.target.value) })} />
            </Field>
            <Field label="Target date" hint="Optional — the plan paces itself to it.">
              <input className="input" type="date" value={form.targetDate} onChange={(event) => setForm({ ...form, targetDate: event.target.value })} />
            </Field>
            <div className="settings-switch settings-wide">
              <div>
                <b>Private profile</b>
                <small className="muted">Hide your handle and stats from other learners.</small>
              </div>
              <Switch checked={form.private} onChange={(next) => setForm({ ...form, private: next })} label="Private profile" />
            </div>
          </div>
          {error && <p className="composer-notice" role="alert">{error}</p>}
          <div className="settings-actions">
            <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</Button>
            <span className="grow" />
            <Button type="button" variant="ghost" icon={<LogOut size={16} />} onClick={() => void signOut()}>Sign out</Button>
          </div>
        </form>
      </Sheet>

      <Sheet open={savedOpen} onClose={() => setSavedOpen(false)} title="Saved reads" eyebrow="Library">
        {savedLoadFailed && !discoverSaved && (
          <p className="composer-notice" role="alert">Showing on-device saves (account unavailable). <button type="button" className="link" onClick={() => void loadDiscoverSaved()}>Retry</button></p>
        )}
        {discoverSaved && discoverSaved.length === 0 && legacyOnly.length === 0 ? (
          <Empty
            icon={<BookOpen size={26} />}
            title="No saved reads yet"
            text="Save a card in Reads and it waits here, collected like a shell on your account."
            action={<Button variant="secondary" onClick={() => navigate('discover')}>Open Reads</Button>}
          />
        ) : discoverSaved ? (
          <>
            <div className="saved-list">
              {discoverSaved.map((item) => (
                <div className="link-row" key={item.id}>
                  <span className="link-icon"><BookOpen size={18} /></span>
                  <span className="link-copy">
                    {item.candidate ? (
                      <>
                        <b>{item.candidate.title}</b>
                        <small>{item.candidate.publisher}</small>
                      </>
                    ) : (
                      <>
                        <b>Saved item unavailable</b>
                        <small>This source is no longer in the catalog.</small>
                      </>
                    )}
                  </span>
                  {item.candidate && (
                    <a className="link" href={safeExternalHref(item.candidate.canonicalUrl)} target="_blank" rel="noopener noreferrer">Open <ExternalLink size={13} /></a>
                  )}
                  <button type="button" className="link" onClick={() => void unsaveApi(item)}>Remove</button>
                </div>
              ))}
            </div>
            {savedCapped && <p className="muted discover-note">Showing 500+ saved reads. Open Reads Saved to page through the rest.</p>}
            {legacyOnly.length > 0 && (
              <div className="legacy-saves">
                <h3>Older saves on this device</h3>
                <p className="muted discover-note">These reads live only in this browser until you add them to your account. Removing one here only affects this device.</p>
                <div className="saved-list">
                  {legacyOnly.map((resource) => (
                    <div className="link-row" key={resource.id}>
                      <span className="link-icon"><BookOpen size={18} /></span>
                      <span className="link-copy">
                        <b>{resource.title}</b>
                        <small>{resource.publisher} · On this device only</small>
                      </span>
                      <button type="button" className="link" disabled={legacyAdding === resource.id} onClick={() => void addLegacyToAccount(resource.id)}>
                        {legacyAdding === resource.id ? 'Adding…' : 'Add to account'}
                      </button>
                      <button type="button" className="link" aria-label={`Remove ${resource.title} from this device only`} onClick={() => unsave(resource.id)}>Remove from this device</button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : savedResources.length === 0 ? (
          <Empty
            icon={<BookOpen size={26} />}
            title="No saved reads yet"
            text="Save a card in Reads and it waits here, on your account."
            action={<Button variant="secondary" onClick={() => navigate('discover')}>Open Reads</Button>}
          />
        ) : (
          <div className="saved-list">
            {savedResources.map((resource) => (
              <div className="link-row" key={resource.id}>
                <span className="link-icon"><BookOpen size={18} /></span>
                <span className="link-copy">
                  <b>{resource.title}</b>
                  <small>{resource.publisher}</small>
                </span>
                <a className="link" href={safeExternalHref(resource.url)} target="_blank" rel="noreferrer noopener">Open <ExternalLink size={13} /></a>
                <button type="button" className="link" onClick={() => unsave(resource.id)}>Remove</button>
              </div>
            ))}
          </div>
        )}
      </Sheet>

      <Sheet open={faceOpen} onClose={() => setFaceOpen(false)} title="Pick a profile picture." eyebrow="Pixel pfp">
        <div style={{ display: 'grid', gap: 4 }}>
          <p className="pix-pick-rowlabel">Pixel avatars</p>
          <div className="pix-pick-grid" role="radiogroup" aria-label="Pixel avatars">
            {Object.keys(PIXEL_ART).filter((k) => k.startsWith('avatar-')).map((name) => (
              <button key={name} type="button" role="radio" aria-checked={user.avatar.base === `pix:${name}`} aria-label={name} className={cx('pix-pick', user.avatar.base === `pix:${name}` && 'active')} onClick={() => void savePixBase(`pix:${name}`)}>
                <span className="pix-pick-face"><Pixel name={name} size={46} /></span>
              </button>
            ))}
          </div>
          <p className="pix-pick-rowlabel">Cool icons</p>
          <div className="pix-pick-grid" role="radiogroup" aria-label="Cool icon avatars">
            {['flame', 'crown', 'trophy', 'star', 'heart', 'bolt', 'shield-check'].map((name) => (
              <button key={name} type="button" role="radio" aria-checked={user.avatar.base === `pix:${name}`} aria-label={name} className={cx('pix-pick', user.avatar.base === `pix:${name}` && 'active')} onClick={() => void savePixBase(`pix:${name}`)}>
                <span className="pix-pick-face"><Pixel name={name} size={40} /></span><span className="lbl">{name}</span>
              </button>
            ))}
          </div>
          <p className="pix-pick-rowlabel">Faces</p>
          <div className="pix-pick-grid" role="radiogroup" aria-label="Faces">
            {FACES.map((f) => (
              <button key={f.id} type="button" role="radio" aria-checked={user.avatar.base === `face:${f.id}`} aria-label={`${f.label} — ${f.blurb}`} className={cx('pix-pick', user.avatar.base === `face:${f.id}` && 'active')} onClick={() => void saveFace(f.id)}>
                <span className="pix-pick-face" style={{ overflow: 'hidden' }}><FaceArt id={f.id} crop style={{ width: 52, height: 52 }} /></span>
                <span className="lbl">{f.label}</span>
              </button>
            ))}
          </div>
          <p className="pix-pick-rowlabel">Transhumans</p>
          <div className="pix-pick-grid" role="radiogroup" aria-label="Transhuman characters">
            {TRANSHUMANS.map((tr) => (
              <button key={tr.id} type="button" role="radio" aria-checked={user.avatar.base === `trans:${tr.id}`} aria-label={tr.label} className={cx('pix-pick', user.avatar.base === `trans:${tr.id}` && 'active')} onClick={() => void savePixBase(`trans:${tr.id}`)}>
                <TranshumanAvatar id={tr.id} size={52} /><span className="lbl">{tr.label}</span>
              </button>
            ))}
          </div>
          <p className="pix-pick-rowlabel">Your photo</p>
          <PhotoPicker value={user.avatar.photo} name={user.name} onChange={(photo) => void savePhoto(photo)} onError={(message) => toast({ text: message, tone: 'error' })} />
        </div>
      </Sheet>
    </>
  );
}
