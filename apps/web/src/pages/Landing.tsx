/**
 * Landing — the front door.
 *
 * The noösphere is introduced as a physical idea: thought has mass, ideas
 * orbit, mastery bends everything around it. One hero orb, three laws, three
 * worlds, and an honest list of what actually ships.
 */
import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import {
  ArrowRight, BookOpen, Brain, Check, Flame, Gauge, Layers, Orbit as OrbitIcon, Radar, ShieldCheck, Sparkles,
} from 'lucide-react';
import { useApp } from '../app/store';
import { apiGet } from '../lib/api';
import { cx } from '../lib/format';
import { UNIVERSES, type UniverseId } from '../lib/theme';
import { SPRING, NumberTicker, Reveal, WordRotate } from '../motion/primitives';
import { Button, Chip } from '../components/ui';
import { Brand } from '../components/Brand';
import { ArtPlate, Orb, OrbitRig, Pulse, Dither } from '../components/noosphere';

const HERO_WORDS = ['becomes weight.', 'pulls ideas in.', 'bends the syllabus.', 'stays lit.'];

const LAWS = [
  { n: '01', icon: Layers, title: 'Mass', copy: 'Every idea you practise gains density. Mastery is not a badge — it is the weight of a thing you have actually handled.' },
  { n: '02', icon: OrbitIcon, title: 'Orbit', copy: 'Attention decays. FSRS drags what you have not touched back out to the edge, right before it would have slipped away.' },
  { n: '03', icon: Radar, title: 'Gravity', copy: 'A dense idea pulls its neighbours in. Mastery in one chapter quietly lifts everything downstream of it.' },
];

const SHIPPED = [
  { icon: BookOpen, title: 'Authored chapters', copy: 'Notes, worked code, diagrams, cheat sheets, flashcards and PYQs built per topic — with citations you can open.' },
  { icon: Brain, title: 'A swarm you can talk to', copy: 'A study companion with coach, solve and quiz modes. It reads your chapter context and can attach files or a tutorial.' },
  { icon: Gauge, title: 'Practice that marks like an exam', copy: 'Server-graded drills, GATE negative marking, timed mock papers, an autopsy of every miss.' },
  { icon: Flame, title: 'Memory with a schedule', copy: 'FSRS-5 decides what is due. You grade Again / Hard / Good / Easy and the deck re-forms around you.' },
  { icon: Sparkles, title: 'Finite editions', copy: 'Reads is not an infinite feed. The swarm builds a personalised edition from RSS, GitHub, arXiv and the channels you follow.' },
  { icon: ShieldCheck, title: 'Evidence, not vibes', copy: 'Claims carry sources. Nothing is generated without something to check it against.' },
];

const SHELF = [
  { title: 'Lil’ Log', publisher: 'Lilian Weng', universe: 'AI / ML', blurb: 'The most cited ML blog on the internet — exhaustive surveys of agents, RLHF and diffusion.' },
  { title: 'Josh W Comeau', publisher: 'Josh W Comeau', universe: 'Full-stack', blurb: 'Interactive deep dives on CSS layout and React rendering that make frontend click.' },
  { title: 'OSTEP', publisher: 'Arpaci-Dusseau', universe: 'GATE CSE', blurb: 'The beloved free operating-systems book — virtualization, concurrency and persistence.' },
];

const UNIVERSE_TAG: Record<UniverseId, string> = { 'gate-cs': 'PYQ-first', 'web-dev': 'Build-ready', 'ai-ml': 'Model-native' };

type UniverseCounts = Partial<Record<UniverseId, { topics: number; modules: number }>>;

