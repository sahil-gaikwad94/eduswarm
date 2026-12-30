/**
 * Landing — "Learn by answering."
 *
 * A poster, not a brochure: the visitor answers a real question from the
 * bank in the hero, picks a track door, then sees the study loop, what is
 * inside, and the six-stage swarm that writes the chapters. Borrowed
 * component ideas (adapted, not copied screens): pill nav + split-text
 * headline (React Bits), topic marquee (Magic UI), magnetic CTA (Glin),
 * tabbed product panel + empty testimonial wall (useLayouts), magic-bento
 * edge light (React Bits), animated beam pipeline (Magic UI), and PIX
 * pixel agents / sticker badges (pixicons.xyz).
 *
 * Truth rules: pre-launch, no invented users/testimonials/logos/pricing.
 * Counts come live from /api/universes and hide on failure. Questions below
 * are verbatim from apps/api/src/questionBank.ts. Agent names are the real
 * six pipeline stages from SwarmJobCard / agent-runtime.
 */
import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useSpring } from 'framer-motion';
import {
  ArrowRight, ArrowUpRight, BookOpen, Check, ChevronDown, Clock3, Code2,
  Flame, Layers, MessageCircleQuestion, NotebookPen, Repeat2, Sparkles,
  Target, Timer, Wrench, X,
} from 'lucide-react';
import { useApp } from '../app/store';
import { apiGet } from '../lib/api';
import { cx } from '../lib/format';
import { UNIVERSES, type UniverseId } from '../lib/theme';
import { Magnetic, Odometer, Reveal } from '../motion/primitives';
import { Pixel } from '../components/Pixel';
import { LogoMark } from '../components/Brand';

/* ------------------------------------------------------------------ data */

type UniverseCounts = Partial<Record<UniverseId, { topics: number; modules: number }>>;

/** Real questions, verbatim from the question bank (one easy item per track). */
const TRY_QUESTIONS: Record<UniverseId, {
  subject: string; topic: string; question: string; options: string[]; answer: number; why: string; trap: string;
}> = {
  'gate-cs': {
    subject: 'Algorithms', topic: 'Complexity',
    question: 'The worst-case time complexity of binary search on a sorted array is:',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'], answer: 1,
    why: 'Each comparison halves the remaining search interval — that halving is exactly what log n counts.',
    trap: 'O(n) is the linear-search answer. Binary search never scans; it discards half the array every step.',
  },
  'web-dev': {
    subject: 'Frontend', topic: 'CSS Grid',
    question: "In CSS Grid, the 'fr' unit represents:",
    options: ['A fixed pixel size', 'A fraction of free space', 'A font-relative length', 'A frame rate'], answer: 1,
    why: 'fr divides the leftover space proportionally, after fixed tracks are laid out.',
    trap: 'Font-relative lengths are em and rem. fr only exists inside grid track sizing.',
  },
  'ai-ml': {
    subject: 'Deep Learning', topic: 'Optimization',
    question: 'A learning rate that is far too large typically causes training loss to:',
    options: ['Decrease smoothly', 'Diverge or oscillate', 'Stay exactly constant', 'Converge faster always'], answer: 1,
    why: 'Oversized steps overshoot the minimum, so the loss explodes or bounces instead of descending.',
    trap: 'Bigger steps feel faster, but past a point each step jumps over the valley it was aiming for.',
  },
};

const TRACK_DOORS: Record<UniverseId, { tone: string; who: string; inside: string[]; first: string }> = {
  'gate-cs': {
    tone: 'gate',
    who: 'For GATE CSE aspirants who want every subject in exam order.',
    inside: ['Operating Systems', 'Algorithms', 'Databases', 'Computer Networks', 'Theory of Computation', 'Digital Logic'],
    first: 'Start with Engineering Mathematics, then work subject by subject.',
  },
  'web-dev': {
    tone: 'web',
    who: 'For builders who want to ship real web apps, front to back.',
    inside: ['JavaScript and TypeScript', 'React Ecosystem', 'Backend with Node.js', 'Data and Persistence', 'System Design', 'Testing and Delivery'],
    first: 'Start with Web Foundations, then build your way to production.',
  },
  'ai-ml': {
    tone: 'ai',
    who: 'For engineers who want to understand and build with modern AI.',
    inside: ['Classical Machine Learning', 'Deep Learning', 'NLP and Language Models', 'Generative AI Applications', 'MLOps and Production AI', 'ML System Design'],
    first: 'Start with Python and data, then climb to LLM applications.',
  },
};

