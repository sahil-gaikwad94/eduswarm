/**
 * Landing — the front door. A scroll-driven story in the Redesign 3.0 language:
 * a 3D hero with proof chips, live counts, a topic marquee, the feature bento,
 * the three-move loop, universe cards with a live 3D preview, the Reading Room
 * shelf and a final invitation.
 */
import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight, BookOpen, Check, Clock, Flame, Layers, MessageSquare, ShieldCheck, Sparkles, Users,
} from 'lucide-react';
import { useApp } from '../app/store';
import { apiGet } from '../lib/api';
import { cx } from '../lib/format';
import { UNIVERSES, universeById, type UniverseId } from '../lib/theme';
import { Magnetic, NumberTicker, Reveal, Stagger, StaggerItem, Tilt } from '../motion/primitives';
import { Button } from '../components/primitives';
import { Brand } from '../components/Brand';
import { Mascot } from '../components/Mascot';
import { Stage3D } from '../components/Stage3D';
import type { SceneKey } from '../three/scenes';

const HERO_WORDS = ['crack GATE.', 'ship real apps.', 'master AI.', 'make it stick.'];

const MARQUEE = [
  'Discrete Math', 'React & Next.js', 'Transformers', 'SQL & Joins', 'Dynamic Programming',
  'Karnaugh Maps', 'RAG Systems', 'Operating Systems', 'PyTorch', 'B+ Trees', 'System Design',
  'Pumping Lemmas', 'TypeScript', 'Diffusion Models', 'TCP / IP', 'Flexbox & Grid', 'RLHF',
  'Compiler Design', 'Docker & CI/CD', 'Graph Algorithms',
];

const FEATURES = [
  {
    icon: Users, span: 'major', tone: 'accent', title: 'Meet your learning swarm',
    copy: 'A Dean-led team of AI agents — Researcher, Notes Author, Practice Team, Fact-Checker and Publisher — builds every study kit before you see it.',
    chips: ['Dean', 'Researcher', 'Notes', 'Practice', 'Fact-check', 'Publisher'],
  },
  {
    icon: ShieldCheck, span: 'minor', tone: 'lime', title: 'Evidence-gated lessons',
    copy: 'Nothing ships without cited claims. Every kit carries its sources and a verification stamp you can actually check.',
    chips: [],
  },
  {
    icon: Layers, span: 'minor', tone: 'gold', title: 'Spaced repetition',
    copy: 'Flashcards scheduled by SM-2. Grade Again, Hard, Good or Easy and the scheduler remembers so you don’t have to.',
    chips: [],
  },
  {
    icon: Clock, span: 'minor', tone: 'flame', title: 'Mocks with real marking',
    copy: 'Timed papers with GATE negative marking, a question palette, flags, and a mistake notebook that files every error for you.',
    chips: [],
  },
  {
    icon: MessageSquare, span: 'minor', tone: 'accent', title: 'Discussions with the Dean',
    copy: 'Doubts tagged to the exact topic — answered by peers who just mastered it and by the Dean. No endless scroll, no noise.',
    chips: [],
  },
  {
    icon: BookOpen, span: 'full', tone: 'accent', title: 'The Reading Room',
    copy: 'The internet’s most insightful free blogs, curated per universe and matched to your syllabus. Every piece opens in the in-app reader with its author credited.',
    chips: ['Lil’ Log', 'Josh Comeau', 'OSTEP', 'GATE Overflow'],
  },
];

const STEPS = [
  { n: '01', title: 'Pick your universe', copy: 'GATE CSE, Full-stack Engineering or AI/ML — each with a complete, module-by-module syllabus.' },
  { n: '02', title: 'Follow today’s mission', copy: 'The Dean ranks your highest-impact next action. Do the top item and the day counts.' },
  { n: '03', title: 'Watch momentum compound', copy: 'XP, streaks, mastery maps and spaced reviews turn small sessions into an unshakeable score.' },
];

