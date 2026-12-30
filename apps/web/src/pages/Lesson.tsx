/**
 * Lesson — a place. One screen, one job: read this chapter and light it. The
 * rail carries orientation (section spy, mastery, optional AI expansion);
 * everything that writes — notes, doubts, completion — sits with the content
 * it belongs to.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, BookOpen, Brain, Check, Clock, Compass, ExternalLink, Highlighter, List, MessageSquare, Play, ShieldCheck, Sparkles, X, Zap,
} from 'lucide-react';
import { useApp } from '../app/store';
import type { Topic } from '../app/types';
import { MODEL_TIMEOUT_MS, apiGet, apiPost, apiPut } from '../lib/api';
import { BAND_LABEL, clamp, cx, formatShortcut, masteryBand, safeExternalHref } from '../lib/format';
import { celebrate, originOf } from '../motion/celebrate';
import { HoldButton, Ring } from '../motion/primitives';
import { Banner, Button, Card, Empty, Mood, ScrollProgress, Skeleton, XpPop, useToast } from '../components/primitives';
import { ArticleReader } from '../components/Reader';
import { applyHighlightRange, loadHighlights, restoreHighlights, saveHighlightText } from '../components/TextHighlighter';
import { CodeBlock, Mermaid, RichText, PlainText } from '../components/RichText';
import { StudyText } from '../components/StudyText';
import { FeynmanPanel } from '../components/FeynmanPanel';
import { StudioDrawer, type StudioTab } from '../components/StudioDrawer';
import { SwarmJobCard } from '../components/SwarmJobCard';
import { sectionTerms } from '../lib/study';

const PROMPTS = ['Why does this fail on empty input?', 'Give me a worked example', 'What is the usual exam trap?'];

type DoubtAnswer = { answer: string; related?: Array<{ id: string; question: string; explanation: string }> };

function readChecks(topicId: string): number[] {
  try { return JSON.parse(localStorage.getItem(`eduswarm.cheat.${topicId}`) || '[]'); } catch { return []; }
}

export function Lesson() {
  const { selected, pack, job, jobError, topics, completed, mastery, guest, start, activateEdition, complete, choose, navigate, requireAccount, clearJobError, openChat, companionName, setImmersive } = useApp();
  const { toast } = useToast();
  const articleRef = useRef<HTMLElement>(null);
  const touchXRef = useRef<number | null>(null);
  const completeRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [editions, setEditions] = useState<any[]>([]);
  const [editionBusy, setEditionBusy] = useState(false);
  const [plannedManifest, setPlannedManifest] = useState<any>(null);
  const [comparison, setComparison] = useState<Record<string, any>>({});
  const [bannerOpen, setBannerOpen] = useState(true);
  const [checks, setChecks] = useState<number[]>([]);
  const [readSize, setReadSize] = useState<'sm' | 'md' | 'lg'>(() => {
    try { const saved = localStorage.getItem('eduswarm.read'); return saved === 'sm' || saved === 'lg' ? saved : 'md'; } catch { return 'md'; }
  });
  const [notes, setNotes] = useState('');
  const [noteState, setNoteState] = useState<'idle' | 'dirty' | 'saving' | 'saved'>('idle');
  const [doubt, setDoubt] = useState('');
  const [doubtBusy, setDoubtBusy] = useState(false);
  const [doubtAnswer, setDoubtAnswer] = useState<DoubtAnswer | null>(null);
  const [videos, setVideos] = useState<Array<{ title: string; publisher?: string; kind?: string; url: string }>>([]);
  const [source, setSource] = useState<{ url: string; title: string; publisher?: string } | null>(null);
  const [xpPop, setXpPop] = useState(false);
  const [selText, setSelText] = useState('');
  const selRangeRef = useRef<Range | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<StudioTab>('notes');
  const [annotCounts, setAnnotCounts] = useState<Record<number, number>>({});
  const [tocOpen, setTocOpen] = useState(false);

  const topicId = selected?.id || '';

  // Reader immersion: the dock/sidebar step aside so lesson text is never
  // covered by chrome (restored on unmount).
  useEffect(() => {
    setImmersive(true);
    return () => setImmersive(false);
  }, [setImmersive]);

  useEffect(() => {
    if (!topicId || guest) { setAnnotCounts({}); return undefined; }
    let alive = true;
    apiGet(`/api/agora/annotations?anchorType=lesson&anchorId=${encodeURIComponent(topicId)}`)
      .then((data) => {
        if (!alive) return;
        const counts: Record<number, number> = {};
        for (const note of data.annotations || []) {
          const match = /#s(\d+)/.exec(String(note.anchorId || ''));
          const idx = match ? Number(match[1]) : -1;
          counts[idx] = (counts[idx] || 0) + 1;
        }
        setAnnotCounts(counts);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [topicId, guest]);
  const sections: Array<{ heading: string; body: string }> = pack?.notes?.sections || [];
  const progress = sections.length ? Math.min(1, (active + 1) / sections.length) : 0;
  const isLocal = Boolean(pack && (pack.local || pack.guest || pack.baseline || pack.verification?.status === 'local' || pack.verification?.status === 'fallback'));
  const sourceRefs = (pack?.verification?.sourceRefs || []).filter((ref: { url?: string }) => /^https?:/i.test(String(ref.url || '')));
  const score = mastery.get(topicId)?.score ?? 0;
  const isComplete = completed.has(topicId);
  // The chapter's place in the whole map — the big number on the spine.
  // The chapter sits inside a book (its subject): volume number, cover stock and
  // the chapter's place in that book.
  const book = useMemo(() => {
    const modules = [...new Set(topics.map((topic) => topic.module))];
    const bookIndex = modules.indexOf(selected?.module || '');
    const siblingsInBook = topics.filter((topic) => topic.module === selected?.module);
    const chapterInBook = siblingsInBook.findIndex((topic) => topic.id === topicId) + 1;
    return {
      index: Math.max(0, bookIndex),
      chapter: Math.max(1, chapterInBook),
      total: siblingsInBook.length,
      cover: Math.max(0, bookIndex) % 6,
    };
  }, [topics, selected?.module, topicId]);

  const chapterNo = String(book.chapter).padStart(2, '0');

  const pickReadSize = (size: 'sm' | 'md' | 'lg') => {
    setReadSize(size);
    try { localStorage.setItem('eduswarm.read', size); } catch { /* private mode */ }
  };

  /** Bolded ideas inside one part, used as recall prompts. */
  const partTerms = (body: string) => sectionTerms(body, 4);

  /** Rough reading time for a section: 220 words a minute, rounded up. */
  const sectionMinutes = (body: string) => Math.max(1, Math.round(String(body).split(/\s+/).length / 220));

  // Key terms and a one-line recap, both derived from the chapter itself.
  const termDefs = useMemo(() => {
    const cleanLine = (text: string) => text.replace(/```[\s\S]*?```/g, ' ').replace(/\*\*|`|^#+\s*/gm, '').replace(/\s+/g, ' ').trim();
    const found: Array<{ term: string; def: string }> = [];
    const seen = new Set<string>();
    for (const section of sections) {
      const body = String(section.body);
      body.replace(/\*\*([^*\n]{2,40})\*\*/g, (_match, term: string) => {
        const name = term.trim();
        const key = name.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          const sentences = cleanLine(body).split('. ');
          const hit = sentences.find((line) => line.toLowerCase().includes(key));
          const def = hit ? `${hit.trim()}${hit.trim().endsWith('.') ? '' : '.'}` : section.heading;
          found.push({ term: name, def: def.length > 160 ? `${def.slice(0, 157)}…` : def });
        }
        return '';
      });
      if (found.length >= 20) break;
    }
    return found.slice(0, 20);
  }, [sections]);

  const recap = useMemo(
    () =>
      sections.map((section) => {
        const clean = String(section.body)
          .replace(/```[\s\S]*?```/g, ' ')
          .replace(/\*\*|`|^#+\s*/gm, '')
          .replace(/\s+/g, ' ')
          .trim();
        const stop = clean.indexOf('. ');
        const line = stop > 40 ? clean.slice(0, stop + 1) : clean.slice(0, 160);
        return { heading: section.heading, line };
      }),
    [sections],
  );

  const siblings = useMemo(() => (selected ? topics.filter((topic) => topic.module === selected.module) : []), [topics, selected]);
  const position = siblings.findIndex((topic) => topic.id === topicId);
  const prev = position > 0 ? siblings[position - 1] : null;
  const next = position >= 0 && position < siblings.length - 1 ? siblings[position + 1] : null;

  // Item 16: the selection bar must not linger over scrolled-away text.
  useEffect(() => {
    if (!selText) return undefined;
    const dismiss = () => setSelText('');
    window.addEventListener('scroll', dismiss, { passive: true, capture: true });
    return () => window.removeEventListener('scroll', dismiss, { capture: true });
  }, [selText]);

  // Planned scope before spending a model call: the authored manifest is the
  // coverage contract the learner can inspect. There is one generation type
  // (the exhaustive complete chapter), so no mode/level parameters are sent.
  useEffect(() => {
    if (!topicId) { setPlannedManifest(null); return undefined; }
    let alive = true;
    apiGet(`/api/learning/plan?topicId=${encodeURIComponent(topicId)}`)
      .then((data) => { if (alive) setPlannedManifest(data?.manifest || null); })
      .catch(() => { if (alive) setPlannedManifest(null); });
    return () => { alive = false; };
  }, [topicId]);

  // Edition history (authored baseline + every generated version). Refetched
  // when a job settles so a new edition appears without a reload.
  useEffect(() => {
    if (!topicId || guest) { setEditions([]); return undefined; }
    let alive = true;
    apiGet(`/api/learning/editions/${encodeURIComponent(topicId)}`)
      .then((data) => { if (alive) setEditions(Array.isArray(data.editions) ? data.editions : []); })
      .catch(() => { if (alive) setEditions([]); });
    return () => { alive = false; };
  }, [topicId, guest, job]);

  useEffect(() => {
    if (!topicId) return;
    setActive(0);
    setBannerOpen(true);
    setTocOpen(false);
    setChecks(readChecks(topicId));
    setDoubt('');
    setDoubtAnswer(null);
    setSource(null);
    let alive = true;
    apiGet(`/api/recommendations/videos?topicId=${encodeURIComponent(topicId)}`)
      .then((data) => { if (alive) setVideos(data.recommendations || []); })
      .catch(() => { if (alive) setVideos([]); });
    return () => { alive = false; };
  }, [topicId]);

  useEffect(() => {
    if (!topicId || guest) return undefined;
    let alive = true;
    setNoteState('idle');
    apiGet(`/api/notes/${encodeURIComponent(topicId)}`)
      .then((data) => { if (alive) { setNotes(data.text || ''); setNoteState('idle'); } })
      .catch(() => {});
    return () => { alive = false; };
  }, [topicId, guest]);

  // Notes save themselves; the learner never presses a save button.
  useEffect(() => {
    if (!topicId || guest || noteState !== 'dirty') return undefined;
    const timer = window.setTimeout(() => {
      setNoteState('saving');
      apiPut(`/api/notes/${encodeURIComponent(topicId)}`, { text: notes })
        .then(() => setNoteState('saved'))
        .catch(() => setNoteState('dirty'));
    }, 900);
    return () => window.clearTimeout(timer);
  }, [notes, noteState, topicId, guest]);

  if (!selected) {
    const first = topics.find((topic) => !completed.has(topic.id)) || topics[0];
    return (
      <Card>
        <Empty
          icon={<BookOpen size={26} />}
          title="Pick a place to visit"
          text="Every place on the map is open. Start with the next one and its chapter opens instantly."
          action={first ? <Button onClick={() => choose(first)}>Open {first.title}</Button> : <Button variant="secondary" onClick={() => navigate('dashboard')}>Browse the map</Button>}
        />
      </Card>
    );
  }

  const toggleCheck = (index: number) => {
    setChecks((prev) => {
      const nextChecks = prev.includes(index) ? prev.filter((item) => item !== index) : [...prev, index];
      try { localStorage.setItem(`eduswarm.cheat.${topicId}`, JSON.stringify(nextChecks)); } catch { /* private mode */ }
      return nextChecks;
    });
  };

  /** A recall chip summons the companion with the term as context. */
  const askAbout = useCallback((term: string) => {
    openChat({ topicId, passage: `Key term from this chapter: ${term}` });
  }, [openChat, topicId]);

  const openNotesForSection = useCallback((index: number) => {
    setStudioTab('notes');
    setStudioOpen(true);
    setActive(index);
    articleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  /** Highlighted text becomes companion context (select-to-learn, Sprint 1 slice). */
  const captureSelection = () => {
    const sel = window.getSelection();
    const text = String(sel?.toString() || '').trim().replace(/\s+/g, ' ');
    selRangeRef.current = sel && sel.rangeCount && !sel.isCollapsed ? sel.getRangeAt(0).cloneRange() : null;
    setSelText(text.length >= 8 ? text.slice(0, 3000) : '');
  };

  /** Magic UI-style wash: mark the passage, persist it, replay on revisit. */
  const highlightSelection = () => {
    const text = applyHighlightRange(selRangeRef.current);
    if (text) saveHighlightText(`lesson:${topicId}`, text);
    window.getSelection()?.removeAllRanges();
    setSelText('');
  };

  useEffect(() => {
    if (!topicId) return undefined;
    const raf = requestAnimationFrame(() => {
      restoreHighlights(articleRef.current, loadHighlights(`lesson:${topicId}`));
    });
    return () => cancelAnimationFrame(raf);
  }, [topicId, active]);

  const ask = async (question: string) => {
    const clean = question.trim();
    if (clean.length < 3 || doubtBusy) return;
    if (!requireAccount()) return;
    setDoubtBusy(true);
    try {
      const data = await apiPost('/api/doubt', { topicId, question: clean }, { timeoutMs: MODEL_TIMEOUT_MS });
      setDoubtAnswer({ answer: data.answer, related: data.related || [] });
    } catch (e) {
      setDoubtAnswer({ answer: (e as Error).message || 'The doubt solver is unavailable right now.' });
    } finally {
      setDoubtBusy(false);
    }
  };

  const markComplete = () => {
    if (isComplete || !requireAccount()) return;
    setXpPop(true);
    window.setTimeout(() => setXpPop(false), 1500);
    celebrate('complete', originOf(completeRef.current));
    void complete(selected);
    toast({ text: 'Place lit · +40 XP', tone: 'success', icon: <Check size={16} /> });
  };

  const restoreEdition = async (editionId: string) => {
    if (!selected || editionBusy) return;
    setEditionBusy(true);
    try {
      await activateEdition(selected, editionId);
      const history = await apiGet(`/api/learning/editions/${encodeURIComponent(selected.id)}`).catch(() => null);
      if (history) setEditions(Array.isArray(history.editions) ? history.editions : []);
      setComparison({});
      toast({ text: 'Edition restored', tone: 'success', icon: <Check size={16} /> });
    } catch (e) {
      toast({ text: (e as Error).message || 'Could not restore that edition.', tone: 'error' });
    } finally {
      setEditionBusy(false);
    }
  };

  const compareEdition = async (editionId: string) => {
    const active = editions.find((edition) => edition.active);
    if (!selected || !active || active.id === editionId) return;
    try {
      const data = await apiGet(`/api/learning/editions/${encodeURIComponent(selected.id)}/compare?from=${encodeURIComponent(editionId)}&to=${encodeURIComponent(active.id)}`);
      setComparison((prev) => ({ ...prev, [editionId]: data }));
    } catch (e) {
      toast({ text: (e as Error).message || 'Could not compare editions.', tone: 'error' });
    }
  };

  const scope = plannedManifest || pack?.manifest;
  const scopeTarget = (scope?.sections || []).reduce((sum: number, section: any) => sum + Number(section?.targetWords?.ideal || 0), 0);
  const minutesLeft = Math.max(1, Math.round(sections.slice(active).reduce((sum, section) => sum + String(section.body).split(/\s+/).length, 0) / 220));
  const [turn, setTurn] = useState<'next' | 'prev'>('next');
  const goTo = (index: number) => {
    setTurn(index < active ? 'prev' : 'next');
    setActive(index);
    setTocOpen(false);
    // Wait for the new page (and any closed contents panel) to commit before
    // scrolling, otherwise a long -> short swap leaves the view past the top.
    window.setTimeout(() => {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      articleRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }, 30);
  };
  const nextPage = useCallback(() => {
    if (active < sections.length) goTo(active + 1);
  }, [active, sections.length]);
  const prevPage = useCallback(() => {
    if (active > 0) goTo(active - 1);
  }, [active]);

  // On narrow screens the contents rail becomes a panel above the article;
  // bring it into view so the tap on "Contents" visibly opens something.
  useEffect(() => {
    if (!tocOpen) return;
    const id = window.setTimeout(() => {
      document.getElementById('chapter-contents')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
    return () => window.clearTimeout(id);
  }, [tocOpen]);

  // Arrow keys turn pages (never while typing or interacting with a control).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable)) return;
      if (event.key === 'ArrowRight') { event.preventDefault(); nextPage(); }
      if (event.key === 'ArrowLeft') { event.preventDefault(); prevPage(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [nextPage, prevPage]);

  return (
    <>
      <ScrollProgress />

      <header className="chapter-spine sky-scrapbook-head">
        <div className="spine-body">
          <div className="spine-crumb">
            <button type="button" className="back-link" aria-label="Back to map" onClick={() => navigate('dashboard')}>
              <ArrowLeft size={17} />
            </button>
            <span className="crumb">{selected.module} · Ch. {chapterNo} of {book.total}</span>
          </div>

          <h1 className="spine-title">{selected.title}</h1>
          <p className="spine-lead">{selected.description}</p>

          <div className="spine-meta">
            {pack && (
              <>
                <span className={cx('stamp', isLocal ? 'local' : 'ai')}>
                  <ShieldCheck size={14} />
                  {isLocal ? 'Authored chapter' : `Fact-checked · ${pack.verification?.claimsChecked || 0} claims`}
                </span>
                <Mood tone={isComplete ? 'success' : 'blue'} live={!isComplete}>
                  {isComplete ? 'Lit' : BAND_LABEL[masteryBand(score)]}
                </Mood>
                <span className="meta-fact"><Clock size={14} /> {pack.readingMinutes || selected.minutes} min</span>
                <span className="meta-fact"><List size={14} /> {sections.length} parts</span>
              </>
            )}
          </div>
          {recap[0]?.line && (
            <div className="idea-callout spine-idea">
              <span>The idea in one line</span>
              <p>{recap[0].line}</p>
            </div>
          )}
        </div>

        <div className="spine-plate">
          <div className="plate-ring">
            <Ring value={score} size={96} stroke={8} label={`Mastery ${Math.round(score)} percent`}>
              <b>{Math.round(score)}<small>%</small></b>
            </Ring>
            <div className="plate-copy">
              <span className="eyebrow">Mastery</span>
              <b>{BAND_LABEL[masteryBand(score)]}</b>
              <small>{sections.length} parts to read</small>
            </div>
          </div>
          <div className="plate-action" ref={completeRef}>
            {isComplete ? (
              <span className="lit-stamp sky-stamp sky-stamp-gold sky-lesson-stamp"><Check size={15} /> Place lit</span>
            ) : (
              <HoldButton className="btn-primary" onConfirm={markComplete} disabled={Boolean(job)} label="Hold to light">
                <Check size={16} /> Hold to light
              </HoldButton>
            )}
            <XpPop amount={40} show={xpPop} />
          </div>
          <Button variant="ghost" size="sm" icon={<Sparkles size={14} />} onClick={() => openChat({ topicId })}>
            Ask {companionName} · {formatShortcut('J')}
          </Button>
          <p className="plate-hint">{isComplete ? 'Lit. Re-read anytime — mastery still moves.' : 'Read, then hold the button to bank +40 XP.'}</p>
        </div>
      </header>

      {job && <SwarmJobCard job={job} />}

      {!job && jobError && (
        <Banner
          tone="error"
          title="We couldn’t finish that request"
          action={<Button size="sm" variant="secondary" onClick={() => { clearJobError(); choose(selected); }}>Reload chapter</Button>}
        >
          {jobError}
        </Banner>
      )}

      {!pack && !job && !jobError && (
        <Card className="lesson-skeleton" aria-busy="true" aria-label="Opening the chapter">
          <Skeleton kind="pill" /><Skeleton kind="title" /><Skeleton kind="title" className="short" />
          <Skeleton /><Skeleton /><Skeleton className="short" />
        </Card>
      )}

      {pack && isLocal && bannerOpen && (
        <div className="chapter-note">
          <span className="note-mark" aria-hidden><Sparkles size={16} /></span>
          <div className="note-copy">
            <b>{guest ? 'Free chapter — no account needed.' : 'Authored chapter, ready instantly.'}</b>
            <small>
              {guest
                ? 'Written and reviewed by our curriculum team. Sign in to save progress, notes and your streak.'
                : `${sections.length} parts, worked examples, a cheat sheet and practice — no model call needed. Want another angle? Generate an AI expansion.`}
            </small>
          </div>
          <div className="note-actions">
            {guest ? (
              <Button size="sm" onClick={() => requireAccount()}>Sign in free</Button>
            ) : (
              <Button size="sm" variant="soft" icon={<Sparkles size={14} />} onClick={() => void start(selected, true)}>AI expansion</Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => setBannerOpen(false)}>Keep reading</Button>
          </div>
        </div>
      )}

      {pack && (
        <div className={cx('chapter-body', studioOpen && 'studio-open', tocOpen && 'toc-open')}>
          <aside className="chapter-rail" id="chapter-contents" aria-label="Chapter contents and tools">
            <div className="rail-block">
              <div className="rail-head">
                <p className="eyebrow">In this place</p>
                <span className="pill">{sections.length}</span>
                <button type="button" className="rail-close" aria-label="Close contents" onClick={() => setTocOpen(false)}>
                  <X size={15} />
                </button>
              </div>
              <nav className="toc" aria-label="Sections">
                {sections.map((section, i) => (
                  <button
                    key={section.heading}
                    type="button"
                    className={cx('toc-link', active === i && 'active')}
                    onClick={() => goTo(i)}
                    aria-current={active === i ? 'true' : undefined}
                  >
                    <span className="toc-num">{String(i + 1).padStart(2, '0')}</span>
                    <span className="toc-label">{section.heading}</span>
                  </button>
                ))}
              </nav>
              <div className="rail-tools">
                <span className="rail-tools-label">Text</span>
                <div className="read-size" role="group" aria-label="Reading text size">
                  {(['sm', 'md', 'lg'] as const).map((size) => (
                    <button
                      key={size}
                      type="button"
                      className={cx('read-size-btn', readSize === size && 'active')}
                      aria-pressed={readSize === size}
                      aria-label={size === 'sm' ? 'Smaller text' : size === 'lg' ? 'Larger text' : 'Default text size'}
                      onClick={() => pickReadSize(size)}
                    >
                      <span className={`aa aa-${size}`} aria-hidden>A</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="rail-progress">
                <Ring value={progress} size={44} stroke={5} label={`Read ${Math.round(progress * 100)} percent`}>
                  <b>{Math.round(progress * 100)}</b>
                </Ring>
                <div>
                  <b>{Math.round(progress * 100)}% read</b>
                  <small>{BAND_LABEL[masteryBand(score)]} · {Math.round(score)}% mastery</small>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-soft btn-sm studio-toggle"
                aria-expanded={studioOpen}
                onClick={() => { setStudioOpen((v) => !v); setStudioTab('notes'); }}
              >
                <MessageSquare size={14} /> Studio — Dean · peer notes · notes desk
              </button>
            </div>

            <div className="rail-block rail-ai">
              <p className="eyebrow">{isLocal ? 'Optional · AI expansion' : 'Regenerate with AI'}</p>
              <p className="muted">
                {isLocal
                  ? 'The chapter is complete on its own. Generate a second, cited version.'
                  : 'Generate a fresh, cited version. This chapter stays saved.'}
              </p>
              {scope && (
                <small className="muted">
                  Planned scope: {scope.sections?.length || 0} sections · {scope.wordFloor || scope.word_floor || 0}+ words
                  {scopeTarget ? ` · ~${scopeTarget} target` : ''}
                </small>
              )}
              <Button variant="soft" block icon={<Sparkles size={16} />} disabled={Boolean(job)} onClick={() => void start(selected, true)}>
                {isLocal ? 'Generate AI expansion' : 'Regenerate chapter'}
              </Button>
              <small className="muted">If generation is unavailable, the chapter you are reading stays available.</small>
              {editions.length > 1 && (
                <details>
                  <summary className="muted">Edition history ({editions.length})</summary>
                  <div style={{ display: 'grid', gap: 6, marginTop: 6 }}>
                    {editions.slice(0, 6).map((edition: any) => (
                      <div key={edition.id} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span className="pill">v{edition.version}</span>
                        <small className="muted">{edition.kind === 'authored_baseline' ? 'Authored' : 'Generated edition'} · {edition.sectionCount || 0} parts</small>
                        {edition.active
                          ? <span className="pill pill-lime">Active</span>
                          : (
                            <>
                              <button type="button" className="btn btn-ghost btn-sm" disabled={editionBusy} onClick={() => void restoreEdition(edition.id)}>Restore</button>
                              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void compareEdition(edition.id)}>Compare</button>
                            </>
                          )}
                        {comparison[edition.id] && (
                          <small className="muted" style={{ flexBasis: '100%' }}>
                            vs active: +{comparison[edition.id].sections?.added?.length || 0} / −{comparison[edition.id].sections?.removed?.length || 0} sections · {comparison[edition.id].words?.from || 0} → {comparison[edition.id].words?.to || 0} words
                          </small>
                        )}
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </div>
          </aside>

          <article className={cx('chapter-main', `read-${readSize}`)} data-turn={turn} ref={articleRef} onMouseUp={captureSelection} onKeyUp={captureSelection}
            onTouchStart={(event) => { touchXRef.current = event.touches[0]?.clientX ?? null; }}
            onTouchEnd={(event) => {
              const startX = touchXRef.current; touchXRef.current = null;
              const endX = event.changedTouches[0]?.clientX;
              if (startX === null || endX === undefined) return;
              const delta = endX - startX;
              if (delta < -56) nextPage(); else if (delta > 56) prevPage();
            }}>
            {active < sections.length && (
              <>
              <div className="reader-mobile-bar" aria-label="Reader controls">
                <button
                  type="button"
                  className={cx('reader-mobile-btn', tocOpen && 'active')}
                  onClick={() => setTocOpen((open) => !open)}
                  aria-expanded={tocOpen}
                  aria-controls="chapter-contents"
                >
                  <List size={15} />
                  Contents
                  <span className="reader-mobile-count">{Math.min(active + 1, sections.length)}/{sections.length}</span>
                </button>
                <button
                  type="button"
                  className="reader-mobile-btn reader-mobile-aa"
                  onClick={() => pickReadSize(readSize === 'sm' ? 'md' : readSize === 'md' ? 'lg' : 'sm')}
                  aria-label={`Text size: ${readSize === 'sm' ? 'small' : readSize === 'lg' ? 'large' : 'default'}. Tap to change.`}
                >
                  <span aria-hidden>Aa</span>
                  {readSize === 'sm' ? 'Small' : readSize === 'lg' ? 'Large' : 'Default'}
                </button>
              </div>

              <ChapterSection
                key={sections[active].heading}
                section={sections[active]}
                index={active}
                annotCount={annotCounts[active] || 0}
                idea={active === 0 ? recap[0]?.line : undefined}
                onOpenNotes={openNotesForSection}
                onAskAbout={askAbout}
              />
              </>
            )}

            {active >= sections.length && (<>
            {pack.localCompanion && (
              <section className="breakout">
                <header className="breakout-head">
                  <span className="eyebrow">Reference companion</span>
                  <h2>{pack.localCompanion.title}</h2>
                  <p className="muted">{pack.localCompanion.summary}</p>
                </header>
                <div className="companion-list">
                  {(pack.localCompanion.sections || []).map((section: { heading: string; body: string }) => (
                    <details key={section.heading} className="companion-item">
                      <summary>{section.heading}</summary>
                      <RichText text={String(section.body)} />
                    </details>
                  ))}
                </div>
              </section>
            )}

            {pack.codeExamples?.length ? (
              <section className="breakout">
                <header className="breakout-head">
                  <span className="eyebrow">Worked code</span>
                  <h2>Read the invariant before the syntax</h2>
                </header>
                {pack.codeExamples.map((example: { title?: string; language?: string; code: string; explanation?: string }, i: number) => (
                  <CodeBlock key={example.title || i} {...example} />
                ))}
              </section>
            ) : null}

            {pack.diagrams?.length ? (
              <section className="breakout">
                <header className="breakout-head">
                  <span className="eyebrow">Visual maps</span>
                  <h2>Redraw these from memory</h2>
                </header>
                {pack.diagrams.map((diagram: { title?: string; caption?: string; mermaid: string }, i: number) => (
                  <figure className="diagram-card" key={diagram.title || i}>
                    <figcaption>
                      <b>{diagram.title}</b>
                      {diagram.caption && <small>{diagram.caption}</small>}
                    </figcaption>
                    <Mermaid chart={diagram.mermaid} chartId={`${topicId}-${i}`} />
                  </figure>
                ))}
              </section>
            ) : null}

            {pack.cheatSheet?.length ? (
              <section className="breakout">
                <header className="breakout-head breakout-head-row">
                  <div>
                    <span className="eyebrow">Cheat sheet</span>
                    <h2>Tick what you can recall</h2>
                  </div>
                  <span className="pill pill-lime">{checks.length}/{pack.cheatSheet.length}</span>
                </header>
                <ul className="cheat-grid">
                  {pack.cheatSheet.map((line: string, i: number) => (
                    <li key={i} className={cx(checks.includes(i) && 'checked')}>
                      <button type="button" onClick={() => toggleCheck(i)} aria-pressed={checks.includes(i)}>
                        <span className="check-box" aria-hidden>{checks.includes(i) ? <Check size={13} /> : null}</span>
                        <span>{line}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {(videos.length > 0 || sourceRefs.length > 0) && (
              <section className="breakout">
                <header className="breakout-head">
                  <span className="eyebrow">Elsewhere</span>
                  <h2>Go deeper after this chapter</h2>
                </header>
                <div className="elsewhere">
                  {videos.map((video) => (
                    <a key={video.url} href={safeExternalHref(video.url)} target="_blank" rel="noreferrer noopener" className="link-row">
                      <span className="link-icon"><Play size={15} /></span>
                      <span className="link-copy">
                        <b>{video.title}</b>
                        <small>{video.publisher}{video.kind ? ` · ${video.kind}` : ''}</small>
                      </span>
                      <ExternalLink size={15} />
                    </a>
                  ))}
                  {sourceRefs.slice(0, 8).map((ref: { url: string; title: string; publisher?: string; kind?: string }) => (
                    <button key={ref.url} type="button" className="link-row" onClick={() => setSource(ref)}>
                      <span className="link-icon"><BookOpen size={15} /></span>
                      <span className="link-copy">
                        <b>{ref.title}</b>
                        <small>{ref.publisher}{ref.kind ? ` · ${ref.kind}` : ''}</small>
                      </span>
                      <ArrowRight size={15} />
                    </button>
                  ))}
                </div>
              </section>
            )}

            {recap.length ? (
              <section className="breakout recap">
                <header className="breakout-head">
                  <span className="eyebrow">Recap</span>
                  <h2>What you just read, in {recap.length} lines</h2>
                </header>
                <ol className="recap-list">
                  {recap.map((item, i) => (
                    <li key={item.heading}>
                      <span className="recap-num" aria-hidden>{String(i + 1).padStart(2, '0')}</span>
                      <span className="recap-copy">
                        <b>{item.heading}</b>
                        <small>{item.line}</small>
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}

            {termDefs.length >= 3 ? (
              <section className="breakout terms">
                <header className="breakout-head">
                  <span className="eyebrow">Key terms</span>
                  <h2>{termDefs.length} ideas this chapter names</h2>
                </header>
                <ul className="term-list">
                  {termDefs.map(({ term, def }) => (
                    <li key={term}>
                      <button type="button" className="term-row" onClick={() => askAbout(term)} aria-label={`Ask about ${term}`}>
                        <b>{term}</b>
                        <small>{def}</small>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <div className="desk" id="notes-desk">
              <section className="desk-panel sky-taped-note">
                <header className="desk-head">
                  <div>
                    <span className="eyebrow">Your notes</span>
                    <h2>Write it in your own words</h2>
                  </div>
                  {!guest && <span className="note-state" aria-live="polite">{noteState === 'saving' ? 'Saving…' : noteState === 'saved' ? 'Saved' : noteState === 'dirty' ? 'Unsaved' : 'Private to you'}</span>}
                </header>
                {guest ? (
                  <div className="guest-box">
                    <p className="muted">Sign in to write notes that stay with this place.</p>
                    <Button size="sm" onClick={() => requireAccount()}>Sign in free</Button>
                  </div>
                ) : (
                  <textarea
                    className="textarea"
                    value={notes}
                    onChange={(event) => { setNotes(event.target.value); setNoteState('dirty'); }}
                    rows={6}
                    placeholder="Summarise the core idea in your own words — retrieval beats re-reading."
                    aria-label="Your notes for this place"
                  />
                )}
              </section>

              <section className="desk-panel desk-doubt">
                <header className="desk-head">
                  <div>
                    <span className="eyebrow">Ask a question</span>
                    <h2>Stuck on this place?</h2>
                  </div>
                  <span className="brain-tag"><Brain size={14} /> Grounded here</span>
                </header>
                <div className="chip-row">
                  <Button size="sm" variant="soft" icon={<Sparkles size={14} />} onClick={() => openChat({ topicId, passage: selText || undefined })}>
                    {selText ? `Ask ${companionName} about selection` : `Ask ${companionName} in Ask`}
                  </Button>
                  <Button size="sm" variant="soft" icon={<BookOpen size={14} />} onClick={() => openChat({ topicId, tutorialIds: [topicId] })}>
                    Ask with this chapter attached
                  </Button>
                </div>
                {guest ? (
                  <div className="guest-box">
                    <p className="muted">{companionName} answers doubts anchored to this exact place for signed-in learners.</p>
                    <Button size="sm" onClick={() => requireAccount()}>Sign in free</Button>
                  </div>
                ) : (
                  <>
                    <div className="chip-row">
                      {PROMPTS.map((prompt) => (
                        <button key={prompt} type="button" className="chip" onClick={() => { setDoubt(prompt); void ask(prompt); }} disabled={doubtBusy}>
                          {prompt}
                        </button>
                      ))}
                    </div>
                    <form className="doubt-form" onSubmit={(event) => { event.preventDefault(); void ask(doubt); }}>
                      <input
                        className="input"
                        value={doubt}
                        onChange={(event) => setDoubt(event.target.value)}
                        placeholder="Ask anything about this place…"
                        aria-label="Your question"
                      />
                      <Button type="submit" disabled={doubtBusy || doubt.trim().length < 3}>
                        {doubtBusy ? <><span className="spinner" /> Solving</> : 'Ask'}
                      </Button>
                    </form>
                    {doubtAnswer && (
                      <div className="doubt-answer" role="status">
                        <RichText text={doubtAnswer.answer} />
                        {(doubtAnswer.related || []).map((item) => (
                          <p className="muted" key={item.id}><b>Related:</b> <PlainText text={item.question} /> — <PlainText text={item.explanation} /></p>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </section>
            </div>

            <FeynmanPanel topicId={topicId} topicTitle={selected?.title || 'this place'} />

            <div className="lesson-actions">
              <Button variant="secondary" icon={<Zap size={16} />} onClick={() => navigate('kit-practice')}>Quiz this place</Button>
              <Button variant="secondary" icon={<Compass size={16} />} onClick={() => navigate('discover')}>Discover</Button>
              <Button variant="ghost" size="sm" icon={<BookOpen size={15} />} onClick={() => navigate('sources')}>Learn from a source</Button>
            </div>

            <nav className="chapter-pager" aria-label="Chapter navigation">
              {prev ? <Pager topic={prev} direction="prev" onOpen={choose} /> : <span className="pager-gap" />}
              <span className="pager-mid" aria-hidden>{chapterNo}</span>
              {next ? <Pager topic={next} direction="next" onOpen={choose} /> : <span className="pager-gap" />}
            </nav>

            <footer className="chapter-end">
              <span className="end-mark" aria-hidden>◆</span>
              <div className="end-copy">
                <span className="eyebrow">End of chapter</span>
                <p>{sections.length} parts · {Math.round(progress * 100)}% read · {Math.round(score)}% mastery</p>
              </div>
              <div className="end-actions">
                {isComplete ? (
                  <span className="lit-stamp"><Check size={15} /> Place lit</span>
                ) : (
                  <HoldButton className="btn-ink btn-sm" onConfirm={markComplete} label="Hold to light · +40 XP">
                    <Check size={15} /> Hold to light · +40 XP
                  </HoldButton>
                )}
              </div>
            </footer>
            </>)}

          </article>

          {sections.length > 0 && (
            <div className="read6-bar" aria-label="Reading position">
              <div className="read6-meta">
                <span>{active >= sections.length ? `All ${sections.length} parts` : `Page ${active + 1} of ${sections.length}`}</span>
                <span>{active >= sections.length ? 'End of chapter' : active === sections.length - 1 ? 'Last part · finish to review' : `${minutesLeft} min left`}</span>
              </div>
              <div className="read6-segs">
                {sections.map((section, i) => (
                  <button key={section.heading} type="button" className={cx('read6-seg', i <= active && 'done')} onClick={() => goTo(i)} aria-label={`Go to part ${i + 1}: ${section.heading}`} aria-current={active === i ? 'step' : undefined}><i /></button>
                ))}
              </div>
              {active < sections.length ? (
                <div className="read6-actions">
                  {active > 0 && (
                    <button type="button" className="read6-prev" onClick={prevPage} aria-label="Previous page">
                      <ArrowLeft size={18} />
                    </button>
                  )}
                  <Button className="read6-next" iconRight={<ArrowRight size={16} />} onClick={() => goTo(active + 1)}>
                    {active < sections.length - 1 ? 'Next page' : 'Finish'}
                  </Button>
                </div>
              ) : (
                <div className="read6-actions">
                  <Button variant="secondary" className="read6-next" icon={<ArrowLeft size={16} />} onClick={() => goTo(0)}>
                    Back to part 1
                  </Button>
                </div>
              )}
            </div>
          )}

          {studioOpen && (
            <StudioDrawer
              topicId={topicId}
              topicTitle={selected?.title || ''}
              passage={selText || undefined}
              activeSection={active}
              notes={notes}
              noteState={noteState}
              onNotesChange={(value) => { setNotes(value); setNoteState('dirty'); }}
              tab={studioTab}
              onTabChange={setStudioTab}
              onClose={() => setStudioOpen(false)}
            />
          )}
        </div>
      )}

      {selText && (
        <div className="selection-bar" role="region" aria-label="Selected passage">
          <span className="selection-preview">{selText.length > 90 ? `${selText.slice(0, 90)}…` : selText}</span>
          <Button size="sm" variant="soft" icon={<Highlighter size={14} />} onClick={highlightSelection}>
            Highlight
          </Button>
          <Button size="sm" icon={<Sparkles size={14} />} onClick={() => { openChat({ topicId, passage: selText }); setSelText(''); }}>
            Ask {companionName}
          </Button>
          <button type="button" className="icon-btn" aria-label="Dismiss selection" onClick={() => setSelText('')}>
            <X size={14} />
          </button>
        </div>
      )}

      {source && (
        <ArticleReader
          url={source.url}
          fallbackTitle={source.title}
          fallbackPublisher={source.publisher}
          onClose={() => setSource(null)}
        />
      )}
    </>
  );
}

/**
 * One chapter part. Memoized (item 19): a scroll-spy tick, notes autosave or
 * selection change re-renders Lesson, but unchanged sections (same section
 * object + stable callbacks) skip their StudyText subtree entirely.
 */
const ChapterSection = memo(function ChapterSection({ section, index, annotCount, idea, onOpenNotes, onAskAbout }: {
  section: { heading: string; body: string };
  index: number;
  annotCount: number;
  idea?: string;
  onOpenNotes: (index: number) => void;
  onAskAbout: (term: string) => void;
}) {
  const terms = sectionTerms(String(section.body), 4);
  const minutes = Math.max(1, Math.round(String(section.body).split(/\s+/).length / 220));
  return (
    <section className="chapter-section" data-section={index}>
      <header className="part-head">
        <span className="part-num" aria-hidden>{String(index + 1).padStart(2, '0')}</span>
        <h2>{section.heading}</h2>
        <span className="part-time"><Clock size={12} /> {minutes} min</span>
        {annotCount > 0 && (
          <button
            type="button"
            className="margin-pill"
            aria-label={`${annotCount} peer notes on part ${index + 1}`}
            onClick={() => onOpenNotes(index)}
          >
            <MessageSquare size={12} /> {annotCount}
          </button>
        )}
      </header>
      <StudyText body={String(section.body)} />
      {idea && (
        <div className="idea-callout section-idea">
          <span>The idea in one line</span>
          <p>{idea}</p>
        </div>
      )}
      {terms.length >= 2 && (
        <div className="part-terms" aria-label="Terms introduced in this part">
          <span className="part-terms-label"><Brain size={12} /> Key terms</span>
          {terms.map((term) => (
            <button key={term} type="button" className="part-term" onClick={() => onAskAbout(term)}>
              {term}
            </button>
          ))}
        </div>
      )}
    </section>
  );
});

function Pager({ topic, direction, onOpen }: { topic: Topic; direction: 'prev' | 'next'; onOpen: (topic: Topic) => void }) {
  return (
    <button type="button" className={cx('pager-button', direction)} onClick={() => onOpen(topic)}>
      <small>{direction === 'prev' ? <><ArrowLeft size={12} /> Previous</> : <>Next <ArrowRight size={12} /></>}</small>
      <b>{topic.title}</b>
    </button>
  );
}