const MARQUEE_TOPICS = [
  'Operating Systems', 'Binary search', 'React', 'Transformers', 'Databases',
  'CSS Grid', 'Dynamic programming', 'Embeddings', 'System design', 'B+ trees',
  'Neural networks', 'Computer Networks', 'TypeScript', 'Deadlocks', 'RAG',
  'Compiler Design', 'Docker', 'Gradient descent',
];

const LOOP = [
  {
    id: 'learn', label: 'Learn', icon: BookOpen,
    title: 'Read a short lesson, not a 40-minute video.',
    copy: 'Every topic opens as a written chapter: the idea first, a worked example, then the exam-style traps. Highlight, annotate, and ask about the exact paragraph you are stuck on.',
  },
  {
    id: 'practice', label: 'Practice', icon: Target,
    title: 'Answer questions while it is still fresh.',
    copy: 'Drills follow every lesson, including Concept Check, Bug Autopsy and Trace & Predict. You find out what you actually know in minutes, not at the mock.',
  },
  {
    id: 'fix', label: 'Fix mistakes', icon: Wrench,
    title: 'Wrong answers get repaired, not filed away.',
    copy: 'Every miss lands in your mistakes notebook with the reason it fooled you. EduSwarm brings a repaired version back until you stop falling for the trap.',
  },
  {
    id: 'revise', label: 'Revise', icon: Repeat2,
    title: 'Flashcards return right before you forget.',
    copy: 'Spaced repetition (FSRS) schedules each card for the day you are about to lose it, so revision is a few minutes, not a re-read of everything.',
  },
  {
    id: 'test', label: 'Test yourself', icon: Timer,
    title: 'Timed mocks with honest marking.',
    copy: 'Sit a mock under the clock with GATE-style negative marking where it applies. The result feeds straight back into tomorrow’s plan.',
  },
] as const;

type LoopId = (typeof LOOP)[number]['id'];

const INSIDE = [
  {
    icon: BookOpen, tone: 'sun', title: 'Authored lessons',
    copy: 'A written chapter for every topic — foundations, worked examples, cheat sheet and recap. No video to scrub through.',
    art: 'lesson',
  },
  {
    icon: Target, tone: 'mint', title: 'Practice arena',
    copy: 'Concept Check, Bug Autopsy, Trace & Predict, Repairs & Papers and 3-Min Surge — drills that feel like the real thing.',
    art: 'drill',
  },
  {
    icon: Layers, tone: 'rose', title: 'Flashcards that schedule themselves',
    copy: 'Cards are minted from what you study and return on a spaced-repetition schedule tuned to your memory.',
    art: 'card',
  },
  {
    icon: NotebookPen, tone: 'blue', title: 'Mistakes notebook',
    copy: 'Every wrong answer, kept with its explanation and brought back as a repair drill until the trap stops working.',
    art: 'mistake',
  },
  {
    icon: Timer, tone: 'violet', title: 'Timed mocks',
    copy: 'Exam conditions, honest marking, and a result that re-ranks what you study next instead of just giving you a score.',
    art: 'mock',
  },
  {
    icon: Code2, tone: 'coral', title: 'Build studio',
    copy: 'A craft space with an in-browser editor and starter builds, so full-stack and AI topics end in something you made.',
    art: 'build',
  },
  {
    icon: MessageCircleQuestion, tone: 'sun', title: 'Ask your companion',
    copy: 'Stuck mid-lesson? Ask about the exact paragraph and get an answer with the page attached — not a generic chatbot reply.',
    art: 'ask',
  },
] as const;

const SWARM_STAGES = [
  { name: 'Companion', role: 'Plans with you', copy: 'Holds your goals and the conversation, and ranks what today should be.', pixel: 'avatar-pip' },
  { name: 'Researcher', role: 'Scouts sources', copy: 'Finds the material a chapter will be grounded in before a word is written.', pixel: 'avatar-oracle' },
  { name: 'Notes Author', role: 'Writes the chapter', copy: 'Turns sources into a lesson with worked examples, not a wall of text.', pixel: 'avatar-quill' },
  { name: 'Practice Team', role: 'Sets the questions', copy: 'Writes the drills and traps that check whether the lesson actually landed.', pixel: 'avatar-volt' },
  { name: 'Fact-Checker', role: 'Verifies claims', copy: 'Checks the chapter’s claims before it reaches you. Wrong teaching is worse than none.', pixel: 'avatar-aegis' },
  { name: 'Publisher', role: 'Typesets it', copy: 'Lays the finished chapter out cleanly on your shelf, ready to read.', pixel: 'avatar-prism' },
];