const SHELF = [
  { title: 'Lil’ Log', publisher: 'Lilian Weng', universe: 'AI / ML', blurb: 'The most cited ML blog on the internet — exhaustive surveys of agents, RLHF and diffusion.' },
  { title: 'Josh W Comeau', publisher: 'Josh W Comeau', universe: 'Full-stack', blurb: 'Interactive deep dives on CSS layout and React rendering that make frontend click.' },
  { title: 'OSTEP', publisher: 'Arpaci-Dusseau', universe: 'GATE CSE', blurb: 'The beloved free operating-systems book — virtualization, concurrency and persistence.' },
];

const UNIVERSE_TAG: Record<UniverseId, string> = { 'gate-cs': 'PYQ-first', 'web-dev': 'Build-ready', 'ai-ml': 'Model-native' };
const UNIVERSE_SCENE: Record<UniverseId, SceneKey> = { 'gate-cs': 'exam', 'web-dev': 'code', 'ai-ml': 'ai' };
const FALLBACK_COUNTS: Record<UniverseId, { topics: number; modules: number }> = {
  'gate-cs': { topics: 93, modules: 12 }, 'web-dev': { topics: 83, modules: 11 }, 'ai-ml': { topics: 83, modules: 12 },
};

function RotatingWord() {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (reduced) return undefined;
    const timer = window.setInterval(() => setIndex((n) => (n + 1) % HERO_WORDS.length), 2600);
    return () => window.clearInterval(timer);
  }, [reduced]);
  return (
    <span className="landing-word" aria-live="off">
      <AnimatePresence mode="wait" initial={false}>
        <motion.em
          key={HERO_WORDS[index]}
          className="serif"
          initial={reduced ? { opacity: 0 } : { y: '0.55em', opacity: 0, rotate: 2 }}
          animate={{ y: 0, opacity: 1, rotate: 0 }}
          exit={reduced ? { opacity: 0 } : { y: '-0.55em', opacity: 0, rotate: -2 }}
          transition={{ type: 'spring', stiffness: 300, damping: 26 }}
        >
          {HERO_WORDS[index]}
        </motion.em>
      </AnimatePresence>
    </span>
  );
}

