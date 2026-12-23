/**
 * The Atelier: one sheet, five hairline tabs, a live preview that updates on
 * every tap (locked items included, marked "Previewing") and a sticky action
 * bar that equips, buys or explains the requirement.
 */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Check, Lock, Sparkles, Zap } from 'lucide-react';
import { apiGet, apiPost } from '../../lib/api';
import { haptic } from '../../lib/haptics';
import { cx } from '../../lib/format';
import { Sheet } from '../../motion/primitives';
import { Button, Empty, Switch, useToast } from '../../components/primitives';
import { customizeCosmetics, equipOptimistic, loadCosmetics } from './cosmeticsStore';
import { FramedAvatar } from './FramedAvatar';
import { LivingCover, CoverFrame } from './LivingCover';
import { TitlePlaque } from './TitlePlaque';
import { EvolvingMedal } from './EvolvingMedal';
import { CornerStampArt } from './FramedAvatar';
import { useUnlockToasts } from './UnlockToast';
import type { AtelierCatalog, CatalogItem, CosmeticsPayload } from './types';

export type AtelierTab = 'avatar' | 'cover' | 'titles' | 'medals' | 'drops';

type Selection =
  | { kind: 'frame' | 'cover' | 'cover_frame' | 'title' | 'stamp'; id: string }
  | { kind: 'totem'; id: string }
  | { kind: 'freeze'; id: 'streak_freeze' }
  | { kind: 'drop'; id: string }
  | { kind: 'medal'; id: string }
  | null;

type Draft = {
  pfpFrame: string;
  cover: string;
  coverFrame: string;
  titlePlaque: string | null;
  cornerStamp: string | null;
  streakTotem: string;
};

const TOTEMS = [
  { id: 'bonsai', label: 'Living Ink-Bonsai', blurb: 'A hand-inked sprout that grows into a brass-blossomed canopy.' },
  { id: 'alchemy', label: 'Forged Alchemy', blurb: 'Graphite sketch → molten-gold fissures in cracked obsidian.' },
  { id: 'orrery', label: 'Celestial Orrery', blurb: 'Dotted orbit → counter-rotating brass rings and a corona.' },
] as const;

function draftFrom(payload: CosmeticsPayload): Draft {
  return {
    pfpFrame: payload.equipped.pfpFrame,
    cover: payload.equipped.cover,
    coverFrame: payload.equipped.coverFrame,
    titlePlaque: payload.equipped.titlePlaque,
    cornerStamp: payload.equipped.cornerStamp,
    streakTotem: payload.streakTotem,
  };
}

function requirementText(item: CatalogItem): string {
  const req = item.requirement;
  const progress = req.target > 0 ? ` (${Math.min(req.current, req.target)}/${req.target})` : '';
  return `${req.label || 'Keep learning'}${progress}`;
}

