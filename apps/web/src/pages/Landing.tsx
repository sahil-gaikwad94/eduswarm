/**
 * Landing — the front door. A scroll-driven story in the Wayfinder language:
 * a CSS-art hero with proof chips, live counts (from /api/universes), a
 * place-name marquee, the feature bento, the three-move loop, world cards
 * with a CSS-art preview, the Discover shelf and a final invitation.
 */
import { useEffect, useState } from 'react';
import {
  ArrowRight, BookOpen, Check, Clock, Flame, Layers, ShieldCheck, Sparkles, Users,
} from 'lucide-react';
import { useApp } from '../app/store';
import { apiGet } from '../lib/api';
import { cx } from '../lib/format';
import { UNIVERSES, universeById, type UniverseId } from '../lib/theme';
import { Magnetic, Odometer, Reveal, Stagger, StaggerItem, WordRotate } from '../motion/primitives';
import { Button, Marker } from '../components/primitives';
import { BookCover } from '../components/SubjectShelf';
import { Brand } from '../components/Brand';
import { ArtStage } from '../components/ArtStage';
import { TideStage } from '../components/TideStage';
import type { ArtKey } from '../components/ArtStage';

const HERO_WORDS = ['crack GATE.', 'ship real apps.', 'master AI.', 'make it stick.'];

const MARQUEE = [
  'Discrete Math', 'React & Next.js', 'Transformers', 'SQL & Joins', 'Dynamic Programming',
  'Karnaugh Maps', 'RAG Systems', 'Operating Systems', 'PyTorch', 'B+ Trees', 'System Design',
  'Pumping Lemmas', 'TypeScript', 'Diffusion Models', 'TCP / IP', 'Flexbox & Grid', 'RLHF',
  'Compiler Design', 'Docker & CI/CD', 'Graph Algorithms',
];

const FEATURES = [
  {
    icon: Users, span: 'major', tone: 'accent', title: 'Meet your party',
    copy: 'A Dean-led party of AI companions — Researcher, Notes Author, Drill Team, Fact-Checker and Publisher — builds every place before you set foot in it.',
    chips: ['Dean', 'Researcher', 'Notes', 'Drills', 'Fact-check', 'Publisher'],
  },
  {
    icon: ShieldCheck, span: 'minor', tone: 'lime', title: 'Evidence-gated places',
    copy: 'Nothing opens without cited claims. Every place carries its sources and a verification stamp you can actually check.',
    chips: [],
  },
  {
    icon: Layers, span: 'minor', tone: 'gold', title: 'Loot that comes back',
    copy: 'Flashcards scheduled by FSRS-5. Grade Again, Hard, Good or Easy and the scheduler brings the right chest back at the right time.',
    chips: [],
  },
  {
    icon: Clock, span: 'minor', tone: 'flame', title: 'Boss fights with real marking',
    copy: 'Timed papers in Practice with GATE negative marking, a question palette, flags, and a rematch list that files every miss for you.',
    chips: [],
  },
  {
    icon: Sparkles, span: 'minor', tone: 'accent', title: 'Ask the Dean',
    copy: 'Attach a file or a Source Library tutorial, keep every chat, get hints at your level. Persistent sessions, streaming replies, no endless scroll, no noise.',
    chips: [],
  },
  {
    icon: BookOpen, span: 'full', tone: 'accent', title: 'Discover',
    copy: 'The internet’s most insightful free blogs, curated per world and matched to your map. Every piece opens in the in-app reader with its author credited.',
    chips: ['Lil’ Log', 'Josh Comeau', 'OSTEP', 'GATE Overflow'],
  },
];

const STEPS = [
  { n: '01', title: 'Pick your world', copy: 'GATE CSE, Full-stack Engineering or AI/ML — each with a complete map, region by region.' },
  { n: '02', title: 'Follow today’s quest', copy: 'The Dean ranks your highest-impact next stop. Reach it and the day counts.' },
  { n: '03', title: 'Watch it compound', copy: 'XP, streaks, lit places and loot that returns turn short sessions into an unshakeable score.' },
];

const SHELF = [
  { title: 'Lil’ Log', publisher: 'Lilian Weng', universe: 'AI / ML', blurb: 'The most cited ML blog on the internet — exhaustive surveys of agents, RLHF and diffusion.' },
  { title: 'Josh W Comeau', publisher: 'Josh W Comeau', universe: 'Full-stack', blurb: 'Interactive deep dives on CSS layout and React rendering that make frontend click.' },
  { title: 'OSTEP', publisher: 'Arpaci-Dusseau', universe: 'GATE CSE', blurb: 'The beloved free operating-systems book — virtualization, concurrency and persistence.' },
];

const UNIVERSE_TAG: Record<UniverseId, string> = { 'gate-cs': 'PYQ-first', 'web-dev': 'Build-ready', 'ai-ml': 'Model-native' };
const UNIVERSE_ART: Record<UniverseId, ArtKey> = { 'gate-cs': 'tidewater', 'web-dev': 'grove', 'ai-ml': 'dusk' };
/** Counts come only from /api/universes; on failure the numbers are hidden
 *  rather than invented (M10). */
