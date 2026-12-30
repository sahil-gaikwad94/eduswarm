/**
 * In-app reader. The API fetches and extracts the article; we render it with
 * the publisher and author credited, and keep the original one tap away.
 *
 * Sprint 2: images route through the SSRF-safe API proxy, links to other
 * articles open as a stacked sheet instead of leaving the app, highlighted
 * passages can be asked about in Swarm Chat / minted as FSRS cards / saved
 * as notes, and scroll progress + highlights persist server-side.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, GraduationCap, Highlighter, Layers, MessageSquare, Star, X } from 'lucide-react';
import { API, apiGet, apiPost, apiPut } from '../lib/api';
import { cx, safeExternalHref } from '../lib/format';
import { useApp } from '../app/store';
import { Sheet } from '../motion/primitives';
import { Button, Marker, Skeleton } from './primitives';
import { RichText } from './RichText';
import { restoreHighlights, wrapTextOnce } from './TextHighlighter';

type Article = {
  url: string; finalUrl: string; canonicalUrl?: string; sourceTier?: string;
  title: string; byline: string; authorUrl?: string; publisher: string;
  publishedAt?: string; image?: string;
  excerpt: string; markdown: string; wordCount: number; readingMinutes: number;
  extracted: boolean; fetchedAt: string;
};

type Highlight = { id: string; text: string; note?: string; createdAt: string };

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

/** Route article images through the API proxy (registered server-side at extraction). */
export function proxiedImageUrl(raw: string): string {
  if (!/^https?:\/\//i.test(raw) || raw.includes('/api/reader/image')) return raw;
  return `${API}/api/reader/image?url=${encodeURIComponent(raw)}`;
}

function proxifyMarkdownImages(markdown: string): string {
  return markdown.replace(/(!\[[^\]]*\]\()(https?:[^)\s]+)(\))/g, (_m, a, url, b) => `${a}${proxiedImageUrl(url)}${b}`);
}

const SIZES = [
  { id: 'sm', label: 'A−', name: 'small' },
  { id: 'md', label: 'A', name: 'default' },
  { id: 'lg', label: 'A+', name: 'large' },
] as const;

