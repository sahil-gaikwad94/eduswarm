/**
 * Artifact reader: editorial document on paper. Content shapes mirror the
 * API validators exactly — block types render prose + citation chips,
 * quiz/flashcards are server-graded, experiments render their declarative
 * spec only. Nothing here executes or injects source HTML.
 */
import { useEffect, useState } from 'react';
import { ArrowLeft, ExternalLink, RefreshCw, ShieldAlert } from 'lucide-react';
import { apiGet } from '../../lib/api';
import { safeExternalHref } from '../../lib/format';
import { Banner, Button, Card, Empty, Skeleton } from '../primitives';
import { ConceptMap } from './ConceptMap';
import { ExperimentView } from './ExperimentView';
import { FlashcardDeck } from './FlashcardDeck';
import { QuizPlayer } from './QuizPlayer';
import { CitationChips, ModeBadge } from './shared';
import {
  TRANSFORM_LABEL, humanDate, youtubeVideoId,
  type PublicArtifact, type SourceDetailResponse,
} from './types';

function timestampChip(text: string): { stamp?: string; rest: string } {
  const match = /^\s*[\[(]\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*[\])]\s*/.exec(text);
  if (!match) return { rest: text };
  return { stamp: match[1], rest: text.slice(match[0].length) };
}

export function ArtifactReader({ artifactId, onBack, onCitation, onRetryForce, retryBusy }: {
  artifactId: string;
  onBack: () => void;
  onCitation?: (ref: string) => void;
  onRetryForce?: (artifact: PublicArtifact) => void;
  retryBusy?: boolean;
}) {
  const [artifact, setArtifact] = useState<PublicArtifact | null>(null);
  const [sourceTitle, setSourceTitle] = useState('');
  const [videoId, setVideoId] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    setArtifact(null);
    apiGet(`/api/artifacts/${encodeURIComponent(artifactId)}`)
      .then((data: PublicArtifact) => {
        if (!alive) return;
        setArtifact(data);
        setLoading(false);
        if (data.sourceId) {
          apiGet(`/api/sources/${encodeURIComponent(data.sourceId)}`)
            .then((detail: SourceDetailResponse) => {
              if (!alive) return;
              setSourceTitle(detail.source.title);
              setVideoId(youtubeVideoId(detail.source));
            })
            .catch(() => { /* the artifact itself already rendered; source extras are best-effort */ });
        }
      })
      .catch((e: Error) => {
        if (!alive) return;
        setError(e?.message || 'This creation could not be loaded. Check your connection and try again.');
        setLoading(false);
      });
    return () => { alive = false; };
  }, [artifactId, retryTick]);

  if (loading) {
    return (
      <div aria-busy="true" aria-label="Loading creation">
        <Skeleton kind="card" className="src-skeleton-doc" />
        <Skeleton kind="card" className="src-skeleton-doc" />
      </div>
    );
  }

  if (error || !artifact) {
    return (
      <Card>
        <Empty
          icon={<ShieldAlert size={26} />}
          title="This creation could not be loaded"
          text={error || 'It may have been deleted with its source.'}
          action={(
            <span className="src-reader-error-actions">
              <Button variant="secondary" onClick={() => setRetryTick((t) => t + 1)}>Retry</Button>
              <Button variant="ghost" icon={<ArrowLeft size={15} aria-hidden />} onClick={onBack}>Back to source</Button>
            </span>
          )}
        />
      </Card>
    );
  }

  const content = artifact.content || {};
  const title = content.title || TRANSFORM_LABEL[artifact.type] || 'Creation';
  const extractive = artifact.summaryMode === 'extractive' || Boolean(artifact.validation?.extractive) || Boolean(content.extractive);
  const needsAttention = artifact.status === 'needs_attention';
  const isBlockType = ['explain', 'lesson', 'brief', 'repoTour', 'videoGuide', 'compare'].includes(artifact.type);
  const showEmbed = Boolean(videoId) && artifact.type === 'videoGuide';

  return (
    <article className="src-reader">
      <div className="src-reader-top">
        <Button variant="ghost" size="sm" icon={<ArrowLeft size={15} aria-hidden />} onClick={onBack}>Back to source</Button>
        <span className="muted src-reader-top-title">{sourceTitle || 'Source'}</span>
      </div>

      <Card className="src-reader-doc">
        <header className="src-reader-head">
          <p className="stage-eyebrow src-reader-eyebrow">{TRANSFORM_LABEL[artifact.type] || artifact.type}</p>
          <h1 className="src-reader-title">{title}</h1>
          <div className="src-reader-badges">
            <ModeBadge mode={artifact.mode} extractive={extractive} />
            {artifact.mode && !extractive && <span className="muted src-mode-note">{artifact.mode === 'source_faithful' ? 'Sticks to what the source says.' : artifact.mode === 'tutor' ? 'Invented examples are labelled.' : 'Claims stay tied to their source.'}</span>}
            <span className="muted">Created {humanDate(artifact.createdAt)}</span>
            {artifact.workflowVersion && <span className="src-mono-sm">{artifact.workflowVersion}</span>}
          </div>
          {artifact.sourceRefs?.length > 0 && (
            <p className="src-reader-sources">
              Source:{' '}
              {artifact.sourceRefs.map((ref, i) => {
                const href = safeExternalHref(ref);
                return href
                  ? <a key={i} className="link" href={href} target="_blank" rel="noopener noreferrer">{ref} <ExternalLink size={12} aria-hidden /></a>
                  : <span key={i}>{ref}</span>;
              })}
            </p>
          )}
        </header>

        {needsAttention && (
          <Banner tone="warning" icon={<ShieldAlert size={16} aria-hidden />} title="Needs attention — this creation was not published as ready" action={onRetryForce ? (
            <Button variant="secondary" size="sm" icon={<RefreshCw size={14} aria-hidden />} disabled={retryBusy} onClick={() => onRetryForce(artifact)}>
              {retryBusy ? 'Retrying…' : 'Retry'}
            </Button>
          ) : undefined}>
            <span>
              {artifact.reason || 'Validation did not pass. You can retry, or open the source to read the material directly.'}
              {artifact.validation?.issues?.length ? ` Issues: ${artifact.validation.issues.join(' · ')}` : ''}
            </span>
          </Banner>
        )}

        {showEmbed && videoId && (
          <div className="src-video-embed">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${videoId}`}
              title="Video player"
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        )}

        {!content || (!artifact.summary && !Object.keys(content).length) ? (
          needsAttention ? (
            <p className="muted">No readable content was published for this creation. Retry it, or read the source itself.</p>
          ) : artifact.summary ? <p className="src-reader-prose">{artifact.summary}</p> : <p className="muted">This creation has no content to show yet.</p>
        ) : (
          <div className="src-reader-body">
            {artifact.type === 'quiz' && <QuizPlayer artifact={artifact} onCitation={onCitation} />}
            {artifact.type === 'flashcards' && <FlashcardDeck artifact={artifact} onCitation={onCitation} />}
            {artifact.type === 'conceptMap' && <ConceptMap artifact={artifact} onCitation={onCitation} />}
            {artifact.type === 'experiment' && <ExperimentView artifact={artifact} onCitation={onCitation} />}
            {artifact.type === 'ask' && (
              <div className="src-reader-prose-wrap">
                {content.abstained ? (
                  <div className="src-ask-abstained" role="status">
                    <b>This source doesn’t cover that</b>
                    <p>{artifact.reason || 'No passage in this source is relevant enough to answer that question.'}</p>
                  </div>
                ) : (
                  <>
                    <p className="src-reader-prose">{content.answer || artifact.summary}</p>
                    <CitationChips refs={content.claimRefs} onCitation={onCitation} label="Source passages for this answer" />
                  </>
                )}
              </div>
            )}
            {isBlockType && (
              <div className="src-reader-prose-wrap">
                {content.summary && <p className="src-reader-lede">{content.summary}</p>}
                {(content.blocks || []).map((block, i) => {
                  const stamped = artifact.type === 'videoGuide' ? timestampChip(block.text) : { rest: block.text };
                  return (
                    <p key={i} className="src-block">
                      {stamped.stamp && <span className="src-timestamp">{stamped.stamp}</span>}
                      <span>{stamped.rest}</span>{' '}
                      <CitationChips refs={block.claimRefs} onCitation={onCitation} label={`Source passages for passage ${i + 1}`} />
                    </p>
                  );
                })}
                {artifact.type === 'compare' && (
                  <p className="muted src-compare-note">The comparison service returns this as cited prose blocks. Each passage above carries its own source citation.</p>
                )}
                {artifact.type === 'repoTour' && (
                  <p className="muted src-compare-note">File and line detail lives in the cited source sections — open a citation to jump to that part of the repository.</p>
                )}
              </div>
            )}
            {artifact.type === 'challenge' && (
              <div className="src-reader-prose-wrap">
                {content.summary && <p className="src-reader-lede">{content.summary}</p>}
                <ol className="src-steps">
                  {(content.steps || []).map((step, i) => (
                    <li key={i}>
                      <span>{step.text}</span>{' '}
                      <CitationChips refs={step.claimRefs} onCitation={onCitation} label={`Source passages for step ${i + 1}`} />
                    </li>
                  ))}
                </ol>
              </div>
            )}
            {!isBlockType && !['quiz', 'flashcards', 'conceptMap', 'experiment', 'ask', 'challenge'].includes(artifact.type) && (
              <p className="src-reader-prose">{artifact.summary || 'This creation type cannot be rendered here yet. Open the source to read the material directly.'}</p>
            )}
          </div>
        )}
      </Card>
    </article>
  );
}