type UniverseCounts = Partial<Record<UniverseId, { topics: number; modules: number }>>;

export function Landing() {
  const { user, auth, proceed, signIn, enterGuest, switchUniverse, preferUniverse, enterApp } = useApp();
  const [counts, setCounts] = useState<UniverseCounts>({});
  const [active, setActive] = useState<UniverseId>('gate-cs');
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
      .catch(() => { /* hide the numbers rather than invent them */ });
    return () => { alive = false; };
  }, []);

  /** The primary action everywhere on this page. */
  const primary = () => { if (user) proceed(); else signIn(); };

  /** A world card: remember the pick, then continue the way this visitor can. */
  const enterUniverse = (id: UniverseId) => {
    if (user && ready) { void switchUniverse(id).then(enterApp); return; }
    preferUniverse(id);
    if (user) proceed(); else signIn();
  };

  const countEntries = Object.values(counts).filter((item): item is { topics: number; modules: number } => Boolean(item));
  const hasCounts = countEntries.length > 0;
  const totalTopics = countEntries.reduce((sum, item) => sum + item.topics, 0);
  const totalModules = countEntries.reduce((sum, item) => sum + item.modules, 0);
  const preview = universeById(active);

  return (
    <main className="landing">
      <nav className="landing-nav" aria-label="Landing">
        <Brand />
        <div className="landing-nav-links">
          <a href="#why">Why EduSwarm</a>
          <a href="#how">How it works</a>
          <a href="#universes">Worlds</a>
          <a href="#reading">Discover</a>
        </div>
        <Button variant={user ? 'primary' : 'ink'} onClick={primary} iconRight={user ? <ArrowRight size={16} /> : undefined}>
          {user ? 'Open app' : demo ? 'Continue' : 'Sign in'}
        </Button>
      </nav>

      {/* ------------------------------------------------------------- hero */}
      <section className="landing-hero">
        <TideStage variant="swell" amplitude={0.6} className="landing-stage">
          <div className="stage-content landing-hero-content">
            <span className="sr-only">Postcards from the three worlds: GATE CSE, Full-stack and AI / ML.</span>
            <div className="landing-fan" aria-hidden="true">
              <svg className="sky-flight-path landing-fan-arc" viewBox="0 0 340 56" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                <path d="M6 48 C 90 6, 190 4, 334 30" />
                <circle className="node" cx="14" cy="45" r="4" />
                <circle className="node" cx="170" cy="14" r="4" />
                <circle className="node" cx="326" cy="29" r="4" />
              </svg>
              <div className="landing-fan-stack">
                <span className="landing-fan-card"><BookCover module="Discrete Mathematics" index={0} glyph={UNIVERSES[0].glyph} universe="GATE CSE" size="sm" /></span>
                <span className="landing-fan-card"><BookCover module="React & TypeScript" index={1} glyph={UNIVERSES[1].glyph} universe="Full-stack" size="sm" /></span>
                <span className="landing-fan-card"><BookCover module="Transformers" index={2} glyph={UNIVERSES[2].glyph} universe="AI / ML" size="sm" /></span>
              </div>
              <div className="landing-fan-chips">
                <span>GATE CSE island</span><span>Full-stack island</span><span>AI / ML island</span>
              </div>
            </div>
            <div className="landing-hero-text">
              <p className="stage-eyebrow">Learn in tides, not cramming</p>
              <h1 className="landing-title">
                One plan a day.<br />
                A whole map to <WordRotate words={HERO_WORDS} />
              </h1>
              <p className="landing-lead">
                EduSwarm turns a giant syllabus into a sea you sail in tides. Six AI companions scout, write,
                drill and fact-check — while spaced repetition brings every topic back until it stays.
              </p>
              <div className="landing-cta">
                <Magnetic>
                  <Button size="lg" onClick={primary} iconRight={<ArrowRight size={18} />}>
                    {user ? 'Open your world' : 'Start your journey free'}
                  </Button>
                </Magnetic>
                <a className="btn btn-secondary btn-lg" href="#how">Meet the party</a>
              </div>
              {!user && (
                <button type="button" className="landing-guest" onClick={() => { void enterGuest(); }}>
                  or explore the coastline without an account <ArrowRight size={14} />
                </button>
              )}

              <div className="landing-proof" aria-hidden>
                <span className="landing-proof-chip"><Flame size={14} /> Example: a streak in progress</span>
                <span className="landing-proof-chip"><Check size={14} /> Example: a boss fight finished</span>
                <span className="landing-proof-chip"><Sparkles size={14} /> Example: a place newly lit</span>
                <span className="landing-proof-chip"><Layers size={14} /> Example: a due card returns</span>
              </div>
            </div>

            <dl className="landing-stats">
              {hasCounts && <div><dt>Places</dt><dd><Odometer value={totalTopics} /></dd></div>}
              {hasCounts && <div><dt>Regions</dt><dd><Odometer value={totalModules} /></dd></div>}
              <div><dt>Worlds</dt><dd><Odometer value={UNIVERSES.length} /></dd></div>
              <div><dt>Curated shelves</dt><dd>Per world</dd></div>
            </dl>
          </div>
        </TideStage>
      </section>

      {/* --------------------------------------------------------- marquee */}
      <div className="landing-marquee sky-marquee" aria-hidden>
        <div className="landing-marquee-track">
          {[...MARQUEE, ...MARQUEE].map((item, index) => (
            <span key={`${item}-${index}`}><i /><b>{item}</b></span>
          ))}
        </div>
      </div>

      {/* ----------------------------------------------------- feature bento */}
      <section className="landing-section" id="why">
        <Reveal className="landing-head">
          <p className="sky-plate-n">Plate 01 · Why travellers stay</p>
          <h2>Everything a serious learner needs. <span className="mark">Nothing that wastes a minute.</span></h2>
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
          <p className="sky-plate-n">Plate 02 · How it works</p>
          <h2>Three moves. <span className="mark">Compounding momentum.</span></h2>
        </Reveal>
        <Stagger className="landing-steps">
          {STEPS.map((step) => (
            <StaggerItem key={step.n}>
              <article className="landing-step">
                <span className="landing-step-n" aria-hidden>{step.n}</span>
                <h3>{step.title}</h3>
                <p>{step.copy}</p>
              </article>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      {/* --------------------------------------------------------- universes */}
      <section className="landing-section" id="universes">
        <Reveal className="landing-head">
          <p className="sky-plate-n">Plate 03 · Choose your world</p>
          <h2>Complete maps. <span className="mark">Zero guesswork.</span></h2>
        </Reveal>
        <svg className="sky-flight-path draw sky-landing-flight" viewBox="0 0 600 64" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <path d="M4 52 C 150 10, 300 8, 448 40 S 580 34, 596 20" />
            <circle className="node" cx="24" cy="49" r="4" />
            <circle className="node" cx="300" cy="24" r="4" />
            <circle className="node" cx="576" cy="32" r="4" />
          </svg>
          <div className="landing-universes">
          <div className="landing-universe-cards">
            {UNIVERSES.map((universe) => (
              <div key={universe.id} className={cx('landing-universe', active === universe.id && 'active')}>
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
                    {counts[universe.id] && <span><b>{counts[universe.id]?.topics}</b> places</span>}
                    {counts[universe.id] && <span><b>{counts[universe.id]?.modules}</b> regions</span>}
                    <span className="landing-universe-cta">Enter world <ArrowRight size={14} /></span>
                  </span>
                </button>
              </div>
            ))}
          </div>
          <div className="landing-universe-preview" data-universe={active}>
            <ArtStage key={active} art={UNIVERSE_ART[active]} className="landing-preview-stage">
              <div className="stage-content landing-preview-content">
                <p className="stage-eyebrow">{preview.world} world</p>
                <h3 className="stage-title">{preview.title}</h3>
                {counts[active] && (
                  <div className="stage-chips">
                    <span className="stage-chip">{counts[active]?.topics} places</span>
                    <span className="stage-chip">{counts[active]?.modules} regions</span>
                  </div>
                )}
              </div>
            </ArtStage>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------- reading room */}
      <section className="landing-section landing-band" id="reading">
        <Reveal className="landing-head">
          <p className="sky-plate-n">Plate 04 · Discover</p>
          <h2>The internet’s best free blogs, <span className="mark">already sorted onto your shelf.</span></h2>
          <p className="landing-head-lead">
            Genuinely insightful, completely free reads — curated per world and matched to your regions.
            The shelf restocks itself when you travel.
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
          <div className="landing-finale-mascot" aria-hidden>
            {/* Stand-in for the party render: the warmest prop we have. */}
            <img src={`${import.meta.env.BASE_URL}art/campfire.webp`} width={552} height={466} alt="" />
          </div>
          <div>
            <h2 className="sky-finale-statement">Your <Marker>party</Marker> is ready.</h2>
            <p>One world. One plan a day. A party of companions that never gets tired of teaching you.</p>
            <div className="landing-cta">
              <Button size="lg" onClick={primary} iconRight={<ArrowRight size={18} />}>
                {user ? 'Open your world' : 'Start your journey free'}
              </Button>
              {!user && (
                <button type="button" className="landing-guest" onClick={() => { void enterGuest(); }}>
                  or keep exploring as a guest — no account, no card <ArrowRight size={14} />
                </button>
              )}
            </div>
            <small>Free to start · {demo ? 'Demo mode — no sign-in needed' : 'Sign in with Google'} · Your world awaits</small>
          </div>
        </Reveal>
      </section>

      <footer className="landing-footer">
        <Brand />
        <p>Light one place at a time, keep the loot coming back, and watch momentum you can see.</p>
      </footer>
    </main>
  );
}
