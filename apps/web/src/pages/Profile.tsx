/**
 * Profile — your shoreline (5.0): the shape the tide has left behind.
 * Identity first (avatar, goal line, proof strip), artefacts next
 * (week tides, medals, photo), settings exiled to their tab, and a
 * Collections gate so Progress/Spaces/Missions stay one tap away.
 * Saved-reads logic is unchanged from the pre-5.0 page.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Award, BookOpen, Check, ExternalLink, Flame, FolderOpen, Layers, LogOut, Sparkles, Star, Target, Trophy, User as UserIcon, Wrench } from 'lucide-react';
import { useApp } from '../app/store';
import { apiDelete, apiGet, apiPatch, apiPost } from '../lib/api';
import { migrateLegacySaves, readLegacySaveIds, removeLegacySaveId } from '../lib/discoverMigration';
import { cx, safeExternalHref, shortWeekday } from '../lib/format';
import { haptic } from '../lib/haptics';
import { Bar, Ring, Segmented, Sheet, Tabs } from '../motion/primitives';
import { Button, Card, Empty, Field, Switch, useToast } from '../components/primitives';
import { PhotoPicker, UserAvatar, monogram } from '../components/UserAvatar';
import { FACES, FaceArt, faceById } from '../components/AvatarFaces';
import { universeById } from '../lib/theme';
import type { SkillLevel } from '../app/types';
import type { SavedItem } from '../components/discover/types';

type Resource = { id: string; title: string; publisher: string; url: string; kind: string };
type Achievement = { id: string; title: string; desc: string; current: number; target: number; unlocked: boolean };
type Tab = 'overview' | 'settings' | 'saved';

const LEVELS: Array<{ id: SkillLevel; label: string }> = [
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
];
const READLIST_KEY = 'eduswarm.readingList';

export function Profile() {
  const { user, setUser, dashboard, goal, signOut, navigate } = useApp();
  const { toast } = useToast();
  const [tab, setTab] = useState<Tab>('overview');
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
  const [faceDraft, setFaceDraft] = useState('rook');
  const [faceTab, setFaceTab] = useState<'faces' | 'mono' | 'photo'>('faces');
  const [error, setError] = useState('');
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
      window.requestAnimationFrame(() => {
        document.querySelector<HTMLElement>('#profile-tabs-tab-saved')?.focus({ preventScroll: false });
      });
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
  const masteryList = dashboard?.mastery ?? [];
  const litSubjects = masteryList.filter((m) => m.completed > 0).length;
  const totalSubjects = masteryList.length;
  const nowAction = dashboard?.nextActions?.[0];
  const examDate = dashboard?.memory?.examForecast?.examDate;
  const nextMockLabel = examDate ? new Date(examDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'Not set';
  const faceNavBtn: React.CSSProperties = { width: 34, height: 34, borderRadius: 10, border: '1px solid var(--line-2)', background: 'var(--surface)', display: 'grid', placeItems: 'center', color: 'var(--ink)' };

  if (!user) return null;

  const proof = [
    { label: 'Chapters lit', value: dashboard?.completedTopics ?? 0, action: () => navigate('progress') },
    { label: 'Attempts', value: dashboard?.totalAttempts ?? 0, action: () => navigate('progress') },
    { label: 'Accuracy', value: `${dashboard?.accuracy ?? 0}%`, action: () => navigate('progress') },
    { label: 'Total XP', value: dashboard?.xp ?? 0, action: () => navigate('progress') },
  ];

  return (
    <>
      <div className="prof6 animate-rise">
        <div className="prof6-cover">
          <div className="prof6-dots" aria-hidden="true" />
          <svg className="prof6-egg" viewBox="0 0 200 200" aria-hidden="true"><path d="M100 14C138 16 176 50 179 94C182 140 143 173 100 175C57 177 22 142 21 96C20 50 62 12 100 14Z" fill="#F5F4EE" /><ellipse cx="78" cy="88" rx="8" ry="15" fill="#0A0A09" /><ellipse cx="122" cy="88" rx="8" ry="15" fill="#0A0A09" /></svg>
          <span className="prof6-since">Member since {joined || '2026'}</span>
        </div>
        <div className="prof6-body">
          <div className="prof6-tile">
            <UserAvatar avatar={user.avatar} name={user.name} size={84} className="profile-avatar" />
            <span className="prof6-bubble" aria-hidden="true"><svg viewBox="0 0 200 200" style={{ width: 19, height: 19 }}><path d="M100 14C138 16 176 50 179 94C182 140 143 173 100 175C57 177 22 142 21 96C20 50 62 12 100 14Z" fill="#FBFAF6" /><ellipse cx="78" cy="88" rx="8" ry="15" fill="#0A0A09" /><ellipse cx="122" cy="88" rx="8" ry="15" fill="#0A0A09" /></svg></span>
          </div>
          <h1 className="prof6-name">{user.name}</h1>
          <p className="prof6-bio">{user.bio || `Learning ${universe.title}${joined ? ` · since ${joined}` : ''}`}</p>
          <div className="prof6-chips">
            <span className="prof6-chip"><UserIcon size={13} aria-hidden /> @{user.handle || 'learner'}</span>
            <button type="button" className="prof6-chip" onClick={() => navigate('progress')} aria-label={`${dashboard?.streak.current ?? 0} day streak. Open progress.`}>
              <Flame size={13} aria-hidden /> {dashboard?.streak.current ?? 0}-day streak
            </button>
            <button type="button" className="prof6-chip" onClick={() => navigate('progress')} aria-label={`${unlocked.length} medals unlocked. Open progress.`}>
              <Award size={13} aria-hidden /> {unlocked.length} medals
            </button>
          </div>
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

      <Card className="profile-card sky-logbook animate-rise" style={{ marginTop: 16 }}>
        <div className="profile-identity">
          <div className="grow">
            <h2>{user.name}</h2>
            <p className="muted">@{user.handle || 'learner'}{joined ? ` · joined ${joined}` : ''} · sailing {universe.title}</p>
            <p className="muted" style={{ marginTop: 6 }}>
              {dashboard?.completedTopics ?? 0} of {dashboard?.totalTopics ?? 0} chapters lit in this syllabus — what stuck.
            </p>
          </div>
          <div className="profile-level">
            <Ring value={dashboard?.level.progress ?? 0} size={72} stroke={7} tone="lime" label={`Level ${dashboard?.level.level ?? 1}`}>
              <b>{dashboard?.level.level ?? 1}</b>
            </Ring>
            <div>
              <b>Level {dashboard?.level.level ?? 1}</b>
              <small className="muted">{dashboard ? `${dashboard.level.needed - dashboard.level.into} XP to level ${dashboard.level.level + 1}` : 'XP grows with every attempt'}</small>
            </div>
          </div>
        </div>
        <Bar value={(dashboard?.completedTopics || 0) / Math.max(1, dashboard?.totalTopics || 1)} label="Sea progress" />
      </Card>

      <Tabs
        id="profile-tabs"
        label="Profile sections"
        value={tab}
        onChange={(id) => setTab(id as Tab)}
        items={[
          { id: 'overview', label: 'Overview' },
          { id: 'settings', label: 'Settings' },
          { id: 'saved', label: 'Saved reads', count: savedCount },
        ]}
      />

      {tab === 'overview' && (
        <div className="profile-grid" role="tabpanel" id="profile-tabs-panel-overview" aria-labelledby="profile-tabs-tab-overview">
          <section aria-label="Board">
            <div className="section-head">
              <div>
                <p className="eyebrow">Your board</p>
                <h2>Board</h2>
              </div>
              <button type="button" className="chip" onClick={() => setTab('settings')}>Arrange</button>
            </div>
            <div className="prof6-board">
              <button type="button" className="prof6-tile2" onClick={() => navigate('progress')}>
                <span className="lbl">Streak</span>
                <span className="prof6-tile-big">{dashboard?.streak.current ?? 0}<small> days</small></span>
                <span style={{ justifySelf: 'end', marginTop: 'auto', color: 'var(--gold)' }} aria-hidden="true"><Flame size={16} /></span>
              </button>
              <button type="button" className="prof6-tile2 ink" onClick={() => (nowAction ? navigate(nowAction.page, nowAction.topicId) : navigate('dashboard'))}>
                <span className="lbl">Now studying</span>
                <span className="prof6-tile-title">{nowAction?.title ?? 'Continue studying'}</span>
                <span className="prof6-tile-sub">{nowAction?.detail ?? 'Resume your plan'}</span>
              </button>
              <button type="button" className="prof6-tile2" onClick={() => navigate('progress')}>
                <span className="lbl">Chapters lit</span>
                <span className="prof6-tile-big">{litSubjects}<small> / {totalSubjects}</small></span>
                <span className="prof6-squares" aria-hidden="true">
                  {Array.from({ length: Math.min(9, totalSubjects || 9) }, (_, i) => (
                    <i key={i} className={i < Math.round((litSubjects / Math.max(1, totalSubjects)) * Math.min(9, totalSubjects || 9)) ? 'hot' : undefined} />
                  ))}
                </span>
              </button>
              <button type="button" className="prof6-tile2" onClick={() => navigate('missions')}>
                <span className="lbl">Next mock</span>
                <span className="prof6-tile-big">{nextMockLabel}</span>
                <span className="prof6-tile-sub">Full paper · timed</span>
              </button>
            </div>
            <button type="button" className="prof6-add" onClick={() => setTab('settings')}>+ Add a tile</button>
          </section>

          <Card className="profile-week">
            <div className="section-head">
              <div>
                <p className="eyebrow">Tidal range · this week</p>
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

          <Card className="profile-achievements">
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

          <Card className="profile-look">
            <div className="section-head">
              <div>
                <p className="eyebrow">Your photo</p>
                <h3>Profile picture</h3>
              </div>
            </div>
            <PhotoPicker value={user.avatar.photo} name={user.name} onChange={(photo) => void savePhoto(photo)} onError={(message) => toast({ text: message, tone: 'error' })} />
            <div className="photo-actions" style={{ marginTop: 10 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setFaceDraft(currentFaceId && faceById(currentFaceId) ? currentFaceId : 'rook'); setFaceTab('faces'); setFaceOpen(true); }}>
                <Sparkles size={15} /> Pick a face
              </button>
              {currentFaceId && faceById(currentFaceId) && <span className="fine-print">Face: {faceById(currentFaceId)?.label}</span>}
            </div>
            <p className="fine-print">Used in the sidebar, the top bar and on this page. Without a photo or a face we show your initials.</p>
          </Card>

        </div>
      )}

      {tab === 'settings' && (
        <Card className="profile-settings" role="tabpanel" id="profile-tabs-panel-settings" aria-labelledby="profile-tabs-tab-settings">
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
              <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</Button>
              <span className="grow" />
              <Button type="button" variant="ghost" icon={<LogOut size={16} />} onClick={() => void signOut()}>Sign out</Button>
            </div>
          </form>
        </Card>
      )}

      {tab === 'saved' && (
        <div role="tabpanel" id="profile-tabs-panel-saved" aria-labelledby="profile-tabs-tab-saved">
          {savedLoadFailed && !discoverSaved && (
            <p className="composer-notice" role="alert">Showing on-device saves (account unavailable). <button type="button" className="link" onClick={() => void loadDiscoverSaved()}>Retry</button></p>
          )}
          {discoverSaved && discoverSaved.length === 0 && legacyOnly.length === 0 ? (
            <Card>
              <Empty
                icon={<BookOpen size={26} />}
                title="No saved reads yet"
                text="Save a card in Reads and it waits here, collected like a shell on your account."
                action={<Button variant="secondary" onClick={() => navigate('discover')}>Open Reads</Button>}
              />
            </Card>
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
            <Card>
              <Empty
                icon={<BookOpen size={26} />}
                title="No saved reads yet"
                text="Save a card in Reads and it waits here, on your account."
                action={<Button variant="secondary" onClick={() => navigate('discover')}>Open Reads</Button>}
              />
            </Card>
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
        </div>
      )}

      <section aria-label="Collections" style={{ marginTop: 22 }}>
        <div className="section-head">
          <div>
            <p className="eyebrow">Collections</p>
            <h2>Your charts &amp; harbours</h2>
          </div>
        </div>
        <div className="tide-gates">
          <button type="button" className="tide-gate" onClick={() => navigate('progress')}>
            <span className="tg-icon" aria-hidden><Trophy size={20} /></span>
            <span><b>Progress log</b><small>Streaks, accuracy, solved questions</small></span>
            <span className="tg-code" aria-hidden>PG-01</span>
          </button>
          <button type="button" className="tide-gate" onClick={() => navigate('flashcards')}>
            <span className="tg-icon" aria-hidden><Layers size={20} /></span>
            <span><b>Flashcards due</b><small>{dashboard?.dueReviews ? `${dashboard.dueReviews} due today` : 'Spaced review'}</small></span>
            <span className="tg-code" aria-hidden>PG-02</span>
          </button>
          <button type="button" className="tide-gate" onClick={() => navigate('mistakes')}>
            <span className="tg-icon" aria-hidden><Wrench size={20} /></span>
            <span><b>Mistakes to repair</b><small>{dashboard?.mistakes ? `${dashboard.mistakes} misses to repair` : 'No undertow'}</small></span>
            <span className="tg-code" aria-hidden>PG-03</span>
          </button>
          <button type="button" className="tide-gate" onClick={() => navigate('spaces')}>
            <span className="tg-icon" aria-hidden><FolderOpen size={20} /></span>
            <span><b>Spaces</b><small>Study rooms, goals and sources</small></span>
            <span className="tg-code" aria-hidden>PG-04</span>
          </button>
          <button type="button" className="tide-gate" onClick={() => navigate('missions')}>
            <span className="tg-icon" aria-hidden><Target size={20} /></span>
            <span><b>Missions</b><small>Voyages planned from your goals</small></span>
            <span className="tg-code" aria-hidden>PG-05</span>
          </button>
          <button type="button" className="tide-gate" onClick={() => navigate('plan')}>
            <span className="tg-icon" aria-hidden><BookOpen size={20} /></span>
            <span><b>Today&rsquo;s plan</b><small>Today’s plan, block by block</small></span>
            <span className="tg-code" aria-hidden>PG-06</span>
          </button>
        </div>
      </section>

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
    </>
  );
}
