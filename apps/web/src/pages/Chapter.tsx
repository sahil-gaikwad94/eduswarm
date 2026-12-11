/**
 * Chapter — a place in the noosphere.
 *
 * Measured reading column, a sticky spine (contents, reading ring, mastery),
 * margins that can be asked about, and a closing desk: your notes, the cheat
 * sheet you tick off, and the swarm one keystroke away.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft, ArrowRight, BookOpen, Brain, Check, Clock, ExternalLink, List, MessageSquare, Minus, Play, Plus,
  ShieldCheck, Sparkles, X,
} from 'lucide-react';
import { useApp } from '../app/store';
import type { Topic } from '../app/types';
import { MODEL_TIMEOUT_MS, apiGet, apiPost, apiPut } from '../lib/api';
import { universeById } from '../lib/theme';
import { BAND_LABEL, clamp, cx, masteryBand, safeExternalHref } from '../lib/format';
import { celebrate, originOf } from '../motion/celebrate';
import { HoldButton, SPRING } from '../motion/primitives';
import { Button, Chip, IconButton, Notice, Segmented, Skeleton, useToast } from '../components/ui';
import { ArtPlate, RingLabel } from '../components/noosphere';
import { sfx } from '../lib/sound';
import { massBurst } from '../motion/burst';
import { ArticleReader } from '../components/Reader';
import { CodeBlock, Mermaid, RichText, PlainText } from '../components/RichText';
import { StudyText } from '../components/StudyText';
import { FeynmanPanel } from '../components/FeynmanPanel';
import { StudioDrawer, type StudioTab } from '../components/StudioDrawer';
import { sectionTerms } from '../lib/study';

const STAGES = ['Dean', 'Researcher', 'Notes Author', 'Practice Team', 'Fact-Checker', 'Publisher'];
const DEPTHS = [
  { id: 'eli5', label: 'ELI5' },
  { id: 'standard', label: 'Standard' },
  { id: 'deep', label: 'Deep' },
];
const PROMPTS = ['Why does this fail on empty input?', 'Give me a worked example', 'What is the usual exam trap?'];

type DoubtAnswer = { answer: string; related?: Array<{ id: string; question: string; explanation: string }> };

function readChecks(topicId: string): number[] {
  try { return JSON.parse(localStorage.getItem(`eduswarm.cheat.${topicId}`) || '[]'); } catch { return []; }
}

export function Chapter() {
  const { selected, pack, job, jobError, topics, completed, mastery, guest, goal, start, complete, choose, navigate, requireAccount, clearJobError, openChat } = useApp();
  const { toast } = useToast();
  const articleRef = useRef<HTMLElement>(null);
  const completeRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [active, setActive] = useState(0);
  const [depth, setDepth] = useState('standard');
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
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<StudioTab>('notes');
  const [annotCounts, setAnnotCounts] = useState<Record<number, number>>({});
  const [tocOpen, setTocOpen] = useState(false);

  const topicId = selected?.id || '';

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
  const isLocal = Boolean(pack && (pack.local || pack.guest || pack.baseline || pack.verification?.status === 'local' || pack.verification?.status === 'fallback'));
  const sourceRefs = (pack?.verification?.sourceRefs || []).filter((ref: { url?: string }) => /^https?:/i.test(String(ref.url || '')));
  const score = mastery.get(topicId)?.score ?? 0;
  const isComplete = completed.has(topicId);

  const book = useMemo(() => {
    const modules = [...new Set(topics.map((topic) => topic.module))];
    const bookIndex = modules.indexOf(selected?.module || '');
    const siblingsInBook = topics.filter((topic) => topic.module === selected?.module);
    const chapterInBook = siblingsInBook.findIndex((topic) => topic.id === topicId) + 1;
    return { index: Math.max(0, bookIndex), chapter: Math.max(1, chapterInBook), total: siblingsInBook.length };
  }, [topics, selected?.module, topicId]);

  const chapterNo = String(book.chapter).padStart(2, '0');
  const universe = universeById(goal);

  const pickReadSize = (size: 'sm' | 'md' | 'lg') => {
    setReadSize(size);
    try { localStorage.setItem('eduswarm.read', size); } catch { /* private mode */ }
  };

  const terms = useMemo(() => {
    const found = new Set<string>();
    sections.forEach((section) => {
      String(section.body).replace(/\*\*([^*\n]{2,40})\*\*/g, (_match, term: string) => { found.add(term.trim()); return ''; });
    });
    return [...found].slice(0, 20);
  }, [sections]);

  const recap = useMemo(() => sections.map((section) => {
    const clean = String(section.body).replace(/```[\s\S]*?```/g, ' ').replace(/\*\*|`|^#+\s*/gm, '').replace(/\s+/g, ' ').trim();
    const stop = clean.indexOf('. ');
    const line = stop > 40 ? clean.slice(0, stop + 1) : clean.slice(0, 160);
    return { heading: section.heading, line };
  }), [sections]);

  const siblings = useMemo(() => (selected ? topics.filter((topic) => topic.module === selected.module) : []), [topics, selected]);
  const position = siblings.findIndex((topic) => topic.id === topicId);
  const prev = position > 0 ? siblings[position - 1] : null;
  const next = position >= 0 && position < siblings.length - 1 ? siblings[position + 1] : null;

  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      const el = articleRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const span = rect.height - window.innerHeight * 0.6;
      setProgress(span <= 0 ? 1 : clamp((window.innerHeight * 0.25 - rect.top) / span));
      let index = 0;
      el.querySelectorAll<HTMLElement>('[data-section]').forEach((section, i) => {
        if (section.getBoundingClientRect().top <= 190) index = i;
      });
      setActive(index);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(measure); };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [topicId, pack?.topicId]);

  useEffect(() => {
    if (!selText) return undefined;
    const dismiss = () => setSelText('');
    window.addEventListener('scroll', dismiss, { passive: true, capture: true });
    return () => window.removeEventListener('scroll', dismiss, { capture: true });
  }, [selText]);

  useEffect(() => { setDepth(pack?.depth || 'standard'); }, [pack?.topicId, pack?.depth]);

  useEffect(() => {
    if (!topicId) return;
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

  const toggleCheck = (index: number) => {
    setChecks((prev) => {
      const nextChecks = prev.includes(index) ? prev.filter((item) => item !== index) : [...prev, index];
      try { localStorage.setItem(`eduswarm.cheat.${topicId}`, JSON.stringify(nextChecks)); } catch { /* private mode */ }
      return nextChecks;
    });
  };

  const askAbout = useCallback((term: string) => { openChat({ topicId, passage: `Key term from this chapter: ${term}` }); }, [openChat, topicId]);

  const openNotesForSection = useCallback((index: number) => {
    setStudioTab('notes');
    setStudioOpen(true);
    articleRef.current?.querySelector<HTMLElement>(`[data-section="${index}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const captureSelection = () => {
    const text = String(window.getSelection()?.toString() || '').trim().replace(/\s+/g, ' ');
    setSelText(text.length >= 8 ? text.slice(0, 3000) : '');
  };

  const ask = async (question: string) => {
    const clean = question.trim();
    if (clean.length < 3 || doubtBusy) return;
    if (!requireAccount()) return;
    setDoubtBusy(true);
    try {
      const data = await apiPost('/api/doubt', { topicId, question: clean }, { timeoutMs: MODEL_TIMEOUT_MS });
      setDoubtAnswer({ answer: data.answer, related: data.related || [] });
    } catch (error) {
      setDoubtAnswer({ answer: (error as Error).message || 'The doubt solver is unavailable right now.' });
    } finally {
      setDoubtBusy(false);
    }
  };

  const markComplete = () => {
    if (isComplete || !requireAccount()) return;
    setXpPop(true);
    window.setTimeout(() => setXpPop(false), 1500);
    celebrate('complete', originOf(completeRef.current));
    sfx('complete');
    massBurst(originOf(completeRef.current) || { x: window.innerWidth / 2, y: window.innerHeight / 2 }, 'gold');
    void complete(selected!);
    toast({ text: 'Chapter lit · +40 XP', tone: 'success' });
  };

  const goTo = (index: number) => {
    articleRef.current?.querySelector<HTMLElement>(`[data-section="${index}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTocOpen(false);
  };

  const stageIndex = (() => {
    const raw = String(job?.stage || '').toLowerCase();
    const alias: Record<string, string> = { 'practice author': 'practice team', runtime: 'dean', provider: 'notes author' };
    const found = STAGES.findIndex((stage) => stage.toLowerCase() === (alias[raw] || raw));
    return found >= 0 ? found : 0;
  })();

  if (!selected) {
    const first = topics.find((topic) => !completed.has(topic.id)) || topics[0];
    return (
      <div className="chapter empty-chapter">
        <div className="empty-chapter-card">
          <BookOpen size={24} className="dim" />
          <h1>Pick a chapter</h1>
          <p className="dim">Every chapter here is open. Start with the next one and it opens instantly.</p>
          <div className="row" style={{ gap: 8 }}>
            {first && <Button onClick={() => choose(first)}>Open {first.title}</Button>}
            <Button variant="ghost" onClick={() => navigate('dashboard')}>Back to orbit</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cx('chapter read-' + readSize)}>
      {/* --------------------------------------------------------- spine */}
      <header className="chapter-spine">
        <span className="chapter-wash" aria-hidden />
        <div className="chapter-spine-main">
          <button type="button" className="back-link" onClick={() => navigate('dashboard')}>
            <ArrowLeft size={14} /> Orbit
          </button>
          <p className="mono">{selected.module} · vol. {String(book.index + 1).padStart(2, '0')} · {chapterNo} of {String(book.total).padStart(2, '0')}</p>
          <h1 className="chapter-title">
            <span className="chapter-num" aria-hidden>{chapterNo}</span>
            <span>{selected.title}</span>
          </h1>
          <p className="chapter-lead">{selected.description}</p>
          <div className="chapter-meta">
            {pack && (
              <>
                <Chip tone="outline"><ShieldCheck size={11} /> {isLocal ? 'Authored' : `Fact-checked · ${pack.verification?.claimsChecked || 0} claims`}</Chip>
                <Chip tone={isComplete ? 'moss' : 'neutral'}>{isComplete ? 'Lit' : BAND_LABEL[masteryBand(score)]}</Chip>
                <span className="mono"><Clock size={11} /> {pack.readingMinutes || selected.minutes} min</span>
                <span className="mono"><List size={11} /> {sections.length} parts</span>
              </>
            )}
            <span className="grow" />
            <Chip tone="outline">{universe.short}</Chip>
          </div>
        </div>

        <div className="chapter-spine-plate">
          <ArtPlate name="ripple" className="chapter-spine-art" />
          <RingLabel value={score} size={92} stroke={5} />
          <div className="spine-plate-copy">
            <span className="mono">mass</span>
            <b>{BAND_LABEL[masteryBand(score)]}</b>
            <small>{sections.length} parts</small>
          </div>
          <div ref={completeRef} className="spine-plate-action">
            {isComplete ? (
              <span className="lit-stamp"><Check size={14} /> Lit</span>
            ) : (
              <HoldButton className="btn btn-primary btn-sm" onConfirm={markComplete} disabled={Boolean(job)} label="Hold to light">
                <Check size={15} /> Hold to light
              </HoldButton>
            )}
            {xpPop && <span className="xp-pop">+40 XP</span>}
          </div>
          <button type="button" className="spine-ask" onClick={() => openChat({ topicId })}>
            <Sparkles size={13} /> Ask the swarm
          </button>
        </div>
      </header>

      {/* --------------------------------------------------- agent progress */}
      {job && (
        <section className="chapter-job" role="status" aria-live="polite">
          <div className="row" style={{ gap: 10 }}>
            <span className="spin" aria-hidden />
            <div><b>{job.stage || 'The swarm'} is writing</b><small className="dim">{job.message}</small></div>
          </div>
          <ol className="job-steps">
            {STAGES.map((stage, i) => (
              <li key={stage} className={cx(i < stageIndex && 'done', i === stageIndex && 'now')}>
                <span>{i < stageIndex ? <Check size={10} /> : i + 1}</span>{stage}
              </li>
            ))}
          </ol>
        </section>
      )}
      {!job && jobError && (
        <Notice tone="error" icon={<X size={15} />}>
          {jobError} <button type="button" className="link" onClick={() => { clearJobError(); choose(selected); }}>Reload chapter</button>
        </Notice>
      )}
      {!pack && !job && !jobError && (
        <div className="chapter-loading" aria-busy="true">
          <Skeleton kind="title" /><Skeleton kind="title" className="short" /><Skeleton /><Skeleton /><Skeleton className="short" />
        </div>
      )}

      {pack && isLocal && (
        <div className="chapter-note">
          <Sparkles size={15} />
          <div className="grow">
            <b>{guest ? 'Free chapter — no account needed.' : 'Authored chapter, ready instantly.'}</b>
            <small className="dim">
              {guest ? 'Written and reviewed by our curriculum team. Sign in to keep progress, notes and flashcards.'
                : `${sections.length} parts, worked examples, a cheat sheet and practice. Want another angle? Generate an AI expansion.`}
            </small>
          </div>
          {guest
            ? <Button size="sm" onClick={() => requireAccount()}>Sign in free</Button>
            : <Button size="sm" variant="soft" icon={<Sparkles size={13} />} onClick={() => void start(selected, depth, true)}>AI expansion</Button>}
        </div>
      )}

      {pack && (
        <div className="chapter-layout">
          {/* ------------------------------------------------------- rail */}
          <aside className="chapter-rail" aria-label="Chapter contents">
            <div className="rail-progress">
              <RingLabel value={progress * 100} size={46} stroke={4} />
              <div>
                <b>{Math.round(progress * 100)}% read</b>
                <small className="dim">{Math.round(score)}% mastery</small>
              </div>
            </div>

            <nav className={cx('rail-toc', tocOpen && 'open')} aria-label="Sections">
              {sections.map((section, i) => (
                <button key={section.heading} type="button" className={cx('toc-link', active === i && 'active')} onClick={() => goTo(i)} aria-current={active === i ? 'true' : undefined}>
                  <span className="toc-num">{String(i + 1).padStart(2, '0')}</span>
                  <span className="toc-label">{section.heading}</span>
                </button>
              ))}
            </nav>

            <div className="rail-sizes" role="group" aria-label="Reading text size">
              <IconButton label="Smaller text" onClick={() => pickReadSize('sm')}><Minus size={14} /></IconButton>
              <span className="mono">{readSize === 'sm' ? 'S' : readSize === 'lg' ? 'L' : 'M'}</span>
              <IconButton label="Larger text" onClick={() => pickReadSize('lg')}><Plus size={14} /></IconButton>
            </div>

            <button type="button" className="rail-studio" aria-expanded={studioOpen} onClick={() => { setStudioOpen((value) => !value); setStudioTab('notes'); }}>
              <MessageSquare size={13} /> Studio · peer notes
            </button>

            <div className="rail-ai">
              <p className="mono">another angle</p>
              <Segmented label="Depth" value={depth} onChange={setDepth} items={DEPTHS} />
              <Button size="sm" variant="soft" block icon={<Sparkles size={13} />} disabled={Boolean(job)} onClick={() => void start(selected, depth, true)}>
                {isLocal ? 'Generate expansion' : 'Regenerate'}
              </Button>
            </div>
          </aside>

          {/* ------------------------------------------------------ article */}
          <article className={cx('chapter-main', `read-${readSize}`)} ref={articleRef} onMouseUp={captureSelection} onKeyUp={captureSelection}>
            <div className="mobile-toc">
              <button type="button" className="btn btn-soft btn-sm" onClick={() => setTocOpen((value) => !value)} aria-expanded={tocOpen}>
                <List size={14} /> {tocOpen ? 'Hide contents' : `${sections.length} parts`}
              </button>
            </div>

            {sections.map((section, i) => (
              <ChapterSection key={section.heading} section={section} index={i} annotCount={annotCounts[i] || 0} onOpenNotes={openNotesForSection} onAskAbout={askAbout} />
            ))}

            {pack.localCompanion && (
              <section className="breakout">
                <header className="breakout-head"><span className="mono">reference companion</span><h2>{pack.localCompanion.title}</h2><p className="dim">{pack.localCompanion.summary}</p></header>
                <div className="companion-list">
                  {(pack.localCompanion.sections || []).map((section: { heading: string; body: string }) => (
                    <details key={section.heading} className="companion-item"><summary>{section.heading}</summary><RichText text={String(section.body)} /></details>
                  ))}
                </div>
              </section>
            )}

            {pack.codeExamples?.length ? (
              <section className="breakout">
                <header className="breakout-head"><span className="mono">worked code</span><h2>Read the invariant before the syntax</h2></header>
                {pack.codeExamples.map((example: { title?: string; language?: string; code: string; explanation?: string }, i: number) => (
                  <CodeBlock key={example.title || i} {...example} />
                ))}
              </section>
            ) : null}

            {pack.diagrams?.length ? (
              <section className="breakout">
                <header className="breakout-head"><span className="mono">visual maps</span><h2>Redraw these from memory</h2></header>
                {pack.diagrams.map((diagram: { title?: string; caption?: string; mermaid: string }, i: number) => (
                  <figure className="diagram-card" key={diagram.title || i}>
                    <figcaption><b>{diagram.title}</b>{diagram.caption && <small>{diagram.caption}</small>}</figcaption>
                    <Mermaid chart={diagram.mermaid} chartId={`${topicId}-${i}`} />
                  </figure>
                ))}
              </section>
            ) : null}

            {pack.cheatSheet?.length ? (
              <section className="breakout">
                <header className="breakout-head breakout-head-row">
                  <div><span className="mono">cheat sheet</span><h2>Tick what you can recall</h2></div>
                  <Chip tone="moss">{checks.length}/{pack.cheatSheet.length}</Chip>
                </header>
                <ul className="cheat-grid">
                  {pack.cheatSheet.map((line: string, i: number) => (
                    <li key={i} className={cx(checks.includes(i) && 'checked')}>
                      <button type="button" onClick={() => toggleCheck(i)} aria-pressed={checks.includes(i)}>
                        <span className="check-box" aria-hidden>{checks.includes(i) ? <Check size={12} /> : null}</span>
                        <span>{line}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {(videos.length > 0 || sourceRefs.length > 0) && (
              <section className="breakout">
                <header className="breakout-head"><span className="mono">elsewhere</span><h2>Go deeper after this chapter</h2></header>
                <div className="elsewhere">
                  {videos.map((video) => (
                    <a key={video.url} href={safeExternalHref(video.url)} target="_blank" rel="noreferrer noopener" className="link-row">
                      <span className="link-icon"><Play size={14} /></span>
                      <span className="link-copy"><b>{video.title}</b><small>{video.publisher}{video.kind ? ` · ${video.kind}` : ''}</small></span>
                      <ExternalLink size={14} />
                    </a>
                  ))}
                  {sourceRefs.slice(0, 8).map((ref: { url: string; title: string; publisher?: string; kind?: string }) => (
                    <button key={ref.url} type="button" className="link-row" onClick={() => setSource(ref)}>
                      <span className="link-icon"><BookOpen size={14} /></span>
                      <span className="link-copy"><b>{ref.title}</b><small>{ref.publisher}{ref.kind ? ` · ${ref.kind}` : ''}</small></span>
                      <ArrowRight size={14} />
                    </button>
                  ))}
                </div>
              </section>
            )}

            {recap.length ? (
              <section className="breakout">
                <header className="breakout-head"><span className="mono">recap</span><h2>What you just read, in {recap.length} lines</h2></header>
                <ol className="recap-list">
                  {recap.map((item, i) => (
                    <li key={item.heading}>
                      <span className="recap-num" aria-hidden>{String(i + 1).padStart(2, '0')}</span>
                      <span className="recap-copy"><b>{item.heading}</b><small>{item.line}</small></span>
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}

            {terms.length >= 3 ? (
              <section className="breakout terms">
                <header className="breakout-head"><span className="mono">key terms</span><h2>{terms.length} ideas this chapter names</h2></header>
                <ul className="term-strip">{terms.map((term) => <li key={term}><button type="button" className="term-chip" onClick={() => askAbout(term)}>{term}</button></li>)}</ul>
              </section>
            ) : null}

            <div className="desk" id="notes-desk">
              <section className="desk-panel">
                <header className="desk-head">
                  <div><span className="mono">your notes</span><h2>Write it in your own words</h2></div>
                  {!guest && <span className="note-state" aria-live="polite">{noteState === 'saving' ? 'Saving…' : noteState === 'saved' ? 'Saved' : noteState === 'dirty' ? 'Unsaved' : 'Private to you'}</span>}
                </header>
                {guest ? (
                  <div className="guest-box"><p className="dim">Sign in to write notes that stay with this chapter.</p><Button size="sm" onClick={() => requireAccount()}>Sign in free</Button></div>
                ) : (
                  <textarea
                    className="textarea"
                    value={notes}
                    onChange={(event) => { setNotes(event.target.value); setNoteState('dirty'); }}
                    rows={6}
                    placeholder="Summarise the core idea in your own words — retrieval beats re-reading."
                    aria-label="Your notes for this chapter"
                  />
                )}
              </section>

              <section className="desk-panel desk-doubt">
                <header className="desk-head">
                  <div><span className="mono">ask the swarm</span><h2>Stuck on this chapter?</h2></div>
                  <Chip tone="outline"><Brain size={11} /> grounded here</Chip>
                </header>
                <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <Button size="sm" variant="soft" icon={<Sparkles size={13} />} onClick={() => openChat({ topicId, passage: selText || undefined })}>
                    {selText ? 'Ask about selection' : 'Open the swarm'}
                  </Button>
                  <Button size="sm" variant="soft" icon={<BookOpen size={13} />} onClick={() => openChat({ topicId, tutorialIds: [topicId] })}>Attach this chapter</Button>
                </div>
                {guest ? (
                  <div className="guest-box"><p className="dim">Doubt answers anchored to this exact chapter need an account.</p><Button size="sm" onClick={() => requireAccount()}>Sign in free</Button></div>
                ) : (
                  <>
                    <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                      {PROMPTS.map((prompt) => (
                        <button key={prompt} type="button" className="chip chip-sm" onClick={() => { setDoubt(prompt); void ask(prompt); }} disabled={doubtBusy}>{prompt}</button>
                      ))}
                    </div>
                    <form className="doubt-form" onSubmit={(event) => { event.preventDefault(); void ask(doubt); }}>
                      <input className="input" value={doubt} onChange={(event) => setDoubt(event.target.value)} placeholder="Ask anything about this chapter…" aria-label="Your question" />
                      <Button type="submit" size="sm" disabled={doubtBusy || doubt.trim().length < 3}>{doubtBusy ? <><span className="spin" /> Solving</> : 'Ask'}</Button>
                    </form>
                    {doubtAnswer && (
                      <div className="doubt-answer" role="status">
                        <RichText text={doubtAnswer.answer} />
                        {(doubtAnswer.related || []).map((item) => (
                          <p className="dim" key={item.id}><b>Related:</b> <PlainText text={item.question} /> — <PlainText text={item.explanation} /></p>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </section>
            </div>

            <FeynmanPanel topicId={topicId} topicTitle={selected.title} />

            <div className="chapter-actions">
              <Button variant="soft" icon={<Check size={14} />} onClick={() => navigate('practice')}>Quiz this chapter</Button>
              <Button variant="soft" icon={<List size={14} />} onClick={() => navigate('flashcards')}>Review deck</Button>
              <Button variant="ghost" icon={<BookOpen size={14} />} onClick={() => navigate('discover')}>Reads</Button>
            </div>

            <nav className="chapter-pager" aria-label="Chapter navigation">
              {prev ? <Pager topic={prev} direction="prev" onOpen={choose} /> : <span />}
              <span className="pager-mid mono" aria-hidden>{chapterNo}</span>
              {next ? <Pager topic={next} direction="next" onOpen={choose} /> : <span />}
            </nav>

            <footer className="chapter-end">
              <div>
                <span className="mono">end of chapter</span>
                <p className="dim">{sections.length} parts · {Math.round(progress * 100)}% read · {Math.round(score)}% mastery</p>
              </div>
              {isComplete ? <span className="lit-stamp"><Check size={14} /> Lit</span> : (
                <HoldButton className="btn btn-ink btn-sm" onConfirm={markComplete} label="Hold to light · +40 XP">
                  <Check size={14} /> Hold to light · +40 XP
                </HoldButton>
              )}
            </footer>
          </article>

          {studioOpen && (
            <StudioDrawer
              topicId={topicId}
              topicTitle={selected.title}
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
        <motion.div className="selection-bar" role="region" aria-label="Selected passage" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={SPRING.gentle}>
          <span className="selection-preview">{selText.length > 90 ? `${selText.slice(0, 90)}…` : selText}</span>
          <Button size="sm" icon={<Sparkles size={13} />} onClick={() => { openChat({ topicId, passage: selText }); setSelText(''); }}>Ask swarm</Button>
          <IconButton label="Dismiss selection" onClick={() => setSelText('')}><X size={14} /></IconButton>
        </motion.div>
      )}

      {source && <ArticleReader url={source.url} fallbackTitle={source.title} fallbackPublisher={source.publisher} onClose={() => setSource(null)} />}
    </div>
  );
}

const ChapterSection = memo(function ChapterSection({ section, index, annotCount, onOpenNotes, onAskAbout }: {
  section: { heading: string; body: string };
  index: number;
  annotCount: number;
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
        <span className="part-time mono"><Clock size={11} /> {minutes} min</span>
        {annotCount > 0 && (
          <button type="button" className="margin-pill" aria-label={`${annotCount} peer notes on part ${index + 1}`} onClick={() => onOpenNotes(index)}>
            <MessageSquare size={11} /> {annotCount}
          </button>
        )}
      </header>
      {terms.length >= 2 && (
        <div className="part-terms" aria-label="Terms introduced in this part">
          <span className="part-terms-label mono"><Brain size={11} /> key terms</span>
          {terms.map((term) => (<button key={term} type="button" className="part-term" onClick={() => onAskAbout(term)}>{term}</button>))}
        </div>
      )}
      <StudyText body={String(section.body)} />
    </section>
  );
});

function Pager({ topic, direction, onOpen }: { topic: Topic; direction: 'prev' | 'next'; onOpen: (topic: Topic) => void }) {
  return (
    <button type="button" className={cx('pager-button', direction)} onClick={() => onOpen(topic)}>
      <small className="mono">{direction === 'prev' ? <><ArrowLeft size={11} /> previous</> : <>next <ArrowRight size={11} /></>}</small>
      <b>{topic.title}</b>
    </button>
  );
}
