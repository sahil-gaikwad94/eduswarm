/**
 * Lesson — the study kit. One screen, one job: read this topic and mark it
 * done. The rail carries orientation (section spy, mastery, optional AI
 * expansion); everything that writes — notes, doubts, completion — sits with
 * the content it belongs to.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, BookOpen, Brain, Check, Clock, ExternalLink, Layers, List, NotebookPen, Play, ShieldCheck, Sparkles, Zap,
} from 'lucide-react';
import { useApp } from '../app/store';
import type { Topic } from '../app/types';
import { apiGet, apiPost, apiPut } from '../lib/api';
import { BAND_LABEL, clamp, cx, masteryBand } from '../lib/format';
import { celebrate, originOf } from '../motion/celebrate';
import { Ring } from '../motion/primitives';
import { Banner, Button, Card, Empty, Skeleton, XpPop, useToast } from '../components/primitives';
import { ArticleReader } from '../components/Reader';
import { CodeBlock, Mermaid, RichText, PlainText } from '../components/RichText';

const STAGES = ['Dean', 'Researcher', 'Notes Author', 'Practice Team', 'Fact-Checker', 'Publisher'];
const DEPTHS = [
  { id: 'eli5', label: 'ELI5', hint: 'Story first, no jargon' },
  { id: 'standard', label: 'Standard', hint: 'Full exam-grade kit' },
  { id: 'deep', label: 'Deep', hint: 'Proofs, systems, drills' },
];
const PROMPTS = ['Why does this fail on empty input?', 'Give me a worked example', 'What is the usual exam trap?'];

type DoubtAnswer = { answer: string; related?: Array<{ id: string; question: string; explanation: string }> };

function readChecks(topicId: string): number[] {
  try { return JSON.parse(localStorage.getItem(`eduswarm.cheat.${topicId}`) || '[]'); } catch { return []; }
}

export function Lesson() {
  const { selected, pack, job, jobError, topics, completed, mastery, guest, start, complete, choose, navigate, requireAccount, clearJobError } = useApp();
  const { toast } = useToast();
  const articleRef = useRef<HTMLElement>(null);
  const completeRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [active, setActive] = useState(0);
  const [depth, setDepth] = useState('standard');
  const [bannerOpen, setBannerOpen] = useState(true);
  const [checks, setChecks] = useState<number[]>([]);
  const [notes, setNotes] = useState('');
  const [noteState, setNoteState] = useState<'idle' | 'dirty' | 'saving' | 'saved'>('idle');
  const [doubt, setDoubt] = useState('');
  const [doubtBusy, setDoubtBusy] = useState(false);
  const [doubtAnswer, setDoubtAnswer] = useState<DoubtAnswer | null>(null);
  const [videos, setVideos] = useState<Array<{ title: string; publisher?: string; kind?: string; url: string }>>([]);
  const [source, setSource] = useState<{ url: string; title: string; publisher?: string } | null>(null);
  const [xpPop, setXpPop] = useState(false);

  const topicId = selected?.id || '';
  const sections: Array<{ heading: string; body: string }> = pack?.notes?.sections || [];
  const isLocal = Boolean(pack && (pack.local || pack.guest || pack.baseline || pack.verification?.status === 'local' || pack.verification?.status === 'fallback'));
  const sourceRefs = (pack?.verification?.sourceRefs || []).filter((ref: { url?: string }) => /^https?:/i.test(String(ref.url || '')));
  const score = mastery.get(topicId)?.score ?? 0;
  const isComplete = completed.has(topicId);

  const siblings = useMemo(() => (selected ? topics.filter((topic) => topic.module === selected.module) : []), [topics, selected]);
  const position = siblings.findIndex((topic) => topic.id === topicId);
  const prev = position > 0 ? siblings[position - 1] : null;
  const next = position >= 0 && position < siblings.length - 1 ? siblings[position + 1] : null;

  // Reading progress + section spy, in one scroll listener.
  useEffect(() => {
    const onScroll = () => {
      const el = articleRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const span = rect.height - window.innerHeight * 0.6;
      setProgress(span <= 0 ? 1 : clamp((window.innerHeight * 0.25 - rect.top) / span));
      let index = 0;
      el.querySelectorAll<HTMLElement>('[data-section]').forEach((section, i) => {
        if (section.getBoundingClientRect().top <= 150) index = i;
      });
      setActive(index);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [topicId, pack?.topicId]);

  useEffect(() => {
    setDepth(pack?.depth || 'standard');
  }, [pack?.topicId, pack?.depth]);

  useEffect(() => {
    if (!topicId) return;
    setBannerOpen(true);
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
          title="Pick a topic to study"
          text="Every topic in the syllabus is open. Start with the next one and the kit opens instantly."
          action={first ? <Button onClick={() => choose(first)}>Open {first.title}</Button> : <Button variant="secondary" onClick={() => navigate('dashboard')}>Browse the syllabus</Button>}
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

  const ask = async (question: string) => {
    const clean = question.trim();
    if (clean.length < 3 || doubtBusy) return;
    if (!requireAccount()) return;
    setDoubtBusy(true);
    try {
      const data = await apiPost('/api/doubt', { topicId, question: clean });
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
    toast({ text: 'Topic complete · +40 XP', tone: 'success', icon: <Check size={16} /> });
  };

  const stageIndex = Math.max(0, STAGES.findIndex((stage) => stage.toLowerCase() === String(job?.stage || '').toLowerCase()));
  const depthLabel = pack?.depth === 'eli5' ? 'ELI5' : pack?.depth === 'deep' ? 'Deep dive' : 'Standard';
  const goTo = (index: number) => {
    const target = articleRef.current?.querySelector<HTMLElement>(`[data-section="${index}"]`);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      <div className="lesson-progress" aria-hidden><i style={{ transform: `scaleX(${progress})` }} /></div>

      <header className="lesson-head">
        <button type="button" className="back-link" onClick={() => navigate('dashboard')}>
          <ArrowLeft size={16} /> Syllabus
        </button>
        <p className="eyebrow">{selected.module}</p>
        <h1>{selected.title}</h1>
        <p className="lead">{selected.description}</p>
        {pack && (
          <div className="lesson-meta">
            <span className={cx('stamp', isLocal ? 'local' : 'ai')}>
              <ShieldCheck size={15} />
              {isLocal ? 'EduSwarm authored chapter' : `Fact-checked · ${pack.verification?.claimsChecked || 0} claims`}
            </span>
            <span><Clock size={14} /> {pack.readingMinutes || selected.minutes} min read</span>
            <span><List size={14} /> {sections.length} sections</span>
            <span><Layers size={14} /> {depthLabel}</span>
            <span className={cx('pill', isComplete ? 'pill-success' : '')}>{isComplete ? 'Completed' : BAND_LABEL[masteryBand(score)]}</span>
          </div>
        )}
      </header>

      {job && (
        <Card className="job-card" role="status" aria-live="polite">
          <div className="job-head">
            <span className="spinner" />
            <div>
              <b>{job.stage || 'Dean'} is on it</b>
              <small>{job.message}</small>
            </div>
          </div>
          <ol className="job-steps">
            {STAGES.map((stage, i) => (
              <li key={stage} className={cx(i < stageIndex && 'done', i === stageIndex && 'now')}>
                <span>{i < stageIndex ? <Check size={12} /> : i + 1}</span>
                {stage}
              </li>
            ))}
          </ol>
          <p className="muted">The chapter below stays readable while the team works.</p>
        </Card>
      )}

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
        <Banner
          icon={<Sparkles size={18} />}
          title={guest ? 'Free chapter — no account needed.' : 'Authored chapter, ready instantly.'}
          action={(
            <div className="row-tight">
              {guest ? (
                <Button size="sm" onClick={() => requireAccount()}>Sign in free</Button>
              ) : (
                <Button size="sm" variant="soft" icon={<Sparkles size={14} />} onClick={() => void start(selected, depth, true)}>AI expansion</Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => setBannerOpen(false)}>Keep reading</Button>
            </div>
          )}
        >
          {guest
            ? 'Written and reviewed by our curriculum team. Sign in to save progress, notes, flashcards and your streak.'
            : `${sections.length} sections, worked examples, a cheat sheet and practice — no model call needed. Want another angle? Generate an AI expansion.`}
        </Banner>
      )}

      {pack && (
        <div className="lesson-layout">
          <article className="lesson-article" ref={articleRef}>
            {sections.map((section, i) => (
              <section className="lesson-section" key={section.heading} data-section={i}>
                <span className="section-number" aria-hidden>{String(i + 1).padStart(2, '0')}</span>
                <div className="section-body">
                  <h2>{section.heading}</h2>
                  <RichText text={String(section.body)} />
                </div>
              </section>
            ))}

            {pack.localCompanion && (
              <Card className="companion">
                <p className="eyebrow">Reference companion</p>
                <h2>{pack.localCompanion.title}</h2>
                <p className="muted">{pack.localCompanion.summary}</p>
                {(pack.localCompanion.sections || []).map((section: { heading: string; body: string }) => (
                  <details key={section.heading}>
                    <summary>{section.heading}</summary>
                    <RichText text={String(section.body)} />
                  </details>
                ))}
              </Card>
            )}

            {pack.codeExamples?.length ? (
              <section className="lesson-extra">
                <p className="eyebrow">Worked code</p>
                <h2>Read the invariant before the syntax</h2>
                {pack.codeExamples.map((example: { title?: string; language?: string; code: string; explanation?: string }, i: number) => (
                  <CodeBlock key={example.title || i} {...example} />
                ))}
              </section>
            ) : null}

            {pack.diagrams?.length ? (
              <section className="lesson-extra">
                <p className="eyebrow">Visual maps</p>
                <h2>Redraw these from memory</h2>
                {pack.diagrams.map((diagram: { title?: string; caption?: string; mermaid: string }, i: number) => (
                  <figure className="diagram-card card" key={diagram.title || i}>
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
              <Card className="cheatsheet">
                <div className="section-head">
                  <div>
                    <p className="eyebrow">Cheat sheet</p>
                    <h2>Tick what you can recall</h2>
                  </div>
                  <span className="pill pill-lime">{checks.length}/{pack.cheatSheet.length}</span>
                </div>
                <ul>
                  {pack.cheatSheet.map((line: string, i: number) => (
                    <li key={i} className={cx(checks.includes(i) && 'checked')}>
                      <button type="button" onClick={() => toggleCheck(i)} aria-pressed={checks.includes(i)}>
                        <span className="check-box" aria-hidden>{checks.includes(i) ? <Check size={13} /> : null}</span>
                        <span>{line}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}

            {videos.length > 0 && (
              <section className="lesson-extra">
                <p className="eyebrow">Recommended videos</p>
                <h2>Watch after the chapter</h2>
                <div className="link-list">
                  {videos.map((video) => (
                    <a key={video.url} href={video.url} target="_blank" rel="noreferrer noopener" className="link-row">
                      <span className="link-icon"><Play size={15} /></span>
                      <span className="link-copy">
                        <b>{video.title}</b>
                        <small>{video.publisher}{video.kind ? ` · ${video.kind}` : ''}</small>
                      </span>
                      <ExternalLink size={15} />
                    </a>
                  ))}
                </div>
              </section>
            )}

            {sourceRefs.length > 0 && (
              <section className="lesson-extra">
                <p className="eyebrow">Source reading</p>
                <h2>Open inside EduSwarm</h2>
                <div className="link-list">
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

            <Card className="notes-box">
              <div className="section-head">
                <div>
                  <p className="eyebrow">Your notes</p>
                  <h2>Write it in your own words</h2>
                </div>
                {!guest && <span className="note-state" aria-live="polite">{noteState === 'saving' ? 'Saving…' : noteState === 'saved' ? 'Saved' : noteState === 'dirty' ? 'Unsaved' : 'Private to you'}</span>}
              </div>
              {guest ? (
                <div className="guest-box">
                  <p className="muted">Sign in to write notes that stay with this topic.</p>
                  <Button size="sm" onClick={() => requireAccount()}>Sign in free</Button>
                </div>
              ) : (
                <textarea
                  className="textarea"
                  value={notes}
                  onChange={(event) => { setNotes(event.target.value); setNoteState('dirty'); }}
                  rows={5}
                  placeholder="Summarise the core idea in your own words — retrieval beats re-reading."
                  aria-label="Your notes for this topic"
                />
              )}
            </Card>

            <Card className="doubt-box">
              <div className="section-head">
                <div>
                  <p className="eyebrow">Ask the swarm</p>
                  <h2>Stuck on this lesson?</h2>
                </div>
                <span className="brain-tag"><Brain size={15} /> Grounded in this chapter</span>
              </div>
              {guest ? (
                <div className="guest-box">
                  <p className="muted">The Dean answers doubts anchored to this exact lesson for signed-in learners.</p>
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
                  <form
                    className="doubt-form"
                    onSubmit={(event) => { event.preventDefault(); void ask(doubt); }}
                  >
                    <input
                      className="input"
                      value={doubt}
                      onChange={(event) => setDoubt(event.target.value)}
                      placeholder="Ask anything about this topic…"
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
            </Card>

            <div className="lesson-actions">
              <Button variant="secondary" icon={<Zap size={16} />} onClick={() => navigate('kit-practice')}>Practice this topic</Button>
              <Button variant="secondary" icon={<Layers size={16} />} onClick={() => navigate('flashcards')}>Flashcards</Button>
              <Button variant="secondary" icon={<NotebookPen size={16} />} onClick={() => navigate('library')}>Reading Room</Button>
            </div>

            <nav className="lesson-pager" aria-label="Lesson navigation">
              {prev ? <Pager topic={prev} direction="prev" onOpen={choose} /> : <span />}
              <div className="complete-wrap" ref={completeRef}>
                {isComplete ? (
                  <span className="complete-done"><Check size={15} /> Completed</span>
                ) : (
                  <Button variant="lime" icon={<Check size={16} />} onClick={markComplete}>Mark complete · +40 XP</Button>
                )}
                <XpPop amount={40} show={xpPop} />
              </div>
              {next ? <Pager topic={next} direction="next" onOpen={choose} /> : <span />}
            </nav>
          </article>

          <aside className="lesson-rail" aria-label="Lesson tools">
            <Card className="rail-card">
              <p className="eyebrow">In this lesson</p>
              <nav aria-label="Sections">
                {sections.map((section, i) => (
                  <button key={section.heading} type="button" className={cx('rail-link', active === i && 'active')} onClick={() => goTo(i)} aria-current={active === i ? 'true' : undefined}>
                    <span>{String(i + 1).padStart(2, '0')}</span>
                    {section.heading}
                  </button>
                ))}
              </nav>
              <div className="rail-progress">
                <Ring value={progress} size={44} stroke={5} label="Reading progress">
                  <b>{Math.round(progress * 100)}</b>
                </Ring>
                <div>
                  <b>{Math.round(progress * 100)}% read</b>
                  <small>Mastery {score} · {BAND_LABEL[masteryBand(score)]}</small>
                </div>
              </div>
            </Card>

            <Card className="rail-card rail-ai">
              <p className="eyebrow">{isLocal ? 'Optional · AI expansion' : 'Regenerate with AI'}</p>
              <p className="muted">
                {isLocal
                  ? 'The chapter is complete on its own. Run the team for a second, cited angle.'
                  : 'Run the team again for a fresh, cited version. This chapter stays saved.'}
              </p>
              <div className="depth-picker" role="radiogroup" aria-label="Explanation depth">
                {DEPTHS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={depth === option.id}
                    className={cx('depth-option', depth === option.id && 'active')}
                    onClick={() => setDepth(option.id)}
                  >
                    <b>{option.label}</b>
                    <small>{option.hint}</small>
                  </button>
                ))}
              </div>
              <Button variant="soft" block icon={<Sparkles size={16} />} disabled={Boolean(job)} onClick={() => void start(selected, depth, true)}>
                {isLocal ? 'Generate AI expansion' : 'Regenerate chapter'}
              </Button>
              <small className="muted">If the team is offline, the chapter you are reading stays available.</small>
            </Card>
          </aside>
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

function Pager({ topic, direction, onOpen }: { topic: Topic; direction: 'prev' | 'next'; onOpen: (topic: Topic) => void }) {
  return (
    <button type="button" className={cx('pager-button', direction)} onClick={() => onOpen(topic)}>
      <small>{direction === 'prev' ? <><ArrowLeft size={12} /> Previous</> : <>Next <ArrowRight size={12} /></>}</small>
      <b>{topic.title}</b>
    </button>
  );
}