export function ArticleReader({
  url, fallbackTitle, fallbackPublisher, saved, onToggleSave, onClose, onOpenLink,
}: {
  url: string;
  fallbackTitle?: string;
  fallbackPublisher?: string;
  saved?: boolean;
  onToggleSave?: () => void;
  onClose: () => void;
  /** Stack another article on top instead of leaving the app. */
  onOpenLink?: (href: string) => void;
}) {
  const { openChat, guest, topics, dashboard, choose, companionName } = useApp();
  const [article, setArticle] = useState<Article | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [size, setSize] = useState<(typeof SIZES)[number]['id']>('md');
  const [progress, setProgress] = useState(0);
  const content = useRef<HTMLDivElement>(null);
  const lastSavedScrollRef = useRef<{ at: number; pct: number }>({ at: 0, pct: 0 });
  const restoredForRef = useRef<string | null>(null);
  const pendingRestoreRef = useRef<number | null>(null);
  const [highlights, setHighlights] = useState<Highlight[]>([]);
  const [savedServer, setSavedServer] = useState<boolean | undefined>(undefined);
  const [selection, setSelection] = useState('');
  const [peerNotes, setPeerNotes] = useState<Array<{ id: string; authorName: string; body: string; passage: string; createdAt: string }>>([]);
  const [noteDraft, setNoteDraft] = useState('');
  const [barMessage, setBarMessage] = useState('');

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    setArticle(null);
    setProgress(0);
    setHighlights([]);
    setPeerNotes([]);
    setSavedServer(undefined);
    setSelection('');
    setBarMessage('');
    restoredForRef.current = null;
    apiGet(`/api/reader?url=${encodeURIComponent(url)}`)
      .then((data) => { if (alive) setArticle(data); })
      .catch((e: Error) => { if (alive) setError(e?.message || 'The in-app reader could not open that page.'); })
      .finally(() => { if (alive) setLoading(false); });
    if (!guest) {
      apiGet(`/api/reader/state?url=${encodeURIComponent(url)}`)
        .then((data) => {
          if (!alive) return;
          setHighlights(data.highlights || []);
          if (typeof data.saved === 'boolean' && data.saved) setSavedServer(true);
          if (!restoredForRef.current && Number(data.scrollPct) > 0) {
            restoredForRef.current = url;
            pendingRestoreRef.current = Number(data.scrollPct);
          }
        })
        .catch(() => { /* reading state is best-effort for guests/offline */ });
    }
    return () => { alive = false; };
  }, [url, guest]);

  // Apply a remembered scroll position once the article has actually rendered
  // (the state fetch routinely wins the race against the article fetch).
  useEffect(() => {
    if (!article || pendingRestoreRef.current === null) return undefined;
    const pct = pendingRestoreRef.current;
    pendingRestoreRef.current = null;
    const timer = window.setTimeout(() => {
      const scroller = content.current?.closest('.sheet-body') as HTMLElement | null;
      if (scroller) scroller.scrollTop = pct * Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [article]);

  const saveChainRef = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => {
    if (!article?.finalUrl) return undefined;
    let alive = true;
    apiGet(`/api/agora/annotations?anchorType=blog&anchorId=${encodeURIComponent(article.finalUrl)}`)
      .then((data) => { if (alive) setPeerNotes(data.annotations || []); })
      .catch(() => {});
    return () => { alive = false; };
  }, [article?.finalUrl]);

  const persistState = useCallback((patch: Record<string, unknown>) => {
    if (guest || !article?.finalUrl) return;
    // Serialize saves: concurrent PUTs read-modify-write the same document
    // server-side, so an unqueued scroll save could clobber a just-added highlight.
    saveChainRef.current = saveChainRef.current
      .then(() => apiPut('/api/reader/state', { url: article.finalUrl, ...patch }))
      .catch(() => {});
    void saveChainRef.current;
  }, [article, guest]);

  // Reading progress follows the sheet's own scroller, not the page behind it.
  useEffect(() => {
    const scroller = content.current?.closest('.sheet-body') as HTMLElement | null;
    if (!scroller) return undefined;
    const update = () => {
      const max = scroller.scrollHeight - scroller.clientHeight;
      const pct = max > 0 ? Math.min(1, scroller.scrollTop / max) : 0;
      setProgress(pct);
      const nowMs = Date.now();
      if (!guest && article && Math.abs(pct - lastSavedScrollRef.current.pct) > 0.03 && nowMs - lastSavedScrollRef.current.at > 2500) {
        lastSavedScrollRef.current = { at: nowMs, pct };
        persistState({ scrollPct: pct });
      }
    };
    update();
    scroller.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    if (content.current) observer.observe(content.current);
    return () => { scroller.removeEventListener('scroll', update); observer.disconnect(); };
  }, [article, error, loading, guest, persistState]);

  // Flush the final scroll position when the sheet closes/unmounts.
  useEffect(() => () => {
    if (article && !guest && lastSavedScrollRef.current.pct > 0) {
      void apiPut('/api/reader/state', { url: article.finalUrl, scrollPct: lastSavedScrollRef.current.pct }).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [article?.finalUrl]);

  // Select-to-Learn: capture selections made inside the article body.
  useEffect(() => {
    const onSelection = () => {
      const active = document.activeElement;
      if (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) return;
      const sel = window.getSelection();
      const text = sel?.toString().replace(/\s+/g, ' ').trim() || '';
      const anchor = sel?.anchorNode;
      const inside = Boolean(anchor && content.current?.contains(anchor));
      setSelection(inside && text.length >= 12 ? text.slice(0, 500) : '');
    };
    document.addEventListener('selectionchange', onSelection);
    return () => document.removeEventListener('selectionchange', onSelection);
  }, []);

  // Item 16: the selection bar dismisses on scroll (any scroller, capture).
  useEffect(() => {
    if (!selection) return undefined;
    const dismiss = () => { setSelection(''); setBarMessage(''); };
    window.addEventListener('scroll', dismiss, { passive: true, capture: true });
    return () => window.removeEventListener('scroll', dismiss, { capture: true });
  }, [selection]);

  const clearSelection = () => {
    window.getSelection()?.removeAllRanges();
    setSelection('');
    setBarMessage('');
    setNoteDraft('');
  };

  const mintCard = async () => {
    if (!selection || !article) return;
    try {
      const result = await apiPost('/api/reader/cards', { url: article.finalUrl, passage: selection });
      setBarMessage(result.created ? 'Card minted into your SRS deck.' : 'That card is already in your deck.');
    } catch (e) {
      setBarMessage((e as Error).message || 'That card could not be minted.');
    }
  };

  // Replay the Magic UI wash over saved highlights once the article paints.
  useEffect(() => {
    if (!article || !content.current) return;
    const raf = requestAnimationFrame(() => {
      restoreHighlights(content.current, highlights.map((h) => h.text));
    });
    return () => cancelAnimationFrame(raf);
  }, [article, highlights]);

  const addHighlight = async () => {
    if (!selection) return;
    const entry: Highlight = {
      id: `hl-${Date.now()}`,
      text: selection,
      ...(noteDraft.trim() ? { note: noteDraft.trim().slice(0, 1000) } : {}),
      createdAt: new Date().toISOString(),
    };
    const next = [...highlights, entry].slice(-100);
    setHighlights(next);
    persistState({ highlights: next });
    requestAnimationFrame(() => {
      if (content.current) wrapTextOnce(content.current, selection);
    });
    setBarMessage('Highlighted — saved to this article.');
    setNoteDraft('');
    clearSelection();
  };

  const addPeerNote = async () => {
    if (!selection || !article) return;
    if (!noteDraft.trim()) {
      setBarMessage('Write a short note first, then drop it as a peer note.');
      return;
    }
    try {
      const body = noteDraft.trim().slice(0, 1000);
      const data = await apiPost('/api/agora/annotations', {
        anchorType: 'blog', anchorId: article.finalUrl, passage: selection, body,
      });
      setPeerNotes((prev) => [data.annotation, ...prev]);
      setBarMessage('Peer note dropped in the margin.');
      setNoteDraft('');
    } catch (e) {
      setBarMessage((e as Error).message || 'That peer note could not be posted.');
    }
  };

  const removeHighlight = (id: string) => {
    const next = highlights.filter((h) => h.id !== id);
    setHighlights(next);
    persistState({ highlights: next });
  };

  const bridgeTopics = useMemo(() => {
    if (!article) return [];
    const headings = article.markdown
      .split('\n')
      .filter((line) => /^#{1,4}\s+/.test(line))
      .map((line) => line.replace(/^#{1,4}\s+/, ''))
      .join(' ');
    const haystack = `${article.title} ${headings}`.toLowerCase();
    const words = new Set(haystack.split(/[^a-z0-9]+/).filter((w) => w.length > 3));
    const scored = topics.map((topic) => {
      const topicWords = `${topic.title} ${topic.module}`.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3);
      const score = topicWords.reduce((n, w) => n + (words.has(w) ? 1 : 0), 0);
      const masteryRow = dashboard?.topicMastery?.find((m) => m.topicId === topic.id);
      const weak = Boolean(masteryRow && masteryRow.attempts > 0 && masteryRow.score < 55);
      return { topic, score, weak };
    }).filter((row) => row.score >= 2)
      .sort((a, b) => b.score - a.score);
    return scored.slice(0, 2);
  }, [article, topics, dashboard]);

  const title = article?.title || fallbackTitle || 'Reading';
  const publisher = article?.publisher || fallbackPublisher || 'the publisher';
  const isSaved = saved ?? savedServer ?? false;

  const toggleSaved = () => {
    const next = !isSaved;
    setSavedServer(next);
    if (onToggleSave) onToggleSave();
    persistState({ saved: next });
  };

  // Stacked zero-redirect: article links open in-app when a stack handler exists.
  const onArticleClick = (event: React.MouseEvent) => {
    if (!onOpenLink) return;
    const anchor = (event.target as HTMLElement).closest('a[href]') as HTMLAnchorElement | null;
    if (!anchor || anchor.closest('.reader-provenance')) return;
    const href = anchor.getAttribute('href') || '';
    if (!/^https?:\/\//i.test(href)) return;
    event.preventDefault();
    onOpenLink(href);
  };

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
          <Button variant={isSaved ? 'soft' : 'secondary'} icon={<Star size={16} />} onClick={toggleSaved}>
            {isSaved ? 'Saved to my list' : 'Save to my list'}
          </Button>
          <a className="btn btn-ink" href={safeExternalHref(article?.finalUrl || url)} target="_blank" rel="noreferrer noopener">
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
          <article className={cx('reader-article', `reader-${size}`)} onClickCapture={onArticleClick}>
            <div className="reader-provenance">
              <span className="reader-avatar" aria-hidden>{initialsOf(article.byline || article.publisher)}</span>
              <div className="reader-prov-copy">
                <p className="reader-prov-main">
                  Originally authored by{' '}
                  {safeExternalHref(article.authorUrl) ? (
                    <a href={safeExternalHref(article.authorUrl)} target="_blank" rel="noopener noreferrer">{article.byline || article.publisher}</a>
                  ) : (
                    <b>{article.byline || article.publisher}</b>
                  )}
                  {' · '}{article.publisher}
                </p>
                <p className="reader-prov-meta">
                  {[formatPublished(article.publishedAt), `${article.readingMinutes} min read`].filter(Boolean).join(' · ')}
                </p>
              </div>
              <a className="btn btn-soft btn-sm reader-prov-link" href={safeExternalHref(article.finalUrl || url)} target="_blank" rel="noreferrer noopener">
                Original <ExternalLink size={13} />
              </a>
            </div>
            {bridgeTopics.length > 0 && (
              <div className="reader-bridge" aria-label="Syllabus bridge">
                <span className="eyebrow">Syllabus bridge</span>
                {bridgeTopics.map(({ topic, weak }) => (
                  <button
                    key={topic.id}
                    type="button"
                    className={cx('chip chip-sm', weak && 'chip-warn')}
                    onClick={() => choose(topic)}
                    title={`Open ${topic.title} in your lesson studio`}
                  >
                    {topic.title}{weak ? ' · your weak spot' : ''}
                  </button>
                ))}
              </div>
            )}
            {article.image && (
              <figure className="reader-hero-img">
                <img src={proxiedImageUrl(article.image)} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
              </figure>
            )}
            {!article.extracted && (
              <p className="banner banner-warning">
                <span>
                  <b>Partial extraction.</b> The publisher did not expose the full text to the reader, so this is the summary they provide.
                </span>
              </p>
            )}
            <RichText text={proxifyMarkdownImages(stripLeadingTitle(article.markdown, title))} headingBase={2} />
            {highlights.length > 0 && (
              <section className="reader-highlights" aria-label="Your highlights">
                <p className="eyebrow">Your highlights · {highlights.length}</p>
                <ul>
                  {highlights.map((highlight) => (
                    <li key={highlight.id}>
                      <blockquote><Marker>{highlight.text}</Marker></blockquote>
                      {highlight.note && <p className="muted">{highlight.note}</p>}
                      <button type="button" className="icon-btn" aria-label="Remove highlight" onClick={() => removeHighlight(highlight.id)}>
                        <X size={13} />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {peerNotes.length > 0 && (
              <section className="reader-highlights" aria-label="Peer notes">
                <p className="eyebrow">Peer notes · {peerNotes.length}</p>
                <ul>
                  {peerNotes.map((note) => (
                    <li key={note.id}>
                      <b>{note.authorName}</b>
                      {note.passage && <blockquote>{note.passage}</blockquote>}
                      <p>{note.body}</p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <p className={cx('reader-copyright', 'muted')}>
              This page remains the property of {article.publisher}. EduSwarm presents an extracted reading view for study, with the original author
              and publisher credited. All rights belong to the original creator.
              {safeExternalHref(article.canonicalUrl) && article.canonicalUrl !== article.finalUrl && (
                <> Canonical source: <a href={safeExternalHref(article.canonicalUrl)} target="_blank" rel="noreferrer noopener">{article.canonicalUrl}</a>.</>
              )}
            </p>
          </article>
        )}
      </div>

      {selection && (
        <div className="reader-select-bar" role="toolbar" aria-label="Selection actions">
          <span className="reader-select-text">“{selection.slice(0, 90)}{selection.length > 90 ? '…' : ''}”</span>
          <input
            className="input reader-select-note"
            value={noteDraft}
            onChange={(event) => setNoteDraft(event.target.value)}
            placeholder="Note (optional)"
            aria-label="Highlight note"
            maxLength={1000}
          />
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => { openChat({ passage: selection }); clearSelection(); }}
          >
            <GraduationCap size={14} /> Ask {companionName}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void mintCard()}>
            <Layers size={14} /> Mint FSRS card
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void addHighlight()}>
            <Highlighter size={14} /> Highlight
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void addPeerNote()}>
            <MessageSquare size={14} /> Peer note
          </button>
          <button type="button" className="icon-btn" aria-label="Dismiss selection actions" onClick={clearSelection}>
            <X size={14} />
          </button>
          {barMessage && <span className="reader-select-msg" role="status">{barMessage}</span>}
        </div>
      )}
    </Sheet>
  );
}
