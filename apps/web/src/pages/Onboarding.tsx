/**
 * Onboarding — three quiet steps in the same room.
 *
 * The orb is the only decoration: it grows a little with each choice you make
 * (name → world → rhythm), and the world tint changes the whole page. A live
 * diagnostic can set your level instead of guessing.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { useApp } from '../app/store';
import { cx, formatMinutes } from '../lib/format';
import { haptic } from '../lib/haptics';
import { loadCatalog, type CatalogQuestion } from '../lib/catalog';
import { apiPost } from '../lib/api';
import { UNIVERSES, universeById, type UniverseId } from '../lib/theme';
import { SPRING } from '../motion/primitives';
import { Button, Field, Input, Notice, Segmented } from '../components/ui';
import { Orb, OrbitRig } from '../components/noosphere';
import { PlainText } from '../components/RichText';
import type { SkillLevel, User } from '../app/types';

const STEPS = [
  { short: 'You', title: 'What should we call you?' },
  { short: 'World', title: 'Choose your sky' },
  { short: 'Rhythm', title: 'How much time a day?' },
];

const GOAL_TITLE: Record<UniverseId, string> = {
  'gate-cs': 'Clear GATE CS',
  'web-dev': 'Become job-ready full-stack',
  'ai-ml': 'Ship real AI systems',
};

const LEVELS: Array<{ id: SkillLevel; label: string }> = [
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
];

const PRESETS = [20, 30, 45, 60, 90, 120];
const LESSON_MINUTES = 25;

type Diagnostic = { questions: CatalogQuestion[]; index: number; correct: number; done: boolean };

function pickDiagnostic(bank: CatalogQuestion[]): CatalogQuestion[] {
  const seen = new Set<string>();
  const picked: CatalogQuestion[] = [];
  for (const level of ['easy', 'medium', 'hard']) {
    const question = bank.find((item) => item.difficulty === level && !seen.has(item.id));
    if (question) { seen.add(question.id); picked.push(question); }
  }
  for (const question of bank) {
    if (picked.length >= 3) break;
    if (!seen.has(question.id)) { seen.add(question.id); picked.push(question); }
  }
  return picked;
}

export function Onboarding() {
  const { user, goal, preferred, finishOnboarding, beginOnboarding } = useApp();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    name: user?.name || '',
    goal: (preferred || goal) as UniverseId,
    skillLevel: (user?.skillLevel || 'beginner') as SkillLevel,
    dailyMinutes: user?.dailyMinutes || 60,
    targetDate: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [diag, setDiag] = useState<Diagnostic | null>(null);
  const [diagLoading, setDiagLoading] = useState(false);
  const [diagBusy, setDiagBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    heading.current?.focus({ preventScroll: true });
    haptic('select');
  }, [step]);

  const universe = universeById(form.goal);
  const nameOk = form.name.trim().length >= 2;
  const weeklyChapters = Math.max(1, Math.round((form.dailyMinutes * 7) / LESSON_MINUTES));
  const orbitSize = useMemo(() => 150 + step * 26 + (form.name.trim().length > 0 ? 8 : 0), [step, form.name]);

  const next = () => {
    if (step === 0 && !nameOk) { setError('Two characters, at least — we use it in your chapters.'); return; }
    setError('');
    setStep((current) => Math.min(STEPS.length - 1, current + 1));
  };
  const back = () => { setError(''); setStep((current) => Math.max(0, current - 1)); };

  const startDiagnostic = async () => {
    setDiagLoading(true);
    setError('');
    try {
      const bank = await loadCatalog(form.goal);
      const questions = pickDiagnostic(bank);
      if (questions.length < 3) throw new Error('The question bank is still waking up.');
      setDiag({ questions, index: 0, correct: 0, done: false });
    } catch (caught) {
      setError((caught as Error).message || 'The diagnostic is unavailable right now.');
    } finally {
      setDiagLoading(false);
    }
  };

  const answerDiagnostic = async (choice: number) => {
    if (!diag || diagBusy) return;
    haptic('select');
    setDiagBusy(true);
    let isRight = false;
    try {
      const graded = await apiPost('/api/quiz/grade', { questionId: diag.questions[diag.index].id, selectedIndex: choice });
      isRight = Boolean(graded.correct);
    } catch { isRight = false; }
    setDiagBusy(false);
    const correct = diag.correct + (isRight ? 1 : 0);
    if (diag.index + 1 < diag.questions.length) { setDiag({ ...diag, index: diag.index + 1, correct }); return; }
    const level: SkillLevel = correct >= 3 ? 'advanced' : correct === 2 ? 'intermediate' : 'beginner';
    setForm((prev) => ({ ...prev, skillLevel: level }));
    setDiag({ ...diag, correct, done: true });
    haptic('success');
  };

  const launch = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await finishOnboarding({
        name: form.name.trim(),
        goal: form.goal,
        goalTitle: GOAL_TITLE[form.goal],
        skillLevel: form.skillLevel,
        dailyMinutes: form.dailyMinutes,
        targetDate: form.targetDate || null,
        avatar: (user?.avatar || {}) as User['avatar'],
      });
      haptic('success');
    } catch (caught) {
      setError((caught as Error).message || 'We could not save your setup. Please try again.');
      setBusy(false);
    }
  };

  return (
    <main className="onboard" data-universe={form.goal}>
      <span className="onboard-wash" aria-hidden />

      <section className="onboard-stage">
        <button type="button" className="onboard-brand" onClick={beginOnboarding} aria-label="EduSwarm home">
          <span className="onboard-brand-mark" aria-hidden><Orb size={26} /></span>
          <span>Noösphere</span>
        </button>

        <div className="onboard-stage-body">
          <div className="onboard-rig" aria-hidden>
            <OrbitRig size={360} nodes={7}>
              <motion.span layout className="onboard-orb" animate={{ scale: 1 }} transition={SPRING.gentle}>
                <Orb size={orbitSize} state={step === 2 ? 'thinking' : 'idle'} />
              </motion.span>
            </OrbitRig>
          </div>
          <div className="onboard-stage-copy">
            <p className="mono">Noösphere · step {step + 1} of {STEPS.length}</p>
            <h2>
              {step === 0 && <>Hello, <em>{form.name.trim() || 'traveller'}</em>.</>}
              {step === 1 && <>{universe.title}</>}
              {step === 2 && <>{formatMinutes(form.dailyMinutes)} a day.</>}
            </h2>
          </div>
        </div>

        {/* what you have actually chosen so far — not decoration */}
        <dl className="onboard-recap">
          <div>
            <dt>name</dt>
            <dd className={form.name.trim() ? undefined : 'is-empty'}>{form.name.trim() || 'not set'}</dd>
          </div>
          <div>
            <dt>world</dt>
            <dd>{universe.short}</dd>
          </div>
          <div>
            <dt>rhythm</dt>
            <dd>{formatMinutes(form.dailyMinutes)} · ≈{weeklyChapters} chapters a week</dd>
          </div>
        </dl>
      </section>

      <section className="onboard-panel">
        <header className="onboard-head">
          <ol className="onboard-steps" aria-label="Setup progress">
            {STEPS.map((item, index) => (
              <li key={item.short} className={cx(index === step && 'active', index < step && 'done')} aria-current={index === step ? 'step' : undefined}>
                <span aria-hidden>{index < step ? <Check size={11} /> : index + 1}</span>
                {item.short}
              </li>
            ))}
          </ol>
        </header>

        <motion.div key={step} className="onboard-card" initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} transition={SPRING.gentle}>
          <h1 ref={heading} tabIndex={-1}>{STEPS[step].title}</h1>

          {step === 0 && (
            <div className="onboard-body">
              <Field label="Your name" hint="Used in chapters, your threads and the daily greeting.">
                <Input
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); next(); } }}
                  maxLength={80}
                  autoComplete="name"
                  autoFocus
                  placeholder="Ada Lovelace"
                />
              </Field>
            </div>
          )}

          {step === 1 && (
            <div className="onboard-body">
              <div className="onboard-worlds" role="radiogroup" aria-label="Learning world">
                {UNIVERSES.map((item) => {
                  const selected = form.goal === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={cx('onboard-world', selected && 'active')}
                      onClick={() => { haptic('select'); setForm({ ...form, goal: item.id }); }}
                    >
                      <span className="onboard-world-glyph" aria-hidden>{item.glyph}</span>
                      <span className="grow" style={{ textAlign: 'left' }}>
                        <b>{item.title}</b>
                        <small>{item.blurb}</small>
                      </span>
                      <span className="world-check" aria-hidden>{selected && <Check size={12} />}</span>
                    </button>
                  );
                })}
              </div>
              <p className="dim onboard-note">You can change worlds any time. Progress is kept per world.</p>
            </div>
          )}

          {step === 2 && (
            <div className="onboard-body">
              <div className="onboard-budget">
                <div className="onboard-budget-head">
                  <span className="mono">daily budget</span>
                  <strong className="num">{formatMinutes(form.dailyMinutes)}</strong>
                </div>
                <input
                  className="range"
                  type="range"
                  min={15}
                  max={240}
                  step={5}
                  value={form.dailyMinutes}
                  aria-label="Daily study minutes"
                  onChange={(event) => setForm({ ...form, dailyMinutes: Number(event.target.value) })}
                />
                <div className="onboard-presets">
                  {PRESETS.map((minutes) => (
                    <button
                      key={minutes}
                      type="button"
                      className={cx('chip chip-sm', form.dailyMinutes === minutes && 'active')}
                      aria-pressed={form.dailyMinutes === minutes}
                      onClick={() => setForm({ ...form, dailyMinutes: minutes })}
                    >
                      {minutes}m
                    </button>
                  ))}
                </div>
                <p className="dim onboard-note">About {weeklyChapters} chapters a week — the plan paces itself to this.</p>
              </div>

              <div className="onboard-row">
                <Field label="Target date" hint="Optional — the plan reverse-engineers the pace.">
                  <Input
                    type="date"
                    min={new Date().toISOString().slice(0, 10)}
                    value={form.targetDate}
                    onChange={(event) => setForm({ ...form, targetDate: event.target.value })}
                  />
                </Field>
                <Field label="Level">
                  <Segmented label="Skill level" value={form.skillLevel} onChange={(id) => setForm({ ...form, skillLevel: id as SkillLevel })} items={LEVELS} />
                </Field>
              </div>

              {!diag && (
                <button type="button" className="onboard-diag-link" onClick={() => void startDiagnostic()} disabled={diagLoading}>
                  {diagLoading ? 'Loading three questions…' : 'Not sure? Take the 60-second diagnostic'}
                </button>
              )}

              {diag && !diag.done && (
                <div className="onboard-diag" aria-live="polite">
                  <p className="mono">Diagnostic · {diag.index + 1} / {diag.questions.length}</p>
                  <p className="onboard-diag-q"><PlainText text={diag.questions[diag.index].question} /></p>
                  <div className="onboard-diag-options">
                    {diag.questions[diag.index].options.map((option, index) => (
                      <button key={option} type="button" className="option" disabled={diagBusy} onClick={() => void answerDiagnostic(index)}>
                        <span className="option-key" aria-hidden>{index + 1}</span>
                        <span><PlainText text={option} /></span>
                      </button>
                    ))}
                  </div>
                  <button type="button" className="onboard-diag-link" onClick={() => setDiag(null)}>Skip the diagnostic</button>
                </div>
              )}

              {diag?.done && (
                <div className="onboard-diag done" role="status">
                  <p><b>{diag.correct} of {diag.questions.length}.</b> Level set to <b>{LEVELS.find((item) => item.id === form.skillLevel)?.label}</b> — change it above if you disagree.</p>
                  <button type="button" className="onboard-diag-link" onClick={() => setDiag(null)}>Hide</button>
                </div>
              )}
            </div>
          )}

          {error && <Notice tone="error">{error}</Notice>}

          <div className="onboard-actions">
            {step > 0 && <Button variant="ghost" icon={<ArrowLeft size={16} />} onClick={back} disabled={busy}>Back</Button>}
            <span className="grow" />
            {step < STEPS.length - 1
              ? <Button variant="primary" onClick={next} iconRight={<ArrowRight size={16} />}>Continue</Button>
              : <Button variant="primary" loading={busy} onClick={() => void launch()} iconRight={<ArrowRight size={16} />}>Enter the noösphere</Button>}
          </div>
        </motion.div>

        <p className="onboard-foot dim">Everything here can change later in <b>You</b>.</p>
      </section>
    </main>
  );
}
