/**
 * In-app reader. The API fetches and extracts the article; we render it with
 * the publisher and author credited, and keep the original one tap away.
 */
import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Star } from 'lucide-react';
import { apiGet } from '../lib/api';
import { cx } from '../lib/format';
import { Sheet } from '../motion/primitives';
import { Button, Skeleton } from './primitives';
import { RichText } from './RichText';

type Article = {
  url: string; finalUrl: string; title: string; byline: string; authorUrl?: string; publisher: string;
  publishedAt?: string; image?: string;
  excerpt: string; markdown: string; wordCount: number; readingMinutes: number;
  extracted: boolean; fetchedAt: string;
};

function formatPublished(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function initialsOf(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || '?';
}

/** Extracted pages usually repeat their title as the first heading; the sheet header already shows it. */
function stripLeadingTitle(markdown: string, title: string): string {
  const match = markdown.match(/^\s*#\s+(.+?)\s*\n+/);
  if (!match) return markdown;
  const norm = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  return norm(match[1]) === norm(title) ? markdown.slice(match[0].length) : markdown;
}

const SIZES = [
  { id: 'sm', label: 'A−', name: 'small' },
  { id: 'md', label: 'A', name: 'default' },
  { id: 'lg', label: 'A+', name: 'large' },
] as const;

export function ArticleReader({
  url, fallbackTitle, fallbackPublisher, saved, onToggleSave, onClose,
}: {
  url: string;
  fallbackTitle?: string;
  fallbackPublisher?: string;
  saved?: boolean;
  onToggleSave?: () => void;
  onClose: () => void;
}) {
  const [article, setArticle] = useState<Article | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [size, setSize] = useState<(typeof SIZES)[number]['id']>('md');
  const [progress, setProgress] = useState(0);
  const content = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    setArticle(null);
    setProgress(0);
    apiGet(`/api/reader?url=${encodeURIComponent(url)}`)
      .then((data) => { if (alive) setArticle(data); })
      .catch((e: Error) => { if (alive) setError(e?.message || 'The in-app reader could not open that page.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [url]);

  // Reading progress follows the sheet's own scroller, not the page behind it.
  useEffect(() => {
    const scroller = content.current?.closest('.sheet-body') as HTMLElement | null;
    if (!scroller) return undefined;
    const update = () => {
      const max = scroller.scrollHeight - scroller.clientHeight;
      setProgress(max > 0 ? Math.min(1, scroller.scrollTop / max) : 0);
    };
    update();
    scroller.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    if (content.current) observer.observe(content.current);
    return () => { scroller.removeEventListener('scroll', update); observer.disconnect(); };
  }, [article, error, loading]);

  const title = article?.title || fallbackTitle || 'Reading';
  const publisher = article?.publisher || fallbackPublisher || 'the publisher';

  return (
    <Sheet
      open
      onClose={onClose}
      title={title}
      eyebrow={article ? `${article.publisher} · ${article.readingMinutes} min read` : 'In-app reader'}
      size="sheet-full"
      className="reader-sheet"
      footer={(
        <div className="reader-actions">
          {onToggleSave && (
            <Button variant={saved ? 'soft' : 'secondary'} icon={<Star size={16} />} onClick={onToggleSave}>
              {saved ? 'Saved to my list' : 'Save to my list'}
            </Button>
          )}
          <a className="btn btn-ink" href={article?.finalUrl || url} target="_blank" rel="noreferrer noopener">
            Read original at {publisher}
            <ExternalLink size={15} />
          </a>
        </div>
      )}
    >
      <div className="reader-tools">
        <div className="reader-progress" aria-hidden><i style={{ transform: `scaleX(${progress})` }} /></div>
        <div className="reader-sizes" role="group" aria-label="Text size">
          {SIZES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={cx('reader-size', size === item.id && 'active')}
              aria-pressed={size === item.id}
              onClick={() => setSize(item.id)}
            >
              <span aria-hidden>{item.label}</span>
              <span className="sr-only">{item.name} text</span>
            </button>
          ))}
        </div>
        <span className="reader-percent num" aria-hidden>{Math.round(progress * 100)}%</span>
      </div>

      <div ref={content}>
        {loading && (
          <div className="reader-skeleton" aria-label="Loading article">
            <Skeleton kind="pill" /><Skeleton kind="title" /><Skeleton kind="title" className="short" />
            <Skeleton /><Skeleton /><Skeleton /><Skeleton className="short" />
          </div>
        )}

        {!loading && error && (
          <div className="reader-fallback">
            <p className="eyebrow">This page won’t open in-app</p>
            <h3>{fallbackTitle || 'Read the original'}</h3>
            <p>We couldn’t pull the text of this page into the reader. You can still open it at the publisher — the author keeps their layout, citations and media there.</p>
            <p className="muted reader-reason">Reason: {error}</p>
          </div>
        )}

        {!loading && article && (
          <article className={cx('reader-article', `reader-${size}`)}>
            <div className="reader-provenance">
              <span className="reader-avatar" aria-hidden>{initialsOf(article.byline || article.publisher)}</span>
              <div className="reader-prov-copy">
                <p className="reader-prov-main">
                  Originally by{' '}
                  {article.authorUrl ? (
                    <a href={article.authorUrl} target="_blank" rel="noopener noreferrer">{article.byline || article.publisher}</a>
                  ) : (
                    <b>{article.byline || article.publisher}</b>
                  )}
                  {' · '}{article.publisher}
                </p>
                <p className="reader-prov-meta">
                  {[formatPublished(article.publishedAt), `${article.readingMinutes} min read`].filter(Boolean).join(' · ')}
                </p>
              </div>
              <a className="btn btn-soft btn-sm reader-prov-link" href={article.finalUrl || url} target="_blank" rel="noreferrer noopener">
                Original <ExternalLink size={13} />
              </a>
            </div>
            {article.image && (
              <figure className="reader-hero-img">
                <img src={article.image} alt="" loading="lazy" referrerPolicy="no-referrer" />
              </figure>
            )}
            {!article.extracted && (
              <p className="banner banner-warning">
                <span>
                  <b>Partial extraction.</b> The publisher did not expose the full text to the reader, so this is the summary they provide.
                </span>
              </p>
            )}
            <RichText text={stripLeadingTitle(article.markdown, title)} headingBase={2} />
            <p className={cx('reader-copyright', 'muted')}>
              This page remains the property of {article.publisher}. EduSwarm presents an extracted reading view for study, with the original author
              and publisher credited. All rights belong to the original creator.
            </p>
          </article>
        )}
      </div>
    </Sheet>
  );
}