export function AtelierSheet({
  open, onClose, initialTab, payload, onChanged, onOpenCorner,
}: {
  open: boolean;
  onClose: () => void;
  initialTab?: AtelierTab;
  payload: CosmeticsPayload | null;
  onChanged: (next: CosmeticsPayload | null) => void;
  onOpenCorner?: () => void;
}) {
  const { toast } = useToast();
  const { pushUnlocks } = useUnlockToasts();
  const [tab, setTab] = useState<AtelierTab>(initialTab || 'avatar');
  const [avatarSub, setAvatarSub] = useState<'frames' | 'totem' | 'stamps'>('frames');
  const [coverSub, setCoverSub] = useState<'art' | 'frames'>('art');
  const [titleFilter, setTitleFilter] = useState<'all' | 'earned' | 'shop'>('all');
  const [catalog, setCatalog] = useState<AtelierCatalog | null>(null);
  const [catalogError, setCatalogError] = useState('');
  const [selection, setSelection] = useState<Selection>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);

  const loadCatalog = useCallback(async () => {
    try {
      const data = await apiGet('/api/atelier/catalog');
      setCatalog(data as AtelierCatalog);
      setCatalogError('');
    } catch (error) {
      setCatalogError((error as Error)?.message || 'The Atelier could not load.');
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab || 'avatar');
    setSelection(null);
    if (payload) setDraft(draftFrom(payload));
    void loadCatalog();
  }, [open, initialTab, loadCatalog]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (open && payload && !draft) setDraft(draftFrom(payload));
  }, [open, payload, draft]);

  const refresh = useCallback(async () => {
    const [fresh] = await Promise.all([loadCosmetics(true), loadCatalog()]);
    onChanged(fresh);
    return fresh;
  }, [loadCatalog, onChanged]);

  const items = catalog?.items || [];
  const frames = useMemo(() => items.filter((item) => item.kind === 'frame' && item.id !== 'streak_totem'), [items]);
  const covers = useMemo(() => items.filter((item) => item.kind === 'cover'), [items]);
  const coverFrames = useMemo(() => items.filter((item) => item.kind === 'cover_frame'), [items]);
  const titles = useMemo(() => items.filter((item) => item.kind === 'title'), [items]);
  const stamps = useMemo(() => items.filter((item) => item.kind === 'stamp'), [items]);
  const filteredTitles = titles.filter((item) => titleFilter === 'all' || (titleFilter === 'earned' ? item.owned && item.cost === null : item.cost !== null));

  const select = (next: Selection) => {
    haptic('select');
    setSelection(next);
    if (!next || !draft) return;
    if (next.kind === 'totem') setDraft({ ...draft, streakTotem: next.id });
    if (next.kind === 'frame') setDraft({ ...draft, pfpFrame: next.id });
    if (next.kind === 'cover') setDraft({ ...draft, cover: next.id });
    if (next.kind === 'cover_frame') setDraft({ ...draft, coverFrame: next.id });
    if (next.kind === 'title') setDraft({ ...draft, titlePlaque: next.id });
    if (next.kind === 'stamp') setDraft({ ...draft, cornerStamp: next.id });
  };

  const persistEquipped = async (equipped: Record<string, unknown>) => {
    setBusy(true);
    try {
      // Optimistic: the store paints the equip before the round-trip.
      await equipOptimistic({ equipped });
      await refresh();
      toast({ text: 'Equipped.', icon: <Check size={15} /> });
    } catch (error) {
      toast({ text: (error as Error)?.message || 'That did not save.', tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const equipTotem = async (totem: string) => {
    setBusy(true);
    try {
      await equipOptimistic({ streakTotem: totem });
      await refresh();
      toast({ text: 'Streak totem equipped.', icon: <Check size={15} /> });
    } catch (error) {
      toast({ text: (error as Error)?.message || 'That totem did not save.', tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const buy = async (itemId: string) => {
    setBusy(true);
    try {
      const boughtName = itemId === 'streak_freeze'
        ? 'Streak Freeze'
        : items.find((entry) => entry.id === itemId)?.name || itemId;
      await apiPost('/api/atelier/buy', { itemId });
      await refresh();
      toast({ text: `Unlocked · ${boughtName}`, icon: <Sparkles size={15} /> });
    } catch (error) {
      toast({ text: (error as Error)?.message || 'That unlock failed.', tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const redeem = async (dropId: string) => {
    setBusy(true);
    try {
      const result = await apiPost(`/api/atelier/drops/${encodeURIComponent(dropId)}/redeem`);
      await refresh();
      toast({ text: `Drop claimed · code ${result?.code || ''}`, icon: <Sparkles size={15} /> });
      pushUnlocks([{ id: `drop:${dropId}`, kind: 'drop', name: 'Partner drop', description: 'Redemption code in your Atelier.' }]);
    } catch (error) {
      toast({ text: (error as Error)?.message || 'That drop could not be redeemed.', tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const togglePin = async (medalId: string) => {
    if (!payload) return;
    const pinned = payload.pinnedMedals || [];
    const next = pinned.includes(medalId) ? pinned.filter((id) => id !== medalId) : pinned.length >= 3 ? pinned : [...pinned, medalId];
    if (!pinned.includes(medalId) && pinned.length >= 3) {
      toast({ text: 'Three pinned medals max — unpin one first.' });
      return;
    }
    setBusy(true);
    try {
      await customizeCosmetics({ pinnedMedals: next });
      await refresh();
    } finally { setBusy(false); }
  };

  const setNotify = async (next: boolean) => {
    setBusy(true);
    try {
      await customizeCosmetics({ dropNotify: next });
      await refresh();
    } catch (error) {
      toast({ text: (error as Error)?.message || 'That preference did not save.', tone: 'error' });
    } finally { setBusy(false); }
  };

  const selectedItem = selection && !['totem', 'freeze', 'drop', 'medal'].includes(selection.kind)
    ? items.find((item) => item.id === selection.id) || null
    : null;

  const actionBar = () => {
    if (!payload || !draft || !selection) {
      return <p className="pf-atelier-hint">Tap anything to preview it here.</p>;
    }
    if (selection.kind === 'totem') {
      const equipped = payload.streakTotem === selection.id;
      return (
        <Button block disabled={busy || equipped} onClick={() => void equipTotem(selection.id)}>
          {equipped ? 'Equipped ✓' : 'Equip totem'}
        </Button>
      );
    }
    if (selection.kind === 'medal') {
      const pinned = payload.pinnedMedals.includes(selection.id);
      return <Button block variant="secondary" disabled={busy} onClick={() => void togglePin(selection.id)}>{pinned ? 'Unpin medal' : 'Pin medal (max 3)'}</Button>;
    }
    if (selection.kind === 'freeze') {
      const freeze = catalog?.streakFreeze;
      const held = freeze?.held ?? payload.streakFreezesHeld;
      const max = freeze?.max ?? payload.streak.maxFreezes;
      if (held >= max) return <Button block disabled variant="secondary">Holding {held}/{max} freezes</Button>;
      return (
        <Button block disabled={busy || payload.sparks < (freeze?.cost || 250)} onClick={() => void buy('streak_freeze')}>
          <Zap size={14} aria-hidden /> Unlock Streak Freeze · {freeze?.cost || 250} ⚡
        </Button>
      );
    }
    if (selection.kind === 'drop') {
      const drop = catalog?.drops.find((entry) => entry.id === selection.id);
      if (!drop) return null;
      if (drop.owned) return <Button block disabled variant="secondary">Owned · code in your drops</Button>;
      if (drop.progress >= 1) return <Button block disabled={busy} onClick={() => void redeem(drop.id)}>Redeem drop · {drop.costSparks} ⚡</Button>;
      return <Button block disabled variant="secondary">Locked · {drop.progressPct}% of {drop.costSparks} ⚡</Button>;
    }
    if (selection.kind === 'frame' && selection.id === 'streak_totem') {
      const equippedNow = payload.equipped.pfpFrame === 'streak_totem';
      return (
        <Button block disabled={busy || equippedNow} onClick={() => void persistEquipped({ pfpFrame: 'streak_totem' })}>
          {equippedNow ? 'Equipped ✓' : 'Equip Live Streak Totem'}
        </Button>
      );
    }
    const item = selectedItem;
    if (!item) return null;
    const field = item.kind === 'frame' ? 'pfpFrame' : item.kind === 'cover' ? 'cover' : item.kind === 'cover_frame' ? 'coverFrame' : item.kind === 'title' ? 'titlePlaque' : 'cornerStamp';
    const equippedNow = (payload.equipped as unknown as Record<string, string | null>)[field] === item.id;
    if (item.owned) {
      return (
        <Button block disabled={busy || equippedNow} onClick={() => void persistEquipped({ [field]: item.id })}>
          {equippedNow ? 'Equipped ✓' : `Equip ${item.name}`}
        </Button>
      );
    }
    if (item.cost !== null && item.cost !== undefined) {
      return (
        <Button block disabled={busy || payload.sparks < item.cost} onClick={() => void buy(item.id)}>
          <Zap size={14} aria-hidden /> Unlock for {item.cost} ⚡
        </Button>
      );
    }
    return (
      <Button block disabled variant="secondary">
        <Lock size={13} aria-hidden /> Locked — {requirementText(item)}
      </Button>
    );
  };

  const renderTile = (id: string, name: string, art: ReactNode, opts: { selected?: boolean; owned?: boolean; equipped?: boolean; locked?: boolean; cost?: number | null; onClick: () => void; badge?: string }) => (
    <button
      key={id}
      type="button"
      className={cx('pf-atelier-tile', opts.selected && 'selected', opts.equipped && 'equipped', opts.locked && 'locked')}
      onClick={opts.onClick}
      aria-pressed={Boolean(opts.selected)}
    >
      <span className="pf-atelier-tile-art">{art}</span>
      <span className="pf-atelier-tile-name">{name}</span>
      {opts.equipped ? <span className="pf-atelier-tile-badge">✓</span>
        : opts.locked ? <span className="pf-atelier-tile-badge lock"><Lock size={9} /></span>
          : opts.cost ? <span className="pf-atelier-tile-badge cost">{opts.cost}⚡</span>
            : opts.badge ? <span className="pf-atelier-tile-badge">{opts.badge}</span> : null}
    </button>
  );

  const streakDays = payload?.streak.count || 0;
  const preview = draft;

  return (
    <Sheet open={open} onClose={onClose} title="Atelier" eyebrow="Profile customization" className="pf-atelier-sheet" footer={<div className="pf-atelier-actions">{actionBar()}</div>}>
      {!payload || !preview ? (
        <Empty icon={<Sparkles size={24} />} title="Sign in to open the Atelier" text="Frames, titles, covers and medals live on your account." />
      ) : (
        <div className="pf-atelier">
          <div className="pf-atelier-preview">
            <LivingCover id={preview.cover} frameId={preview.coverFrame} name={payload.user.name} handle={payload.user.handle || undefined} stats={payload.stats} className="pf-atelier-preview-cover" />
            <div className="pf-atelier-preview-identity">
              <FramedAvatar
                size={52}
                frameId={preview.pfpFrame}
                streakTotem={preview.streakTotem as 'bonsai'}
                streakDays={streakDays}
                peakStreak={payload.streak.peakStreak}
                streakFrozen={payload.streak.frozen}
                cornerStampId={preview.cornerStamp}
                label={payload.user.name}
                fallback={<span className="pf-mono">{payload.user.name.slice(0, 1)}</span>}
              />
              <div className="pf-atelier-preview-copy">
                <b>{payload.user.name}</b>
                <TitlePlaque titleId={preview.titlePlaque} compact />
              </div>
              {selectedItem && !selectedItem.owned && <span className="pf-atelier-previewing">Previewing</span>}
              <span className="pf-atelier-preview-sparks"><Zap size={12} aria-hidden /> {payload.sparks}</span>
            </div>
          </div>

          <div className="pf-atelier-tabs" role="tablist" aria-label="Atelier sections">
            {([
              ['avatar', 'Avatar'],
              ['cover', 'Cover'],
              ['titles', 'Titles'],
              ['medals', 'Medals'],
              ['drops', 'Drops'],
            ] as const).map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} className={cx('pf-atelier-tab', tab === id && 'active')} onClick={() => { setTab(id); haptic('select'); }}>
                {label}
              </button>
            ))}
            <span className="pf-atelier-sparks-pill" title="Your Sparks balance">{payload.sparks}⚡</span>
          </div>

          {catalogError && <p className="composer-notice" role="alert">{catalogError} <button type="button" className="link" onClick={() => void loadCatalog()}>Retry</button></p>}

          {tab === 'avatar' && (
            <div className="pf-atelier-panel">
              <div className="pf-subpills" role="tablist" aria-label="Avatar section">
                {([['frames', 'Frames'], ['totem', 'Streak Totem'], ['stamps', 'Corner Stamps']] as const).map(([id, label]) => (
                  <button key={id} type="button" role="tab" aria-selected={avatarSub === id} className={cx('pf-subpill', avatarSub === id && 'active')} onClick={() => setAvatarSub(id)}>{label}</button>
                ))}
              </div>
              {avatarSub === 'frames' && (
                <div className="pf-atelier-grid">
                  {renderTile('streak_totem', 'Live Streak Totem', <FramedAvatar size={44} label={payload.user.name} frameId="streak_totem" streakTotem={preview.streakTotem as 'bonsai'} streakDays={streakDays} peakStreak={payload.streak.peakStreak} />, {
                    selected: selection?.kind === 'frame' && selection.id === 'streak_totem',
                    equipped: payload.equipped.pfpFrame === 'streak_totem',
                    badge: 'Free',
                    onClick: () => select({ kind: 'frame', id: 'streak_totem' }),
                  })}
                  {frames.map((item) => renderTile(item.id, item.name, <FramedAvatar size={44} label={payload.user.name} frameId={item.id} streakTotem={preview.streakTotem as 'bonsai'} streakDays={streakDays} peakStreak={payload.streak.peakStreak} />, {
                    selected: selection?.kind === 'frame' && selection.id === item.id,
                    equipped: payload.equipped.pfpFrame === item.id,
                    locked: !item.owned,
                    cost: item.cost,
                    onClick: () => select({ kind: 'frame', id: item.id }),
                  }))}
                </div>
              )}
              {avatarSub === 'totem' && (
                <div className="pf-totem-list">
                  {TOTEMS.map((totem) => (
                    <button key={totem.id} type="button" className={cx('pf-totem-row', preview.streakTotem === totem.id && 'selected')} onClick={() => select({ kind: 'totem', id: totem.id })}>
                      <FramedAvatar size={46} label={payload.user.name} frameId="streak_totem" streakTotem={totem.id} streakDays={streakDays} peakStreak={payload.streak.peakStreak} />
                      <span><b>{totem.label}</b><small>{totem.blurb}</small><i>Tier {Math.min(5, Math.max(1, streakDays >= 100 ? 5 : streakDays >= 50 ? 4 : streakDays >= 21 ? 3 : streakDays >= 7 ? 2 : 1))} · {streakDays} day{streakDays === 1 ? '' : 's'}</i></span>
                      {payload.streakTotem === totem.id && <span className="pf-totem-check">✓</span>}
                    </button>
                  ))}
                </div>
              )}
              {avatarSub === 'stamps' && (
                <div className="pf-atelier-grid pf-atelier-grid-wide">
                  {stamps.map((item) => renderTile(item.id, item.name, <CornerStampArt id={item.id} size={30} />, {
                    selected: selection?.kind === 'stamp' && selection.id === item.id,
                    equipped: payload.equipped.cornerStamp === item.id,
                    locked: !item.owned,
                    cost: item.cost,
                    onClick: () => select({ kind: 'stamp', id: item.id }),
                  }))}
                  <button type="button" className="pf-atelier-tile pf-atelier-tile-edit" onClick={onOpenCorner}>
                    <span className="pf-atelier-tile-art"><Sparkles size={18} /></span>
                    <span className="pf-atelier-tile-name">Edit badge &amp; vibe</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {tab === 'cover' && (
            <div className="pf-atelier-panel">
              <div className="pf-subpills" role="tablist" aria-label="Cover section">
                {([['art', 'Living Art'], ['frames', 'Cover Frames']] as const).map(([id, label]) => (
                  <button key={id} type="button" role="tab" aria-selected={coverSub === id} className={cx('pf-subpill', coverSub === id && 'active')} onClick={() => setCoverSub(id)}>{label}</button>
                ))}
              </div>
              <div className="pf-atelier-cover-list">
                {(coverSub === 'art' ? covers : coverFrames).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={cx('pf-atelier-cover-choice', selection?.id === item.id && 'selected', payload.equipped[coverSub === 'art' ? 'cover' : 'coverFrame'] === item.id && 'equipped')}
                    onClick={() => select({ kind: coverSub === 'art' ? 'cover' : 'cover_frame', id: item.id })}
                  >
                    {coverSub === 'art'
                      ? <LivingCover id={item.id} name={payload.user.name} handle={payload.user.handle || undefined} stats={payload.stats} frameId={preview.coverFrame} />
                      : <span className="pf-cover-frame-preview"><LivingCover id={preview.cover} name={payload.user.name} handle={payload.user.handle || undefined} stats={payload.stats} frameId={item.id} /></span>}
                    <span className="pf-atelier-cover-meta">
                      <b>{item.name}</b>
                      {payload.equipped[coverSub === 'art' ? 'cover' : 'coverFrame'] === item.id
                        ? <small className="ok">Equipped ✓</small>
                        : item.owned ? <small>Owned</small>
                          : item.cost ? <small>{item.cost} ⚡</small> : <small>{requirementText(item)}</small>}
                    </span>
                    {!item.owned && <span className="pf-atelier-cover-lock"><Lock size={11} /></span>}
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === 'titles' && (
            <div className="pf-atelier-panel">
              <div className="pf-subpills" role="tablist" aria-label="Title filter">
                {([['all', 'All'], ['earned', 'Earned'], ['shop', 'Shop']] as const).map(([id, label]) => (
                  <button key={id} type="button" role="tab" aria-selected={titleFilter === id} className={cx('pf-subpill', titleFilter === id && 'active')} onClick={() => setTitleFilter(id)}>{label}</button>
                ))}
              </div>
              <div className="pf-title-list">
                {filteredTitles.map((item) => (
                  <button key={item.id} type="button" className={cx('pf-title-row', selection?.id === item.id && 'selected', payload.equipped.titlePlaque === item.id && 'equipped')} onClick={() => select({ kind: 'title', id: item.id })}>
                    <TitlePlaque titleId={item.id} label={item.name} silhouette={item.silhouette} />
                    <span className="pf-title-row-meta">
                      {payload.equipped.titlePlaque === item.id ? <small className="ok">Equipped</small>
                        : item.owned ? <small>Owned</small>
                          : item.cost ? <small>{item.cost} ⚡</small> : <small>{requirementText(item)}</small>}
                      {!item.owned && <Lock size={10} aria-hidden />}
                    </span>
                  </button>
                ))}
                {filteredTitles.length === 0 && <p className="muted">No titles in this filter yet.</p>}
              </div>
            </div>
          )}

          {tab === 'medals' && (
            <div className="pf-atelier-panel">
              <div className="pf-medal-list">
                {payload.medals.map((medal) => (
                  <div key={medal.id} className={cx('pf-medal-row', payload.pinnedMedals.includes(medal.id) && 'pinned')}>
                    <EvolvingMedal medal={medal} size={52} />
                    <div className="pf-medal-copy">
                      <b>{medal.name} · {medal.tierName || 'Unearned'}</b>
                      <div className="pf-medal-bar" aria-hidden><i style={{ width: `${Math.round((medal.progress || 0) * 100)}%` }} /></div>
                      <small>{medal.nextThreshold ? `${medal.value} / ${medal.nextThreshold} to next tier` : 'Top tier reached'}</small>
                    </div>
                    <button type="button" className={cx('pf-medal-pin', payload.pinnedMedals.includes(medal.id) && 'on')} disabled={busy} onClick={() => void togglePin(medal.id)} aria-pressed={payload.pinnedMedals.includes(medal.id)}>
                      {payload.pinnedMedals.includes(medal.id) ? 'Pinned' : `Pin (${payload.pinnedMedals.length}/3)`}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'drops' && (
            <div className="pf-atelier-panel">
              <div className="pf-freeze-row">
                <span className="pf-freeze-art" aria-hidden>❄</span>
                <div>
                  <b>Streak Freeze</b>
                  <small>Auto-saves a one-day gap. Hold up to {catalog?.streakFreeze.max ?? 2}.</small>
                </div>
                <span className="pf-freeze-held">{catalog?.streakFreeze.held ?? payload.streakFreezesHeld}/{catalog?.streakFreeze.max ?? 2}</span>
                <Button size="sm" variant="secondary" disabled={busy || (catalog?.streakFreeze.held ?? 0) >= (catalog?.streakFreeze.max ?? 2)} onClick={() => void buy('streak_freeze')}>
                  {catalog?.streakFreeze.cost ?? 250} ⚡
                </Button>
              </div>
              <div className="pf-drops-head">
                <div>
                  <p className="pf-atelier-label">Partner Drops · Coming Soon</p>
                  <h3>Frosted shelf</h3>
                </div>
                <label className="pf-notify">
                  <span>Notify me</span>
                  <Switch checked={payload.dropNotify} onChange={(next) => void setNotify(next)} label="Notify me about partner drops" />
                </label>
              </div>
              <div className="pf-drop-shelf">
                {(catalog?.drops || []).slice(0, 3).map((drop, index) => (
                  <button
                    key={drop.id}
                    type="button"
                    className={cx('pf-drop-card', selection?.id === drop.id && 'selected', drop.owned && 'owned')}
                    onClick={() => select({ kind: 'drop', id: drop.id })}
                    style={{ ['--drop-accent' as string]: drop.accent || ['#1A3657', '#8A6414', '#B8332A'][index % 3] }}
                  >
                    <span className="pf-drop-art" aria-hidden>{drop.owned ? '✓' : '◆'}</span>
                    <b>{drop.name}</b>
                    <small>{drop.partner || drop.blurb || 'Brand partner drop'}</small>
                    <span className="pf-drop-bar" aria-hidden><i style={{ width: `${drop.progressPct}%` }} /></span>
                    <span className="pf-drop-progress">{drop.owned ? 'Claimed' : `You’re ${drop.progressPct}% to Drop #${index + 1}`}</span>
                  </button>
                ))}
                {!catalog?.drops?.length && <p className="muted">The shelf is being stocked.</p>}
              </div>
              <p className="pf-atelier-fine">Drops cost Sparks and are limited stock. A sold-out redemption refunds automatically.</p>
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}