const FAQS = [
  {
    q: 'Who is EduSwarm for?',
    a: 'Self-learners in three tracks: GATE CSE aspirants, people learning full-stack development, and engineers learning AI/ML. If you study alone and lose track of what to do next, this is built for you.',
  },
  {
    q: 'Do I have to watch long videos?',
    a: 'No. You learn from short written lessons and practice questions, with explanations when you get stuck. Reading and answering is the whole method.',
  },
  {
    q: 'What happens when I get a question wrong?',
    a: 'You see why, including the trap the wrong option was setting. The miss goes into your mistakes notebook and a repaired version returns in practice and revision until you get it right.',
  },
  {
    q: 'Is EduSwarm finished?',
    a: 'Not yet — it is in pre-launch and tracks are still being completed. What you see on this page is what exists today: lessons, practice, flashcards, mistake repair and timed mocks. No fake reviews, no borrowed logos.',
  },
  {
    q: 'What happens when I tap Start free?',
    a: 'You sign in with Google and pick your track, or continue as a guest to look around first. There is no card and no paywall in the product today.',
  },
];

/* --------------------------------------------------------------- pieces */

function SplitHeadline() {
  const reduced = useReducedMotion();
  const lines: Array<Array<{ text: string; accent?: boolean }>> = [
    [{ text: 'Learn' }, { text: 'by' }, { text: 'answering,', accent: true }],
    [{ text: 'not' }, { text: 'just' }, { text: 'watching.' }],
  ];
  let wordIndex = 0;
  return (
    <h1 className="lp-title" aria-label="Learn by answering, not just watching.">
      {lines.map((line, li) => (
        <span className="lp-title-line" key={li} aria-hidden>
          {line.map((word) => {
            const delay = wordIndex++ * 0.07;
            return (
              <motion.span
                key={word.text}
                className={cx('lp-title-word', word.accent && 'accent')}
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: '0.55em', rotate: 2 }}
                animate={{ opacity: 1, y: 0, rotate: 0 }}
                transition={{ duration: 0.55, delay, ease: [0.23, 1, 0.32, 1] }}
              >
                {word.text}
                {word.accent && (
                  <span className="lp-pixel-under" aria-hidden>
                    {Array.from({ length: 9 }, (_, i) => <i key={i} />)}
                  </span>
                )}
              </motion.span>
            );
          })}
        </span>
      ))}
    </h1>
  );
}

function TryQuestion({ onStart, startLabel }: { onStart: () => void; startLabel: string }) {
  const [track, setTrack] = useState<UniverseId>('gate-cs');
  const [picked, setPicked] = useState<number | null>(null);
  const item = TRY_QUESTIONS[track];
  const correct = picked !== null && picked === item.answer;

  const chooseTrack = (id: UniverseId) => { setTrack(id); setPicked(null); };

  return (
    <div className="lp-try" aria-label="Try a real EduSwarm question">
      <div className="lp-try-tape" aria-hidden />
      <div className="lp-try-head">
        <span className="lp-try-kicker"><Pixel name="bolt" size={15} color="#141318" /> Try one now</span>
        <span className="lp-try-live"><i aria-hidden /> real question, from the bank</span>
      </div>
      <div className="lp-try-tabs" role="tablist" aria-label="Pick a track for the sample question">
        {UNIVERSES.map((universe) => (
          <button
            key={universe.id}
            type="button"
            role="tab"
            aria-selected={track === universe.id}
            className={cx('lp-try-tab', track === universe.id && 'active')}
            onClick={() => chooseTrack(universe.id)}
          >
            {universe.short}
          </button>
        ))}
      </div>
      <p className="lp-try-meta">{item.subject} · {item.topic}</p>
      <p className="lp-try-q">{item.question}</p>
      <div className="lp-try-options">
        {item.options.map((option, index) => {
          const state = picked === null ? '' : index === item.answer ? 'right' : index === picked ? 'wrong' : 'dim';
          return (
            <button
              key={option}
              type="button"
              className={cx('lp-try-option', state)}
              aria-pressed={picked === index}
              onClick={() => setPicked(index)}
            >
              <span className="lp-try-letter">{'ABCD'[index]}</span>
              <span>{option}</span>
              {picked !== null && index === item.answer && <Check size={16} aria-hidden />}
              {picked === index && index !== item.answer && <X size={16} aria-hidden />}
            </button>
          );
        })}
      </div>
      <div className="lp-try-feedback" aria-live="polite">
        {picked === null ? (
          <p className="lp-try-hint">Tap an answer. Getting it wrong is where EduSwarm gets useful.</p>
        ) : (
          <>
            <p className={cx('lp-try-verdict', correct ? 'good' : 'bad')}>
              {correct ? 'Exactly right.' : 'That’s the trap — here’s why.'}
            </p>
            <p>{correct ? item.why : item.trap}</p>
            <p className="lp-try-repair">
              <Wrench size={14} aria-hidden />
              {correct
                ? 'In the app, this topic would now move to flashcards and a timed drill.'
                : 'In the app, this miss would be repaired and brought back until it sticks.'}
            </p>
            <button type="button" className="lp-try-start" onClick={onStart}>
              {startLabel} <ArrowRight size={15} aria-hidden />
            </button>
          </>
        )}
      </div>
      <span className="lp-try-agent" aria-hidden>
        <Pixel name="avatar-nova" size={58} />
        <span className="lp-try-agent-star"><Pixel name="star" size={15} color="#141318" /></span>
      </span>
    </div>
  );
}

