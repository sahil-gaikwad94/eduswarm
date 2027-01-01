/**
 * Craft Build: instant starter projects, the companion's guided plans, and the
 * phone-native workbench.
 *
 * Home leads with one curated zero-LLM starter per world (READY · INSTANT RUN ·
 * NO SIGN-IN), then the most buildable readings from the edition, then an
 * archive. A starter opens a real IDE: multi-file VFS, CodeMirror 6 focus
 * editor, typed assertion chips, console/table tray and a symbol bar above the
 * soft keyboard. Companion plans keep their step-by-step flow with editable code.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, ChevronRight, GitCompare, Hammer,
  Loader2, Lock, MessageCircle, Play, RotateCcw, Save, Sparkles, WifiOff, XCircle,
} from 'lucide-react';
import { apiPatch, apiPost, MODEL_TIMEOUT_MS } from '../../../lib/api';
import { cx, newIdempotencyKey, safeExternalHref } from '../../../lib/format';
import { SPRING, useMediaQuery } from '../../../motion/primitives';
import { Button, Empty, useToast } from '../../../components/primitives';
import { InlineSandboxBlock } from '../../ask/InlineSandboxBlock';
import { PyodideWorkerAdapter, type AdapterRunResult, type TestResult } from './runtime/ExecutionAdapter';
import { buildableScore, isRenderableCard, kindLabel, type CraftCard } from '../read/model';
import { FocusCodeEditor, type FocusCodeEditorHandle } from './FocusCodeEditor';
import { MobileSymbolBar } from './MobileSymbolBar';
import {
  STARTER_BUILDS, loadStarterProgress, saveStarterProgress, starterCheckNames, starterFileMap,
  starterForWorld, starterLanguageLabel, type StarterBuild,
} from './starterBuilds';
import { diffLines, diffStats } from './diff';
import { deriveGuidedBuildEvidence, type GuidedStepRun } from './guidedBuildEvidence';
import { tzOffsetMinutes } from '../../profile/types';

export type BuildPlanStep = {
  title: string;
  why: string;
  task: string;
  code: string;
  language: string;
  checkpoint: string;
};

export type BuildPlanView = {
  id: string;
  sessionId: string;
  currentStep: number;
  status: string;
  title: string;
  pitch: string;
  minutes: number;
  steps: BuildPlanStep[];
  stretch: string[];
  source: { itemId: string; kind: string; title: string; url?: string };
  generatedBy: string;
  savedAt: string;
};

export type StarterAskContext = {
  id: string;
  title: string;
  file: string;
  code: string;
  error?: string;
  output?: string;
};

export type BuildStudioProps = {
  /** Every non-job card in the current edition. */
  cards: CraftCard[];
  /** The card whose plan is open (null = the Build home). */
  card: CraftCard | null;
  goal: string;
  guest: boolean;
  /** Signed-in user id for local starter saves; absent for guests. */
  ownerKey?: string;
  onSelect: (card: CraftCard) => void;
  onClear: () => void;
  onOpenRead: (card: CraftCard) => void;
  onAskStep: (card: CraftCard, step: BuildPlanStep, index: number) => void;
  onAskStarter: (context: StarterAskContext) => void;
  onSignIn: () => void;
};

const STARTERS = 4;
type TrayTab = 'checks' | 'console' | 'table';

/** Honest rough estimate for a companion plan card, never a promise. */
function buildMinutes(card: CraftCard): number {
  return Math.max(6, Math.min(25, Math.round(6 + buildableScore(card) * 12)));
}

function inferCardLanguage(card: CraftCard): 'JS' | 'PY' | 'SQL' {
  const text = `${card.title} ${card.tags.join(' ')} ${card.content.slice(0, 400)}`.toLowerCase();
  if (/\bsql\b|sqlite|database|query plan/.test(text)) return 'SQL';
  if (/\bpython\b|\bpy\b|pandas|numpy/.test(text)) return 'PY';
  return 'JS';
}

function formatDuration(ms: number): string {
  return `${Math.max(0, Math.round(ms))}ms`;
}

const WORLD_LABELS: Record<string, string> = { 'gate-cs': 'GATE CSE', 'web-dev': 'WEB DEV', 'ai-ml': 'AI / ML' };
function worldLabel(world: string): string {
  return WORLD_LABELS[world] || String(world || '').replace(/-/g, ' ').toUpperCase();
}

/** Two warm notes, only on a fully verified run and never when muted. */
function playVerifiedChime(): void {
  try {
    if (localStorage.getItem('eduswarm.quiet') === '1') return;
    const Ctor = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctor) return;
    const context = new Ctor() as AudioContext;
    void context.resume?.();
    [523.25, 659.25].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const at = context.currentTime + index * 0.09;
      oscillator.type = 'triangle';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.05, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.38);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.4);
    });
    window.setTimeout(() => { void context.close(); }, 900);
  } catch { /* audio is optional */ }
}