export function Landing() {
  const { user, auth, proceed, signIn, enterGuest, switchUniverse, preferUniverse, enterApp } = useApp();
  const [counts, setCounts] = useState<UniverseCounts>({});
  const [active, setActive] = useState<UniverseId>('gate-cs');
  const heroRef = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });
  const orbY = useTransform(scrollYProgress, [0, 1], ['0%', reduce ? '0%' : '38%']);
  const orbScale = useTransform(scrollYProgress, [0, 1], [1, reduce ? 1 : 1.18]);
  const orbOpacity = useTransform(scrollYProgress, [0, 0.9], [1, reduce ? 1 : 0.15]);
  const ready = Boolean(user?.goals?.length);
  const demo = auth?.mode === 'demo';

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
      .catch(() => { /* hide numbers rather than invent them */ });
    return () => { alive = false; };
  }, []);

  const primary = () => { if (user) proceed(); else signIn(); };
  const enterUniverse = (id: UniverseId) => {
    if (user && ready) { void switchUniverse(id).then(enterApp); return; }
    preferUniverse(id);
    if (user) proceed(); else signIn();
  };

  const entries = Object.values(counts).filter((item): item is { topics: number; modules: number } => Boolean(item));
  const totalTopics = entries.reduce((sum, item) => sum + item.topics, 0);
  const totalModules = entries.reduce((sum, item) => sum + item.modules, 0);

  return (
    <main className="front">
      <nav className="front-nav" aria-label="Landing">
        <Brand />
        <div className="front-links">
          <a href="#laws">The three laws</a>
          <a href="#worlds">Worlds</a>
          <a href="#shipped">What ships</a>
          <a href="#reading">Reads</a>
        </div>
        <Button variant={user ? 'primary' : 'ink'} size="sm" onClick={primary} iconRight={<ArrowRight size={14} />}>
          {user ? 'Open app' : demo ? 'Continue' : 'Sign in'}
        </Button>
      </nav>

      {/* ------------------------------------------------------------- hero */}
      <section className="front-hero" ref={heroRef}>
        <Dither className="front-hero-dither" />
        <ArtPlate name="orb" className="front-hero-art" />
        <div className="front-hero-copy">
          <Reveal>
            <p className="mono front-eyebrow"><span className="front-dot" aria-hidden /> Noösphere · a study space with physics</p>
          </Reveal>
          <Reveal delay={0.08}>
            <h1 className="front-title">
              Thought has mass.<br />
              Mastery <WordRotate words={HERO_WORDS} />
            </h1>
          </Reveal>
          <Reveal delay={0.16}>
            <p className="front-lead">
              EduSwarm is a study body built on one idea: the ideas you practise become heavy,
              and heavy ideas pull the rest of the syllabus into place. One plan a day, four
              destinations, and a swarm of agents that writes, drills and checks your work.
            </p>
          </Reveal>
          <Reveal delay={0.22}>
            <div className="front-cta">
              <Button size="lg" onClick={primary} iconRight={<ArrowRight size={17} />}>
                {user ? 'Open your orbit' : 'Start free'}
              </Button>
              <a className="btn btn-soft btn-lg" href="#laws">See the three laws</a>
            </div>
          </Reveal>
          {!user && (
            <button type="button" className="front-guest" onClick={() => { void enterGuest(); }}>
              or look around as a guest — no account needed <ArrowRight size={13} />
            </button>
          )}
          <Reveal delay={0.3}>
            <dl className="front-stats">
              {entries.length > 0 && <div><dt>chapters</dt><dd><NumberTicker value={totalTopics} /></dd></div>}
              {entries.length > 0 && <div><dt>modules</dt><dd><NumberTicker value={totalModules} /></dd></div>}
              <div><dt>worlds</dt><dd>{UNIVERSES.length}</dd></div>
              <div><dt>destinations</dt><dd>4 + swarm</dd></div>
            </dl>
          </Reveal>
        </div>

        <motion.div className="front-hero-orb" style={{ y: orbY, scale: orbScale, opacity: orbOpacity }} aria-hidden>
          <OrbitRig size={470} nodes={9}>
            <span className="front-orb-core"><Orb size={236} state="idle" /></span>
          </OrbitRig>
          <span className="front-orb-caption mono">live · mastery field</span>
        </motion.div>
      </section>

      {/* ------------------------------------------------------------ laws */}
      <section className="front-section" id="laws">
        <Reveal className="front-head">
          <p className="mono">Plate 01</p>
          <h2>Three laws hold the whole thing together.</h2>
          <p className="front-head-lead">Not a metaphor pasted on top — the interface literally behaves this way.</p>
        </Reveal>
        <div className="front-laws">
          {LAWS.map((law, index) => (
            <Reveal key={law.title} delay={index * 0.06}>
              <article className="front-law">
                <span className="front-law-n mono">{law.n}</span>
                <law.icon size={22} className="front-law-icon" />
                <h3>{law.title}</h3>
                <p>{law.copy}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------- worlds */}
      <section className="front-section front-worlds" id="worlds">
        <Reveal className="front-head">
          <p className="mono">Plate 02</p>
          <h2>Pick a sky. The palette changes with you.</h2>
        </Reveal>
        <div className="front-world-stage" data-universe={active}>
          <div className="front-world-cards">
            {UNIVERSES.map((universe) => (
              <button
                key={universe.id}
                type="button"
                className={cx('front-world', active === universe.id && 'active')}
                onMouseEnter={() => setActive(universe.id)}
                onFocus={() => setActive(universe.id)}
                onClick={() => enterUniverse(universe.id)}
              >
                <span className="front-world-top">
                  <span className="mono">{UNIVERSE_TAG[universe.id]}</span>
                  <span className="front-world-glyph" aria-hidden>{universe.glyph}</span>
                </span>
                <b>{universe.title}</b>
                <span className="front-world-blurb">{universe.blurb}</span>
                <span className="front-world-meta">
                  {counts[universe.id] && <span className="mono">{counts[universe.id]?.topics} chapters</span>}
                  <span className="front-world-cta">Enter <ArrowRight size={13} /></span>
                </span>
              </button>
            ))}
          </div>
          <div className="front-world-preview" aria-hidden>
            <OrbitRig size={300} nodes={5}>
              <span className="front-preview-orb"><Orb size={132} state="idle" /></span>
            </OrbitRig>
            <span className="mono front-preview-label">{active === 'gate-cs' ? 'cobalt sky' : active === 'web-dev' ? 'verdigris sky' : 'aubergine sky'}</span>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------- shipped */}
      <section className="front-section" id="shipped">
        <Reveal className="front-head">
          <p className="mono">Plate 03</p>
          <h2>Six things that actually work today.</h2>
        </Reveal>
        <div className="front-shipped">
          {SHIPPED.map((item, index) => (
            <Reveal key={item.title} delay={index * 0.04}>
              <article className="front-ship">
                <item.icon size={18} className="front-ship-icon" />
                <h3>{item.title}</h3>
                <p>{item.copy}</p>
                <span className="front-ship-check" aria-hidden><Check size={11} /> live</span>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------- ritardando */}
      <section className="front-band">
        <div className="front-band-inner">
          <Reveal>
            <p className="mono">a week in the orbit</p>
            <h2>Momentum you can see.</h2>
            <p className="front-band-copy">
              Seven cells, one truth. Practice, reviews and chapters light them up — and when a day
              goes dark, the swarm rebuilds the plan around what you still remember.
            </p>
          </Reveal>
          <Reveal delay={0.1} className="front-band-pulse">
            <Pulse days={[{ value: 0.5 }, { value: 0.8 }, { value: 0.2 }, { value: 1 }, { value: 0.65 }, { value: 0.95 }, { value: 0.4, today: true }]} />
            <div className="front-band-legend mono">
              <span>mon</span><span>tue</span><span>wed</span><span>thu</span><span>fri</span><span>sat</span><span>sun</span>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ----------------------------------------------------------- reads */}
      <section className="front-section" id="reading">
        <Reveal className="front-head">
          <p className="mono">Plate 04</p>
          <h2>Reads: finite, cited, yours.</h2>
          <p className="front-head-lead">A shelf the swarm restocks from your chapters — plus briefs written for the chapter you are on.</p>
        </Reveal>
        <div className="front-shelf">
          {SHELF.map((book, index) => (
            <Reveal key={book.title} delay={index * 0.06}>
              <article className="front-book">
                <div className="front-book-face">
                  <span className="mono">{book.universe}</span>
                  <h3>{book.title}</h3>
                  <p className="front-book-pub">{book.publisher}</p>
                </div>
                <p className="front-book-blurb">{book.blurb}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* --------------------------------------------------------- finale */}
      <section className="front-finale">
        <div className="front-finale-orb" aria-hidden>
          <Orb size={300} state="thinking" />
        </div>
        <div className="front-finale-copy">
          <h2>Your sky is empty.<br /><em>Let’s give it weight.</em></h2>
          <p>Free to start. {demo ? 'Demo mode is on — no sign-in required.' : 'Sign in with Google when you are ready.'}</p>
          <div className="front-cta">
            <Button size="lg" onClick={primary} iconRight={<ArrowRight size={17} />}>{user ? 'Open your orbit' : 'Start free'}</Button>
            {!user && <button type="button" className="front-guest" onClick={() => { void enterGuest(); }}>keep exploring as a guest</button>}
          </div>
        </div>
      </section>

      <footer className="front-foot">
        <Brand />
        <p>Light one idea at a time. Keep the heavy ones close.</p>
        <div className="row" style={{ gap: 8 }}>
          <Chip tone="outline">FSRS-5</Chip>
          <Chip tone="outline">server-graded</Chip>
          <Chip tone="outline">cited</Chip>
        </div>
      </footer>
    </main>
  );
}
