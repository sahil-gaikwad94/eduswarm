/**
 * One discovery card. Reasons ("whyHere") are rendered verbatim from the API;
 * the UI never invents ranking explanations. Actions are gated by the card's
 * permittedActions (open/save/hide/report/transform). Follow and Read-here
 * are surface actions the API does not list, so they follow items 6/18.
 */
import type React from 'react';
import { useId, useRef, useState } from 'react';
import {
  Bookmark, BookmarkCheck, BookOpen, ExternalLink, EyeOff, Flag, Lightbulb, ShieldCheck, UserCheck, UserPlus, VolumeX,
} from 'lucide-react';
import { useApp } from '../../app/store';
import { MODEL_TIMEOUT_MS, apiGet, apiPost } from '../../lib/api';
import { cx, safeExternalHref } from '../../lib/format';
import { haptic } from '../../lib/haptics';
import { ArticleReader } from '../Reader';
import { Button, Card, useToast } from '../primitives';
import type { ExplainCacheEntry, FeedCard as FeedCardData, SwarmOriginal, TransformResponse } from './types';

const LANE_LABEL: Record<string, string> = {
  'worth-your-time': 'Worth your time',
  'watch-inspect': 'Watch / inspect',
  'research-radar': 'Research & radar',
  'swarm-original': 'Created by EduSwarm AI',
  'build-invitation': 'Build invitation',
  'curiosity': 'Curiosity',
};

const TYPE_LABEL: Record<string, string> = {
  article: 'Article', video: 'Video', paper: 'Paper', repo: 'Repository',
  release: 'Release', docs: 'Docs', original: 'Original', build: 'Build',
};

const OPEN_LABEL: Record<string, string> = {
  video: 'Watch', paper: 'Read paper', repo: 'Open repository', release: 'Release notes', build: 'Open',
};

const TRUST_CLASS: Record<string, string> = {
  high: 'pill-success', medium: 'pill-accent', low: 'pill-warning',
};

const HIDE_REASONS = ['Not relevant', 'Too basic', 'Off-topic', 'Broken link'] as const;

function humanDate(iso?: string): string {
  if (!iso) return '';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

type ExplainState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; text: string | null; summaryMode?: 'llm' | 'extractive' }
  | { kind: 'needs_attention'; reason: string }
  | { kind: 'error'; message: string };

