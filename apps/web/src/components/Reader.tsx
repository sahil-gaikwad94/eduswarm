/**
 * In-app reader. The API fetches and extracts the article; we render it with
 * the publisher and author credited, and keep the original one tap away.
 */
import { useEffect, useState } from 'react';
import { ExternalLink, Star } from 'lucide-react';
import { apiGet } from '../lib/api';
import { cx } from '../lib/format';
import { Sheet } from '../motion/primitives';
import { Button, Skeleton } from './primitives';
import { RichText } from './RichText';

type Article = {
  url: string; finalUrl: string; title: string; byline: string; publisher: string;
  excerpt: string; markdown: string; wordCount: number; readingMinutes: number;
  extracted: boolean; fetchedAt: string;
};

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

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    setArticle(null);
    apiGet(`/api/reader?url=${encodeURIComponent(url)}`)
      .then((data) => { if (alive) setArticle(data); })
      .catch((e: Error) => { if (alive) setError(e?.message || 'The in-app reader could not open that page.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [url]);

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
          <p>{error} You can still open the publisher’s page — the author keeps their layout, citations and media there.</p>
        </div>
      )}

      {!loading && article && (
        <article className="reader-article">
          {article.byline && <p className="reader-byline">By {article.byline}</p>}
          {!article.extracted && (
            <p className="banner banner-warning">
              <span>
                <b>Partial extraction.</b> The publisher did not expose the full text to the reader, so this is the summary they provide.
              </span>
            </p>
          )}
          <RichText text={article.markdown} />
          <p className={cx('reader-copyright', 'muted')}>
            This page remains the property of {article.publisher}. EduSwarm presents an extracted reading view for study, with the original author
            and publisher credited. All rights belong to the original creator.
          </p>
        </article>
      )}
    </Sheet>
  );
}
