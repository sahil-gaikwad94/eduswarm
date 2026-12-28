/**
 * Public viral profile at `/u/:handle`.
 *
 * Strictly the server's safe projection: no email, no Sparks, no raw id. The
 * bottom bar turns every visitor into a 60-second duel challenge, and the
 * corner badge opens the one-tap Respect.
 */
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Swords } from 'lucide-react';
import { apiGet, apiPost } from '../../lib/api';
import { useApp } from '../../app/store';
import { cx } from '../../lib/format';
import { LivingCover } from './LivingCover';
import { FramedAvatar } from './FramedAvatar';
import { TitlePlaque } from './TitlePlaque';
import { EvolvingMedal } from './EvolvingMedal';
import { RespectBubble } from './CornerBadge';
import { formatStat, metricLabel, statValue, type PublicProfile as PublicProfileData } from './types';
import { generateDuelSeed } from '../arena/prng';
import { Mermaid } from '../../components/RichText';
import { CheckCircle2, FileCode2, GitBranch, X } from 'lucide-react';
import type { ShippedBuild } from './types';

export function PublicProfile({ handle, onExit }: { handle: string; onExit: () => void }) {
  const { goal, openSignIn, guest } = useApp();
  const [profile, setProfile] = useState<PublicProfileData | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [respect, setRespect] = useState({ count: 0, tapped: false, busy: false });

  useEffect(() => {
    let alive = true;
    setState('loading');
    apiGet(`/api/u/${encodeURIComponent(handle)}`)
      .then((data: PublicProfileData) => {
        if (!alive) return;
        setProfile(data);
        setRespect((prev) => ({ ...prev, count: Number(data.respectCount) || 0 }));
        setState('ready');
      })
      .catch((error: { status?: number }) => {
        if (!alive) return;
        setState(error?.status === 404 ? 'missing' : 'error');
      });
    return () => { alive = false; };
  }, [handle]);

  const tapRespect = useCallback(async () => {
    if (!profile || respect.tapped || respect.busy) return;
    setRespect((prev) => ({ ...prev, busy: true }));
    try {
      const data = await apiPost(`/api/u/${encodeURIComponent(profile.handle)}/respect`);
      setRespect({ count: Number(data.respectCount) || respect.count + 1, tapped: true, busy: false });
    } catch (error) {
      const body = (error as { body?: { alreadyTapped?: boolean; respectCount?: number } }).body;
      if (body?.alreadyTapped) setRespect({ count: Number(body.respectCount) || respect.count, tapped: true, busy: false });
      else setRespect((prev) => ({ ...prev, busy: false }));
    }
  }, [profile, respect]);

  const challenge = () => {
    if (!profile) return;
    const seed = generateDuelSeed();
    window.location.assign(`/?duel=${seed}&w=${goal}&f=mixed&p=chill`);
  };

  if (state === 'loading') {
    return <div className="pf-public-page"><div className="pf-public-inner"><p className="pf-public-loading">Pulling the dossier…</p></div></div>;
  }
  if (state !== 'ready' || !profile) {
    return (
      <div className="pf-public-page">
        <div className="pf-public-inner pf-public-empty">
          <h1>{state === 'missing' ? 'No such profile.' : 'The profile could not load.'}</h1>
          <p>Check the handle, or head back and keep learning.</p>
          <button type="button" className="btn btn-primary" onClick={onExit}>Back to EduSwarm <ArrowRight size={14} aria-hidden /></button>
        </div>
      </div>
    );
  }

  const joined = profile.createdAt
    ? new Date(profile.createdAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }).toUpperCase()
    : '2026';
  const grid = (profile.statGrid?.length ? profile.statGrid : ['chapters_lit', 'attempts', 'accuracy', 'total_xp']).slice(0, 4);
  const pinned = profile.medals.filter((medal) => profile.pinnedMedals.includes(medal.id)).slice(0, 3);
  const faceId = String(profile.avatar?.base || '').startsWith('face:') ? String(profile.avatar.base).slice(5) : undefined;

  return (
    <div className="pf-public-page">
      <div className="pf-public-inner">
        <header className="pf-public-top">
          <button type="button" className="pf-public-brand" onClick={onExit}><ArrowLeft size={15} aria-hidden /> eduSwarm</button>
          {!guest
            ? <span className="pf-public-pill">Public dossier</span>
            : <button type="button" className="pf-public-pill btn-ghost" onClick={() => openSignIn(true)}>Sign in</button>}
        </header>

        <main className="pf-hero pf-public-hero">
          <div className="pf-hero-cover">
            <LivingCover id={profile.equipped.cover} frameId={profile.equipped.coverFrame} name={profile.name} handle={profile.handle} stats={{
              chapters_lit: profile.stats.chapters_lit,
              commits_shipped: profile.stats.commits_shipped,
              accuracy: profile.stats.accuracy,
              peak_streak: profile.stats.peak_streak,
              handle: profile.handle,
            }} />
            <span className="pf-since">SINCE {joined}</span>
            <span className="pf-cover-scrim" aria-hidden />
          </div>
          <div className="pf-hero-avatar-row">
            <FramedAvatar
              size={92}
              frameId={profile.equipped.pfpFrame}
              streakTotem={profile.streakTotem}
              streakDays={profile.streak.count}
              peakStreak={profile.streak.peakStreak}
              streakFrozen={profile.streak.frozen}
              cornerStampId={profile.equipped.cornerStamp}
              label={profile.name}
              src={profile.avatar?.photo || null}
              fallback={<span className="pf-mono">{profile.name.slice(0, 1).toUpperCase()}</span>}
            />
          </div>
          <div className="pf-hero-identity">
            <div className="pf-name-row">
              <h1>{profile.name}</h1>
              <TitlePlaque
                titleId={profile.title?.id}
                label={profile.title?.label}
                silhouette={profile.title?.silhouette}
                ornamentId={profile.title?.ornament}
              />
            </div>
            <p className="pf-handle">@{profile.handle} · {profile.streak.count}-day streak{profile.streak.frozen ? ' · frozen' : ''}</p>
            {profile.bio && <p className="pf-bio">{profile.bio}</p>}
            <RespectBubble
              vibeText={profile.equipped.vibeText}
              respectCount={respect.count}
              tapped={respect.tapped}
              busy={respect.busy}
              onRespect={tapRespect}
            />
          </div>
        </main>

        <section className="pf-stat-grid" aria-label="Stats">
          {grid.map((id) => {
            const value = statValue(profile.stats, id);
            return (
              <div key={id} className="pf-stat-cell">
                <b>{formatStat(id, value)}</b>
                <small>{metricLabel(id)}</small>
              </div>
            );
          })}
        </section>

        {(profile.shippedBuilds?.length || 0) > 0 && (
          <section className="pf-builds" aria-label="Shipped builds">
            <h2>Shipped builds</h2>
            <div className="pf-build-grid">
              {(profile.shippedBuilds || []).map((build) => (
                <ShippedBuildPlaque key={build.id} build={build} />
              ))}
            </div>
          </section>
        )}

        {pinned.length > 0 && (
          <section className="pf-public-medals" aria-label="Pinned medals">
            {pinned.map((medal) => (
              <div key={medal.id} className="pf-public-medal">
                <EvolvingMedal medal={medal} size={44} />
                <small>{medal.name} · {medal.tierName || 'Unearned'}</small>
              </div>
            ))}
          </section>
        )}

        <div className={cx('pf-public-chart')} aria-hidden>
          <span className="pf-chart-rule" />
          <span className="pf-chart-label">FIELD NOTES · {profile.stats.chapters_lit || 0} CHAPTERS · {profile.stats.duels_won || 0} DUELS WON</span>
        </div>
      </div>

      <footer className="pf-public-footer">
        <div className="pf-public-footer-inner">
          <p><b>Built on EduSwarm</b> · Challenge @{profile.handle} to a 60s Duel</p>
          <button type="button" className="btn btn-primary" onClick={challenge}>
            <Swords size={15} aria-hidden /> Challenge <span className="pf-footer-handle">@{profile.handle}</span>
          </button>
        </div>
      </footer>
    </div>
  );
}


