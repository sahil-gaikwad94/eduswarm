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
  const cosmetics = useCosmetics(Boolean(user && user.id !== 'guest'), user?.id);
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

  const openAtelier = (tab: AtelierTab = 'avatar') => {
    setAtelierTab(tab);
    setAtelierOpen(true);
  };

  const openStatEditor = () => {
    setStatDraft(cosmetics?.statGrid?.length ? [...cosmetics.statGrid] : ['chapters_lit', 'attempts', 'accuracy', 'total_xp']);
    setStatOpen(true);
  };

  const saveStatGrid = async () => {
    if (statDraft.length !== 4) return;
    try {
      await customizeCosmetics({ statGrid: statDraft });
      setStatOpen(false);
      toast({ text: 'Stat grid updated.', icon: <Check size={15} /> });
    } catch (e) {
      toast({ text: (e as Error)?.message || 'That grid did not save.', tone: 'error' });
    }
  };

  const pickStat = (slot: number, id: string) => {
    setStatDraft((prev) => {
      const next = [...prev];
      const existing = next.indexOf(id);
      if (existing >= 0 && existing !== slot) next[existing] = prev[slot];
      next[slot] = id;
      return next;
    });
  };

  const saveVibe = async (text: string) => {
    try {
      await customizeCosmetics({ equipped: { vibeText: text } });
    } catch (e) {
      toast({ text: (e as Error)?.message || 'That vibe did not save.', tone: 'error' });
    }
  };

  const equipStamp = async (id: string | null) => {
    try {
      await customizeCosmetics({ equipped: { cornerStamp: id } });
    } catch (e) {
      toast({ text: (e as Error)?.message || 'That stamp did not save.', tone: 'error' });
    }
  };

  useEffect(() => {
    if (!cornerOpen) return undefined;
    let alive = true;
    apiGet('/api/atelier/catalog')
      .then((data) => { if (alive) setCornerStamps((data.items || []).filter((item: CatalogItem) => item.kind === 'stamp')); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [cornerOpen]);

  const shareCard = async () => {
    if (!user || sharingCard) return;
    setSharingCard(true);
    try {
      const stats = cosmetics
        ? cosmetics.statGrid.map((id) => ({ label: metricLabel(id), value: formatStat(id, statValue(cosmetics.stats, id)) }))
        : [
          { label: 'Chapters lit', value: String(dashboard?.completedTopics ?? 0) },
          { label: 'Attempts', value: String(dashboard?.totalAttempts ?? 0) },
          { label: 'Accuracy', value: `${dashboard?.accuracy ?? 0}%` },
          { label: 'Total XP', value: String(dashboard?.xp ?? 0) },
        ];
      const outcome = await shareProfileCard({
        name: user.name,
        handle: user.handle || 'learner',
        titleLabel: cosmetics?.equipped.titlePlaque
          ? TITLE_META[cosmetics.equipped.titlePlaque]?.label || cosmetics.equipped.titlePlaque
          : null,
        titleId: cosmetics?.equipped.titlePlaque || null,
        titleSilhouette: cosmetics?.equipped.titlePlaque
          ? TITLE_META[cosmetics.equipped.titlePlaque]?.silhouette || null
          : null,
        frameId: cosmetics?.equipped.pfpFrame,
        coverId: cosmetics?.equipped.cover,
        streak: dashboard?.streak.current ?? cosmetics?.streak.count ?? 0,
        sparks: cosmetics?.sparks,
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
    : user.avatar.photo ? 'Photo' : 'Initials';

  return (
    <>
      <div className="pf-hero animate-rise">
        <div className="pf-hero-cover">
          {cosmetics
            ? <LivingCover id={cosmetics.equipped.cover} frameId={cosmetics.equipped.coverFrame} name={user.name} handle={user.handle} stats={cosmetics.stats} />
            : <ProfileCoverArt value={parseProfileCover(user.profileCover)} name={user.name} />}
          <span className="pf-since">SINCE {joined ? joined.toUpperCase() : '2026'}</span>
          <div className="pf-cover-actions">
            <button type="button" className="pf-cover-pill" onClick={() => void shareCard()} disabled={sharingCard}>
              <Share2 size={12} aria-hidden /> {sharingCard ? 'Rendering…' : 'Share card'}
            </button>
            <button type="button" className="pf-cover-pill icon" onClick={() => openAtelier('cover')} aria-label="Customize cover">
              <Palette size={14} aria-hidden />
            </button>
          </div>
        </div>
        <div className="pf-hero-avatar-row">
          {cosmetics ? (
            <FramedAvatar
              size={92}
              frameId={cosmetics.equipped.pfpFrame}
              streakTotem={cosmetics.streakTotem}
              streakDays={cosmetics.streak.count}
              peakStreak={cosmetics.streak.peakStreak}
              streakFrozen={cosmetics.streak.frozen}
              cornerStampId={cosmetics.equipped.cornerStamp}
              vibeText={cosmetics.equipped.vibeText}
              interactiveCorner
              onCornerClick={() => { haptic('light'); setCornerOpen(true); }}
              onAvatarClick={() => openAtelier('avatar')}
              label={user.name}
              src={user.avatar.photo || null}
              fallback={currentFaceId
                ? <FaceArt id={currentFaceId} crop style={{ width: '100%', height: '100%' }} />
                : <span className="pf-mono">{monogram(user.name)}</span>}
            />
          ) : (
            <button type="button" className="pf-avatar pf-avatar-btn" style={{ width: 92, height: 92 }} onClick={openFace} aria-label="Change character and photo">
              <UserAvatar avatar={user.avatar} name={user.name} size={92} className="profile-avatar" />
            </button>
          )}
          <span className="pf-sticker pf-sticker-a" aria-hidden><Pixel name="emoji-party" size={36} /></span>
          <span className="pf-sticker pf-sticker-b" aria-hidden><Pixel name="trophy" size={34} /></span>
          <span className="pf-sticker pf-sticker-c" aria-hidden><Pixel name="flame" size={30} /></span>
        </div>
        <div className="pf-hero-identity">
          <div className="pf-name-row">
            <h1 className="pf-name">{user.name}</h1>
            {cosmetics && <TitlePlaque titleId={cosmetics.equipped.titlePlaque} onAdd={() => openAtelier('titles')} />}
          </div>
          <p className="pf-handle">@{user.handle || 'learner'} · {levelLabel}</p>
          <p className="pf-bio">{user.bio || `Learning ${universe.title}${joined ? ` · since ${joined}` : ''}`}</p>
          <div className="pf-chips">
            <button type="button" className="pf-chip pf-chip-spark" onClick={() => openAtelier('drops')}>
              <Pixel name="bolt" size={15} /> {cosmetics ? cosmetics.sparks : dashboard?.xp ?? 0} {cosmetics ? 'Sparks' : 'XP'}
            </button>
            <button type="button" className="pf-chip" onClick={() => navigate('progress')} aria-label={`${cosmetics?.streak.count ?? dashboard?.streak.current ?? 0} day streak. Open progress.`}>
              <StreakTotemIcon totem={cosmetics?.streakTotem} days={cosmetics?.streak.count ?? dashboard?.streak.current ?? 0} frozen={cosmetics?.streak.frozen} size={18} />
              {cosmetics?.streak.count ?? dashboard?.streak.current ?? 0}-day streak
            </button>
            {cosmetics && cosmetics.medals.filter((medal) => cosmetics.pinnedMedals.includes(medal.id)).map((medal) => (
              <button key={medal.id} type="button" className="pf-chip pf-chip-medal" onClick={() => openAtelier('medals')} aria-label={`Pinned medal: ${medal.name}, ${medal.tierName || 'unearned'}`} title={`${medal.name} · ${medal.tierName || 'Unearned'}`}>
                <EvolvingMedal medal={medal} size={30} />
              </button>
            ))}
          </div>
          <PeelSticker emoji="emoji-joy" label="Proof of work" sub="drag me · tap to peel" tone="#8ec9ff" className="pf-peel" />
        </div>
      </div>

      {cosmetics ? (
        <section className="pf-stat-section animate-rise" aria-label="Proof of work">
          <div className="pf-stat-head">
            <p className="pf-atelier-label">Proof of work</p>
            <button type="button" className="pf-stat-customize" onClick={openStatEditor}>Customize <ChevronRight size={12} aria-hidden /></button>
          </div>
          <div className="pf-stat-grid">
            {cosmetics.statGrid.map((id) => (
              <button key={id} type="button" className="pf-stat-cell" onClick={openStatEditor} aria-label={`${metricLabel(id)}: ${statValue(cosmetics.stats, id)}. Customize stats.`}>
                <b>{formatStat(id, statValue(cosmetics.stats, id))}</b>
                <small>{metricLabel(id)}</small>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <div className="proof-strip animate-rise" style={{ marginTop: 16 }} role="group" aria-label="Proof of work">
          {proof.map((cell) => (
            <button key={cell.label} type="button" className="proof-cell" onClick={cell.action} aria-label={`${cell.label}: ${cell.value}. Open progress.`}>
              <b>{cell.value}</b>
              <small>{cell.label}</small>
            </button>
          ))}
        </div>
      )}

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
          <span className="prof-nav-copy"><b>Character &amp; photo</b><small>{characterSub}</small></span>
          <ChevronRight size={16} className="prof-nav-chev" aria-hidden />
        </button>
        <button type="button" className="prof-nav-row" onClick={() => openAtelier('avatar')}>
          <span className="prof-nav-icon" aria-hidden><Palette size={17} /></span>
          <span className="prof-nav-copy"><b>Atelier</b><small>Frames · titles · covers · medals · drops</small></span>
          <ChevronRight size={16} className="prof-nav-chev" aria-hidden />
        </button>
        <button type="button" className="prof-nav-row" onClick={openCover}>
          <span className="prof-nav-icon" aria-hidden><ImagePlus size={17} /></span>
          <span className="prof-nav-copy"><b>Photo cover</b><small>{user.profileCover?.startsWith('photo:') ? 'Your photo' : 'Printed edition (classic)'}</small></span>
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
          <button type="button" className="link" onClick={() => (cosmetics ? openAtelier('medals') : navigate('progress'))}>See all</button>
        </div>
        {cosmetics ? (
          <div className="pf-medal-strip">
            {cosmetics.medals.map((medal) => (
              <button key={medal.id} type="button" className="pf-medal-chip" onClick={() => openAtelier('medals')} title={`${medal.name} · ${medal.tierName || 'Unearned'}`}>
                <EvolvingMedal medal={medal} size={46} />
                <small>{medal.name}</small>
              </button>
            ))}
          </div>
        ) : (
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
        )}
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

      <Sheet
        open={faceOpen}
        onClose={() => setFaceOpen(false)}
        title="Pick a face."
        eyebrow="Characters · 12 faces"
        footer={faceTab === 'photo' ? undefined : (
          <>
            <Button onClick={() => void saveFace(faceTab === 'mono' ? 'mono' : faceDraft)}>{faceTab === 'mono' ? 'Use monogram' : `Use ${draftFace.label}`}</Button>
            <Button variant="ghost" onClick={() => void saveFace(null)}>keep the egg</Button>
          </>
        )}
      >
        <div style={{ display: 'grid', gap: 14 }}>
          <div role="tablist" aria-label="Avatar type" style={{ display: 'flex', gap: 18, borderBottom: '1px solid var(--line)' }}>
            {([['faces', 'Faces'], ['mono', 'Monogram'], ['photo', 'Photo']] as const).map(([t, label]) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={faceTab === t}
                onClick={() => setFaceTab(t)}
                style={{ height: 32, background: 'none', border: 0, padding: '0 0 8px', fontSize: 12.5, fontWeight: 600, color: faceTab === t ? 'var(--ink)' : 'var(--ink-3)', boxShadow: faceTab === t ? 'inset 0 -2px 0 var(--ink)' : 'none' }}
              >
                {label}{t === 'faces' && <span className="mono" style={{ fontSize: 9, marginLeft: 5, opacity: 0.55 }}>12</span>}
              </button>
            ))}
          </div>

          {faceTab === 'mono' && (
            <div style={{ textAlign: 'center', padding: '10px 0 4px' }}>
              <span style={{ display: 'grid', placeItems: 'center', width: 132, height: 132, margin: '0 auto', borderRadius: '50%', background: 'var(--surface-3)', color: 'var(--ink)', fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 44, letterSpacing: '-0.03em' }} aria-hidden="true">{monogram(user.name)}</span>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 20, marginTop: 12 }}>Your initials</div>
              <p style={{ fontFamily: 'var(--font-serif)', fontStyle: 'italic', color: 'var(--ink-3)', marginTop: 4 }}>The classic. No face, no egg — just you.</p>
            </div>
          )}

          {faceTab === 'photo' && (
            <PhotoPicker value={user.avatar.photo} name={user.name} onChange={(photo) => void savePhoto(photo)} onError={(message) => toast({ text: message, tone: 'error' })} />
          )}

          {faceTab === 'faces' && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '132px 1fr', gap: 14, alignItems: 'center' }}>
                <div>
                  <div className="mono" style={{ fontSize: 10, color: 'var(--ink-3)', letterSpacing: '.12em' }}>{String(FACES.findIndex((f) => f.id === faceDraft) + 1).padStart(2, '0')} / 12</div>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 32, letterSpacing: '-0.04em', lineHeight: 1, marginTop: 6 }}>{draftFace.label}</div>
                  <p style={{ fontFamily: 'var(--font-serif)', fontStyle: 'italic', color: 'var(--ink-3)', marginTop: 7, fontSize: 13, lineHeight: 1.35 }}><span style={{ display: 'inline-block', width: 6, height: 6, background: 'var(--gold)', marginRight: 5, verticalAlign: 1 }} aria-hidden />{draftFace.blurb}</p>
                  <div style={{ display: 'flex', gap: 6, marginTop: 12 }}>
                    <button type="button" aria-label="Previous face" style={faceNavBtn} onClick={() => setFaceDraft(FACES[(FACES.findIndex((f) => f.id === faceDraft) - 1 + FACES.length) % FACES.length].id)}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg></button>
                    <button type="button" aria-label="Next face" style={faceNavBtn} onClick={() => setFaceDraft(FACES[(FACES.findIndex((f) => f.id === faceDraft) + 1) % FACES.length].id)}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg></button>
                  </div>
                </div>
                <div style={{ background: 'var(--surface-2)', border: '1px solid var(--line)', borderRadius: 20, overflow: 'hidden' }}>
                  <FaceArt id={faceDraft} crop style={{ width: '100%', height: 196, display: 'block' }} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: '2px 2px 10px' }} role="radiogroup" aria-label="Faces">
                {FACES.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    role="radio"
                    aria-checked={faceDraft === f.id}
                    aria-label={f.label}
                    onClick={() => { setFaceDraft(f.id); haptic('select'); }}
                    style={{ flex: '0 0 auto', width: 62, height: 68, borderRadius: 14, padding: 4, background: 'var(--surface)', border: faceDraft === f.id ? '2px solid var(--ink)' : '1px solid var(--line)', opacity: faceDraft === f.id ? 1 : 0.75 }}
                  >
                    <FaceArt id={f.id} crop style={{ width: '100%', height: '100%' }} />
                  </button>
                ))}
              </div>
              <p className="fine-print" style={{ textAlign: 'center' }}>Twelve faces. One is yours — or keep the egg.</p>
            </>
          )}
        </div>
      </Sheet>

      <Sheet
        open={coverOpen}
        onClose={() => setCoverOpen(false)}
        title="Set the cover."
        eyebrow="Profile edition"
        footer={(
          <>
            <Button onClick={() => void saveCover()}>Use this cover</Button>
            <Button variant="ghost" onClick={() => setCoverDraft({ kind: 'art', id: 'ink' })}>Reset</Button>
          </>
        )}
      >
        <div className="pcover-sheet">
          <ProfileCoverPreview value={coverDraft} name={user.name} className="pcover-lead" />
          <div className="pcover-grid" role="radiogroup" aria-label="Cover designs">
            {PROFILE_COVERS.map((item) => {
              const value: ProfileCoverValue = { kind: 'art', id: item.id };
              const selected = coverDraft.kind === 'art' && coverDraft.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={cx('pcover-choice', selected && 'selected')}
                  onClick={() => { setCoverDraft(value); haptic('select'); }}
                >
                  <ProfileCoverPreview value={value} name={user.name} />
                  <span className="pcover-choice-label">{item.label}</span>
                  {selected && <span className="pcover-choice-tick" aria-hidden><Check size={11} /></span>}
                </button>
              );
            })}
            <button
              type="button"
              role="radio"
              aria-checked={coverDraft.kind === 'photo'}
              className={cx('pcover-choice pcover-choice-photo', coverDraft.kind === 'photo' && 'selected')}
              onClick={() => coverInputRef.current?.click()}
              disabled={coverBusy}
            >
              {coverDraft.kind === 'photo'
                ? <ProfileCoverPreview value={coverDraft} name={user.name} />
                : <span className="pcover-upload"><ImagePlus size={20} aria-hidden /><b>{coverBusy ? 'Reading…' : 'Your photo'}</b><small>Wide crop, stored on your account</small></span>}
              <span className="pcover-choice-label">{coverDraft.kind === 'photo' ? 'Replace photo' : 'Upload photo'}</span>
              {coverDraft.kind === 'photo' && <span className="pcover-choice-tick" aria-hidden><Check size={11} /></span>}
            </button>
          </div>
          <input
            ref={coverInputRef}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(event) => { void uploadCover(event.target.files?.[0]); event.target.value = ''; }}
          />
          <p className="fine-print">Eight printed editions, or a photograph of your own. The cover is cropped wide and kept with your profile.</p>
        </div>
      </Sheet>

      <AtelierSheet
        open={atelierOpen}
        onClose={() => setAtelierOpen(false)}
        initialTab={atelierTab}
        payload={cosmetics}
        onChanged={() => undefined}
        onOpenCorner={() => { setAtelierOpen(false); setCornerOpen(true); }}
      />

      {cosmetics && (
        <Sheet open={cornerOpen} onClose={() => setCornerOpen(false)} title="Corner badge" eyebrow="Profile">
          <CornerBadgeEditor
            stampId={cosmetics.equipped.cornerStamp}
            vibeText={cosmetics.equipped.vibeText}
            stamps={cornerStamps}
            onSaveVibe={saveVibe}
            onEquipStamp={equipStamp}
          />
        </Sheet>
      )}

      <Sheet
        open={statOpen}
        onClose={() => setStatOpen(false)}
        title="Arrange your stats."
        eyebrow="Proof of work"
        footer={(
          <>
            <Button onClick={() => void saveStatGrid()}>Save grid</Button>
            <Button variant="ghost" onClick={() => setStatOpen(false)}>Cancel</Button>
          </>
        )}
      >
        <div className="pf-stat-editor">
          <p className="muted">Four slots, no duplicates. Pick the proof you want on your profile and share card.</p>
          {statDraft.map((id, slot) => (
            <label key={slot} className="pf-stat-slot">
              <span className="pf-atelier-label">Slot {slot + 1}</span>
              <select className="input" value={id} onChange={(event) => pickStat(slot, event.target.value)}>
                {STAT_OPTIONS.map((metric) => (
                  <option key={metric.id} value={metric.id} disabled={statDraft.includes(metric.id) && metric.id !== id}>
                    {metric.label}
                  </option>
                ))}
              </select>
              <small>{formatStat(id, statValue(cosmetics?.stats, id))} now</small>
            </label>
          ))}
        </div>
      </Sheet>
    </>
  );
}
