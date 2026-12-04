/**
 * Onboarding — three calm steps between the landing page and the app:
 * who you are, which universe you are entering, and the daily budget the
 * mission plan is built around. The 3D stage reacts to every choice.
 */
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Sparkles, Target } from 'lucide-react';
import { useApp } from '../app/store';
import { cx } from '../lib/format';
import { haptic } from '../lib/haptics';
import { loadCatalog, type CatalogQuestion } from '../lib/catalog';
import { UNIVERSES, universeById, type UniverseId } from '../lib/theme';
import { Segmented } from '../motion/primitives';
import { Button, Card, Field } from '../components/primitives';
import { ACCESSORY_IDS, AVATAR_COLORS } from '../components/Mascot';
import { PlainText } from '../components/RichText';
import { Stage3D } from '../components/Stage3D';
import type { SceneKey } from '../three/scenes';
import type { AvatarSpec, SkillLevel } from '../app/types';

const STEPS = [
  { title: 'What should the swarm call you?', short: 'You' },
  { title: 'Pick your universe', short: 'Universe' },
  { title: 'Shape your plan', short: 'Plan' },
];
const GOAL_TITLE: Record<UniverseId, string> = {
  'gate-cs': 'Clear GATE CS', 'web-dev': 'Become job-ready full-stack', 'ai-ml': 'Ship real AI systems',
};
const UNIVERSE_SCENE: Record<UniverseId, SceneKey> = { 'gate-cs': 'exam', 'web-dev': 'code', 'ai-ml': 'ai' };
const ACCESSORY_LABEL: Record<string, string> = {
  none: 'Bare', glasses: 'Glasses', cap: 'Cap', headband: 'Headband', star: 'Star', antenna: 'Antenna',
};
const LEVELS: Array<{ id: SkillLevel; label: string }> = [
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
];
const PRESETS = [30, 60, 90, 120];
const LESSON_MINUTES = 25;

type Diagnostic = { questions: CatalogQuestion[]; index: number; correct: number; done: boolean };

