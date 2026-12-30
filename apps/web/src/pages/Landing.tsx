/**
 * Landing — the front door, staged like a film in four acts.
 *
 * Act I: a shelf suspended on paper, with the swarm's specialists annotating
 * it. Act II: the four agents and their hand-off. Act III: a full-bleed ink
 * stage where the real product cycles Today → Read → Ask → Progress. Act IV:
 * the printed subject parade, the three coasts, and the invitation.
 *
 * Motion is scroll- and pointer-driven only: no autoplay video, no parallax
 * that cannot be switched off. The dark theme keeps the printed plates fixed
 * and flips only the chrome.
 */
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  motion, useInView, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform,
} from 'framer-motion';
import {
  ArrowRight, ArrowUpRight, BookOpen, Check, ChevronRight, Compass, Flame, Home,
  Layers, Sparkles, Target, Trophy, Wrench,
} from 'lucide-react';
import { useApp } from '../app/store';
import { apiGet } from '../lib/api';
import { cx } from '../lib/format';
import { UNIVERSES, type UniverseId } from '../lib/theme';
import { Magnetic, Odometer, Reveal, Ring, SPRING, useMediaQuery } from '../motion/primitives';
import { Button } from '../components/primitives';
import { BookCover } from '../components/SubjectShelf';
import { TranshumanAvatar } from '../components/Transhuman';
import { PeelSticker } from '../components/fx';
import { Pixel } from '../components/Pixel';

const LineSpiral = lazy(() => import('../components/LineSpiral'));

/* ------------------------------------------------------------------ data */

const STEPS = [
  { n: '01', title: 'Choose a coast', copy: 'GATE CSE, full-stack engineering or AI/ML — a complete syllabus, chapter by chapter.' },
  { n: '02', title: 'Follow today', copy: 'The next step is ranked from due reviews, repaired misses and the chapter that comes next.' },
  { n: '03', title: 'Return on schedule', copy: 'Weak spots come back before you forget. Accuracy and mastery move with every attempt.' },
];

const SWARM = [
  {
    icon: Compass,
    name: 'Planner',
    role: 'Sets the day',
    copy: 'Ranks today from what is due, what is weak and what is next. When the week changes, the plan changes with it.',
    mark: 'RANKS',
  },
  {
    icon: BookOpen,
    name: 'Tutor',
    role: 'Writes the chapter',
    copy: 'A grounded lesson in the depth you picked, with citations you can open and a page you can mark.',
    mark: 'CITES',
  },
  {
    icon: Target,
    name: 'Examiner',
    role: 'Keeps the score',
    copy: 'Timed mocks, honest marking, and every miss filed into the next drill instead of a folder.',
    mark: 'MARKS',
  },
  {
    icon: Sparkles,
    name: 'Companion',
    role: 'Holds the thread',
    copy: 'Answers doubts with the page, the working and the earlier conversation attached. Nothing gets re-asked.',
    mark: 'REMEMBERS',
  },
];

const SUBJECTS: Array<{ module: string; universe: string }> = [
  { module: 'Operating Systems', universe: 'GATE CSE' },
  { module: 'DBMS', universe: 'GATE CSE' },
  { module: 'Computer Networks', universe: 'GATE CSE' },
  { module: 'Theory of Computation', universe: 'GATE CSE' },
  { module: 'Data Structures & Algorithms', universe: 'GATE CSE' },
  { module: 'Machine Learning', universe: 'AI / ML' },
  { module: 'Discrete Mathematics', universe: 'GATE CSE' },
  { module: 'Compiler Design', universe: 'GATE CSE' },
  { module: 'Computer Organization', universe: 'GATE CSE' },
  { module: 'Transformers', universe: 'AI / ML' },
  { module: 'Digital Logic', universe: 'GATE CSE' },
  { module: 'Calculus', universe: 'GATE CSE' },
  { module: 'React & TypeScript', universe: 'Full-stack' },
  { module: 'System Design', universe: 'Full-stack' },
];

const UNIVERSE_TAG: Record<UniverseId, string> = { 'gate-cs': 'PYQ-first', 'web-dev': 'Build-ready', 'ai-ml': 'Model-native' };
const UNIVERSE_BOOKS: Record<UniverseId, string[]> = {
  'gate-cs': ['Operating Systems', 'Theory of Computation'],
  'web-dev': ['React & TypeScript', 'System Design'],
  'ai-ml': ['Transformers', 'Machine Learning'],
};