function LoopPanel({ id }: { id: LoopId }) {
  if (id === 'learn') {
    return (
      <div className="lp-panel lp-panel-learn">
        <p className="lp-panel-eyebrow">Operating Systems · Page replacement</p>
        <h3>When memory is full, something has to leave.</h3>
        <p>The kernel picks a page to evict. FIFO evicts the oldest arrival; LRU evicts the page untouched for longest. That one choice decides how often the disk gets hit — and it is exactly what the exam asks about.</p>
        <div className="lp-frames" aria-hidden>
          {['7', '0', '1', '2', '0', '3'].map((page, i) => (
            <span key={i} className={i === 4 ? undefined : 'fault'}>{page}<small>{i === 4 ? 'hit' : 'fault'}</small></span>
          ))}
        </div>
        <p className="lp-panel-note"><BookOpen size={14} aria-hidden /> Worked example, then the trap: Belady’s anomaly.</p>
      </div>
    );
  }
  if (id === 'practice') {
    return (
      <div className="lp-panel lp-panel-practice">
        <p className="lp-panel-eyebrow">Drill · Operating Systems</p>
        <h3>Belady’s anomaly can occur with which policy?</h3>
        <ul className="lp-panel-options">
          <li className="right"><span>A</span> FIFO <Check size={15} aria-hidden /></li>
          <li><span>B</span> LRU</li>
          <li><span>C</span> Optimal</li>
          <li><span>D</span> Clock</li>
        </ul>
        <p className="lp-panel-note"><Target size={14} aria-hidden /> Answered in the lesson’s own drill, minutes after reading.</p>
      </div>
    );
  }
  if (id === 'fix') {
    return (
      <div className="lp-panel lp-panel-fix">
        <p className="lp-panel-eyebrow">Mistakes notebook · repair</p>
        <div className="lp-fix-row wrong"><X size={15} aria-hidden /><span>You picked <b>LRU</b> — “least recently used sounds like it could thrash.”</span></div>
        <div className="lp-fix-row why"><Sparkles size={15} aria-hidden /><span>LRU is a stack algorithm: more frames can never hurt it. FIFO has no such property, so more frames can mean more faults.</span></div>
        <div className="lp-fix-row retry"><Repeat2 size={15} aria-hidden /><span>Repaired version returns tomorrow, then again in revision.</span></div>
        <p className="lp-panel-note"><Wrench size={14} aria-hidden /> The mistake becomes the lesson.</p>
      </div>
    );
  }
  if (id === 'revise') {
    return (
      <div className="lp-panel lp-panel-revise">
        <p className="lp-panel-eyebrow">Flashcard · due today</p>
        <div className="lp-flash">
          <span className="lp-flash-q">Which page-replacement policies are stack algorithms?</span>
          <span className="lp-flash-a">LRU and Optimal. FIFO is not — that is why Belady’s anomaly exists.</span>
        </div>
        <div className="lp-flash-grades" aria-hidden>
          <span>Again</span><span>Hard</span><span className="good">Good</span><span>Easy</span>
        </div>
        <p className="lp-panel-note"><Layers size={14} aria-hidden /> FSRS schedules the next review from how well you recalled it.</p>
      </div>
    );
  }
  return (
    <div className="lp-panel lp-panel-test">
      <p className="lp-panel-eyebrow">Timed mock · GATE pattern</p>
      <div className="lp-mock-head">
        <span className="lp-mock-clock"><Clock3 size={16} aria-hidden /> 41:27</span>
        <span>Question 18 of 65</span>
        <span className="lp-mock-mark">+1 / −⅓</span>
      </div>
      <div className="lp-mock-bar" aria-hidden><i style={{ width: '28%' }} /></div>
      <h3>Exam conditions, honest marking.</h3>
      <p>Negative marking where the real exam has it, a clock that does not pause, and every miss fed back into your repair queue when time runs out.</p>
      <p className="lp-panel-note"><Timer size={14} aria-hidden /> The score is the start of the next plan, not the end.</p>
    </div>
  );
}

