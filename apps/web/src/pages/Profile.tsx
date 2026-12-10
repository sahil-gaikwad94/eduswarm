/**
 * Profile — your hero sheet: avatar, level, the numbers that matter, and the
 * settings that shape the quest.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Award, BookOpen, Check, ExternalLink, Flame, LogOut, Star, Target, User as UserIcon } from 'lucide-react';
import { useApp } from '../app/store';
import { apiDelete, apiGet, apiPatch, apiPost } from '../lib/api';
import { migrateLegacySaves, readLegacySaveIds, removeLegacySaveId } from '../lib/discoverMigration';
import { cx, safeExternalHref, shortWeekday } from '../lib/format';
import { haptic } from '../lib/haptics';
import { Bar, Ring, Segmented, Tabs } from '../motion/primitives';
import { Button, Card, Empty, Field, Switch, useToast } from '../components/primitives';
import { PhotoPicker, UserAvatar } from '../components/UserAvatar';
import { ArtStage } from '../components/ArtStage';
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
  /** Account saved list from the discovery API; null until loaded. */
  const [discoverSaved, setDiscoverSaved] = useState<SavedItem[] | null>(null);
  const [savedLoadFailed, setSavedLoadFailed] = useState(false);
  const [savedCapped, setSavedCapped] = useState(false);
  const [legacyAdding, setLegacyAdding] = useState<string | null>(null);
  const busyRef = useRef<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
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
    const optimistic = { ...user, avatar: { ...user.avatar, photo } };
    setUser(optimistic);
    try {
      setUser(await apiPatch('/api/me', { avatar: optimistic.avatar }));
      toast({ text: photo ? 'Photo saved' : 'Photo removed' });
    } catch {
      toast({ text: 'That photo did not save — try a smaller image.', tone: 'error' });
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
    // Server saves key candidates by cand_<hash>; legacy saves key static
    // resources by slug. Match on BOTH ids (candidateId and the curated
    // providerItemId, which equals the resource slug) or migrated items
    // render twice — once as the server copy, once as a stale legacy copy.
    const serverIds = new Set<string>();
    for (const item of discoverSaved) {
      serverIds.add(item.candidateId);
      if (item.candidate?.providerItemId) serverIds.add(item.candidate.providerItemId);
    }
    return savedResources.filter((resource) => !serverIds.has(resource.id));
  }, [discoverSaved, savedResources]);
  const savedCount = discoverSaved ? discoverSaved.length + legacyOnly.length : savedResources.length;
  const joined = user?.createdAt ? new Date(user.createdAt).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) : '';

  if (!user) return null;

  return (
    <>
      <ArtStage art="medal" view="right" className="hub-stage">
        <div className="stage-content hub-hero">
          <div className="hub-hero-text">
            <p className="stage-eyebrow">Your hero sheet</p>
            <h1 className="stage-title">{user.name}</h1>
            <p className="stage-sub">{user.bio || 'No bio yet — say what you are studying and why.'}</p>
          </div>
          <p className="stage-num">{dashboard?.level.level ?? 1}<span>level</span></p>
          <div className="stage-chips">
            <span className="stage-chip"><UserIcon size={15} /> @{user.handle || 'learner'}</span>
            <span className="stage-chip"><Flame size={15} /> {dashboard?.streak.current ?? 0}-day streak</span>
            <span className="stage-chip"><Award size={15} /> {unlocked.length} medals</span>
          </div>
        </div>
      </ArtStage>

      <Card className="profile-card sky-logbook">
        <div className="profile-identity">
          <UserAvatar avatar={user.avatar} name={user.name} size={96} className="profile-avatar" />
          <div>
            <h2>{user.name}</h2>
            <p className="muted">@{user.handle || 'learner'}{joined ? ` · joined ${joined}` : ''}</p>
            <div className="profile-stats">
              <span><b>{dashboard?.completedTopics ?? 0}</b> places lit</span>
              <span><b>{dashboard?.totalAttempts ?? 0}</b> strikes</span>
              <span><b>{dashboard?.accuracy ?? 0}%</b> accuracy</span>
              <span><b>{dashboard?.xp ?? 0}</b> XP</span>
            </div>
          </div>
        </div>
        <div className="profile-level">
          <Ring value={dashboard?.level.progress ?? 0} size={72} stroke={7} tone="lime" label={`Level ${dashboard?.level.level ?? 1}`}>
            <b>{dashboard?.level.level ?? 1}</b>
          </Ring>
          <div>
            <b>Level {dashboard?.level.level ?? 1}</b>
            <small className="muted">{dashboard ? `${dashboard.level.needed - dashboard.level.into} XP to level ${dashboard.level.level + 1}` : 'XP grows with every strike'}</small>
          </div>
        </div>
      </Card>

      <Tabs
        id="profile-tabs"
        label="Hero sections"
        value={tab}
        onChange={(id) => setTab(id as Tab)}
        items={[
          { id: 'overview', label: 'Overview' },
          { id: 'settings', label: 'Settings' },
          { id: 'saved', label: 'Saved shelf', count: savedCount },
        ]}
      />

      {tab === 'overview' && (
        <div className="profile-grid" role="tabpanel" id="profile-tabs-panel-overview" aria-labelledby="profile-tabs-tab-overview">
          <Card className="profile-week">
            <div className="section-head">
              <div>
                <p className="eyebrow">This week</p>
                <h3>{week.reduce((sum, day) => sum + day.xp, 0)} XP</h3>
              </div>
              <span className="pill pill-lime">{week.reduce((sum, day) => sum + day.attempts, 0)} strikes</span>
            </div>
            <div className="week-bars tall" role="img" aria-label={`XP over the last 7 days: ${week.map((day) => `${day.date} ${day.xp}`).join(', ')}`}>
              {week.map((day) => (
                <div key={day.date} className={cx('week-bar', day.date === today && 'today')} title={`${day.date}: ${day.xp} XP`}>
                  <span><i className="sky-heat-tile" data-level={day.xp ? Math.min(4, Math.max(1, Math.ceil((day.xp / maxWeek) * 4))) : 0} style={{ height: `${day.xp ? Math.max(6, Math.round((day.xp / maxWeek) * 100)) : 0}%` }} /></span>
                  <small>{shortWeekday(day.date)}</small>
                </div>
              ))}
            </div>
          </Card>

          <Card className="profile-achievements">
            <div className="section-head">
              <div>
                <p className="eyebrow">Proof of work</p>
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
              {unlocked.length === 0 && <p className="muted">Light a place or land a few strikes — the first medal is close.</p>}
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
            <p className="fine-print">
              Used in the sidebar, the top bar and on this page. Without one we show your initials.
            </p>
          </Card>

          <Card className="profile-passport">
            <span className="sky-stamp sky-stamp-gold">Skill Passport</span>
            <h3>Arrives with Build Studio</h3>
            <p className="muted">Your medals and mastery are the passport stamps so far. The Skill Passport itself arrives with Build Studio — nothing to claim yet.</p>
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
                text="Save a card in Discover and it waits here, on your account."
                action={<Button variant="secondary" onClick={() => navigate('discover')}>Open Discover</Button>}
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
              {savedCapped && <p className="muted discover-note">Showing 500+ saved reads. Open Discover Saved to page through the rest.</p>}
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
                text="Save a card in Discover and it waits here, on your account."
                action={<Button variant="secondary" onClick={() => navigate('discover')}>Open Discover</Button>}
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

      <Card className="profile-goal">
        <span className="link-icon"><Target size={18} /></span>
        <span className="link-copy">
          <b>{dashboard?.totalTopics ?? 0} places in this world</b>
          <small>Switch worlds from the rail; progress is kept per world.</small>
        </span>
        <Bar value={(dashboard?.completedTopics || 0) / Math.max(1, dashboard?.totalTopics || 1)} label="World progress" />
      </Card>
    </>
  );
}