export function Landing() {
  const { user, auth, proceed, signIn, enterGuest, switchUniverse, preferUniverse, enterApp } = useApp();
  const [counts, setCounts] = useState(FALLBACK_COUNTS);
  const [active, setActive] = useState<UniverseId>('gate-cs');
  const ready = Boolean(user?.goals?.length);
  const demo = auth?.mode === 'demo';

  useEffect(() => {
    let alive = true;
    apiGet('/api/universes')
      .then((data) => {
        if (!alive) return;
        const next = { ...FALLBACK_COUNTS };
        for (const item of data.universes || []) {
          if (item.goal in next) next[item.goal as UniverseId] = { topics: item.topics, modules: item.modules };
        }
        setCounts(next);
      })
      .catch(() => { /* the fallback counts are close enough for a first paint */ });
    return () => { alive = false; };
  }, []);

  /** The primary action everywhere on this page. */
  const primary = () => { if (user) proceed(); else signIn(); };

  /** A universe card: remember the pick, then continue the way this visitor can. */
  const enterUniverse = (id: UniverseId) => {
    if (user && ready) { void switchUniverse(id).then(enterApp); return; }
    preferUniverse(id);
    if (user) proceed(); else signIn();
  };

  const totalTopics = Object.values(counts).reduce((sum, item) => sum + item.topics, 0);
  const totalModules = Object.values(counts).reduce((sum, item) => sum + item.modules, 0);
  const preview = universeById(active);

  return (
    <main className="landing">
      <nav className="landing-nav" aria-label="Landing">
        <Brand />
        <div className="landing-nav-links">
          <a href="#why">Why EduSwarm</a>
          <a href="#how">How it works</a>
          <a href="#universes">Universes</a>
          <a href="#reading">Reading Room</a>
        </div>
        <Button variant={user ? 'primary' : 'ink'} onClick={primary} iconRight={user ? <ArrowRight size={16} /> : undefined}>
          {user ? 'Open app' : demo ? 'Continue' : 'Sign in'}
        </Button>
      </nav>

      {/* ------------------------------------------------------------- hero */}
      <section className="landing-hero">
        <Stage3D scene="landing" view="right" className="landing-stage">
          <div className="stage-content landing-hero-content">
            <div className="landing-hero-text">
              <p className="stage-eyebrow">Dean-led AI learning platform</p>
              <h1 className="landing-title">
                One calm swarm.<br />
                Infinite ways to <RotatingWord />
              </h1>
              <p className="landing-lead">
                EduSwarm turns giant syllabi into one clear mission a day. An AI team teaches, quizzes, fact-checks
                and cheers you on — while spaced repetition makes every hour stick.
              </p>
              <div className="landing-cta">
                <Magnetic>
                  <Button variant="lime" size="lg" onClick={primary} iconRight={<ArrowRight size={18} />}>
                    {user ? 'Open your universe' : 'Start learning free'}
                  </Button>
                </Magnetic>
                <a className="btn btn-secondary btn-lg" href="#how">Meet the swarm</a>
              </div>
              {!user && (
                <button type="button" className="landing-guest" onClick={() => { void enterGuest(); }}>
                  or explore the free syllabus without an account <ArrowRight size={14} />
                </button>
              )}
            </div>

            <div className="landing-proof" aria-hidden>
              <span className="landing-proof-chip a"><Flame size={14} /> 7-day streak</span>
              <span className="landing-proof-chip b"><Check size={14} /> Mock +12 marks</span>
              <span className="landing-proof-chip c"><Sparkles size={14} /> DP mastered</span>
              <span className="landing-proof-chip d"><Layers size={14} /> Transformers</span>
            </div>

            <dl className="landing-stats">
              <div><dt>Tutorials</dt><dd><NumberTicker value={totalTopics} /></dd></div>
              <div><dt>Modules</dt><dd><NumberTicker value={totalModules} /></dd></div>
              <div><dt>Learning universes</dt><dd><NumberTicker value={UNIVERSES.length} /></dd></div>
              <div><dt>Free reads curated</dt><dd><NumberTicker value={52} /></dd></div>
            </dl>
          </div>
        </Stage3D>
      </section>

      {/* --------------------------------------------------------- marquee */}
      <div className="landing-marquee" aria-hidden>
        <div className="landing-marquee-track">
          {[...MARQUEE, ...MARQUEE].map((item, index) => (
            <span key={`${item}-${index}`}><i /><b>{item}</b></span>
          ))}
        </div>
      </div>

      {/* ----------------------------------------------------- feature bento */}
      <section className="landing-section" id="why">
        <Reveal className="landing-head">
          <p className="eyebrow">Why learners stay</p>
          <h2>Everything a serious learner needs. <span className="serif">Nothing that wastes a minute.</span></h2>
        </Reveal>
        <Stagger className="landing-bento">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <StaggerItem key={feature.title} className={feature.span}>
                <article className={cx('landing-card', `tone-${feature.tone}`)}>
                  <span className="landing-card-icon" aria-hidden><Icon size={22} /></span>
                  <div>
                    <h3>{feature.title}</h3>
                    <p>{feature.copy}</p>
                    {feature.chips.length > 0 && (
                      <div className="landing-pipeline">
                        {feature.chips.map((chip, index) => (
                          <span key={chip} className="landing-pipe-chip">
                            {chip}
                            {feature.span === 'major' && index < feature.chips.length - 1 && <i aria-hidden>→</i>}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              </StaggerItem>
            );
          })}
        </Stagger>
      </section>

      {/* ------------------------------------------------------ how it works */}
      <section className="landing-section landing-band" id="how">
        <Reveal className="landing-head">
          <p className="eyebrow">How it works</p>
          <h2>Three moves. <span className="serif">Compounding momentum.</span></h2>
        </Reveal>
        <Stagger className="landing-steps">
          {STEPS.map((step) => (
            <StaggerItem key={step.n}>
              <article className="landing-step">
                <span className="landing-step-n serif" aria-hidden>{step.n}</span>
                <h3>{step.title}</h3>
                <p>{step.copy}</p>
              </article>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      {/* -------------------------------------------------------- universes */}
      <section className="landing-section" id="universes">
        <Reveal className="landing-head">
          <p className="eyebrow">Choose your universe</p>
          <h2>Complete syllabi. <span className="serif">Zero guesswork.</span></h2>
        </Reveal>
        <div className="landing-universes">
          <div className="landing-universe-cards">
            {UNIVERSES.map((universe) => (
              <Tilt key={universe.id} className={cx('landing-universe', active === universe.id && 'active')}>
                <button
                  type="button"
                  className="landing-universe-hit"
                  onMouseEnter={() => setActive(universe.id)}
                  onFocus={() => setActive(universe.id)}
                  onClick={() => enterUniverse(universe.id)}
                >
                  <span className="landing-universe-top">
                    <span className="pill">{UNIVERSE_TAG[universe.id]}</span>
                    <span className="landing-universe-glyph" aria-hidden>{universe.glyph}</span>
                  </span>
                  <b>{universe.title}</b>
                  <span className="landing-universe-blurb">{universe.blurb}</span>
                  <span className="landing-universe-meta">
                    <span><b>{counts[universe.id].topics}</b> tutorials</span>
                    <span><b>{counts[universe.id].modules}</b> modules</span>
                    <span className="landing-universe-cta">Enter universe <ArrowRight size={14} /></span>
                  </span>
                </button>
              </Tilt>
            ))}
          </div>
          <div className="landing-universe-preview" data-universe={active}>
            <Stage3D key={active} scene={UNIVERSE_SCENE[active]} className="landing-preview-stage">
              <div className="stage-content landing-preview-content">
                <p className="stage-eyebrow">{preview.world} world</p>
                <h3 className="stage-title">{preview.title}</h3>
                <div className="stage-chips">
                  <span className="stage-chip">{counts[active].topics} tutorials</span>
                  <span className="stage-chip">{counts[active].modules} modules</span>
                </div>
              </div>
            </Stage3D>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------- reading room */}
      <section className="landing-section landing-band" id="reading">
        <Reveal className="landing-head">
          <p className="eyebrow">The Reading Room</p>
          <h2>The internet’s best free blogs, <span className="serif">already sorted onto your shelf.</span></h2>
          <p className="landing-head-lead">
            Genuinely insightful, completely free reads — curated per universe and matched to your syllabus modules.
            The shelf restocks itself when you switch universes.
          </p>
        </Reveal>
        <Stagger className="landing-shelf">
          {SHELF.map((book) => (
            <StaggerItem key={book.title}>
              <article className="landing-book">
                <span className="pill">{book.universe}</span>
                <h3>{book.title}</h3>
                <p className="landing-book-pub">{book.publisher}</p>
                <p>{book.blurb}</p>
              </article>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      {/* ---------------------------------------------------------- finale */}
      <section className="landing-finale">
        <Reveal className="landing-finale-card">
          <div className="landing-finale-mascot" aria-hidden><Mascot size={180} mood="cheer" /></div>
          <div>
            <h2>Your swarm is ready.</h2>
            <p>One goal. One calm mission a day. A team of agents that never gets tired of teaching you.</p>
            <div className="landing-cta">
              <Magnetic>
                <Button variant="lime" size="lg" onClick={primary} iconRight={<ArrowRight size={18} />}>
                  {user ? 'Open your universe' : 'Start learning free'}
                </Button>
              </Magnetic>
              {!user && (
                <button type="button" className="landing-guest" onClick={() => { void enterGuest(); }}>
                  or keep reading as a guest — no account, no card <ArrowRight size={14} />
                </button>
              )}
            </div>
            <small>Free to start · {demo ? 'Demo mode — no sign-in needed' : 'Sign in with Google'} · Your universe awaits</small>
          </div>
        </Reveal>
      </section>

      <footer className="landing-footer">
        <Brand />
        <p>Learn in layers, practise what remembers, and watch momentum you can see.</p>
      </footer>
    </main>
  );
}