export function FeedCard({ card, lead, saved, publisherFollowId, creatorFollowId, index, explainCache, onExplainCached, onToggleSave, onHide, onFollow, onFollowCreator, onMute, onTopicClick }: {
  card: FeedCardData;
  lead?: boolean;
  saved: boolean;
  publisherFollowId?: string;
  creatorFollowId?: string;
  index: number;
  explainCache?: ExplainCacheEntry;
  onExplainCached?: (candidateId: string, entry: ExplainCacheEntry) => void;
  onToggleSave: (card: FeedCardData, next: boolean) => Promise<void>;
  onHide: (card: FeedCardData, reason?: string) => Promise<void>;
  onFollow: (card: FeedCardData) => Promise<void>;
  onFollowCreator: (card: FeedCardData) => Promise<void>;
  onMute: (card: FeedCardData) => Promise<void>;
  onTopicClick?: (topic: string) => void;
}) {
  const { navigate } = useApp();
  const { toast } = useToast();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const panelId = `explain-${uid}`;
  const originalPanelId = `original-${uid}`;
  const hidePanelId = `hide-${uid}`;
  const [explain, setExplain] = useState<ExplainState>(() => {
    if (!explainCache) return { kind: 'idle' };
    // Tab switches unmount cards; the parent cache restores the last outcome.
    return explainCache.status === 'needs_attention'
      ? { kind: 'needs_attention', reason: explainCache.reason || 'This source could not be explained in-app. Open the original to read it.' }
      : { kind: 'ready', text: explainCache.summary || null, summaryMode: explainCache.summaryMode };
  });
  const [reporting, setReporting] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDone, setReportDone] = useState(false);
  const [reportError, setReportError] = useState('');
  const [busyKey, setBusyKey] = useState('');
  const [actionError, setActionError] = useState('');
  const [hiding, setHiding] = useState(false);
  const [hideReason, setHideReason] = useState<string>(HIDE_REASONS[0]);
  const [learning, setLearning] = useState(false);
  const [reading, setReading] = useState(false);
  const [originalOpen, setOriginalOpen] = useState(false);
  const [original, setOriginal] = useState<SwarmOriginal | null>(null);
  const [originalError, setOriginalError] = useState('');
  const [originalLoading, setOriginalLoading] = useState(false);
  // Synchronous guard: state alone cannot stop a same-tick double click.
  const busyRef = useRef<Set<string>>(new Set());
  // One idempotency key per Explain opening, reused while the panel stays open.
  const explainKeyRef = useRef<string | null>(null);

  const isOriginal = card.origin === 'swarm_original' || card.contentType === 'original';
  const unavailable = card.availability === 'unavailable';
  const href = safeExternalHref(card.canonicalUrl);
  const laneLabel = LANE_LABEL[card.lane] || card.lane;
  const openLabel = unavailable || !href ? 'Link unavailable' : (OPEN_LABEL[card.contentType] || 'Open original');
  const followed = Boolean(publisherFollowId);
  const creatorFollowed = Boolean(creatorFollowId);
  const showCreatorFollow = Boolean(card.author && card.author !== card.publisher && !isOriginal);
  const canReadHere = !isOriginal && !unavailable && ['article', 'docs', 'paper'].includes(card.contentType);

  // Old offline snapshots may lack permittedActions; treat missing as legacy-full.
  const permitted = new Set<string>(Array.isArray(card.permittedActions) ? card.permittedActions : ['open', 'save', 'hide', 'report', 'transform']);
  const can = (action: string) => permitted.has(action);

  const published = humanDate(card.publishedAt);
  const updated = card.updatedAt && card.updatedAt !== card.publishedAt ? humanDate(card.updatedAt) : '';
  const firstSeen = card.firstSeenAt && card.firstSeenAt !== card.publishedAt && card.firstSeenAt !== card.updatedAt ? humanDate(card.firstSeenAt) : '';
  const secondaryDates = [updated ? `Updated ${updated}` : '', firstSeen ? `First seen ${firstSeen}` : ''].filter(Boolean).join(' · ');

  const runAction = async (key: string, fn: () => Promise<void>) => {
    if (busyRef.current.has(key)) return;
    busyRef.current.add(key);
    setBusyKey(key);
    setActionError('');
    try { await fn(); } catch (error) {
      setActionError((error as Error)?.message || 'That action could not be completed.');
    } finally {
      busyRef.current.delete(key);
      setBusyKey('');
    }
  };

  const toggleSave = () => {
    haptic('select');
    void runAction('save', () => onToggleSave(card, !saved));
  };

  const newExplainKey = () => {
    const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    return `explain-${rand}`;
  };

  const explainNow = async (force = false) => {
    if (explain.kind === 'loading') return;
    // A forced retry must not reuse the idempotency key of the failed attempt:
    // the service replays by key before honoring force. Rotate the key so the
    // retry actually re-runs the transform with {force:true}.
    if (force || !explainKeyRef.current) explainKeyRef.current = newExplainKey();
    setExplain({ kind: 'loading' });
    try {
      const data = (await apiPost(
        `/api/discover/items/${encodeURIComponent(card.candidateId)}/transform`,
        force ? { force: true } : {},
        { timeoutMs: MODEL_TIMEOUT_MS, headers: { 'Idempotency-Key': explainKeyRef.current } },
      )) as TransformResponse;
      if (data.status === 'needs_attention') {
        const reason = data.reason || 'This source could not be explained in-app. Open the original to read it.';
        onExplainCached?.(card.candidateId, { artifactId: data.artifactId, status: 'needs_attention', reason });
        setExplain({ kind: 'needs_attention', reason });
      } else {
        const text = typeof data.summary === 'string' && data.summary.trim() ? data.summary : null;
        onExplainCached?.(card.candidateId, { artifactId: data.artifactId, status: 'ready', summary: text || undefined, summaryMode: data.summaryMode });
        setExplain({ kind: 'ready', text, summaryMode: data.summaryMode });
      }
    } catch (error) {
      setExplain({ kind: 'error', message: (error as Error)?.message || 'The explanation could not be prepared.' });
    }
  };

  const canLearnFromThis = Boolean(href) && card.origin !== 'swarm_original' && !isOriginal && !unavailable;

  const learnFromThis = async () => {
    if (learning || !href) return;
    setLearning(true);
    haptic('select');
    try {
      const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const data = await apiPost('/api/sources/import', { url: card.canonicalUrl }, { headers: { 'Idempotency-Key': `web-learn-${rand}` } }) as { sourceId?: string; deduplicated?: boolean };
      if (!data?.sourceId) throw new Error('The import did not return a source. Please try again.');
      try { sessionStorage.setItem('eduswarm.pendingSourceId', data.sourceId); } catch { /* private mode */ }
      toast({ text: data.deduplicated ? 'Already in your Source Library.' : 'Importing into your Source Library…', tone: 'success' });
      navigate('sources');
    } catch (error) {
      toast({ text: (error as Error)?.message || 'This could not be imported as a source — try again, or import the link from Source Library.', tone: 'error' });
    } finally {
      setLearning(false);
    }
  };

  const loadOriginal = async () => {
    const originalId = card.originalId || card.candidateId;
    setOriginalLoading(true);
    setOriginalError('');
    try {
      const data = (await apiGet(`/api/discover/originals/${encodeURIComponent(originalId)}`)) as SwarmOriginal;
      setOriginal(data);
    } catch (error) {
      setOriginal(null);
      setOriginalError((error as Error)?.message || 'This original could not be loaded.');
    } finally {
      setOriginalLoading(false);
    }
  };

  const submitReport = async (event: React.FormEvent) => {
    event.preventDefault();
    const reason = reportReason.trim();
    if (!reason) { setReportError('Tell us briefly why you are reporting this item.'); return; }
    setReportError('');
    try {
      await apiPost(`/api/discover/items/${encodeURIComponent(card.candidateId)}/report`, { reason });
      setReportDone(true);
      setReporting(false);
    } catch (error) {
      setReportError((error as Error)?.message || 'The report could not be saved.');
    }
  };

  const citedIds = original ? [...new Set(original.blocks.flatMap((block) => block.claimRefs || []))] : [];

  return (
    <Card pop={lead} className={cx('feed-card', lead && 'feed-card-lead', unavailable && 'feed-card-unavailable')} style={{ '--i': index } as React.CSSProperties}>
      <div className="resource-head">
        {isOriginal ? (
          <span className="pill pill-gold">Created by EduSwarm AI</span>
        ) : (
          <span className="pill pill-accent">{laneLabel}</span>
        )}
        <span className="pill">{TYPE_LABEL[card.contentType] || card.contentType}</span>
        {card.isExploration && <span className="pill">Exploration pick</span>}
        {card.availability === 'unverified' && <span className="pill">Not yet checked</span>}
        {unavailable && <span className="pill pill-warning">Link unavailable</span>}
        <span className="grow" />
        {card.trustTier && card.trustTier !== 'unknown' && (
          <span className={cx('pill', TRUST_CLASS[card.trustTier])}>
            <ShieldCheck size={12} aria-hidden /> {card.trustTier} trust
          </span>
        )}
      </div>

      <h2 className={lead ? 'feed-title-lg' : undefined}>{card.title}</h2>
      <p className="resource-publisher">
        {card.publisher}{card.author ? ` · ${card.author}` : ''}
      </p>
      {published && <p className="feed-date">Published {published}</p>}
      {secondaryDates && <p className="feed-date feed-date-secondary">{secondaryDates}</p>}
      {card.description && <p className="resource-blurb clamp-3">{card.description}</p>}
      {card.whyHere && <p className="feed-why">{card.whyHere}</p>}

      {(card.topics?.length || card.modules?.length) ? (
        <div className="feed-taxonomy" aria-label="Topics and modules">
          {card.topics?.map((topic) => (
            <button
              key={`topic-${topic}`}
              type="button"
              className="pill feed-topic"
              disabled={!onTopicClick}
              onClick={() => onTopicClick?.(topic)}
              aria-label={onTopicClick ? `Explore ${topic}` : topic}
            >
              {topic}
            </button>
          ))}
          {card.modules?.map((mod) => (
            <span key={`module-${mod}`} className="pill">{mod}</span>
          ))}
        </div>
      ) : null}

      {actionError && <p className="composer-notice" role="alert">{actionError}</p>}

      <div className="feed-actions">
        {isOriginal ? (
          <Button
            variant="secondary"
            size="sm"
            icon={<BookOpen size={14} aria-hidden />}
            aria-expanded={originalOpen}
            aria-controls={originalPanelId}
            disabled={originalLoading}
            onClick={() => {
              const next = !originalOpen;
              setOriginalOpen(next);
              if (next && !original && !originalLoading) void loadOriginal();
            }}
          >
            {originalLoading ? 'Loading…' : originalOpen ? 'Hide original' : 'Read'}
          </Button>
        ) : unavailable || !href ? (
          <Button variant="secondary" size="sm" disabled aria-label="Link unavailable">
            Link unavailable
          </Button>
        ) : (
          <a
            className="btn btn-secondary btn-sm feed-open"
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${openLabel}: ${card.title}`}
          >
            {openLabel} <ExternalLink size={14} aria-hidden />
          </a>
        )}

        {canReadHere && (
          <Button variant="ghost" size="sm" icon={<BookOpen size={15} aria-hidden />} onClick={() => setReading(true)}>
            Read here
          </Button>
        )}

        {canLearnFromThis && (
          <Button
            variant="soft"
            size="sm"
            icon={<BookOpen size={15} aria-hidden />}
            disabled={learning}
            onClick={() => void learnFromThis()}
            aria-label={`Learn from this: ${card.title}`}
          >
            {learning ? 'Importing…' : 'Learn from this'}
          </Button>
        )}

        {can('save') && (
          <Button
            variant={saved ? 'soft' : 'ghost'}
            size="sm"
            icon={saved ? <BookmarkCheck size={15} aria-hidden /> : <Bookmark size={15} aria-hidden />}
            aria-pressed={saved}
            disabled={busyKey === 'save'}
            onClick={toggleSave}
            aria-label={saved ? `Remove ${card.title} from Saved` : `Save ${card.title}`}
          >
            {saved ? 'Saved' : 'Save'}
          </Button>
        )}

        {!isOriginal && (
          <>
            <Button
              variant="ghost"
              size="sm"
              icon={followed ? <UserCheck size={15} aria-hidden /> : <UserPlus size={15} aria-hidden />}
              aria-pressed={followed}
              disabled={busyKey === 'follow'}
              onClick={() => void runAction('follow', () => onFollow(card))}
              aria-label={followed ? `Unfollow ${card.publisher}` : `Follow ${card.publisher}`}
            >
              {followed ? 'Following' : 'Follow'}
            </Button>
            {showCreatorFollow && (
              <Button
                variant="ghost"
                size="sm"
                icon={creatorFollowed ? <UserCheck size={15} aria-hidden /> : <UserPlus size={15} aria-hidden />}
                aria-pressed={creatorFollowed}
                disabled={busyKey === 'follow-creator'}
                onClick={() => void runAction('follow-creator', () => onFollowCreator(card))}
                aria-label={creatorFollowed ? `Unfollow ${card.author}` : `Follow author ${card.author}`}
              >
                {creatorFollowed ? 'Following author' : 'Follow author'}
              </Button>
            )}
          </>
        )}

        {can('transform') && !isOriginal && (
          <Button
            variant="ghost"
            size="sm"
            icon={<Lightbulb size={15} aria-hidden />}
            disabled={explain.kind === 'loading'}
            aria-expanded={explain.kind !== 'idle'}
            aria-controls={panelId}
            onClick={() => {
              if (explain.kind === 'loading') return;
              if (explain.kind === 'idle') void explainNow();
              else { setExplain({ kind: 'idle' }); explainKeyRef.current = null; }
            }}
          >
            {explain.kind === 'loading' ? 'Explaining…' : 'Explain'}
          </Button>
        )}

        {can('hide') && (
          <Button
            variant="ghost"
            size="sm"
            icon={<EyeOff size={15} aria-hidden />}
            disabled={busyKey === 'hide'}
            aria-expanded={hiding}
            aria-controls={hidePanelId}
            onClick={() => setHiding((value) => !value)}
            aria-label={`Hide ${card.title}`}
          >
            Hide
          </Button>
        )}

        {can('report') && (
          <Button
            variant="ghost"
            size="sm"
            icon={<Flag size={15} aria-hidden />}
            disabled={reportDone}
            aria-expanded={reporting}
            onClick={() => setReporting((value) => !value)}
            aria-label={`Report ${card.title}`}
          >
            {reportDone ? 'Reported' : 'Report'}
          </Button>
        )}

        {!isOriginal && (
          <Button
            variant="ghost"
            size="sm"
            icon={<VolumeX size={15} aria-hidden />}
            disabled={busyKey === 'mute'}
            onClick={() => void runAction('mute', () => onMute(card))}
            aria-label={`Mute ${card.publisher}`}
          >
            Mute {card.publisher}
          </Button>
        )}
      </div>

      {hiding && can('hide') && (
        <div className="feed-hide" id={hidePanelId} role="group" aria-label={`Hide reason for ${card.title}`}>
          <b>Hide this? Pick a reason</b>
          <div className="feed-hide-chips" role="radiogroup" aria-label="Hide reason">
            {HIDE_REASONS.map((reason) => (
              <button
                key={reason}
                type="button"
                role="radio"
                aria-checked={hideReason === reason}
                className={cx('chip', hideReason === reason && 'active')}
                onClick={() => setHideReason(reason)}
              >
                {reason}
              </button>
            ))}
          </div>
          <div className="feed-report-actions">
            <Button
              variant="secondary"
              size="sm"
              disabled={busyKey === 'hide'}
              onClick={() => void runAction('hide', async () => { await onHide(card, hideReason); setHiding(false); })}
            >
              Confirm hide
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setHiding(false)}>Cancel</Button>
          </div>
        </div>
      )}

      {isOriginal && originalOpen && (
        <div className="feed-explain" id={originalPanelId} role="region" aria-label={`Original: ${card.title}`}>
          <b>Created by EduSwarm AI</b>
          {originalLoading && <p>Loading the original…</p>}
          {originalError && (
            <>
              <p className="composer-notice" role="alert">{originalError}</p>
              <Button variant="secondary" size="sm" onClick={() => void loadOriginal()}>Try again</Button>
            </>
          )}
          {original && (
            <>
              {original.blocks.map((block, i) => (
                <p key={i}>{block.text}</p>
              ))}
              <p className="muted feed-note">
                Sources cited ({citedIds.length}): {citedIds.map((_, i) => `Source ${i + 1}`).join(', ') || 'none listed'}
              </p>
            </>
          )}
        </div>
      )}

      {explain.kind === 'ready' && (
        <div className="feed-explain" id={panelId} role="region" aria-label={`Explanation of ${card.title}`}>
          <b>Explanation</b>
          <p className="muted feed-note">
            {explain.summaryMode === 'llm' ? 'Written by EduSwarm AI from this source' : 'Extracted from this source'}
          </p>
          {explain.text ? (
            <p>{explain.text}</p>
          ) : (
            <p>An explanation was prepared for this item, but the service did not return its text. Open the original to read it.</p>
          )}
        </div>
      )}
      {explain.kind === 'needs_attention' && (
        <div className="feed-explain" id={panelId} role="region" aria-label={`Explanation unavailable for ${card.title}`}>
          <b>Explanation unavailable</b>
          <p>{explain.reason}</p>
          <Button variant="secondary" size="sm" onClick={() => void explainNow(true)}>Retry</Button>
        </div>
      )}
      {explain.kind === 'error' && (
        <div className="feed-explain feed-explain-error" id={panelId} role="alert">
          <b>Explanation failed</b>
          <p>{explain.message}</p>
          <Button variant="secondary" size="sm" onClick={() => void explainNow()}>Try again</Button>
        </div>
      )}

      {reporting && !reportDone && (
        <form className="feed-report" onSubmit={(event) => void submitReport(event)}>
          <label className="feed-report-label" htmlFor={`report-${card.candidateId}`}>
            Why are you reporting this?
          </label>
          <input
            id={`report-${card.candidateId}`}
            className="input"
            value={reportReason}
            onChange={(event) => setReportReason(event.target.value)}
            placeholder="Broken link, wrong topic, spam…"
            maxLength={500}
          />
          {reportError && <p className="composer-notice" role="alert">{reportError}</p>}
          <div className="feed-report-actions">
            <Button type="submit" variant="secondary" size="sm">Send report</Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setReporting(false)}>Cancel</Button>
          </div>
        </form>
      )}

      {reading && href && (
        <ArticleReader
          url={href}
          fallbackTitle={card.title}
          fallbackPublisher={card.publisher}
          saved={saved}
          onToggleSave={() => void runAction('save', () => onToggleSave(card, !saved))}
          onClose={() => setReading(false)}
        />
      )}
    </Card>
  );
}
