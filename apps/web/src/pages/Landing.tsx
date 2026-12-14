/**
 * Landing — the front door. A scroll-driven story in the Wayfinder language:
 * a CSS-art hero with proof chips, live counts (from /api/universes), a
 * place-name marquee, the feature bento, the three-move loop, world cards
 * with a CSS-art preview, the Discover shelf and a final invitation.
 */
import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useApp } from '../app/store';
import { apiGet } from '../lib/api';
import { cx } from '../lib/format';
import { UNIVERSES, universeById, type UniverseId } from '../lib/theme';
import { Magnetic, Odometer, Reveal, Stagger, StaggerItem } from '../motion/primitives';
import { Button } from '../components/primitives';
import { BookCover } from '../components/SubjectShelf';
import { Brand } from '../components/Brand';
import { ArtStage } from '../components/ArtStage';
import { TideStage } from '../components/TideStage';
import type { ArtKey } from '../components/ArtStage';






const STEPS = [
  { n: '01', title: 'Choose your goal', copy: 'GATE CSE, full-stack engineering or AI/ML — complete syllabus, chapter by chapter.' },
  { n: '02', title: 'Follow today’s plan', copy: 'Your next step is ranked from due reviews, mistakes and new chapters.' },
  { n: '03', title: 'Review on schedule', copy: 'Flashcards return before you forget. Accuracy and progress track every attempt.' },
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
          <a href="#how">How it works</a>
          <a href="#universes">Goal</a>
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
              <p className="stage-eyebrow">eduSwarm</p>
              <h1 className="landing-title">Learn in swarms.</h1>
              <p className="landing-lead">
                Lessons, flashcards, drills and timed mocks for GATE CSE, full-stack engineering and AI/ML.
                Your plan is built from what is due, what you missed, and what comes next.
              </p>
              <div className="landing-cta">
                <Magnetic>
                  <Button size="lg" onClick={primary} iconRight={<ArrowRight size={18} />}>
                    {user ? 'Open app' : 'Start free'}
                  </Button>
                </Magnetic>
                <a className="btn btn-secondary btn-lg" href="#how">How it works</a>
              </div>
              {!user && (
                <button type="button" className="landing-guest" onClick={() => { void enterGuest(); }}>
                  or continue without an account <ArrowRight size={14} />
                </button>
              )}

            </div>

            <dl className="landing-stats">
              {hasCounts && <div><dt>Topics</dt><dd><Odometer value={totalTopics} /></dd></div>}
              {hasCounts && <div><dt>Subjects</dt><dd><Odometer value={totalModules} /></dd></div>}
              <div><dt>Goals</dt><dd><Odometer value={UNIVERSES.length} /></dd></div>
            </dl>
          </div>
        </TideStage>
      </section>

      {/* ------------------------------------------------------ how it works */}
      <section className="landing-section landing-band" id="how">
        <Reveal className="landing-head">
          <p className="sky-plate-n">How it works</p>
          <h2>Three steps.</h2>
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
          <p className="sky-plate-n">Goal</p>
          <h2>Choose your goal.</h2>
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
                    {counts[universe.id] && <span><b>{counts[universe.id]?.topics}</b> topics</span>}
                    {counts[universe.id] && <span><b>{counts[universe.id]?.modules}</b> subjects</span>}
                    <span className="landing-universe-cta">Select <ArrowRight size={14} /></span>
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
                    <span className="stage-chip">{counts[active]?.topics} topics</span>
                    <span className="stage-chip">{counts[active]?.modules} subjects</span>
                  </div>
                )}
              </div>
            </ArtStage>
          </div>
        </div>
      </section>

            <footer className="landing-footer">
        <Brand />
        <p>Lessons, flashcards, drills and mocks — planned around your due reviews.</p>
      </footer>
    </main>
  );
}