function InsideArt({ art }: { art: (typeof INSIDE)[number]['art'] }) {
  if (art === 'lesson') {
    return (
      <div className="lp-art lp-art-lesson" aria-hidden>
        <span className="lp-art-title">Page replacement</span>
        <i style={{ width: '92%' }} /><i style={{ width: '78%' }} /><i style={{ width: '85%' }} />
        <span className="lp-art-chip">worked example</span>
      </div>
    );
  }
  if (art === 'drill') {
    return (
      <div className="lp-art lp-art-drill" aria-hidden>
        <span>A</span><span className="right">B <Check size={12} /></span><span>C</span><span>D</span>
      </div>
    );
  }
  if (art === 'card') {
    return (
      <div className="lp-art lp-art-card" aria-hidden>
        <span className="lp-art-flash back" />
        <span className="lp-art-flash front">Due today · 8 cards</span>
      </div>
    );
  }
  if (art === 'mistake') {
    return (
      <div className="lp-art lp-art-mistake" aria-hidden>
        <span className="strike">LRU</span><ArrowRight size={14} /><span className="fixed">FIFO</span>
        <small>repaired ×2</small>
      </div>
    );
  }
  if (art === 'mock') {
    return (
      <div className="lp-art lp-art-mock" aria-hidden>
        <span className="lp-art-clock">41:27</span>
        <span className="lp-art-segs">{Array.from({ length: 10 }, (_, i) => <i key={i} className={i < 3 ? 'done' : undefined} />)}</span>
      </div>
    );
  }
  if (art === 'ask') {
    return (
      <div className="lp-art lp-art-ask" aria-hidden>
        <span className="lp-art-bubble user">Why FIFO?</span>
        <span className="lp-art-bubble bot">No stack property — see §4.3</span>
      </div>
    );
  }
  return (
    <div className="lp-art lp-art-build" aria-hidden>
      <span><i className="kw">const</i> app = build()</span>
      <span><i className="fn">ship</i>(app) <Check size={12} /></span>
    </div>
  );
}

/* ------------------------------------------------------------------ page */

