/**
 * Craft Build: agent-guided, step-by-step projects from any Read item.
 *
 * Home lists 3-4 starter blueprints (ranked, never "everything is a build")
 * plus the rest of the edition. Picking one asks the Dean for a 3-5 step plan
 * with runnable code, a checkpoint per step and a resumable session. Steps are
 * real work, not pre-written commit prose: run the code, change it, verify the
 * checkpoint, ask the Dean for help at any step.
 */
import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft, ArrowRight, CheckCircle2, ChevronRight, Hammer, Loader2, MessageCircle, RotateCcw, Sparkles, WifiOff,
} from 'lucide-react';
import { apiPatch, apiPost, MODEL_TIMEOUT_MS } from '../../../lib/api';
import { cx, newIdempotencyKey, safeExternalHref } from '../../../lib/format';
import { SPRING } from '../../../motion/primitives';
import { Button, Empty } from '../../../components/primitives';
import { InlineSandboxBlock } from '../../ask/InlineSandboxBlock';
import { buildableScore, kindLabel, type CraftCard } from '../read/model';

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

export type BuildStudioProps = {
  /** Every non-job card in the current edition. */
  cards: CraftCard[];
  /** The card whose plan is open (null = the Build home). */
  card: CraftCard | null;
  goal: string;
  guest: boolean;
  onSelect: (card: CraftCard) => void;
  onClear: () => void;
  onOpenRead: (card: CraftCard) => void;
  onAskStep: (card: CraftCard, step: BuildPlanStep, index: number) => void;
  onSignIn: () => void;
};

const STARTERS = 4;

export function BuildStudio({ cards, card, goal, guest, onSelect, onClear, onOpenRead, onAskStep, onSignIn }: BuildStudioProps) {
  const [plan, setPlan] = useState<BuildPlanView | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeStep, setActiveStep] = useState(0);
  const [finished, setFinished] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const ranked = useMemo(
    () => cards
      .map((entry) => ({ card: entry, score: buildableScore(entry) }))
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.card),
    [cards],
  );
  const starters = ranked.slice(0, STARTERS);
  const rest = ranked.slice(STARTERS);

  useEffect(() => {
    if (!card || guest) { setPlan(null); setError(''); setLoading(false); return undefined; }
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setFinished(false);
    setSaveError('');
    setPlan(null);
    apiPost('/api/craft/build/plan', { itemId: card.id, goal }, {
      headers: { 'Idempotency-Key': newIdempotencyKey('craft-build') },
      timeoutMs: MODEL_TIMEOUT_MS,
      signal: controller.signal,
    })
      .then((data) => {
        if (controller.signal.aborted) return;
        setPlan(data?.plan || null);
        setActiveStep(Math.max(0, Number(data?.plan?.currentStep) || 0));
        if (!data?.plan) setError('The Dean returned an empty build plan.');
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

  const moveTo = (next: number) => {
    if (!plan) return;
    const clamped = Math.max(0, Math.min(plan.steps.length - 1, next));
    setActiveStep(clamped);
    setFinished(false);
    if (!plan.sessionId) return;
    setSaving(true);
    apiPatch(`/api/craft/build/sessions/${encodeURIComponent(plan.sessionId)}`, { currentStep: clamped })
      .then(() => setSaveError(''))
      .catch(() => setSaveError('Progress will be saved with the next step.'))
      .finally(() => setSaving(false));
  };

  const choose = (target: CraftCard) => {
    if (guest) { onSignIn(); return; }
    onSelect(target);
  };

  /* ------------------------------------------------------------------ home */

  if (!card) {
    return (
      <section className="craft-build-home">
        <header className="craft-build-intro">
          <span className="craft-build-mark" aria-hidden><Hammer size={18} /></span>
          <div>
            <h2>Build from what you read</h2>
            <p>
              Pick a reading and the Dean turns it into a short project: a few steps,
              runnable code, and a checkpoint you verify yourself. Progress is saved.
            </p>
          </div>
        </header>

        {guest && (
          <div className="craft-build-guest">
            <p>Building is hands-on and saved to your account. Reading stays free.</p>
            <Button size="sm" onClick={onSignIn}>Sign in to build</Button>
          </div>
        )}

        {starters.length ? (
          <>
            <h3 className="craft-build-section-title"><Sparkles size={13} aria-hidden /> Start here</h3>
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
            text="Read fills first. Once the edition has cards, any of them can become a project."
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

  /* ------------------------------------------------------------------ plan */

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
          text="The Dean writes the steps for you and keeps your progress. Reading the card stays free."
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
            <b>The Dean is shaping your build…</b>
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
          text={error || 'The Dean could not prepare this project right now.'}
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

  if (finished) {
    return (
      <section className="craft-build-panel">
        {back}
        <motion.div className="craft-build-done" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={SPRING.soft}>
          <span className="craft-build-done-mark" aria-hidden><CheckCircle2 size={26} /></span>
          <h2>Blueprint complete</h2>
          <p>You worked through all {total} steps of “{plan.title}”. Repetition is where it sticks: rebuild it once from memory.</p>
          {plan.stretch.length > 0 && (
            <div className="craft-build-stretch">
              <h3>Take it further</h3>
              <ul>{plan.stretch.map((entry, index) => <li key={index}>{entry}</li>)}</ul>
            </div>
          )}
          <div className="craft-build-actions">
            <Button variant="secondary" size="sm" onClick={() => { setFinished(false); moveTo(0); }}>Run it again</Button>
            <Button size="sm" onClick={() => onAskStep(card, step, total - 1)}><MessageCircle size={13} /> Ask the Dean to review</Button>
          </div>
        </motion.div>
      </section>
    );
  }

  return (
    <section className="craft-build-panel">
      {back}

      <header className="craft-build-plan-head">
        <span className="craft-build-badge">{plan.generatedBy === 'runtime' ? 'Dean-built project' : 'Offline outline'}</span>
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
          The Dean is offline, so this outline is built from the article itself. Steps still run real code.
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
            language={step.language}
            code={step.code}
            title={`Step ${activeStep + 1} · ${step.language}`}
          />
        )}
        {step.checkpoint && (
          <p className="craft-step-checkpoint"><CheckCircle2 size={14} aria-hidden /> <span><b>Checkpoint:</b> {step.checkpoint}</span></p>
        )}
        <div className="craft-step-ask">
          <button type="button" className="craft-action quiet" onClick={() => onAskStep(card, step, activeStep)}>
            <MessageCircle size={13} aria-hidden /> Ask the Dean about this step
          </button>
        </div>
      </motion.article>

      <footer className="craft-build-nav">
        <Button variant="secondary" size="sm" onClick={() => moveTo(activeStep - 1)} disabled={activeStep === 0}>
          <ArrowLeft size={13} /> Previous
        </Button>
        <Button
          size="sm"
          onClick={() => {
            if (isLast) {
              moveTo(total - 1);
              setFinished(true);
              window.scrollTo({ top: 0, behavior: 'smooth' as ScrollBehavior });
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