const TOUR = [
  { id: 'today', label: 'Today', url: 'today' },
  { id: 'read', label: 'Read', url: 'read/os/page-replacement' },
  { id: 'ask', label: 'Ask', url: 'ask' },
  { id: 'progress', label: 'Progress', url: 'progress' },
] as const;

type TourId = (typeof TOUR)[number]['id'];

type UniverseCounts = Partial<Record<UniverseId, { topics: number; modules: number }>>;

/* ------------------------------------------------------------------ hero */

function HeroStage() {
  const reduced = useReducedMotion();
  const fine = useMediaQuery('(hover: hover) and (pointer: fine)');
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, SPRING.follow);
  const y = useSpring(my, SPRING.follow);
  const rotateY = useTransform(mx, [-0.5, 0.5], [7, -7]);
  const rotateX = useTransform(my, [-0.5, 0.5], [-5, 5]);
  const enabled = fine && !reduced;

  return (
    <div
      className="lh-stage"
      onPointerMove={(event) => {
        if (!enabled) return;
        const rect = event.currentTarget.getBoundingClientRect();
        mx.set((event.clientX - rect.left) / rect.width - 0.5);
        my.set((event.clientY - rect.top) / rect.height - 0.5);
      }}
      onPointerLeave={() => { mx.set(0); my.set(0); }}
    >
      <div className="lh-orbit" aria-hidden>
        <svg viewBox="0 0 560 560" preserveAspectRatio="xMidYMid meet" focusable="false">
          <ellipse cx="280" cy="286" rx="250" ry="104" transform="rotate(-16 280 286)" />
          <ellipse cx="280" cy="286" rx="205" ry="70" transform="rotate(24 280 286)" opacity="0.55" />
          <circle cx="280" cy="286" r="166" opacity="0.35" strokeDasharray="2 8" />
          <circle className="gold" cx="476" cy="128" r="7" />
          <circle className="ink" cx="70" cy="322" r="5" />
          <path d="M280 92v18M271 101h18" />
          <path d="M126 190v14M119 197h14" opacity="0.6" />
        </svg>
      </div>

      <motion.div className="lh-cluster" style={enabled ? { x, y, rotateX, rotateY, transformPerspective: 1200 } : undefined}>
        <div className="lh-book lh-book-1">
          <div className="lh-float">
            <BookCover module="Discrete Mathematics" index={6} glyph="" universe="GATE CSE" total={8} done={3} />
          </div>
        </div>
        <div className="lh-book lh-book-2">
          <div className="lh-float">
            <BookCover module="Operating Systems" index={0} glyph="" universe="GATE CSE" total={9} done={5} />
          </div>
        </div>
        <div className="lh-book lh-book-3">
          <div className="lh-float">
            <BookCover module="Transformers" index={9} glyph="" universe="AI / ML" total={7} done={2} />
          </div>
        </div>
      </motion.div>

      <TranshumanAvatar id="pacheco" size={104} emoji="emoji-cool" className="lh-peep lh-peep-a" label="Pacheco, a transhuman character" />
      <TranshumanAvatar id="coffee" size={84} emoji="emoji-joy" className="lh-peep lh-peep-b" label="Coffee, a transhuman character" />
      <span className="peep-bubble bubble-a" aria-hidden>Quiz me on this?</span>
      <span className="peep-bubble bubble-b" aria-hidden>Page 04, marked</span>
      <Pixel name="trophy" size={46} className="lh-float-obj obj-a" color="#ffc700" />
      <Pixel name="flame" size={40} className="lh-float-obj obj-b" color="#ff6b1a" />
      <Pixel name="emoji-stars" size={42} className="lh-float-obj obj-c" animated />
      <PeelSticker emoji="emoji-party" label="14-day streak" sub="drag · peel" tone="#ffc700" className="lh-peel" />

      <span className="lh-agent lh-agent-a">
        <i className="lh-live-dot" aria-hidden />
        <span><b>Planner</b> ranked today</span>
      </span>
      <span className="lh-agent lh-agent-b">
        <i className="lh-live-dot gold" aria-hidden />
        <span><b>Tutor</b> is marking page 04</span>
      </span>

      <div className="lh-today" aria-hidden>
        <div className="lh-today-head">
          <span>Today</span>
          <span className="lh-num">42 min</span>
        </div>
        <ul>
          <li className="done"><span className="lh-check"><Check size={10} /></span> Review · Deadlock detection <small>8m</small></li>
          <li className="now"><span className="lh-now-dot" /> Read · Page replacement <small>22m</small></li>
          <li><span className="lh-todo" /> Drill · 12 PYQs <small>12m</small></li>
        </ul>
        <div className="lh-today-foot"><span>1 of 3</span><span className="lh-today-bar"><i /></span></div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- tour */

function TodayScene() {
  return (
    <div className="lh-demo lh-demo-today">
      <div className="lh-demo-main">
        <p className="lh-demo-eyebrow">Wednesday · 16 December · GATE CSE</p>
        <h3>Today is 38 minutes.</h3>
        <p className="lh-demo-sub">Three moves, ranked from what is due.</p>

        <div className="lh-now">
          <span className="lh-now-label">Now studying · OS ch. 4</span>
          <span className="lh-now-title">Page replacement</span>
          <span className="lh-now-meta">6 min left · FIFO, LRU, Optimal</span>
          <span className="lh-now-bar"><i style={{ width: '62%' }} /></span>
          <span className="lh-now-pct">62%</span>
        </div>

        <div className="lh-tide-head"><span>Returning tides</span><span>8 cards due</span></div>
        <div className="lh-tide-list">
          {[
            { icon: Layers, title: 'Practice — weak spots due', meta: '8 items · about 4 min', time: '4m' },
            { icon: Wrench, title: 'Repair — deadlock detection', meta: 'Keeps slipping · 41% recall', time: '22m' },
            { icon: BookOpen, title: 'Learn — B+ trees', meta: 'New chapter · DBMS', time: '12m' },
          ].map((row) => {
            const Icon = row.icon;
            return (
              <div className="lh-tide-row" key={row.title}>
                <span className="lh-tide-icon"><Icon size={14} /></span>
                <span className="lh-tide-copy"><b>{row.title}</b><small>{row.meta}</small></span>
                <span className="lh-tide-time">{row.time}</span>
                <ChevronRight size={13} className="lh-tide-go" />
              </div>
            );
          })}
        </div>
      </div>
      <aside className="lh-demo-side">
        <span className="lh-demo-side-label">On the shelf</span>
        <div className="lh-demo-covers">
          <BookCover module="Operating Systems" index={0} glyph="" universe="GATE CSE" total={9} done={5} size="sm" />
          <BookCover module="DBMS" index={1} glyph="" universe="GATE CSE" total={7} done={3} size="sm" />
          <BookCover module="Computer Networks" index={2} glyph="" universe="GATE CSE" total={8} done={4} size="sm" />
        </div>
        <p className="lh-demo-side-copy">Operating Systems<small>5 of 9 chapters lit</small></p>
        <div className="lh-side-week" aria-hidden>
          <div className="lh-side-week-head"><span>This week</span><b>1,240 XP</b></div>
          <div className="lh-side-week-bars">
            {[38, 64, 44, 82, 56, 92, 40].map((height, index) => (
              <span key={index} className={index === 5 ? 'peak' : undefined}>
                <i style={{ height: `${height}%` }} />
                <small>{'MTWTFSS'[index]}</small>
              </span>
            ))}
          </div>
        </div>
        <div className="lh-note"><Sparkles size={12} /> Planner ranked this from 8 due cards and 1 miss.</div>
      </aside>
    </div>
  );
}

function ReadScene() {
  return (
    <div className="lh-demo lh-demo-read">
      <div className="lh-demo-main">
        <div className="lh-read-head">
          <p className="lh-demo-eyebrow">Operating Systems · Chapter 04</p>
          <span className="lh-read-folio" aria-hidden>04</span>
        </div>
        <h3>Page replacement</h3>
        <p className="lh-demo-serif">When memory is full, the kernel must choose a page to evict. The policy it picks decides how often the disk is touched.</p>
        <p className="lh-demo-prose lh-dropcap">A reference string walks through the frames. FIFO looks only at arrival time; LRU looks at the last touch. Under FIFO, adding frames can increase faults — Belady’s anomaly. LRU never does: it has the stack property.</p>
        <blockquote className="lh-demo-quote">Every replacement policy is a bet about the next reference. The exam asks which bet the kernel is making.</blockquote>
        <div className="lh-figure" aria-hidden>
          <span className="lh-figure-label">Fig. 1 — reference string · three frames</span>
          <div className="lh-figure-cells">
            {['7', '0', '1', '2', '0', '3', '0', '4'].map((page, index) => (
              <span key={index} className={[2, 3, 4, 7].includes(index) ? 'fault' : undefined}>
                {page}<i />
              </span>
            ))}
          </div>
          <span className="lh-figure-note">FIFO · faults marked in gold</span>
        </div>
        <div className="lh-read-bar">
          <span>Page 4 of 9</span>
          <span className="lh-read-segs">{Array.from({ length: 9 }, (_, i) => <i key={i} className={i <= 3 ? 'done' : undefined} />)}</span>
          <span>18 min left</span>
        </div>
      </div>
      <aside className="lh-demo-side">
        <span className="lh-demo-side-label">In this part</span>
        <ul className="lh-toc">
          <li className="done">Frames and faults</li>
          <li className="now">FIFO and Belady</li>
          <li>LRU and the stack property</li>
          <li>Clock and second chance</li>
        </ul>
        <div className="lh-note"><BookOpen size={12} /> Grounded in §4.3 and the 2019 PYQ.</div>
      </aside>
    </div>
  );
}

function AskScene() {
  return (
    <div className="lh-demo lh-demo-ask">
      <div className="lh-demo-main">
        <span className="lh-demo-side-label">Swarm Chat · doubt 214</span>
        <div className="lh-msg user">Why does Belady’s anomaly only happen with FIFO?</div>
        <div className="lh-msg companion">
          <div className="lh-msg-head"><Sparkles size={13} /> Nova <span>reading OS · §4.3</span></div>
          <p>FIFO has no stack property: the set of pages it keeps is not monotone in the number of frames. A larger memory can therefore change the eviction order and fault more.</p>
          <div className="lh-answer-table" aria-hidden>
            <span>Policy</span><span>More frames</span><span>Stack</span>
            <b>FIFO</b><span>can fault more</span><span>no</span>
            <b>LRU</b><span>never faults more</span><span>yes</span>
          </div>
          <p>LRU keeps the most recent pages regardless of frame count, so a bigger cache is always a superset.</p>
          <div className="lh-cite"><Check size={11} /> Operating Systems · §4.3 <span>2019 PYQ</span></div>
        </div>
        <div className="lh-composer">
          <span>Ask a follow-up…</span>
          <span className="lh-send"><ArrowRight size={14} /></span>
        </div>
      </div>
      <aside className="lh-demo-side">
        <span className="lh-demo-side-label">Agent trail</span>
        <ol className="lh-trail">
          <li className="done"><Check size={11} /> Read the chapter</li>
          <li className="done"><Check size={11} /> Checked 2 sources</li>
          <li className="now"><span className="lh-pulse" /> Writing the answer</li>
        </ol>
        <div className="lh-source">
          <BookOpen size={13} />
          <span>Operating Systems · §4.3<small>2019 PYQ · Q14</small></span>
        </div>
        <div className="lh-note">Every claim keeps its page. Copy is one tap.</div>
      </aside>
    </div>
  );
}

function ProgressScene() {
  const route = [
    { name: 'OS', lit: 9, total: 9, state: 'done' },
    { name: 'DBMS', lit: 3, total: 7, state: 'here' },
    { name: 'CN', lit: 4, total: 8, state: '' },
    { name: 'TOC', lit: 2, total: 6, state: '' },
    { name: 'DSA', lit: 1, total: 9, state: '' },
  ];
  return (
    <div className="lh-demo lh-demo-progress">
      <div className="lh-demo-main">
        <p className="lh-demo-eyebrow">Progress · this week</p>
        <h3>Level 7, still climbing.</h3>
        <div className="lh-proof">
          <div className="lh-level">
            <Ring value={0.62} size={84} stroke={8} label="Level 7">
              <b>7</b>
            </Ring>
            <span><b>62%</b><small>to level 8</small></span>
          </div>
          <div><b>78%</b><small>accuracy</small></div>
          <div><b>14</b><small>day streak</small></div>
          <div><b>126</b><small>chapters lit</small></div>
        </div>
        <div className="lh-route" aria-hidden>
          {route.map((leg, index) => (
            <span key={leg.name} className={cx('lh-route-leg', leg.state)}>
              <i>{leg.state === 'done' ? <Check size={10} /> : index + 1}</i>
              <b>{leg.name}</b>
              <small>{leg.lit}/{leg.total}</small>
            </span>
          ))}
        </div>
        <div className="lh-week-head" aria-hidden>
          <span>Tidal range · 7 days</span>
          <b>1,240 XP</b>
        </div>
        <div className="lh-week" aria-hidden>
          {[42, 66, 38, 84, 58, 92, 48].map((h, i) => (
            <div key={i} className={cx('lh-week-col', i === 5 && 'peak')}>
              <i style={{ height: `${h}%` }} />
              <span>{['M', 'T', 'W', 'T', 'F', 'S', 'S'][i]}</span>
            </div>
          ))}
        </div>
        <div className="lh-medals">
          <span><Trophy size={12} /> First mock</span>
          <span><Flame size={12} /> 14-day streak</span>
          <span><Target size={12} /> 78% accuracy</span>
        </div>
      </div>
      <aside className="lh-demo-side">
        <span className="lh-demo-side-label">Next up</span>
        <div className="lh-next">
          <span className="lh-next-kicker">Operating Systems</span>
          <b>Page replacement</b>
          <small>Part 4 of 9 · 22 min</small>
          <span className="lh-next-go">Open <ChevronRight size={12} /></span>
        </div>
        <div className="lh-note"><Target size={12} /> Examiner queued 12 PYQs from your misses.</div>
      </aside>
    </div>
  );
}

function TourScene({ id }: { id: TourId }) {
  switch (id) {
    case 'read': return <ReadScene />;
    case 'ask': return <AskScene />;
    case 'progress': return <ProgressScene />;
    default: return <TodayScene />;
  }
}

function ProductTour() {
  const reduced = useReducedMotion();
  const [scene, setScene] = useState(0);
  const [paused, setPaused] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const inView = useInView(stage, { margin: '-18%' });
  const active = TOUR[scene];

  useEffect(() => {
    if (reduced || paused || !inView) return undefined;
    const timer = window.setTimeout(() => setScene((current) => (current + 1) % TOUR.length), 7000);
    return () => window.clearTimeout(timer);
  }, [inView, paused, reduced, scene]);

  const choose = (index: number) => {
    setScene(index);
    setPaused(true);
    window.setTimeout(() => setPaused(false), 9000);
  };

  const onTabKey = (event: React.KeyboardEvent, index: number) => {
    let next: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % TOUR.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + TOUR.length) % TOUR.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = TOUR.length - 1;
    if (next === null) return;
    event.preventDefault();
    setPaused(true);
    choose(next);
    stage.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  };

  return (
    <section className="lh-tour" id="desk">
      <div className="lh-tour-inner">
        <Reveal className="lh-tour-head">
          <p className="lh-kicker light"><span>03</span> The desk</p>
          <div className="lh-tour-head-row">
            <h2>One desk.<br /><em>Every move.</em></h2>
            <p>Read a chapter, ask about the exact paragraph, sit a mock, then watch the plan rebuild itself. This is the real surface, not a video.</p>
          </div>
        </Reveal>

        <div
          className="lh-tour-stage"
          ref={stage}
          onPointerEnter={() => setPaused(true)}
          onPointerLeave={() => setPaused(false)}
          onFocusCapture={() => setPaused(true)}
          onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setPaused(false); }}
        >
          <div className="lh-tabs" role="tablist" aria-label="Product tour">
            {TOUR.map((item, index) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`lh-tab-${item.id}`}
                aria-selected={scene === index}
                aria-controls="lh-tour-panel"
                tabIndex={scene === index ? 0 : -1}
                className={cx('lh-tab', scene === index && 'active')}
                onClick={() => choose(index)}
                onKeyDown={(event) => onTabKey(event, index)}
              >
                <span className="lh-tab-num">0{index + 1}</span>
                {item.label}
                <span className="lh-tab-line" aria-hidden>
                  <i
                    className={scene === index ? 'run' : undefined}
                    style={{ animationPlayState: paused ? 'paused' : 'running' }}
                  />
                </span>
              </button>
            ))}
            <span className="lh-tab-hint">{paused ? 'Held' : 'Plays'}</span>
          </div>

          <div className="lh-window">
            <div className="lh-window-bar">
              <span className="lh-window-dots" aria-hidden><i /><i /><i /></span>
              <span className="lh-window-url">eduswarm.app / {active.url}</span>
              <span className="lh-window-meta">GATE CSE · Level 7</span>
            </div>
            <div className="lh-window-body">
              <aside className="lh-window-rail" aria-hidden>
                <span className="lh-rail-mark">e</span>
                {[Home, BookOpen, Sparkles, Trophy].map((Icon, index) => (
                  <span key={index} className={cx('lh-rail-icon', index === scene && 'active')}><Icon size={16} /></span>
                ))}
              </aside>
              <div
                className="lh-window-main"
                id="lh-tour-panel"
                role="tabpanel"
                aria-labelledby={`lh-tab-${active.id}`}
              >
                <div className="lh-tour-stack">
                  {TOUR.map((item, index) => {
                    const isActive = index === scene;
                    return (
                      <motion.div
                        key={item.id}
                        className={cx('lh-scene', !isActive && 'is-inactive')}
                        aria-hidden={!isActive}
                        initial={false}
                        animate={{
                          opacity: isActive ? 1 : 0,
                          y: reduced || isActive ? 0 : -8,
                        }}
                        transition={reduced ? { duration: 0.12 } : SPRING.soft}
                      >
                        <TourScene id={item.id} />
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
          <p className="lh-tour-caption">Use the tabs to move through the desk. It plays until you choose one.</p>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ page */

export function Landing() {
  const { user, auth, proceed, signIn, enterGuest, preferUniverse } = useApp();
  const reduced = useReducedMotion();
  const [counts, setCounts] = useState<UniverseCounts>({});
  const demo = auth?.mode === 'demo';
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 28, mass: 0.4 });
  const heroRef = useRef<HTMLElement>(null);
  const heroInView = useInView(heroRef, { margin: '-12%' });

  const primary = () => { if (user) proceed(); else signIn(); };
  const enterUniverse = (id: UniverseId) => {
    // Tint the page and remember the pick; the app completes the switch after
    // sign-in, and the guest path starts on the chosen coast.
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

  return (
    <main className="landing">
      <motion.span className="lh-progress" style={{ scaleX: progress }} aria-hidden />

      <nav className="lh-nav" aria-label="Landing">
        <div className="lh-nav-brand">
          <span className="lh-nav-mark" aria-hidden><span /></span>
          <span className="lh-nav-word">eduSwarm</span>
        </div>
        <div className="lh-nav-links">
          <a href="#desk">The desk</a>
          <a href="#shelf">Subjects</a>
          <a href="#worlds">Goals</a>
        </div>
        <Button variant="ink" size="sm" onClick={primary} iconRight={user ? <ArrowRight size={15} /> : undefined}>
          {user ? 'Open app' : demo ? 'Continue' : 'Start free'}
        </Button>
      </nav>

      {/* ------------------------------------------------------------ act I */}
      <section className={cx('lh-hero', !heroInView && 'past')} ref={heroRef}>
        <div className="lh-spiral" aria-hidden>
          <Suspense fallback={null}>
            <LineSpiral
              colors={['#fff1cf', '#ffc46b', '#ee8a4b', '#b9a6ff']}
              lines={7}
              layers={3}
              speed={0.75}
              spin={0.35}
              opacity={0.85}
            />
          </Suspense>
        </div>
        <div className="lh-hero-copy">
          <p className="lh-kicker"><span><Pixel name="emoji-party" size={15} /></span> A study desk that plans itself</p>
          <h1 className="lh-title">
            Learn in<br /><em>swarms.</em>
          </h1>
          <p className="lh-lead">
            Lessons, drills and timed mocks for GATE CSE, full-stack engineering and AI/ML.
            Your plan is rebuilt every day from what is due, what you missed and what comes next.
          </p>
          <div className="lh-actions">
            <Magnetic>
              <Button size="lg" onClick={primary} iconRight={<ArrowRight size={18} />}>
                {user ? 'Open app' : 'Start free'}
              </Button>
            </Magnetic>
            <a className="lh-ghost-btn" href="#desk">See the desk <ArrowRight size={15} /></a>
          </div>
          {!user && (
            <button type="button" className="lh-guest" onClick={() => { void enterGuest(); }}>
              or continue without an account <ArrowRight size={13} />
            </button>
          )}
          <dl className="lh-stats">
            {totalTopics > 0 && <div><dt>Topics</dt><dd><Odometer value={totalTopics} /></dd></div>}
            {totalModules > 0 && <div><dt>Subjects</dt><dd><Odometer value={totalModules} /></dd></div>}
            <div><dt>Goals</dt><dd><Odometer value={UNIVERSES.length} /></dd></div>
          </dl>
        </div>

        <HeroStage />

        <span className="lh-scroll-cue" aria-hidden>
          <span className="lh-scroll-line" />
          Scroll to open the desk
        </span>
      </section>

      {/* ---------------------------------------------------------- ticker */}
      <div className="lh-ticker" aria-label="Subjects on the shelf">
        <div className="lh-ticker-track">
          {[0, 1].map((copy) => (
            <div className="lh-ticker-row" key={copy} aria-hidden={copy === 1}>
              {SUBJECTS.slice(0, 12).map((subject) => (
                <span key={`${copy}-${subject.module}`}>
                  {subject.module}
                  <i />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* --------------------------------------------------------- act II */}
      <section className="lh-section lh-swarm" id="swarm">
        <Reveal className="lh-section-head">
          <p className="lh-kicker"><span>02</span> The swarm</p>
          <div className="lh-head-row">
            <h2>Four specialists.<br /><em>One plan.</em></h2>
            <p>Each one does a single job, and each one hands the next a clean brief. That is why the plan survives a bad week.</p>
          </div>
        </Reveal>

        <div className="lh-swarm-grid">
          {SWARM.map((agent, index) => (
            <article className="lh-agent-card" style={{ '--i': index } as React.CSSProperties}>
              <div className="lh-agent-top">
                <span className="lh-agent-icon"><agent.icon size={20} /></span>
                <Pixel name={['emoji-robot', 'emoji-nerd', 'emoji-monocle', 'emoji-heart-eyes'][index] || 'emoji-smile'} size={26} animated />
                <span className="lh-agent-index">0{index + 1}</span>
              </div>
              <span className="lh-agent-mark">{agent.mark}</span>
              <h3>{agent.name}</h3>
              <p>{agent.copy}</p>
              <span className="lh-agent-role">{agent.role}</span>
            </article>
          ))}
        </div>

        <div className="lh-steps">
          {STEPS.map((step) => (
            <div className="lh-step" key={step.n}>
              <span className="lh-step-n">{step.n}</span>
              <b>{step.title}</b>
              <p>{step.copy}</p>
            </div>
          ))}
        </div>
      </section>

      {/* -------------------------------------------------------- act III */}
      <ProductTour />

      {/* --------------------------------------------------------- act IV */}
      <section className="lh-section lh-shelf" id="shelf">
        <Reveal className="lh-section-head">
          <p className="lh-kicker"><span>04</span> The shelf</p>
          <div className="lh-head-row">
            <h2>Every subject is<br /><em>a printed edition.</em></h2>
            <p>Twelve plate families, two spot inks, twelve paper stocks. The same face on the shelf, the opened book and the chapter spine.</p>
          </div>
        </Reveal>
        <div className="lh-parade">
          <div className="lh-parade-track">
            {[0, 1].map((copy) => (
              <div className="lh-parade-row" key={copy} aria-hidden={copy === 1}>
                {SUBJECTS.map((subject, index) => (
                  <span className="lh-parade-book" key={`${copy}-${subject.module}`}>
                    <BookCover
                      module={subject.module}
                      index={index}
                      glyph=""
                      universe={subject.universe}
                      total={9}
                      done={(index * 3) % 8}
                      size="md"
                    />
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="lh-parade-foot">
          <span className="lh-mono">Plates · {SUBJECTS.length} subjects</span>
          <span>Each cover is the same object you open in the app.</span>
        </div>
      </section>

      {/* --------------------------------------------------------- worlds */}
      <section className="lh-section lh-worlds" id="worlds">
        <Reveal className="lh-section-head">
          <p className="lh-kicker"><span>05</span> Three coasts</p>
          <div className="lh-head-row">
            <h2>Choose your coast.<br /><em>Change it any time.</em></h2>
            <p>Every world has a complete syllabus, its own shelf and its own exam rhythm. Progress carries across.</p>
          </div>
        </Reveal>
        <div className="lh-worlds-grid">
          {UNIVERSES.map((universe, index) => (
            <Reveal key={universe.id} delay={index * 0.07}>
              <button type="button" className="lh-world" onClick={() => { void enterUniverse(universe.id); }}>
                <span className="lh-world-top">
                  <span className="lh-world-glyph">{universe.glyph}</span>
                  <span className="lh-world-tag">{UNIVERSE_TAG[universe.id]}</span>
                  <TranshumanAvatar id={['coffee', 'pondering', 'runner'][index] || 'pacheco'} size={52} className="lh-world-peep" />
                </span>
                <span className="lh-world-covers" aria-hidden>
                  {UNIVERSE_BOOKS[universe.id].map((module, bookIndex) => (
                    <span key={module} className={cx('lh-world-book', bookIndex === 1 && 'back')}>
                      <BookCover module={module} index={index + bookIndex} glyph="" universe={universe.world} size="sm" />
                    </span>
                  ))}
                </span>
                <b>{universe.title}</b>
                <span className="lh-world-blurb">{universe.blurb}</span>
                <span className="lh-world-foot">
                  <span>
                    {counts[universe.id] ? `${counts[universe.id]?.topics} topics · ${counts[universe.id]?.modules} subjects` : 'Full syllabus'}
                  </span>
                  <span className="lh-world-enter">Enter <ArrowUpRight size={14} /></span>
                </span>
              </button>
            </Reveal>
          ))}
        </div>
      </section>

      {/* --------------------------------------------------------- finale */}
      <section className="lh-finale lh-dark">
        <div className="lh-finale-inner">
          <Reveal className="lh-finale-copy">
            <p className="lh-kicker light"><span>06</span> The invitation</p>
            <h2>Your next chapter<br /><em>is already planned.</em></h2>
            <p>Start with today. The shelf, the drills and your companion are waiting on the other side.</p>
            <div className="lh-actions">
              <Magnetic>
                <Button size="lg" onClick={primary} iconRight={<ArrowRight size={18} />}>
                  {user ? 'Open app' : 'Start free'}
                </Button>
              </Magnetic>
              <a className="lh-ghost-btn light" href="#desk">Tour the desk <ArrowRight size={15} /></a>
            </div>
            <small className="lh-finale-note">Free to start · no card · GATE CSE, full-stack and AI/ML</small>
          </Reveal>
          <div className="lh-finale-shelf" aria-hidden>
            {['Operating Systems', 'Discrete Mathematics', 'Transformers'].map((module, index) => (
              <span key={module} className={cx('lh-finale-book', `b${index}`)}>
                <BookCover module={module} index={index * 3} glyph="" universe={index === 2 ? 'AI / ML' : 'GATE CSE'} total={9} done={index + 2} />
              </span>
            ))}
            <span className="lh-finale-note-card">
              <span className="lh-live-dot" /> Nova is holding page 04
            </span>
            <TranshumanAvatar id="pondering" size={92} emoji="emoji-monocle" className="lh-finale-peep" label="Pondering, a transhuman character" />
            <PeelSticker emoji="emoji-stars" label="Boss level" sub="tap to peel" tone="#7fe3b1" className="lh-finale-peel" />
            <span className="lh-finale-scene" aria-hidden>
              <TranshumanAvatar id="kiddo" size={64} />
              <TranshumanAvatar id="plants" size={64} />
              <TranshumanAvatar id="groceries" size={64} />
            </span>
          </div>
        </div>
        <footer className="lh-footer">
          <span className="lh-footer-brand"><span className="lh-nav-mark" aria-hidden><span /></span> eduSwarm</span>
          <span>Lessons, drills and mocks — planned around what is due.</span>
          <span className="lh-footer-links">
            <a href="#swarm">The swarm</a>
            <a href="#shelf">Subjects</a>
            <a href="#worlds">Goals</a>
          </span>
        </footer>
      </section>
    </main>
  );
}
