/**
 * Responsive Craft reader.
 *
 * Phone (<768px): a draggable bottom sheet with a pill grip, 22px top radii,
 * safe-area padding, and dismiss on >500px/s downward velocity or >35%
 * (capped at 180px) displacement.
 * Desktop: a 580px right slide-over over a blurred backdrop.
 *
 * Field Notes stream from GET /articles/:id/stream while generating: the
 * headline and summary paint immediately and sections slot into skeletons
 * without layout shift. Any section can be expanded via POST /expand.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, Bookmark, BookmarkCheck, ChevronRight, Hammer, MessageCircle, RefreshCw, Sparkles, X } from 'lucide-react';
import { streamGet } from '../../../lib/sse';
import { apiGet, apiPost, MODEL_TIMEOUT_MS } from '../../../lib/api';
import { cx, newIdempotencyKey, safeExternalHref, timeAgo } from '../../../lib/format';
import { useMediaQuery } from '../../../motion/primitives';
import { RichText } from '../../../components/RichText';
import { useDialogFocus } from './dialog';
import { cardMeta, kindLabel, type CraftCard } from './model';

type StreamStatus = 'idle' | 'connecting' | 'generating' | 'ready' | 'failed' | 'stalled';

export type ArticleReaderSheetProps = {
  card: CraftCard | null;
  saved: boolean;
  onClose: () => void;
  onSave: (card: CraftCard) => void;
  onDiscuss: (card: CraftCard) => void;
  onBuild: (card: CraftCard) => void;
};

type Section = { heading: string; body: string };

export function ArticleReaderSheet({ card, saved, onClose, onSave, onDiscuss, onBuild }: ArticleReaderSheetProps) {
  const desktop = useMediaQuery('(min-width: 768px)');
  const reduced = useReducedMotion();
  const panelRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<AbortController | null>(null);
  const cardRef = useRef<CraftCard | null>(card);
  cardRef.current = card;

  const [sections, setSections] = useState<Section[]>([]);
  const [status, setStatus] = useState<StreamStatus>('idle');
  const [streamError, setStreamError] = useState('');
  const [expanding, setExpanding] = useState<string | null>(null);
  const [expandError, setExpandError] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  // Feed rows carry only the source blurb; the full article is extracted on
  // first open and cached server-side.
  const [fullText, setFullText] = useState<{ status: 'idle' | 'loading' | 'ready' | 'failed'; text?: string; error?: string }>({ status: 'idle' });
  const fullTextRef = useRef<AbortController | null>(null);
  // Manual drag (grip only): framer's drag applies touch-action to the whole
  // panel, which would kill scrolling inside the article. Pointer events on
  // the grip keep the body free to scroll.
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragOrigin = useRef<{ y: number; time: number } | null>(null);

  const open = Boolean(card);
  useDialogFocus(open, panelRef, onClose);

  const mergeSections = useCallback((incoming: Section[]) => {
    setSections((prev) => {
      const map = new Map(prev.map((section) => [section.heading.trim().toLowerCase(), section]));
      for (const section of incoming) {
        if (section.heading && section.body) map.set(section.heading.trim().toLowerCase(), section);
      }
      return [...map.values()];
    });
  }, []);

  const startStream = useCallback(() => {
    const target = cardRef.current;
    if (!target || target.kind !== 'field_note') return;
    streamRef.current?.abort();
    setStreamError('');
    setSections(target.sections || []);
    if (target.status === 'ready') { setStatus('ready'); return; }
    const controller = new AbortController();
    streamRef.current = controller;
    setStatus('connecting');
    let finished = false;
    streamGet(
      `/api/craft/read/articles/${encodeURIComponent(target.id)}/stream`,
      ({ event, data }) => {
        if (event === 'meta') setStatus(data?.status === 'ready' ? 'ready' : 'generating');
        else if (event === 'status') setStatus('generating');
        else if (event === 'section') mergeSections([{ heading: String(data?.heading || ''), body: String(data?.body || '') }]);
        else if (event === 'error') { finished = true; setStatus('failed'); setStreamError(String(data?.error || 'The note could not be generated.')); }
        else if (event === 'done') {
          finished = true;
          if (Array.isArray(data?.article?.sections)) mergeSections(data.article.sections);
          setStatus(data?.ok === false ? 'failed' : 'ready');
        }
      },
      controller.signal,
      120_000,
    ).then(() => {
      if (!finished && !controller.signal.aborted) setStatus('stalled');
    }).catch((error: any) => {
      if (controller.signal.aborted) return;
      setStatus('failed');
      setStreamError(String(error?.message || 'The note stream stopped.'));
    });
  }, [mergeSections]);

  // New card: reset scroll + stream.
  useEffect(() => {
    if (!card) return undefined;
    setExpanded(new Set());
    setExpandError('');
    setDragY(0);
    setDragging(false);
    dragOrigin.current = null;
    bodyRef.current?.scrollTo({ top: 0 });
    startStream();
    return () => {
      streamRef.current?.abort();
      streamRef.current = null;
    };
    // Streaming is keyed to the article identity only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card?.id]);

  useEffect(() => {
    fullTextRef.current?.abort();
    setFullText({ status: 'idle' });
    if (!card || card.kind === 'field_note' || card.kind === 'job') return undefined;
    if ((card.content || '').length >= 2500) return undefined;
    const controller = new AbortController();
    fullTextRef.current = controller;
    setFullText({ status: 'loading' });
    apiGet(`/api/craft/read/items/${encodeURIComponent(card.id)}/full`, { signal: controller.signal, timeoutMs: 90_000 })
      .then((data) => {
        if (controller.signal.aborted) return;
        const text = String(data?.text || '').trim();
        setFullText(text ? { status: 'ready', text } : { status: 'failed', error: 'The full article came back empty.' });
      })
      .catch((error: any) => {
        if (controller.signal.aborted) return;
        setFullText({ status: 'failed', error: String(error?.message || 'The full article could not be read.') });
      });
    return () => controller.abort();
    // Only the item identity drives extraction; the cached text lives on the row.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card?.id]);

  const deepen = async (section: Section) => {
    const target = cardRef.current;
    if (!target || expanding) return;
    setExpanding(section.heading);
    setExpandError('');
    try {
      const result = await apiPost(
        `/api/craft/read/articles/${encodeURIComponent(target.id)}/expand`,
        { focus: section.heading, goal: target.goal },
        { headers: { 'Idempotency-Key': newIdempotencyKey('craft-expand') }, timeoutMs: MODEL_TIMEOUT_MS },
      );
      if (result?.section) {
        mergeSections([result.section]);
        setExpanded((prev) => new Set(prev).add(section.heading.trim().toLowerCase()));
      }
      if (Array.isArray(result?.article?.sections)) mergeSections(result.article.sections);
    } catch (error: any) {
      setExpandError(String(error?.message || 'The deeper dive could not be written.'));
    } finally {
      setExpanding(null);
    }
  };

  if (typeof document === 'undefined') return null;

  const sourceUrl = safeExternalHref(card?.url);
  const meta = card ? cardMeta(card) : [];
  const generating = status === 'connecting' || status === 'generating';

  return createPortal(
    <AnimatePresence>
      {card && (
        <motion.div
          className="craft-reader-layer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <div className="craft-reader-backdrop" onClick={onClose} aria-hidden />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="craft-reader-title"
            className={cx('craft-reader', desktop ? 'is-desktop' : 'is-mobile')}
            initial={reduced ? { opacity: 0 } : desktop ? { x: '100%' } : { y: '100%' }}
            animate={reduced ? { opacity: 1 } : desktop ? { x: 0 } : { y: dragY }}
            exit={reduced ? { opacity: 0 } : desktop ? { x: '100%' } : { y: '100%' }}
            transition={dragging ? { duration: 0 } : { type: 'spring', stiffness: 360, damping: 34 }}
          >
            {!desktop && (
              <div
                className="craft-reader-grip-zone"
                aria-hidden
                onPointerDown={(event) => {
                  if (event.pointerType === 'mouse' && event.button !== 0) return;
                  event.currentTarget.setPointerCapture?.(event.pointerId);
                  dragOrigin.current = { y: event.clientY, time: performance.now() };
                  setDragging(true);
                }}
                onPointerMove={(event) => {
                  const origin = dragOrigin.current;
                  if (!origin) return;
                  const dy = event.clientY - origin.y;
                  setDragY(dy > 0 ? Math.min(dy, 320) : Math.max(dy * 0.2, -24));
                }}
                onPointerUp={(event) => {
                  const origin = dragOrigin.current;
                  dragOrigin.current = null;
                  setDragging(false);
                  if (!origin) return;
                  const dy = Math.max(0, event.clientY - origin.y);
                  const velocity = (dy / Math.max(1, performance.now() - origin.time)) * 1000;
                  const height = panelRef.current?.offsetHeight || 1;
                  setDragY(0);
                  if (velocity > 500 || dy > Math.min(180, height * 0.35)) onClose();
                }}
                onPointerCancel={() => { dragOrigin.current = null; setDragging(false); setDragY(0); }}
                onLostPointerCapture={() => { dragOrigin.current = null; setDragging(false); setDragY(0); }}
              >
                <span className="craft-reader-grip" />
              </div>
            )}

            <header className="craft-reader-head">
              <div className="craft-reader-kicker">
                <span>{kindLabel(card.kind)}{card.sourceName ? ` · ${card.sourceName}` : ''}</span>
                {card.publishedAt && <span>{timeAgo(card.publishedAt)}</span>}
              </div>
              <button type="button" className="icon-btn craft-reader-close" onClick={onClose} aria-label="Close reader">
                <X size={16} />
              </button>
            </header>

            <div className="craft-reader-body" ref={bodyRef}>
              <h1 id="craft-reader-title" className="craft-reader-title">{card.title}</h1>
              {card.summary && <p className="craft-reader-summary">{card.summary}</p>}
              {meta.length > 0 && (
                <p className="craft-reader-meta">{meta.map((entry, index) => <span key={`${entry}-${index}`}>{entry}</span>)}</p>
              )}

              {card.kind === 'job' && (
                <div className="craft-reader-job">
                  {card.location && <span>{card.location}</span>}
                  {card.remote && <span>Remote</span>}
                  {card.employmentType && <span>{card.employmentType}</span>}
                  {card.salary && <span>{card.salary}</span>}
                  {sourceUrl && (
                    <a className="craft-action good" href={sourceUrl} target="_blank" rel="noopener noreferrer">
                      Apply <ArrowUpRight size={12} aria-hidden />
                    </a>
                  )}
                </div>
              )}

              {card.kind === 'field_note' ? (
                <div className="craft-reader-sections">
                  {sections.map((section) => {
                    const key = section.heading.trim().toLowerCase();
                    const isExpanded = expanded.has(key);
                    return (
                      <section key={key} className="craft-reader-section">
                        <div className="craft-reader-section-head">
                          <h2>{section.heading}</h2>
                          <button
                            type="button"
                            className="craft-deepen"
                            disabled={Boolean(expanding) || isExpanded}
                            onClick={() => void deepen(section)}
                          >
                            {expanding === section.heading ? 'Expanding…' : isExpanded ? 'Deepened' : 'Go deeper'}
                            <ChevronRight size={12} aria-hidden />
                          </button>
                        </div>
                        <RichText text={section.body} headingBase={2} />
                      </section>
                    );
                  })}
                  {generating && (
                    <>
                      <p className="craft-reader-status" role="status">Writing this note from your progress…</p>
                      <div className="craft-reader-skeleton" aria-hidden>
                        <div className="sk-line sk-w-80" />
                        <div className="sk-line sk-w-full" />
                        <div className="sk-line sk-w-60" />
                      </div>
                    </>
                  )}
                  {status === 'failed' || status === 'stalled' ? (
                    <div className="craft-reader-stream-error" role="alert">
                      <span>{streamError || (status === 'stalled' ? 'The note stopped mid-stream.' : 'The note could not be written.')}</span>
                      <button type="button" className="craft-action quiet" onClick={startStream}>
                        <RefreshCw size={12} aria-hidden /> Retry
                      </button>
                    </div>
                  ) : null}
                  {(card.evidence || []).length > 0 && (
                    <section className="craft-reader-evidence">
                      <h2>Evidence</h2>
                      <ul>
                        {(card.evidence || []).map((entry, index) => {
                          const href = safeExternalHref(entry.url);
                          return (
                            <li key={`${entry.title}-${index}`}>
                              {href ? <a href={href} target="_blank" rel="noopener noreferrer">{entry.title} <ArrowUpRight size={11} aria-hidden /></a> : entry.title}
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  )}
                </div>
              ) : (
                <div className="craft-reader-article">
                  {fullText.status === 'loading' && (
                    <div className="craft-reader-fetching" role="status">
                      <span className="craft-reader-fetching-line" aria-hidden />
                      <span>Fetching the full article…</span>
                    </div>
                  )}
                  {fullText.status === 'failed' && (
                    <p className="craft-reader-extract-note">
                      Full text unavailable — showing the source summary. {fullText.error}
                    </p>
                  )}
                  {fullText.status === 'ready' ? (
                    <RichText text={fullText.text || ''} headingBase={2} />
                  ) : card.content ? (
                    <RichText text={card.content} headingBase={2} />
                  ) : fullText.status !== 'loading' ? (
                    <p className="craft-reader-empty">This item carries only a summary. Open the source to read the rest.</p>
                  ) : null}
                  {card.insights.length > 0 && (
                    <aside className="craft-reader-insights">
                      <h2><Sparkles size={13} aria-hidden /> Takeaways</h2>
                      <ul>{card.insights.map((insight, index) => <li key={index}>{insight}</li>)}</ul>
                    </aside>
                  )}
                </div>
              )}

              {expandError && <p className="craft-reader-stream-error" role="alert">{expandError}</p>}
            </div>

            <footer className="craft-reader-foot">
              <div className="craft-reader-foot-left">
                <button type="button" className={cx('craft-action quiet', saved && 'is-saved')} onClick={() => onSave(card)} aria-pressed={saved}>
                  {saved ? <BookmarkCheck size={13} aria-hidden /> : <Bookmark size={13} aria-hidden />}
                  {saved ? 'Saved' : 'Save'}
                </button>
                <button type="button" className="craft-action quiet" onClick={() => onDiscuss(card)}>
                  <MessageCircle size={13} aria-hidden /> Ask the Dean
                </button>
                {card.kind !== 'job' && (
                  <button type="button" className="craft-action quiet" onClick={() => onBuild(card)}>
                    <Hammer size={13} aria-hidden /> Build preview
                  </button>
                )}
              </div>
              {sourceUrl && (
                <a className="craft-reader-source" href={sourceUrl} target="_blank" rel="noopener noreferrer">
                  Source <ArrowUpRight size={12} aria-hidden />
                </a>
              )}
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
