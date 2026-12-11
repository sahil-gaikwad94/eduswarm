/**
 * Public profile — what a learner can hand to a friend.
 *
 * Reads `GET /api/u/:handle` (no session needed) and renders the same objects
 * the app uses: the drawn identity, the level ring, the mastery bars, the
 * achievements and the chapters they have lit. The handle can be pushed to the
 * URL (`#/u/handle`) so the page is shareable and Back works, and the page can
 * be opened from the topbar's "Public profile" row or from You → Share.
 */
import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Check, Copy, Flame, Layers, Lock, Share2, Target, Trophy } from 'lucide-react';
import { apiGet, ApiError } from '../lib/api';
import { cx, formatNumber, humanDate, initials } from '../lib/format';
import { useApp } from '../app/store';
import { useTheme, universeById } from '../lib/theme';
import { Button, Chip, Skeleton, Status, useToast } from '../components/ui';
import { Orb, RingLabel } from '../components/noosphere';
import { Portrait } from '../components/Portrait';
import { Cover } from '../components/Cover';
import { SPRING } from '../motion/primitives';
import type { AvatarSpec, CoverSpec, User } from '../app/types';

type Achievement = { id: string; title: string; desc: string; current: number; target: number; unlocked: boolean };

export type PublicProfileData = {
  handle: string;
  name: string;
  bio: string;
  avatar: AvatarSpec;
  /** The learner's cover, or null when they have never set one. */
  cover?: CoverSpec | null;
  joinedAt: string;
  goal: string;
  goalTitle: string;
  skillLevel: string;
  xp: number;
  level: { level: number; into: number; needed: number; progress: number };
  streak: { current: number; longest: number; activeToday?: boolean };
  completedTopics: number;
  totalTopics: number;
  accuracy: number;
  totalAttempts: number;
  modules: Array<{ module: string; score: number; completed: number; topics: number }>;
  showcase: Array<{ id: string; title: string; module: string }>;
  achievements: Achievement[];
  generatedAt: string;
};

