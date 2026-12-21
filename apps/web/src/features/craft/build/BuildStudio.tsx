/**
 * Craft Build home + compile flow (Part 3).
 *
 * Any Read card OR any typed topic can be compiled into a progressive,
 * browser-verifiable build blueprint. Compilation streams over SSE from
 * `/api/craft/build/compile` (runtime architect/scaffold/verify LangGraph with
 * a deterministic offline fallback). The workspace then runs every test in a
 * Web Worker, verifies reference solutions client-side, and repairs up to two
 * times using the browser failure trace.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight, ChevronRight, Hammer, Loader2, RotateCcw, Sparkles, WifiOff,
} from 'lucide-react';
import { cx, newIdempotencyKey } from '../../../lib/format';
import { postSse } from '../../../lib/sse';
import { SPRING } from '../../../motion/primitives';
import { Button, Empty } from '../../../components/primitives';
import { buildableScore, kindLabel, type CraftCard } from '../read/model';
import { BuildWorkspace } from './BuildWorkspace';
import {
  RUNTIME_OPTIONS,
  runtimeShortLabel,
  type BuildBlueprint,
  type BuildRuntimeId,
  type BuildSession,
} from './model';

/** Legacy plan step shape kept for callers that still import the type. */
export type BuildPlanStep = {
  title: string;
  why: string;
  task: string;
  code: string;
  language: string;
  checkpoint: string;
};

export type BuildStudioProps = {
  /** Every non-job card in the current edition. */
  cards: CraftCard[];
  /** The card whose build is open (null = the Build home). */
  card: CraftCard | null;
  goal: string;
  guest: boolean;
  onSelect: (card: CraftCard) => void;
  onClear: () => void;
  onOpenRead: (card: CraftCard) => void;
  onSignIn: () => void;
  onAskPassage?: (passage: string, title: string, itemId: string) => void;
};

const STARTERS = 4;
const COMPILE_IDLE_TIMEOUT_MS = 180_000;
const RUNTIMES = RUNTIME_OPTIONS.filter((entry) => entry.id !== 'cloud_sandbox');

type PromptSource = { title: string; brief: string; runtime: BuildRuntimeId };
type CompileSource = { card: CraftCard } | { prompt: PromptSource };
type Compiled = { blueprint: BuildBlueprint; session: BuildSession };