export function BuildStudio({
  cards, card, goal, guest, ownerKey, onSelect, onClear, onOpenRead, onAskStep, onAskStarter, onSignIn,
}: BuildStudioProps) {
  const [plan, setPlan] = useState<BuildPlanView | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeStep, setActiveStep] = useState(0);
  const [finished, setFinished] = useState(false);
  /** Per-step edited source + run verdicts: the only finish evidence there is. */
  const [stepSources, setStepSources] = useState<Record<number, string>>({});
  const [stepRuns, setStepRuns] = useState<Record<number, GuidedStepRun>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [starter, setStarter] = useState<StarterBuild | null>(null);
  const wentBackRef = useRef(false);

  const ranked = useMemo(
    () => cards
      .filter((entry) => isRenderableCard(entry))
      .map((entry) => ({ card: entry, score: buildableScore(entry) }))
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.card),
    [cards],
  );
  const starters = ranked.slice(0, STARTERS);
  const rest = ranked.slice(STARTERS);
  const instant = starterForWorld(goal);
  const otherInstant = STARTER_BUILDS.filter((entry) => entry.id !== instant.id);

  useEffect(() => {
    if (!card || guest) { setPlan(null); setError(''); setLoading(false); return undefined; }
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setFinished(false);
    setStepSources({});
    setStepRuns({});
    setSaveError('');
    setPlan(null);
    wentBackRef.current = false;
    apiPost('/api/craft/build/plan', { itemId: card.id, goal }, {
      headers: { 'Idempotency-Key': newIdempotencyKey('craft-build') },
      timeoutMs: MODEL_TIMEOUT_MS,
      signal: controller.signal,
    })
      .then((data) => {
        if (controller.signal.aborted) return;
        setPlan(data?.plan || null);
        setActiveStep(Math.max(0, Number(data?.plan?.currentStep) || 0));
        if (!data?.plan) setError('Your companion returned an empty build plan.');
      })
      .catch((caught: any) => {
        if (controller.signal.aborted) return;
        setError(String(caught?.message || 'The build plan could not be prepared.'));
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
    // The item identity drives the plan; the card object changes on every save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card?.id, guest, goal, reloadTick]);

  // Python only: warm the WASM worker while the reader studies the plan.
  // Read, JS and SQL sessions never pay this bandwidth.
  useEffect(() => {
    if (!plan) return;
    if (plan.steps.some((entry) => String(entry.language || '').toLowerCase() === 'python')) {
      PyodideWorkerAdapter.getInstance().warmIdle();
    }
  }, [plan]);

  const moveTo = (next: number) => {
    if (!plan) return;
    const clamped = Math.max(0, Math.min(plan.steps.length - 1, next));
    if (clamped < activeStep) wentBackRef.current = true;
    setActiveStep(clamped);
    setFinished(false);
    if (!plan.sessionId) return;
    setSaving(true);
    apiPatch(`/api/craft/build/sessions/${encodeURIComponent(plan.sessionId)}`, { currentStep: clamped })
      .then(() => setSaveError(''))
      .catch(() => setSaveError('Progress will be saved with the next step.'))
      .finally(() => setSaving(false));
  };

  /**
   * Finish is the commit. checksPassed/diffNonEmpty are DERIVED from actual
   * per-step runs on the exact code currently shown (see
   * guidedBuildEvidence) — the old handler hardcoded both true, minting
   * economy credit for unverified work. tzOffsetMinutes keeps the server's
   * IST day/night classification honest.
   */
  const finishBuild = () => {
    if (!plan) return;
    const last = Math.max(0, plan.steps.length - 1);
    setActiveStep(last);
    setFinished(true);
    window.scrollTo({ top: 0, behavior: 'smooth' as ScrollBehavior });
    if (!plan.sessionId) return;
    const evidence = deriveGuidedBuildEvidence(plan.steps, stepSources, stepRuns);
    setSaving(true);
    apiPatch(`/api/craft/build/sessions/${encodeURIComponent(plan.sessionId)}`, {
      currentStep: last,
      commit: true,
      viewportWidth: typeof window !== 'undefined' ? window.innerWidth : 0,
      cleanFirstPush: !wentBackRef.current,
      checksPassed: evidence.checksPassed,
      diffNonEmpty: evidence.diffNonEmpty,
      tzOffsetMinutes: tzOffsetMinutes(),
    })
      .then(() => setSaveError(''))
      .catch(() => setSaveError('Your commit will be saved with the next step.'))
      .finally(() => setSaving(false));
  };

  const choose = (target: CraftCard) => {
    if (guest) { onSignIn(); return; }
    setStarter(null);
    onSelect(target);
  };

  const openStarter = (next: StarterBuild) => {
    setStarter(next);
    onClear();
    window.scrollTo({ top: 0, behavior: 'smooth' as ScrollBehavior });
  };

  /* ------------------------------------------------------------------ home */

  if (!card && !starter) {
    return (
      <section className="craft-build-home">
        <header className="craft-build-intro">
          <span className="craft-build-mark" aria-hidden><Hammer size={18} /></span>
          <div>
            <h2>Build from what you read <span className="craft-world-badge">{worldLabel(instant.world)}</span></h2>
            <p>
              Start with an instant starter in {worldLabel(instant.world)}, or turn a reading
              into a short project with runnable code, executable checks and a checkpoint you verify yourself.
            </p>
          </div>
        </header>

        <article className="craft-instant" aria-label="Instant starter">
          <div className="craft-instant-top">
            <span className="craft-instant-badge"><Sparkles size={11} aria-hidden /> READY · INSTANT RUN · NO SIGN-IN</span>
            <span className="craft-lang-pill" data-lang={instant.language}>{starterLanguageLabel(instant.language)}</span>
          </div>
          <h3>{instant.title}</h3>
          <p>{instant.pitch}</p>
          <div className="craft-instant-foot">
            <span>{instant.minutes} min</span>
            <span>{instant.files.length} files</span>
            <span>{starterCheckNames(instant).length} checks</span>
            <button type="button" className="craft-action gold" onClick={() => openStarter(instant)}>
              Open starter <ArrowRight size={12} aria-hidden />
            </button>
          </div>
        </article>

        {starters.length ? (
          <>
            <h3 className="craft-build-section-title"><Sparkles size={13} aria-hidden /> From your edition</h3>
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
                      <span className="craft-lang-pill" data-lang={inferCardLanguage(entry).toLowerCase()}>{inferCardLanguage(entry)}</span>
                    </span>
                    <b>{entry.title}</b>
                    {entry.summary && <span className="craft-starter-pitch">{entry.summary}</span>}
                    <span className="craft-starter-foot">
                      <span className="craft-build-meter" aria-hidden><i style={{ width: `${score}%` }} /></span>
                      <span className="craft-starter-minutes">~{buildMinutes(entry)}m</span>
                      <span className="craft-starter-tags">{entry.tags.slice(0, 3).join(' · ') || `${score}% buildable`}</span>
                      <span className="craft-starter-go">Start <ArrowRight size={12} aria-hidden /></span>
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </>
        ) : (
          <Empty
            icon={<Hammer size={26} />}
            title="Nothing to build from yet"
            text="Read fills first. The instant starter above still runs with zero sign-in."
          />
        )}

        {(rest.length > 0 || otherInstant.length > 0) && (
          <details className="craft-build-rest">
            <summary>Everything else ({rest.length + otherInstant.length})</summary>
            <ul>
              {otherInstant.map((entry) => (
                <li key={entry.id}>
                  <button type="button" className="craft-build-row" onClick={() => openStarter(entry)}>
                    <span className="craft-build-row-main">
                      <b>{entry.title}</b>
                      <small>Instant starter · {worldLabel(entry.world)} · {starterLanguageLabel(entry.language)}</small>
                    </span>
                    <ChevronRight size={14} aria-hidden />
                  </button>
                </li>
              ))}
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

  if (starter) {
    return (
      <StarterWorkbench
        key={starter.id}
        starter={starter}
        guest={guest}
        ownerKey={ownerKey}
        onBack={() => setStarter(null)}
        onSignIn={onSignIn}
        onAsk={onAskStarter}
        onNext={(next) => setStarter(next)}
      />
    );
  }

  /* ------------------------------------------------------------------ plan */

  if (!card) return null;

  const back = (
    <button type="button" className="craft-action quiet craft-build-back" onClick={onClear}>
      <ArrowLeft size={13} aria-hidden /> All projects
    </button>
  );

  if (guest) {
    return (
      <section className="craft-build-panel">
        {back}
        <Empty
          icon={<Hammer size={26} />}
          title="Sign in to open this build"
          text="Your companion writes the steps for you and keeps your progress. The instant starter on the Build home stays free."
          action={<Button size="sm" onClick={onSignIn}>Sign in free</Button>}
        />
      </section>
    );
  }

  if (loading) {
    return (
      <section className="craft-build-panel" aria-busy="true">
        {back}
        <div className="craft-build-loading" role="status">
          <Loader2 size={18} className="craft-build-spin" aria-hidden />
          <div>
            <b>Your companion is shaping your build…</b>
            <p>Reading the card, choosing a small project and writing runnable steps. This can take a moment.</p>
          </div>
        </div>
        <div className="craft-skeleton-list" aria-hidden>
          {[0, 1, 2].map((index) => (
            <div className="craft-skeleton-card" key={index}>
              <div className="sk-line sk-w-40" />
              <div className="sk-line sk-w-90" />
              <div className="sk-line sk-w-70" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (error || !plan) {
    return (
      <section className="craft-build-panel">
        {back}
        <Empty
          icon={<WifiOff size={26} />}
          title="The build plan didn’t come back"
          text={error || 'Your companion could not prepare this project right now.'}
          action={<Button size="sm" onClick={() => setReloadTick((value) => value + 1)}><RotateCcw size={13} /> Retry</Button>}
        />
      </section>
    );
  }

  const total = plan.steps.length;
  const step = plan.steps[Math.min(activeStep, total - 1)];
  const sourceUrl = safeExternalHref(plan.source.url);
  const isLast = activeStep >= total - 1;
  const progress = (activeStep + 1) / total;

  const finishEvidence = deriveGuidedBuildEvidence(plan.steps, stepSources, stepRuns);

  if (finished) {
    return (
      <section className="craft-build-panel">
        {back}
        <motion.div className="craft-build-done" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={SPRING.soft}>
          <span className="craft-build-done-mark" aria-hidden><CheckCircle2 size={26} /></span>
          {finishEvidence.checksPassed ? (
            <>
              <h2>Blueprint complete</h2>
              <p>You worked through all {total} steps of “{plan.title}” and every runnable step passed on the code you ran. Repetition is where it sticks: rebuild it once from memory.</p>
            </>
          ) : (
            <>
              <h2>Walked through — not verified yet</h2>
              <p>
                You read all {total} steps of “{plan.title}”, but only {finishEvidence.verifiedCount} of {finishEvidence.runnableCount} runnable
                steps have a passing run on their current code
                {finishEvidence.pendingSteps.length ? ` (steps ${finishEvidence.pendingSteps.map((index) => index + 1).join(', ')})` : ''}.
                Nothing was marked verified — run each step’s code to check it.
              </p>
            </>
          )}
          {plan.stretch.length > 0 && (
            <div className="craft-build-stretch">
              <h3>Take it further</h3>
              <ul>{plan.stretch.map((entry, index) => <li key={index}>{entry}</li>)}</ul>
            </div>
          )}
          <div className="craft-build-actions">
            <Button variant="secondary" size="sm" onClick={() => { setFinished(false); moveTo(0); }}>Run it again</Button>
            <Button size="sm" onClick={() => onAskStep(card, step, total - 1)}><MessageCircle size={13} /> Ask your companion to review</Button>
          </div>
        </motion.div>
      </section>
    );
  }

  return (
    <section className="craft-build-panel">
      {back}

      <header className="craft-build-plan-head">
        <span className="craft-build-badge">{plan.generatedBy === 'runtime' ? 'Companion-built project' : 'Offline outline'}</span>
        <h2>{plan.title}</h2>
        {plan.pitch && <p>{plan.pitch}</p>}
        <div className="craft-build-plan-meta">
          <span>{total} steps · ~{plan.minutes} min</span>
          <span>from “{plan.source.title}”</span>
          {sourceUrl && <a href={sourceUrl} target="_blank" rel="noopener noreferrer">Source</a>}
          {saving && <span className="craft-build-saving">Saving…</span>}
          {saveError && <span className="craft-build-save-error">{saveError}</span>}
        </div>
      </header>

      {plan.generatedBy !== 'runtime' && (
        <p className="craft-build-offline-note">
          Your companion is offline, so this outline is built from the article itself. Steps still run real code.
        </p>
      )}

      <nav className="craft-build-progress" aria-label="Build steps">
        <div className="craft-build-progress-track" aria-hidden><i style={{ width: `${progress * 100}%` }} /></div>
        <ol>
          {plan.steps.map((entry, index) => (
            <li key={index}>
              <button
                type="button"
                className={cx('craft-build-dot', index === activeStep && 'active', index < activeStep && 'done')}
                aria-current={index === activeStep ? 'step' : undefined}
                aria-label={`Step ${index + 1}: ${entry.title}`}
                onClick={() => moveTo(index)}
              >
                {index < activeStep ? <CheckCircle2 size={12} aria-hidden /> : index + 1}
              </button>
            </li>
          ))}
        </ol>
        <span className="craft-build-step-count">Step {activeStep + 1} of {total}</span>
      </nav>

      <motion.article
        key={activeStep}
        className="craft-step"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={SPRING.soft}
      >
        <header className="craft-step-head">
          <span className="craft-step-index" aria-hidden>{String(activeStep + 1).padStart(2, '0')}</span>
          <h3>{step.title}</h3>
        </header>
        {step.why && <p className="craft-step-why">{step.why}</p>}
        <div className="craft-step-task">
          <b>Your task</b>
          <p>{step.task}</p>
        </div>
        {step.code && (
          <InlineSandboxBlock
            editable
            language={step.language}
            code={stepSources[activeStep] ?? step.code}
            title={`Step ${activeStep + 1} · ${step.language}`}
            onSourceChange={(next) => setStepSources((prev) => ({ ...prev, [activeStep]: next }))}
            onRunResult={(result) => setStepRuns((prev) => ({
              ...prev,
              [activeStep]: { passed: result.passed, source: result.code, language: result.language },
            }))}
          />
        )}
        {step.checkpoint && (
          <p className="craft-step-checkpoint"><CheckCircle2 size={14} aria-hidden /> <span><b>Checkpoint:</b> {step.checkpoint}</span></p>
        )}
        <div className="craft-step-ask">
          <button type="button" className="craft-action quiet" onClick={() => onAskStep(card, step, activeStep)}>
            <MessageCircle size={13} aria-hidden /> Ask your companion about this step
          </button>
        </div>
      </motion.article>

      {isLast && finishEvidence.runnableCount > 0 && (
        <p className="craft-step-checkpoint" role="status">
          <CheckCircle2 size={14} aria-hidden />{' '}
          <span>
            Verification so far: {finishEvidence.verifiedCount}/{finishEvidence.runnableCount} runnable steps passed on their current code
            {finishEvidence.pendingSteps.length ? ` — still to run: steps ${finishEvidence.pendingSteps.map((index) => index + 1).join(', ')}` : ''}.
          </span>
        </p>
      )}

      <footer className="craft-build-nav">
        <Button variant="secondary" size="sm" onClick={() => moveTo(activeStep - 1)} disabled={activeStep === 0}>
          <ArrowLeft size={13} /> Previous
        </Button>
        <Button
          size="sm"
          onClick={() => {
            if (isLast) {
              finishBuild();
            } else {
              moveTo(activeStep + 1);
            }
          }}
        >
          {isLast ? 'Finish' : 'Next step'} <ArrowRight size={13} />
        </Button>
      </footer>

      <div className="craft-build-readnote">
        <button type="button" className="craft-action quiet" onClick={() => onOpenRead(card)}>Open the original reading</button>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------- workbench */

type StarterWorkbenchProps = {
  starter: StarterBuild;
  guest: boolean;
  ownerKey?: string;
  onBack: () => void;
  onSignIn: () => void;
  onAsk: (context: StarterAskContext) => void;
  onNext: (starter: StarterBuild) => void;
};

function StarterWorkbench({ starter, guest, ownerKey, onBack, onSignIn, onAsk, onNext }: StarterWorkbenchProps) {
  const desktop = useMediaQuery('(min-width: 768px)');
  const { toast } = useToast();
  const editorRef = useRef<FocusCodeEditorHandle>(null);
  const [files, setFiles] = useState<Record<string, string>>(() => {
    const saved = ownerKey && ownerKey !== 'guest' ? loadStarterProgress(starter.id, ownerKey) : null;
    return starterFileMap(starter, saved || {});
  });
  const [activeFile, setActiveFile] = useState(starter.entryFile);
  const [results, setResults] = useState<TestResult[]>([]);
  const [runResult, setRunResult] = useState<AdapterRunResult | null>(null);
  const [running, setRunning] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false);
  const [trayTab, setTrayTab] = useState<TrayTab>('checks');
  const [diffOpen, setDiffOpen] = useState(false);
  const [editorFocused, setEditorFocused] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [verified, setVerified] = useState(false);
  const [runSnapshot, setRunSnapshot] = useState<Record<string, string> | null>(null);
  const aliveRef = useRef(true);

  useEffect(() => () => { aliveRef.current = false; }, []);

  const checkNames = useMemo(() => starterCheckNames(starter), [starter]);

  const onTrayKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const order: TrayTab[] = starter.language === 'sql' ? ['checks', 'console', 'table'] : ['checks', 'console'];
    const current = order.indexOf(trayTab);
    let next: TrayTab | null = null;
    if (event.key === 'ArrowRight') next = order[(current + 1) % order.length];
    else if (event.key === 'ArrowLeft') next = order[(current - 1 + order.length) % order.length];
    else if (event.key === 'Home') next = order[0];
    else if (event.key === 'End') next = order[order.length - 1];
    if (!next) return;
    event.preventDefault();
    setTrayTab(next);
    setTrayOpen(true);
    requestAnimationFrame(() => document.getElementById(`craft-tray-tab-${next}`)?.focus());
  };

  // sql.js is ~1 MB of WASM: load it while the reader scans the task, not on
  // their first Run. JS starters need no warm-up; Python warms via warmIdle().
  useEffect(() => {
    if (starter.language !== 'sql') return;
    void PyodideWorkerAdapter.getInstance().warmSql().catch(() => undefined);
  }, [starter.language]);
  const activeMeta = starter.files.find((file) => file.path === activeFile);
  const editable = !activeMeta?.locked;
  const passed = results.filter((result) => result.passed).length;
  const allPassed = results.length > 0 && results.every((result) => result.passed);
  // A pass is only trustworthy for the exact files that produced it.
  const dirty = runSnapshot !== null && starter.files.some((file) => files[file.path] !== runSnapshot[file.path]);
  const allPassedClean = allPassed && !dirty;
  const diff = useMemo(
    () => (diffOpen ? diffLines(activeMeta?.content || '', files[activeFile] || '') : []),
    [diffOpen, activeMeta, files, activeFile],
  );
  const stats = useMemo(() => diffStats(diff), [diff]);

  const updateFile = (path: string, content: string) => setFiles((previous) => ({ ...previous, [path]: content }));

  const selectFile = (path: string) => {
    setActiveFile(path);
    setDiffOpen(false);
  };

  const resetProject = () => {
    const before = files;
    const original = starterFileMap(starter);
    setFiles(original);
    editorRef.current?.resetTo(original[activeFile] || '');
    toast({
      text: 'Starter restored.',
      action: {
        label: 'Undo',
        onClick: () => {
          setFiles(before);
          editorRef.current?.resetTo(before[activeFile] || '');
        },
      },
    });
  };

  const resetActive = () => {
    if (!activeMeta || activeMeta.locked) return;
    const original = activeMeta.content;
    const before = files[activeFile] ?? '';
    updateFile(activeFile, original);
    editorRef.current?.resetTo(original);
    toast({
      text: `${activeFile} reset to the starter.`,
      action: {
        label: 'Undo',
        onClick: () => {
          updateFile(activeFile, before);
          editorRef.current?.resetTo(before);
        },
      },
    });
  };

  const run = async () => {
    if (running) return;
    setRunning(true);
    setRunSnapshot({ ...files });
    const adapter = PyodideWorkerAdapter.getInstance();
    try {
      const entry = files[starter.entryFile] || '';
      const execution = await adapter.runCode(entry, starter.language, undefined, files, true);
      if (!aliveRef.current) return;
      setRunResult(execution);
      const tests = await adapter.runTests(starter.testCode, {
        code: entry,
        language: starter.language,
        files,
        replaceFiles: true,
      });
      if (!aliveRef.current) return;
      setResults(tests);
      setTrayOpen(true);
      setTrayTab(tests.length ? 'checks' : starter.language === 'sql' ? 'table' : 'console');
      if (tests.length && tests.every((test) => test.passed)) {
        if (!verified) playVerifiedChime();
        setVerified(true);
      }
    } catch (error: any) {
      if (!aliveRef.current) return;
      setResults([{ id: 'execution', name: 'execution', passed: false, error: String(error?.message || error), durationMs: 0 }]);
      setTrayOpen(true);
      setTrayTab('checks');
    } finally {
      if (aliveRef.current) setRunning(false);
    }
  };

  const save = () => {
    if (guest || !ownerKey || ownerKey === 'guest') { onSignIn(); return; }
    const ok = saveStarterProgress(starter.id, ownerKey, files);
    toast({
      text: ok ? 'Progress saved on this device.' : 'Progress could not be saved in this browser.',
      tone: ok ? 'success' : 'error',
    });
  };

  const ask = () => {
    if (guest) { onSignIn(); return; }
    const failed = results.find((result) => !result.passed);
    onAsk({
      id: starter.id,
      title: starter.title,
      file: activeFile,
      code: files[activeFile] || '',
      error: failed?.error,
      output: runResult?.output || runResult?.error,
    });
  };

  const nextStarter = () => {
    const index = STARTER_BUILDS.findIndex((entry) => entry.id === starter.id);
    onNext(STARTER_BUILDS[(index + 1) % STARTER_BUILDS.length]);
  };

  const rail = (
    <>
      <div className="craft-wb-rail-head">
        <span className="craft-step-index" aria-hidden>01</span>
        <div>
          <h2>{starter.title}</h2>
          <p className="craft-wb-rail-meta">{starterLanguageLabel(starter.language)} · {starter.minutes} min · {starter.files.length} files</p>
        </div>
      </div>
      <p className="craft-step-why">{starter.why}</p>
      <div className="craft-step-task">
        <b>Your task</b>
        <p>{starter.task}</p>
      </div>
      <div className="craft-wb-checks" aria-label="Assertions">
        {checkNames.map((name, index) => {
          const result = results[index];
          return (
            <span key={`${name}-${index}`} className={cx('craft-check-chip', result?.passed ? 'pass' : result ? 'fail' : 'pending')}>
              {result?.passed ? <CheckCircle2 size={12} aria-hidden /> : result ? <XCircle size={12} aria-hidden /> : <span className="craft-check-dot" aria-hidden />}
              {name}
            </span>
          );
        })}
        {results.slice(checkNames.length).map((result) => (
          <span key={result.id} className={cx('craft-check-chip', result.passed ? 'pass' : 'fail')}>
            {result.passed ? <CheckCircle2 size={12} aria-hidden /> : <XCircle size={12} aria-hidden />}
            {result.name}
          </span>
        ))}
      </div>
      <details className="craft-wb-hints">
        <summary>Hints ({starter.hints.length})</summary>
        <ul>{starter.hints.map((hint, index) => <li key={index}>{hint}</li>)}</ul>
      </details>
      <button type="button" className="craft-action quiet craft-wb-ask" onClick={ask}>
        <MessageCircle size={13} aria-hidden /> Ask your companion about this file
      </button>
    </>
  );

  const trayBody = (
    <>
      {trayTab === 'checks' && (
        <div className="craft-checks">
          {running && <p className="craft-tray-note"><Loader2 size={12} className="craft-build-spin" aria-hidden /> Running assertions…</p>}
          {!running && !results.length && <p className="craft-tray-note">Run &amp; Verify to execute the assertions.</p>}
          <ul className="craft-check-list">
            {results.map((result) => (
              <li key={result.id} className={cx('craft-check', result.passed ? 'pass' : 'fail')}>
                {result.passed ? <CheckCircle2 size={14} aria-hidden /> : <XCircle size={14} aria-hidden />}
                <span>{result.name}</span>
                {result.error && <small>{result.error}</small>}
                <i>{formatDuration(result.durationMs)}</i>
              </li>
            ))}
          </ul>
        </div>
      )}
      {trayTab === 'console' && (
        <pre className="craft-console">{
          runResult
            ? (runResult.output || runResult.error || (runResult.table ? `${runResult.table.rowCount} row(s) returned. Open the Table tab.` : 'No console output.'))
            : 'Run to see console output.'
        }</pre>
      )}
      {trayTab === 'table' && (
        runResult?.table && runResult.table.columns.length ? (
          <div className="rich-table-wrap craft-table-wrap">
            <table>
              <thead><tr>{runResult.table.columns.map((column, index) => <th key={index}>{column}</th>)}</tr></thead>
              <tbody>
                {runResult.table.rows.map((row, rowIndex) => (
                  <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell === null ? 'NULL' : String(cell)}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="craft-tray-note">No SQL result yet. Run a query.</p>
      )}
    </>
  );

  return (
    <section className="craft-workbench" aria-label={`Build workbench: ${starter.title}`}>
      <header className="craft-wb-top">
        <button type="button" className="craft-wb-back" onClick={onBack} aria-label="All projects">
          <ArrowLeft size={14} aria-hidden /> <span>All projects</span>
        </button>
        <div className="craft-wb-heading">
          <b>{starter.title}</b>
          <span>{starterLanguageLabel(starter.language)} · {starter.minutes} min</span>
        </div>
        <div className="craft-wb-counter" aria-live="polite" aria-label={`${passed} of ${Math.max(results.length, checkNames.length)} checks verified`}>
          <span>{passed}/{Math.max(results.length, checkNames.length)} verified</span>
          <div className="craft-wb-pips" aria-hidden>
            {checkNames.map((name, index) => (
              <i key={`${name}-${index}`} className={cx(results[index]?.passed ? 'pass' : results[index] ? 'fail' : '')} />
            ))}
          </div>
        </div>
        <button type="button" className="craft-wb-reset" onClick={resetProject} title="Reset the starter" aria-label="Reset the starter">
          <RotateCcw size={13} aria-hidden />
        </button>
        <button type="button" className="craft-wb-run" onClick={() => void run()} disabled={running} aria-label={running ? 'Running checks' : 'Run and verify'}>
          {running ? <Loader2 size={14} className="craft-build-spin" aria-hidden /> : <Play size={13} aria-hidden />}
          <span>{running ? 'Running…' : 'Run & Verify'}</span>
        </button>
      </header>

      {!desktop && (
        <div className={cx('craft-wb-task-strip', taskOpen && 'is-open')}>
          <button type="button" className="craft-wb-task-toggle" aria-expanded={taskOpen} onClick={() => setTaskOpen((value) => !value)}>
            <span className="craft-wb-task-label">Your task</span>
            <span className="craft-wb-task-preview">{starter.task}</span>
            <ChevronDown size={14} aria-hidden />
          </button>
          {taskOpen && <div className="craft-wb-task-body">{rail}</div>}
        </div>
      )}

      <div className="craft-wb-grid">
        {desktop && <aside className="craft-wb-rail">{rail}</aside>}

        <div className="craft-wb-canvas">
          <div className="craft-wb-files">
            <div className="craft-file-pills" role="group" aria-label="Project files">
              {starter.files.map((file) => (
                <button
                  key={file.path}
                  type="button"
                  aria-pressed={file.path === activeFile}
                  aria-label={`${file.path}${file.locked ? ' (locked)' : ''}`}
                  className={cx('craft-file-pill', file.path === activeFile && 'active')}
                  onClick={() => selectFile(file.path)}
                >
                  {file.locked && <Lock size={10} aria-hidden />}
                  {file.path}
                </button>
              ))}
            </div>
            <div className="craft-wb-tools">
              <button type="button" className="craft-tool" onClick={resetActive} disabled={!editable} title="Reset this file" aria-label="Reset this file">
                <RotateCcw size={13} aria-hidden />
              </button>
              <button type="button" className={cx('craft-tool', diffOpen && 'is-saved')} aria-pressed={diffOpen} onClick={() => setDiffOpen((value) => !value)} title="Diff against the starter" aria-label="Diff against the starter">
                <GitCompare size={13} aria-hidden />
              </button>
            </div>
          </div>

          {diffOpen && (
            <div className="craft-wb-diff" aria-label={`Diff for ${activeFile}`}>
              <div className="craft-wb-diff-head">
                <span>{stats.added} added · {stats.removed} removed</span>
                <button type="button" className="craft-tool" onClick={() => setDiffOpen(false)} aria-label="Close diff"><XCircle size={13} /></button>
              </div>
              {stats.added + stats.removed === 0 ? (
                <p className="craft-tray-note">No edits yet — the file matches the starter.</p>
              ) : (
                <pre className="craft-diff">
                  {diff.map((line, index) => (
                    line.kind === 'same' ? null : (
                      <span key={index} className={`is-${line.kind}`}>{line.kind === 'add' ? '+' : '-'}{line.text}{'\n'}</span>
                    )
                  ))}
                </pre>
              )}
            </div>
          )}

          <div className="craft-wb-editor">
            <FocusCodeEditor
              ref={editorRef}
              fileKey={activeFile}
              value={files[activeFile] || ''}
              onChange={(value) => updateFile(activeFile, value)}
              readOnly={!editable}
              editableLines={editable ? [[1, 1_000_000]] : []}
              onRun={() => void run()}
              onFocusChange={setEditorFocused}
              ariaLabel={`${activeFile} in ${starter.title}`}
            />
          </div>

          <div className={cx('craft-wb-tray', trayOpen && 'is-open')}>
            <div className="craft-wb-tray-tabs" role="tablist" aria-label="Run output">
              <button type="button" role="tab" id="craft-tray-tab-checks" aria-controls="craft-tray-panel" aria-selected={trayTab === 'checks'} tabIndex={trayTab === 'checks' ? 0 : -1} className={cx(trayTab === 'checks' && 'active')} onClick={() => { setTrayTab('checks'); setTrayOpen(true); }} onKeyDown={onTrayKeyDown}>
                Checks {results.length ? <i>{passed}/{results.length}</i> : null}
              </button>
              <button type="button" role="tab" id="craft-tray-tab-console" aria-controls="craft-tray-panel" aria-selected={trayTab === 'console'} tabIndex={trayTab === 'console' ? 0 : -1} className={cx(trayTab === 'console' && 'active')} onClick={() => { setTrayTab('console'); setTrayOpen(true); }} onKeyDown={onTrayKeyDown}>
                Console
              </button>
              <button type="button" role="tab" id="craft-tray-tab-table" aria-controls="craft-tray-panel" aria-selected={trayTab === 'table'} tabIndex={trayTab === 'table' ? 0 : -1} className={cx(trayTab === 'table' && 'active')} onClick={() => { setTrayTab('table'); setTrayOpen(true); }} onKeyDown={onTrayKeyDown} disabled={starter.language !== 'sql'}>
                Table
              </button>
              <span className="craft-wb-tray-spacer" />
              <button type="button" className="craft-tool" aria-label={trayOpen ? 'Collapse output' : 'Expand output'} onClick={() => setTrayOpen((value) => !value)}>
                <ChevronDown size={13} className={cx('craft-wb-tray-chevron', trayOpen && 'is-open')} aria-hidden />
              </button>
            </div>
            <div className="craft-wb-tray-body" id="craft-tray-panel" role="tabpanel" aria-labelledby={`craft-tray-tab-${trayTab}`} aria-hidden={!trayOpen}>{trayOpen ? trayBody : null}</div>
          </div>

          <div className="craft-wb-foot">
            <button type="button" className="craft-action quiet" onClick={save}>
              <Save size={13} aria-hidden /> Save progress
            </button>
            <span className="craft-wb-foot-note">{guest ? 'Sign in to keep progress' : 'Saved locally for this account'}</span>
            {allPassedClean && (
              <button type="button" className="craft-action gold craft-wb-next" onClick={nextStarter}>
                Verified · Next starter <ArrowRight size={12} aria-hidden />
              </button>
            )}
          </div>
        </div>
      </div>

      <MobileSymbolBar
        language={starter.language}
        visible={!desktop && editorFocused && !diffOpen}
        running={running}
        onInsert={(token) => editorRef.current?.insert(token)}
        onUndo={() => editorRef.current?.undo()}
        onRedo={() => editorRef.current?.redo()}
        onRun={() => void run()}
      />
    </section>
  );
}