/** `#/u/handle` ⇄ state, without a router. */
function handleFromHash(): string | null {
  const match = window.location.hash.match(/^#\/u\/([a-z0-9_]{3,24})$/i);
  return match ? match[1].toLowerCase() : null;
}

export function PublicProfile({ handle, onBack, onOpenChapter }: {
  handle: string;
  onBack?: () => void;
  onOpenChapter?: (topicId: string) => void;
}) {
  const { toast } = useToast();
  const [data, setData] = useState<PublicProfileData | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'private' | 'missing' | 'error'>('loading');
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    setState('loading');
    apiGet(`/api/u/${encodeURIComponent(handle)}`)
      .then((payload: PublicProfileData) => { if (alive) { setData(payload); setState('ready'); } })
      .catch((e: ApiError) => {
        if (!alive) return;
        const message = e?.message || '';
        if (e?.status === 403 || /private/i.test(message)) { setState('private'); setError(message); return; }
        if (e?.status === 404) { setState('missing'); setError(message); return; }
        setState('error');
        setError(message || 'That profile could not be loaded.');
      });
    return () => { alive = false; };
  }, [handle]);

  const share = async () => {
    const url = `${window.location.origin}/#/u/${handle}`;
    try {
      if (navigator.share) { await navigator.share({ title: `${data?.name || handle} on eduSwarm`, url }); return; }
      await navigator.clipboard.writeText(url);
      toast({ text: 'Profile link copied.', tone: 'success' });
    } catch { toast({ text: url, tone: 'default' }); }
  };

  if (state === 'loading') {
    return (
      <div className="public">
        <div className="public-card stack" style={{ gap: 14 }}>
          <Skeleton kind="title" /><Skeleton kind="line" /><Skeleton kind="card" />
        </div>
      </div>
    );
  }

  if (state !== 'ready' || !data) {
    return (
      <div className="public">
        <div className="public-card public-empty">
          <Orb size={84} state="flat" />
          <h1>{state === 'private' ? 'This profile is private' : state === 'missing' ? 'No one holds that handle' : 'That profile didn’t load'}</h1>
          <p className="dim">
            {state === 'private'
              ? 'The learner has kept their statistics to themselves. Their account still works — you just cannot see the numbers.'
              : state === 'missing'
                ? `We could not find @${handle}. Handles are 3–24 letters, numbers or underscores.`
                : error}
          </p>
          <div className="row" style={{ gap: 8 }}>
            {onBack && <Button variant="soft" icon={<ArrowLeft size={14} />} onClick={onBack}>Back to the app</Button>}
            <Button variant="ghost" onClick={() => void share()}>Copy the link</Button>
          </div>
        </div>
      </div>
    );
  }

  const universe = universeById(data.goal);
  const unlocked = data.achievements.filter((a) => a.unlocked);

  return (
    <div className="public">
      <header className="public-bar">
        {onBack ? (
          <button type="button" className="icon-btn" onClick={onBack} aria-label="Back"><ArrowLeft size={18} /></button>
        ) : <span className="icon-btn" aria-hidden />}
        <span className="public-bar-handle mono">@{data.handle}</span>
        <Button size="sm" variant="soft" icon={<Share2 size={14} />} onClick={() => void share()}>Share</Button>
      </header>

      <motion.section className="public-hero" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={SPRING.gentle}>
        <Cover spec={data.cover} fade={0.5} />
        <div className="public-identity">
          <span className="public-avatar"><Portrait user={asUser(data)} size={112} /></span>
          <div className="public-copy">
            <p className="mono">{universe.short} · joined {humanDate(data.joinedAt, { year: true })}</p>
            <h1>{data.name}</h1>
            <p className="public-handle mono">@{data.handle}</p>
            {data.bio && <p className="public-bio">{data.bio}</p>}
            <div className="public-tags">
              <Chip tone="accent">L{data.level.level}</Chip>
              <Chip tone="outline">{capitalize(data.skillLevel)}</Chip>
              <Chip tone="outline">{data.goalTitle}</Chip>
            </div>
          </div>
        </div>
        <div className="public-score">
          <RingLabel value={data.modules.length ? Math.round(data.modules.reduce((sum, m) => sum + m.score, 0) / data.modules.length) : 0} size={104} stroke={5} />
          <small className="mono">average mass</small>
        </div>
      </motion.section>

      <section className="public-instruments" aria-label="Instruments">
        <div className="public-instrument"><Flame size={15} className="dim" /><b className="num">{data.streak.current}</b><small>day streak</small></div>
        <div className="public-instrument"><Target size={15} className="dim" /><b className="num">{data.totalAttempts ? `${Math.round(data.accuracy)}%` : '—'}</b><small>accuracy</small></div>
        <div className="public-instrument"><Layers size={15} className="dim" /><b className="num">{data.completedTopics}</b><small>chapters lit</small></div>
        <div className="public-instrument"><Trophy size={15} className="dim" /><b className="num">{unlocked.length}</b><small>badges</small></div>
        <div className="public-instrument"><span className="mono dim">XP</span><b className="num">{formatNumber(data.xp)}</b><small>of {formatNumber(data.level.needed)} to L{data.level.level + 1}</small></div>
      </section>

      <div className="public-grid">
        <section className="public-panel" aria-label="Modules">
          <header className="public-panel-head"><h2>Modules</h2><span className="mono">{data.modules.length}</span></header>
          <ul className="public-modules">
            {data.modules.map((module) => (
              <li key={module.module}>
                <div className="public-module-row">
                  <b>{module.module}</b>
                  <small className="dim">{module.completed}/{module.topics}</small>
                </div>
                <span className="public-bar" aria-hidden><i style={{ width: `${Math.max(2, module.score)}%` }} /></span>
              </li>
            ))}
          </ul>
        </section>

        <section className="public-panel" aria-label="Showcase">
          <header className="public-panel-head"><h2>Lit chapters</h2><span className="mono">{data.completedTopics}</span></header>
          {data.showcase.length ? (
            <ul className="public-showcase">
              {data.showcase.map((item) => (
                <li key={item.id}>
                  <button type="button" onClick={() => onOpenChapter?.(item.id)} disabled={!onOpenChapter}>
                    <Check size={13} />
                    <span><b>{item.title}</b><small className="dim">{item.module}</small></span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="dim" style={{ fontSize: 13, padding: '4px 2px' }}>Nothing lit yet — the sky is still dark.</p>
          )}
        </section>

        <section className="public-panel public-badges" aria-label="Achievements">
          <header className="public-panel-head"><h2>Badges</h2><span className="mono">{unlocked.length}/{data.achievements.length}</span></header>
          <div className="public-badge-grid">
            {data.achievements.map((badge) => (
              <div key={badge.id} className={cx('public-badge', badge.unlocked && 'on')} title={badge.desc}>
                <span className="public-badge-mark" aria-hidden>{badge.unlocked ? <Check size={12} /> : <Lock size={11} />}</span>
                <div>
                  <b>{badge.title}</b>
                  <small className="dim">{badge.unlocked ? 'Earned' : `${Math.min(badge.current, badge.target)}/${badge.target}`}</small>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <footer className="public-foot">
        <Status tone="moss">Shared by the learner</Status>
        <span className="dim" style={{ fontSize: 12 }}>Nothing here is private data: no email, no sessions, no answers.</span>
      </footer>
    </div>
  );
}

/** The profile payload is a subset of a user; Portrait only reads these fields. */
function asUser(data: PublicProfileData): User {
  return {
    id: data.handle,
    name: data.name,
    handle: data.handle,
    avatar: data.avatar,
    skillLevel: data.skillLevel as User['skillLevel'],
    dailyMinutes: 60,
    goals: [],
    createdAt: data.joinedAt,
    updatedAt: data.generatedAt,
  };
}

function capitalize(text: string): string {
  return text ? text[0].toUpperCase() + text.slice(1) : '';
}

/** Full-screen route used when `#/u/<handle>` is in the URL. */
export function PublicProfileRoute() {
  const { navigate } = useApp();
  useTheme();
  const [handle, setHandle] = useState<string | null>(() => handleFromHash());

  useEffect(() => {
    const onHash = () => setHandle(handleFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const value = useMemo(() => handle, [handle]);
  if (!value) return null;

  return (
    <div className="public-route">
    <PublicProfile
      handle={value}
      onBack={() => {
        window.history.replaceState(null, '', window.location.pathname);
        setHandle(null);
      }}
      onOpenChapter={(topicId) => {
        window.history.replaceState(null, '', window.location.pathname);
        setHandle(null);
        navigate('lesson', topicId);
      }}
    />
    </div>
  );
}