/** Verified Build Plaque (Phase 3): architecture diagram, commit proof,
 *  concepts mastered, read-only file explorer, live GitHub link. */
function ShippedBuildPlaque({ build }: { build: ShippedBuild }) {
  const [filesOpen, setFilesOpen] = useState(false);
  return (
    <article className="pf-build-plaque">
      <header>
        <b>{build.title}</b>
        <span className="pf-build-badge"><CheckCircle2 size={13} aria-hidden /> E2E verified</span>
      </header>
      <p className="muted">{build.pitch}</p>
      {build.mermaidDiagram && <Mermaid chart={build.mermaidDiagram} chartId={`ship-${build.id}`} title={build.title} />}
      <p className="pf-build-meta">
        {build.commitCount} verified commit{build.commitCount === 1 ? '' : 's'} · {build.checksPassedCount} checks passed · {build.runtime}
      </p>
      {build.concepts.length > 0 && (
        <p className="pf-build-concepts">{build.concepts.join(' · ')}</p>
      )}
      <div className="pf-build-actions">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFilesOpen(true)}>
          <FileCode2 size={14} aria-hidden /> Files ({build.filePaths.length})
        </button>
        {build.githubRepoUrl && (
          <a className="btn btn-ghost btn-sm" href={build.githubRepoUrl} target="_blank" rel="noreferrer noopener">
            <GitBranch size={14} aria-hidden /> GitHub
          </a>
        )}
      </div>
      {filesOpen && (
        <div className="pf-build-files" role="dialog" aria-label={`Files in ${build.title}`}>
          <header>
            <b>{build.title} — files</b>
            <button type="button" className="icon-btn" aria-label="Close file list" onClick={() => setFilesOpen(false)}><X size={15} /></button>
          </header>
          <ul>
            {build.filePaths.map((path) => <li key={path}><code>{path}</code></li>)}
          </ul>
        </div>
      )}
    </article>
  );
}