/** Three questions, easy to hard, from the universe's own bank. */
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
  const { user, goal, preferred, finishOnboarding } = useApp();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    name: user?.name || '',
    goal: (preferred || goal) as UniverseId,
    skillLevel: (user?.skillLevel || 'beginner') as SkillLevel,
    dailyMinutes: user?.dailyMinutes || 60,
    targetDate: '',
    avatar: (user?.avatar || { base: 'owl', color: 'ember', accessory: 'glasses' }) as AvatarSpec,
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [diag, setDiag] = useState<Diagnostic | null>(null);
  const [diagLoading, setDiagLoading] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  // Each step announces itself: move focus to its heading.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);

  const universe = universeById(form.goal);
  const nameOk = form.name.trim().length >= 2;
  const weeklyLessons = Math.max(1, Math.round((form.dailyMinutes * 7) / LESSON_MINUTES));

  const next = () => {
    if (step === 0 && !nameOk) { setError('Tell us what to call you — at least two characters.'); return; }
    setError('');
    haptic('select');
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
    } catch (e) {
      setError((e as Error).message || 'The diagnostic is unavailable right now.');
    } finally {
      setDiagLoading(false);
    }
  };

  const answerDiagnostic = (choice: number) => {
    if (!diag) return;
    haptic('select');
    const correct = diag.correct + (choice === diag.questions[diag.index].answer ? 1 : 0);
    if (diag.index + 1 < diag.questions.length) {
      setDiag({ ...diag, index: diag.index + 1, correct });
      return;
    }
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
        avatar: form.avatar,
      });
      haptic('success');
    } catch (e) {
      setError((e as Error).message || 'We could not save your setup. Please try again.');
      setBusy(false);
    }
  };

  const scene: SceneKey = step === 0 ? 'welcome' : step === 1 ? UNIVERSE_SCENE[form.goal] : 'mission';

  return (
    <main className="onboarding">
      <div className="onboarding-stage" data-universe={form.goal}>
        <Stage3D key={`${step}-${form.goal}`} scene={scene} className="onboarding-stage-3d">
          <div className="stage-content onboarding-stage-content">
            <p className="stage-eyebrow">Step {step + 1} of {STEPS.length}</p>
            <h2 className="stage-title">{step === 0 ? `Hello, ${form.name.trim() || 'learner'}.` : step === 1 ? universe.title : 'One mission a day.'}</h2>
            <div className="stage-chips">
              {step === 0 && <span className="stage-chip"><Sparkles size={15} /> Your Doddly grows with you</span>}
              {step === 1 && <span className="stage-chip">{universe.world} world</span>}
              {step === 2 && <span className="stage-chip"><Target size={15} /> {form.dailyMinutes} min a day</span>}
              {step === 2 && <span className="stage-chip">≈ {weeklyLessons} lessons a week</span>}
            </div>
          </div>
        </Stage3D>
      </div>

      <div className="onboarding-panel">
        <ol className="onboarding-steps" aria-label="Setup progress">
          {STEPS.map((item, index) => (
            <li key={item.short} className={cx(index === step && 'active', index < step && 'done')} aria-current={index === step ? 'step' : undefined}>
              <span aria-hidden>{index < step ? <Check size={14} /> : index + 1}</span>
              {item.short}
            </li>
          ))}
        </ol>

        <Card className="onboarding-card">
          <h1 ref={heading} tabIndex={-1} className="onboarding-title">{STEPS[step].title}</h1>

          {step === 0 && (
            <div className="onboarding-body">
              <Field label="Your name" hint="The swarm uses it in lessons, notes and discussions.">
                <input
                  className="input"
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); next(); } }}
                  maxLength={80}
                  autoComplete="name"
                  autoFocus
                  placeholder="Ada Lovelace"
                />
              </Field>
              <div className="field">
                <span className="field-label">Your Doddly</span>
                <div className="swatches" role="radiogroup" aria-label="Avatar colour">
                  {AVATAR_COLORS.map((color) => (
                    <button
                      key={color.id}
                      type="button"
                      role="radio"
                      aria-checked={form.avatar.color === color.id}
                      aria-label={color.name}
                      title={color.name}
                      className={cx('swatch', form.avatar.color === color.id && 'active')}
                      style={{ background: color.fill }}
                      onClick={() => setForm({ ...form, avatar: { ...form.avatar, color: color.id } })}
                    />
                  ))}
                </div>
                <div className="chip-row onboarding-accessories" role="radiogroup" aria-label="Avatar accessory">
                  {ACCESSORY_IDS.map((id) => (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={(form.avatar.accessory || 'none') === id}
                      className={cx('chip', (form.avatar.accessory || 'none') === id && 'active')}
                      onClick={() => setForm({ ...form, avatar: { ...form.avatar, accessory: id } })}
                    >
                      {ACCESSORY_LABEL[id] || id}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="onboarding-body">
              <div className="onboarding-universes" role="radiogroup" aria-label="Learning universe">
                {UNIVERSES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={form.goal === item.id}
                    className={cx('onboarding-universe', form.goal === item.id && 'active')}
                    onClick={() => { haptic('select'); setForm({ ...form, goal: item.id }); }}
                  >
                    <span className="onboarding-universe-glyph" aria-hidden>{item.glyph}</span>
                    <span>
                      <b>{item.title}</b>
                      <small>{item.blurb}</small>
                    </span>
                  </button>
                ))}
              </div>
              <p className="muted onboarding-note">You can switch universes any time; progress is kept per universe.</p>
            </div>
          )}

          {step === 2 && (
            <div className="onboarding-body">
              <div className="field">
                <span className="field-label">Daily budget · {form.dailyMinutes} min</span>
                <div className="chip-row onboarding-presets">
                  {PRESETS.map((minutes) => (
                    <button
                      key={minutes}
                      type="button"
                      className={cx('chip', form.dailyMinutes === minutes && 'active')}
                      onClick={() => setForm({ ...form, dailyMinutes: minutes })}
                    >
                      {minutes} min
                    </button>
                  ))}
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
                <span className="field-hint">About {weeklyLessons} lessons a week. The mission plan is built to fit this.</span>
              </div>

              <div className="onboarding-row">
                <Field label="Target date" hint="Optional — the plan paces itself to it.">
                  <input
                    className="input"
                    type="date"
                    min={new Date().toISOString().slice(0, 10)}
                    value={form.targetDate}
                    onChange={(event) => setForm({ ...form, targetDate: event.target.value })}
                  />
                </Field>
                <div className="field">
                  <span className="field-label">Level</span>
                  <Segmented label="Skill level" value={form.skillLevel} onChange={(id) => setForm({ ...form, skillLevel: id as SkillLevel })} items={LEVELS} />
                </div>
              </div>

              {!diag && (
                <button type="button" className="link onboarding-diag-link" onClick={() => { void startDiagnostic(); }} disabled={diagLoading}>
                  {diagLoading ? 'Loading three questions…' : 'Not sure of your level? Take a 60-second diagnostic'}
                </button>
              )}

              {diag && !diag.done && (
                <div className="onboarding-diag" aria-live="polite">
                  <p className="eyebrow">Diagnostic · {diag.index + 1} of {diag.questions.length}</p>
                  <p className="onboarding-diag-q"><PlainText text={diag.questions[diag.index].question} /></p>
                  <div className="onboarding-diag-options">
                    {diag.questions[diag.index].options.map((option, index) => (
                      <button key={option} type="button" className="option" onClick={() => answerDiagnostic(index)}>
                        <span className="option-key" aria-hidden>{index + 1}</span>
                        <span><PlainText text={option} /></span>
                      </button>
                    ))}
                  </div>
                  <button type="button" className="link" onClick={() => setDiag(null)}>Skip the diagnostic</button>
                </div>
              )}

              {diag?.done && (
                <div className="onboarding-diag done" role="status">
                  <p><b>{diag.correct} of {diag.questions.length}.</b> We set your level to <b>{LEVELS.find((item) => item.id === form.skillLevel)?.label}</b> — change it above if you disagree.</p>
                  <button type="button" className="link" onClick={() => setDiag(null)}>Hide</button>
                </div>
              )}
            </div>
          )}

          {error && <p className="composer-notice" role="alert">{error}</p>}

          <div className="onboarding-actions">
            {step > 0 && <Button variant="ghost" icon={<ArrowLeft size={16} />} onClick={back} disabled={busy}>Back</Button>}
            <span className="grow" />
            {step < STEPS.length - 1
              ? <Button size="lg" onClick={next} iconRight={<ArrowRight size={18} />}>Continue</Button>
              : <Button size="lg" onClick={() => { void launch(); }} disabled={busy} iconRight={<ArrowRight size={18} />}>{busy ? 'Launching…' : 'Launch my universe'}</Button>}
          </div>
        </Card>

        <p className="onboarding-foot muted">Everything here can be changed later in Profile.</p>
      </div>
    </main>
  );
}