export function Landing() {
  const { user, auth, proceed, signIn, enterGuest, preferUniverse } = useApp();
  const [counts, setCounts] = useState<UniverseCounts>({});
  const [loop, setLoop] = useState<LoopId>('learn');
  const demo = auth?.mode === 'demo';
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 28, mass: 0.4 });
  const bentoRef = useRef<HTMLDivElement>(null);

  const primary = () => { if (user) proceed(); else signIn(); };
  const startLabel = user ? 'Open app' : 'Start free';
  const enterUniverse = (id: UniverseId) => {
    // Remember the pick and tint the app; sign-in/guest flow completes entry.
    preferUniverse(id);
    primary();
  };

  useEffect(() => {
    let alive = true;
    apiGet('/api/universes')
      .then((data) => {
        if (!alive) return;
        const next: UniverseCounts = {};
        for (const item of data.universes || []) {
          if (typeof item.topics === 'number' && typeof item.modules === 'number') {
            next[item.goal as UniverseId] = { topics: item.topics, modules: item.modules };
          }
        }
        setCounts(next);
      })
      .catch(() => { /* hide counts rather than invent them */ });
    return () => { alive = false; };
  }, []);

  const countEntries = Object.values(counts).filter((item): item is { topics: number; modules: number } => Boolean(item));
  const totalTopics = countEntries.reduce((sum, item) => sum + item.topics, 0);
  const totalModules = countEntries.reduce((sum, item) => sum + item.modules, 0);
  const activeLoop = LOOP.find((step) => step.id === loop) || LOOP[0];

  return (
    <main className="landing lp">
      <motion.span className="lp-progress" style={{ scaleX: progress }} aria-hidden />

      <header className="lp-nav-wrap">
        <nav className="lp-nav" aria-label="Landing">
          <a className="lp-brand" href="#top" aria-label="EduSwarm home">
            <span className="lp-brand-mark" aria-hidden><LogoMark /></span>
            <span>eduSwarm</span>
          </a>
          <div className="lp-nav-links">
            <a href="#worlds"><span>Tracks</span></a>
            <a href="#desk"><span>How it works</span></a>
            <a href="#shelf"><span>What’s inside</span></a>
            <a href="#swarm"><span>The swarm</span></a>
          </div>
          <button type="button" className="lp-nav-cta" onClick={primary}>
            {user ? 'Open app' : demo ? 'Continue' : 'Start free'}
            <ArrowRight size={15} aria-hidden />
          </button>
        </nav>
      </header>

      {/* -------------------------------------------------------------- hero */}
      <section className="lp-hero" id="top">
        <div className="lp-hero-mesh" aria-hidden />
        <div className="lp-hero-grid">
          <div className="lp-hero-copy">
            <p className="lp-eyebrow">
              <span className="lp-eyebrow-dot" aria-hidden />
              GATE CSE · Full-stack · AI/ML — one study home
            </p>
            <SplitHeadline />
            <p className="lp-lead">
              EduSwarm turns a huge syllabus into today’s short lesson, practice
              questions, flashcards and timed mocks. Get one wrong and it shows
              you why — then brings it back until it sticks.
            </p>
            <div className="lp-actions">
              <Magnetic>
                <button type="button" className="lp-cta" onClick={primary}>
                  {startLabel} <ArrowRight size={18} aria-hidden />
                </button>
              </Magnetic>
              <a className="lp-cta-ghost" href="#desk">See how it works</a>
            </div>
            {!user && (
              <button type="button" className="lp-guest" onClick={() => { void enterGuest(); }}>
                or continue without an account <ArrowRight size={13} aria-hidden />
              </button>
            )}
            <dl className="lp-stats">
              {totalTopics > 0 && (
                <div><dd><Odometer value={totalTopics} /></dd><dt>topics with lessons</dt></div>
              )}
              {totalModules > 0 && (
                <div><dd><Odometer value={totalModules} /></dd><dt>subjects</dt></div>
              )}
              <div><dd><Odometer value={UNIVERSES.length} /></dd><dt>tracks</dt></div>
              <div><dd>6</dd><dt>AI specialists</dt></div>
            </dl>
          </div>

          <div className="lp-hero-stage">
            <TryQuestion onStart={primary} startLabel={startLabel} />
            <span className="lp-hero-chip chip-a" aria-hidden>
              <Pixel name="flame" size={18} color="#ff6b1a" /> mistakes get repaired
            </span>
            <span className="lp-hero-chip chip-b" aria-hidden>
              <Pixel name="calendar-check" size={18} color="#141318" /> today, planned for you
            </span>
            <span className="lp-hero-cast" aria-hidden>
              <span className="lp-cast-tile t1"><Pixel name="avatar-pip" size={52} /></span>
              <span className="lp-cast-tile t2"><Pixel name="avatar-volt" size={58} /></span>
              <span className="lp-cast-tile t3"><Pixel name="avatar-prism" size={52} /></span>
            </span>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------- marquee */}
      <div className="lp-marquee" aria-label="Topics you can study">
        <div className="lp-marquee-track">
          {[0, 1].map((copy) => (
            <div className="lp-marquee-row" key={copy} aria-hidden={copy === 1}>
              {MARQUEE_TOPICS.map((topic) => (
                <span key={`${copy}-${topic}`}>{topic}<Pixel name="star" size={13} color="#141318" /></span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* ------------------------------------------------------------- tracks */}
      <section className="lp-section lp-tracks" id="worlds">
        <Reveal className="lp-section-head">
          <p className="lp-kicker">Pick your track</p>
          <h2>What are you<br />studying?</h2>
          <p className="lp-section-sub">
            Three complete syllabuses, each planned in order so you never wonder
            what to study next. You can switch tracks any time.
          </p>
        </Reveal>
        <div className="lp-doors">
          {UNIVERSES.map((universe, index) => {
            const door = TRACK_DOORS[universe.id];
            const count = counts[universe.id];
            return (
              <Reveal key={universe.id} delay={index * 0.08} className="lp-door-reveal">
                <button
                  type="button"
                  className={cx('lp-door', door.tone)}
                  onClick={() => { void enterUniverse(universe.id); }}
                >
                  <span className="lp-door-top">
                    <span className="lp-door-glyph" aria-hidden>{universe.glyph}</span>
                    <span className="lp-door-agent" aria-hidden>
                      <Pixel name={['avatar-oracle', 'avatar-rivet', 'avatar-nova'][index] || 'avatar-pip'} size={46} />
                    </span>
                  </span>
                  <b>{universe.title}</b>
                  <span className="lp-door-who">{door.who}</span>
                  <span className="lp-door-inside">
                    {door.inside.map((subject) => <span key={subject}>{subject}</span>)}
                  </span>
                  <span className="lp-door-first">{door.first}</span>
                  <span className="lp-door-foot">
                    <span>{count ? `${count.topics} topics · ${count.modules} subjects` : 'Full syllabus'}</span>
                    <span className="lp-door-enter">Start this track <ArrowUpRight size={15} aria-hidden /></span>
                  </span>
                </button>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* --------------------------------------------------------------- loop */}
      <section className="lp-section lp-loop" id="desk">
        <div className="lp-loop-grid">
          <Reveal className="lp-loop-copy">
            <p className="lp-kicker light">How it works</p>
            <h2>Learn it. Practice it.<br /><em>Fix it. Keep it.</em></h2>
            <p className="lp-section-sub light">
              One loop, repeated daily. Tap each step to see the actual surface —
              a lesson, a drill, a repaired mistake, a flashcard, a mock.
            </p>
            <div className="lp-loop-tabs" role="tablist" aria-label="The study loop">
              {LOOP.map((step, index) => (
                <button
                  key={step.id}
                  type="button"
                  role="tab"
                  aria-selected={loop === step.id}
                  className={cx('lp-loop-tab', loop === step.id && 'active')}
                  onClick={() => setLoop(step.id)}
                >
                  <span className="lp-loop-num">0{index + 1}</span>
                  <step.icon size={17} aria-hidden />
                  {step.label}
                </button>
              ))}
            </div>
            <div className="lp-loop-text" aria-live="polite">
              <h3>{activeLoop.title}</h3>
              <p>{activeLoop.copy}</p>
            </div>
          </Reveal>
          <Reveal delay={0.1} className="lp-loop-stage">
            <div className="lp-loop-window">
              <div className="lp-loop-bar" aria-hidden>
                <span className="lp-loop-dots"><i /><i /><i /></span>
                <span className="lp-loop-url">eduswarm · {activeLoop.label.toLowerCase()}</span>
                <Pixel name="emoji-nerd" size={18} />
              </div>
              <motion.div
                key={loop}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
              >
                <LoopPanel id={loop} />
              </motion.div>
            </div>
            <span className="lp-loop-sticker" aria-hidden>
              <Pixel name="hand-point-up" size={26} /> tap the steps
            </span>
          </Reveal>
        </div>
      </section>

      {/* ------------------------------------------------------------- inside */}
      <section className="lp-section lp-inside" id="shelf">
        <Reveal className="lp-section-head">
          <p className="lp-kicker">What’s inside</p>
          <h2>Everything a study<br />day needs. <em>Nothing it doesn’t.</em></h2>
        </Reveal>
        <div
          className="lp-bento"
          ref={bentoRef}
          onPointerMove={(event) => {
            bentoRef.current?.querySelectorAll<HTMLElement>('.lp-card').forEach((card) => {
              const rect = card.getBoundingClientRect();
              card.style.setProperty('--mx', `${event.clientX - rect.left}px`);
              card.style.setProperty('--my', `${event.clientY - rect.top}px`);
            });
          }}
        >
          {INSIDE.map((item, index) => (
            <Reveal key={item.title} delay={(index % 3) * 0.06} className={cx('lp-bento-reveal', (index === 0 || index === 5) && 'wide')}>
              <article className={cx('lp-card', item.tone)}>
                <InsideArt art={item.art} />
                <span className="lp-card-icon"><item.icon size={19} aria-hidden /></span>
                <h3>{item.title}</h3>
                <p>{item.copy}</p>
              </article>
            </Reveal>
          ))}
        </div>
        <Reveal className="lp-ask-strip">
          <MessageCircleQuestion size={22} aria-hidden />
          <p>
            <b>Bring the topic you keep avoiding.</b> One short lesson, a few
            questions, and tomorrow’s plan adjusts around what you missed.
          </p>
          <button type="button" className="lp-ask-cta" onClick={primary}>
            {startLabel} <ArrowRight size={15} aria-hidden />
          </button>
        </Reveal>
      </section>

      {/* -------------------------------------------------------------- swarm */}
      <section className="lp-section lp-swarm" id="swarm">
        <Reveal className="lp-section-head">
          <p className="lp-kicker light">The swarm</p>
          <h2>Six specialists write<br />every chapter. <em>You just study.</em></h2>
          <p className="lp-section-sub light">
            EduSwarm’s AI is not one chatbot doing everything. It is a pipeline:
            each specialist does one job and hands the next a clean brief — and a
            fact-checker stands between the writing and you.
          </p>
        </Reveal>
        <div className="lp-beam" aria-hidden>
          <svg viewBox="0 0 1200 24" preserveAspectRatio="none" focusable="false">
            <path className="lp-beam-track" d="M0 12 H1200" />
            <path className="lp-beam-pulse" d="M0 12 H1200" />
          </svg>
        </div>
        <ol className="lp-stages">
          {SWARM_STAGES.map((stage, index) => (
            <li key={stage.name} className="lp-stage">
              <span className="lp-stage-pixel"><Pixel name={stage.pixel} size={44} /></span>
              <span className="lp-stage-num">0{index + 1}</span>
              <b>{stage.name}</b>
              <span className="lp-stage-role">{stage.role}</span>
              <p>{stage.copy}</p>
            </li>
          ))}
        </ol>
        <Reveal className="lp-swarm-note">
          <Flame size={18} aria-hidden />
          <p>
            And when you are the one answering, the same swarm marks your drills,
            files your mistakes, and re-plans tomorrow around what is due.
          </p>
        </Reveal>
      </section>

      {/* ---------------------------------------------------- honest + FAQ */}
      <section className="lp-section lp-honest">
        <div className="lp-honest-grid">
          <Reveal className="lp-honest-copy">
            <p className="lp-kicker">Honest bit</p>
            <h2>No reviews yet.<br /><em>We haven’t launched.</em></h2>
            <p>
              EduSwarm is in pre-launch. There are no testimonials to show you and
              we are not going to invent any. What exists is the product above —
              lessons, practice, flashcards, mistake repair and mocks across
              three tracks, still being completed.
            </p>
            <p>
              Try the question at the top, look around as a guest, and judge it
              yourself. The first learners will fill this wall.
            </p>
            <div className="lp-notes" aria-hidden>
              <span className="lp-note n1">your review here?</span>
              <span className="lp-note n2">first mock: ___ / 100</span>
              <span className="lp-note n3">streak starts today</span>
            </div>
          </Reveal>
          <Reveal delay={0.08} className="lp-faq">
            {FAQS.map((faq) => (
              <details key={faq.q} className="lp-faq-item">
                <summary>
                  {faq.q}
                  <ChevronDown size={18} aria-hidden />
                </summary>
                <p>{faq.a}</p>
              </details>
            ))}
          </Reveal>
        </div>
      </section>

      {/* ------------------------------------------------------------- finale */}
      <section className="lp-finale">
        <div className="lp-finale-mesh" aria-hidden />
        <div className="lp-finale-copy">
          <p className="lp-kicker light">Your move</p>
          <h2>Your next study session<br />starts with <em>one question.</em></h2>
          <p>
            Pick a track, read one short lesson, answer a few questions.
            That is a study day — EduSwarm plans the next one for you.
          </p>
          <div className="lp-actions center">
            <Magnetic>
              <button type="button" className="lp-cta" onClick={primary}>
                {startLabel} <ArrowRight size={18} aria-hidden />
              </button>
            </Magnetic>
            <a className="lp-cta-ghost light" href="#worlds">See the tracks</a>
          </div>
          {!user && (
            <button type="button" className="lp-guest light" onClick={() => { void enterGuest(); }}>
              or continue without an account <ArrowRight size={13} aria-hidden />
            </button>
          )}
          <small className="lp-finale-note">Pre-launch · no card · 3 tracks, one study home</small>
        </div>
        <div className="lp-finale-cast" aria-hidden>
          {SWARM_STAGES.map((stage) => (
            <span key={stage.name} className="lp-finale-tile">
              <Pixel name={stage.pixel} size={62} />
            </span>
          ))}
        </div>
        <footer className="lp-footer">
          <span className="lp-brand">
            <span className="lp-brand-mark" aria-hidden><LogoMark /></span>
            eduSwarm
          </span>
          <span>Learn by answering — lessons, drills and mocks, planned around what is due.</span>
          <span className="lp-footer-links">
            <a href="#worlds">Tracks</a>
            <a href="#desk">How it works</a>
            <a href="#shelf">What’s inside</a>
            <a href="#swarm">The swarm</a>
          </span>
        </footer>
      </section>
    </main>
  );
}