export function BuildStudio({
  cards, card, goal, guest, onSelect, onClear, onOpenRead, onSignIn, onAskPassage,
}: BuildStudioProps) {
  const [runtimeChoice, setRuntimeChoice] = useState<BuildRuntimeId>('webworker_js');
  const [source, setSource] = useState<CompileSource | null>(null);
  const [promptTitle, setPromptTitle] = useState('');
  const [promptBrief, setPromptBrief] = useState('');
  const [promptRuntime, setPromptRuntime] = useState<BuildRuntimeId>('webworker_js');
  const [promptError, setPromptError] = useState('');
  const [phase, setPhase] = useState<'idle' | 'compiling' | 'ready' | 'error'>('idle');
  const [statusMessage, setStatusMessage] = useState('');
  const [statusLines, setStatusLines] = useState<string[]>([]);
  const [compileError, setCompileError] = useState('');
  const [compiled, setCompiled] = useState<Compiled | null>(null);
  const [attempt, setAttempt] = useState(0);

  const runtimeChoiceRef = useRef(runtimeChoice);
  runtimeChoiceRef.current = runtimeChoice;
  const goalRef = useRef(goal);
  goalRef.current = goal;

  const ranked = useMemo(
    () => cards
      .map((entry) => ({ card: entry, score: buildableScore(entry) }))
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.card),
    [cards],
  );
  const starters = ranked.slice(0, STARTERS);
  const rest = ranked.slice(STARTERS);

  // Selecting a card starts a compile; clearing it returns to the Build home.
  useEffect(() => {
    if (guest) {
      setSource(null);
      setCompiled(null);
      setPhase('idle');
      return;
    }
    if (card) {
      setSource((previous) => (previous && 'card' in previous && previous.card.id === card.id ? previous : { card }));
      setCompiled(null);
      setPhase('compiling');
      setCompileError('');
      setStatusLines([]);
      setAttempt(0);
    } else {
      setSource((previous) => (previous && 'card' in previous ? null : previous));
      setCompiled((previous) => {
        if (previous && phase !== 'ready') return null;
        return previous;
      });
    }
    // Card identity drives compilation; the object changes on every save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card?.id, guest]);

  // Stream the compile result for the current source + attempt.
  useEffect(() => {
    if (!source || guest) return undefined;
    const controller = new AbortController();
    setPhase('compiling');
    setCompiled(null);
    setCompileError('');
    setStatusLines([]);
    setStatusMessage('Sending the brief to the build compiler…');
    const runtime = 'prompt' in source ? source.prompt.runtime : runtimeChoiceRef.current;
    const body = 'prompt' in source
      ? {
        title: source.prompt.title,
        sourceContext: source.prompt.brief || source.prompt.title,
        runtime,
        track: goalRef.current || 'read_practical',
      }
      : {
        itemId: source.card.id,
        runtime,
        track: goalRef.current || 'read_practical',
      };
    let gotBlueprint = false;
    const idempotencyKey = newIdempotencyKey('craft-build');
    postSse('/api/craft/build/compile', body, (event) => {
      if (controller.signal.aborted) return;
      if (event.event === 'status') {
        const message = String(event.data?.message || event.data?.stage || 'Compiling…');
        if (message) {
          setStatusMessage(message);
          setStatusLines((previous) => (previous[previous.length - 1] === message ? previous : [...previous.slice(-4), message]));
        }
      } else if (event.event === 'blueprint') {
        const blueprint = event.data?.blueprint as BuildBlueprint | undefined;
        const session = event.data?.session as BuildSession | undefined;
        if (blueprint && session) {
          gotBlueprint = true;
          setCompiled({ blueprint, session });
          setPhase('ready');
        }
      } else if (event.event === 'error') {
        setCompileError(String(event.data?.error || 'Your build could not be compiled.'));
      }
    }, controller.signal, COMPILE_IDLE_TIMEOUT_MS, { 'Idempotency-Key': idempotencyKey })
      .then(() => {
        if (controller.signal.aborted || gotBlueprint) return;
        setCompileError((previous) => previous || 'The compiler returned no blueprint.');
        setPhase('error');
      })
      .catch((caught: any) => {
        if (caught?.name === 'AbortError' || controller.signal.aborted) return;
        setCompileError(String(caught?.message || 'Your build could not be compiled — please retry.'));
        setPhase('error');
      });
    return () => controller.abort();
    // Attempt + source identity drive one compile each; runtime/goal are read via refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, attempt, guest]);

  const backToHome = () => {
    setSource(null);
    setCompiled(null);
    setPhase('idle');
    setStatusLines([]);
    setStatusMessage('');
    setCompileError('');
    if (card) onClear();
    window.scrollTo({ top: 0, behavior: 'smooth' as ScrollBehavior });
  };

  const choose = (target: CraftCard) => {
    if (guest) { onSignIn(); return; }
    onSelect(target);
  };

  const submitPrompt = () => {
    if (guest) { onSignIn(); return; }
    const title = promptTitle.trim();
    if (!title) {
      setPromptError('Add a topic or title to compile.');
      return;
    }
    setPromptError('');
    setCompiled(null);
    setPhase('compiling');
    setAttempt(0);
    setSource({ prompt: { title: title.slice(0, 200), brief: promptBrief.trim().slice(0, 8000), runtime: promptRuntime } });
    window.scrollTo({ top: 0, behavior: 'smooth' as ScrollBehavior });
  };

  const compiledCard = card || (compiled?.blueprint.sourceCardId
    ? cards.find((entry) => entry.id === compiled.blueprint.sourceCardId) || null
    : null);

  /* ---------------------------------------------------------- workspace */

  if (compiled && phase === 'ready') {
    return (
      <BuildWorkspace
        blueprint={compiled.blueprint}
        session={compiled.session}
        onBlueprintChange={(blueprint) => setCompiled((previous) => (previous ? { ...previous, blueprint } : previous))}
        onSessionChange={(session) => setCompiled((previous) => (previous ? { ...previous, session } : previous))}
        onBack={backToHome}
        onOpenRead={compiledCard ? () => onOpenRead(compiledCard) : undefined}
        onAskPassage={onAskPassage}
      />
    );
  }

  /* ------------------------------------------------------ compiling/error */

  if (source && (phase === 'compiling' || phase === 'error')) {
    const isPrompt = 'prompt' in source;
    const title = isPrompt ? source.prompt.title : source.card.title;
    const activeRuntime = isPrompt ? source.prompt.runtime : runtimeChoice;
    return (
      <section className="craft-build-panel">
        <button type="button" className="craft-action quiet craft-build-back" onClick={backToHome}>
          ← All projects
        </button>
        {phase === 'compiling' ? (
          <>
            <div className="craft-build-loading" role="status" aria-live="polite">
              <Loader2 size={18} className="craft-build-spin" aria-hidden />
              <div>
                <b>Compiling “{title}” into a browser-verified build…</b>
                <p>{statusMessage || 'The architect, scaffolder and syntax gate are running.'}</p>
              </div>
            </div>
            {(statusLines.length > 0 || activeRuntime) && (
              <div className="craft-compile-progress">
                <span className="craft-compile-runtime">{runtimeShortLabel(activeRuntime)} · runs in your browser</span>
                <ol>
                  {statusLines.map((line, index) => (
                    <li key={`${index}-${line}`}>{line}</li>
                  ))}
                </ol>
              </div>
            )}
            <div className="craft-skeleton-list" aria-hidden>
              {[0, 1, 2].map((index) => (
                <div className="craft-skeleton-card" key={index}>
                  <div className="sk-line sk-w-40" />
                  <div className="sk-line sk-w-90" />
                  <div className="sk-line sk-w-70" />
                </div>
              ))}
            </div>
          </>
        ) : (
          <Empty
            icon={<WifiOff size={26} />}
            title="The build compiler didn’t come back"
            text={compileError || 'The blueprint could not be compiled right now.'}
            action={(
              <div className="craft-compile-error-actions">
                <Button size="sm" onClick={() => setAttempt((value) => value + 1)}>
                  <RotateCcw size={13} /> Retry
                </Button>
                <Button size="sm" variant="secondary" onClick={backToHome}>Back to projects</Button>
              </div>
            )}
          />
        )}
      </section>
    );
  }

  /* ----------------------------------------------------------------- home */

  if (!card) {
    return (
      <section className="craft-build-home">
        <header className="craft-build-intro">
          <span className="craft-build-mark" aria-hidden><Hammer size={18} /></span>
          <div>
            <h2>Build from anything you read</h2>
            <p>
              Pick a reading or type any topic. The compiler turns it into a progressive project with
              browser-verified tests, an editable focus zone, a 3-card brief and a Socratic co-pilot.
            </p>
          </div>
        </header>

        <div className="craft-compile-box">
          <div className="craft-compile-box-head">
            <b><Sparkles size={14} aria-hidden /> Compile from any topic</b>
            <small>JavaScript/TypeScript, Python or SQL — tests run in your browser, never on the server.</small>
          </div>
          <form
            className="craft-compile-form"
            onSubmit={(event) => { event.preventDefault(); submitPrompt(); }}
          >
            <label className="craft-compile-field">
              <span>Topic or project title</span>
              <input
                type="text"
                value={promptTitle}
                onChange={(event) => setPromptTitle(event.target.value)}
                placeholder="e.g. Build a tiny bounded cache"
                maxLength={200}
                autoComplete="off"
              />
            </label>
            <label className="craft-compile-field">
              <span>Source material or brief (optional)</span>
              <textarea
                value={promptBrief}
                onChange={(event) => setPromptBrief(event.target.value)}
                placeholder="Paste an article URL/text or describe what to build and what it must handle…"
                rows={3}
                maxLength={8000}
              />
            </label>
            <div className="craft-compile-controls">
              <label className="craft-compile-runtime-select">
                <span>Runtime</span>
                <select
                  value={promptRuntime}
                  onChange={(event) => setPromptRuntime(event.target.value as BuildRuntimeId)}
                >
                  {RUNTIMES.map((entry) => (
                    <option key={entry.id} value={entry.id}>{entry.label}</option>
                  ))}
                </select>
              </label>
              <Button size="sm" type="submit">
                {guest ? 'Sign in to compile' : 'Compile build'} <ArrowRight size={13} />
              </Button>
            </div>
            {promptError && <p className="bwe-error" role="alert">{promptError}</p>}
          </form>
        </div>

        {guest && (
          <div className="craft-build-guest">
            <p>Building is hands-on and saved to your account. Reading stays free.</p>
            <Button size="sm" onClick={onSignIn}>Sign in to build</Button>
          </div>
        )}

        {starters.length ? (
          <>
            <h3 className="craft-build-section-title"><Sparkles size={13} aria-hidden /> Start from your edition</h3>
            <div className="craft-build-starters">
              {starters.map((entry) => {
                const score = Math.round(buildableScore(entry) * 100);
                return (
                  <motion.button
                    key={entry.id}
                    type="button"
                    className="craft-starter"
                    onClick={() => choose(entry)}
                    whileTap={{ scale: 0.99 }}
                    transition={SPRING.snappy}
                  >
                    <span className="craft-starter-eyebrow">
                      {kindLabel(entry.kind)} · {entry.sourceName || entry.company || 'Your edition'}
                    </span>
                    <b>{entry.title}</b>
                    {entry.summary && <span className="craft-starter-pitch">{entry.summary}</span>}
                    <span className="craft-starter-foot">
                      <span className="craft-build-meter" aria-hidden><i style={{ width: `${score}%` }} /></span>
                      <span className="craft-starter-tags">{entry.tags.slice(0, 3).join(' · ') || `${score}% buildable`}</span>
                      <span className="craft-starter-go">Build <ArrowRight size={12} aria-hidden /></span>
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </>
        ) : (
          <Empty
            icon={<Hammer size={26} />}
            title="No cards in your edition yet"
            text="Read fills first — or compile straight from the topic box above."
          />
        )}

        {rest.length > 0 && (
          <details className="craft-build-rest">
            <summary>Everything else in your edition ({rest.length})</summary>
            <ul>
              {rest.map((entry) => (
                <li key={entry.id}>
                  <button type="button" className="craft-build-row" onClick={() => choose(entry)}>
                    <span className="craft-build-row-main">
                      <b>{entry.title}</b>
                      <small>{kindLabel(entry.kind)} · {entry.sourceName || entry.company || 'edition'}</small>
                    </span>
                    <ChevronRight size={14} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
    );
  }

  /* --------------------------------------------------- selected card states */

  if (guest) {
    return (
      <section className="craft-build-panel">
        <button type="button" className="craft-action quiet craft-build-back" onClick={backToHome}>
          ← All projects
        </button>
        <Empty
          icon={<Hammer size={26} />}
          title="Sign in to open this build"
          text="The compiler writes the commits for you and keeps your progress. Reading the card stays free."
          action={<Button size="sm" onClick={onSignIn}>Sign in free</Button>}
        />
      </section>
    );
  }

  return (
    <section className="craft-build-panel" aria-busy="true">
      <button type="button" className="craft-action quiet craft-build-back" onClick={backToHome}>
        ← All projects
      </button>
      <div className="craft-build-loading" role="status">
        <Loader2 size={18} className="craft-build-spin" aria-hidden />
        <div>
          <b>Preparing “{card.title}”…</b>
          <p>The build compiler is starting. Choose a runtime if you want a different language.</p>
        </div>
      </div>
      <div className="craft-compile-controls">
        <label className="craft-compile-runtime-select">
          <span>Runtime</span>
          <select
            value={runtimeChoice}
            onChange={(event) => {
              setRuntimeChoice(event.target.value as BuildRuntimeId);
              setAttempt((value) => value + 1);
            }}
          >
            {RUNTIMES.map((entry) => (
              <option key={entry.id} value={entry.id}>{entry.label}</option>
            ))}
          </select>
        </label>
        {statusMessage && <span className={cx('craft-compile-runtime')}>{statusMessage}</span>}
      </div>
    </section>
  );
}
