/**
 * Onboarding — three calm steps between the landing page and the app:
 * who you are, which world you are entering, and the daily budget the quest is
 * built around. The 3D stage reacts to every choice.
 */
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Sparkles, Target } from 'lucide-react';
import { useApp } from '../app/store';
import { cx } from '../lib/format';
import { haptic } from '../lib/haptics';
import { loadCatalog, type CatalogQuestion } from '../lib/catalog';
import { apiPost } from '../lib/api';
import { UNIVERSES, universeById, type UniverseId } from '../lib/theme';
import { Segmented } from '../motion/primitives';
import { Button, Card, Field, RadioGroup } from '../components/primitives';
import { PlainText } from '../components/RichText';
import { ArtStage } from '../components/ArtStage';
import type { ArtKey } from '../components/ArtStage';
import type { AvatarSpec, SkillLevel } from '../app/types';
import { DEFAULT_CROP, TRANSHUMANS, TranshumanAvatar, transById, transIdFromAvatar, type TransCrop } from '../components/Transhuman';

const GradientAscii = lazy(() => import('../components/GradientAscii'));

const STEPS = [
  { title: 'What should the party call you?', short: 'You' },
  { title: 'Pick your world', short: 'World' },
  { title: 'Shape your quest', short: 'Quest' },
];
const GOAL_TITLE: Record<UniverseId, string> = {
  'gate-cs': 'Clear GATE CS', 'web-dev': 'Become job-ready full-stack', 'ai-ml': 'Ship real AI systems',
};
const UNIVERSE_ART: Record<UniverseId, ArtKey> = { 'gate-cs': 'tidewater', 'web-dev': 'grove', 'ai-ml': 'dusk' };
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
    avatar: (user?.avatar || {}) as AvatarSpec,
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [diag, setDiag] = useState<Diagnostic | null>(null);
  const [diagLoading, setDiagLoading] = useState(false);
  const [diagBusy, setDiagBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  // Each step announces itself: move focus to its heading.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);

  const universe = universeById(form.goal);
  const selTransId = transIdFromAvatar(form.avatar?.base) || 'pacheco';
  const crop: TransCrop = form.avatar?.crop || DEFAULT_CROP;
  const setCrop = (patch: Partial<TransCrop>) => {
    setForm((prev) => ({
      ...prev,
      avatar: {
        ...prev.avatar,
        base: prev.avatar?.base?.startsWith('trans:') ? prev.avatar.base : `trans:${selTransId}`,
        crop: { ...crop, ...patch },
      },
    }));
  };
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

  // Diagnostic grading is server-side (audit M2): the catalog ships no answers.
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

  const art: ArtKey = step === 0 ? 'welcome' : step === 1 ? UNIVERSE_ART[form.goal] : 'quest';

  return (
    <main className="onboarding">
      <div className="onboarding-stage" data-universe={form.goal}>
        <ArtStage key={`${step}-${form.goal}`} art={art} scrim="top" className="onboarding-stage-art">
          <div className="onboarding-ascii" aria-hidden>
            <Suspense fallback={null}>
              <GradientAscii
                colors={['#ffe9b8', '#f6ad6b', '#ee8a4b', '#b9a6ff']}
                shape="pinch"
                cellSize={16}
                glyphOpacity={0.8}
                glow={0.35}
                speed={0.8}
                gradientOpacity={0.85}
              />
            </Suspense>
          </div>
          <div className="stage-content onboarding-stage-content">
            <p className="stage-eyebrow">Step {step + 1} of {STEPS.length}</p>
            <h2 className="stage-title">{step === 0 ? `Hello, ${form.name.trim() || 'learner'}.` : step === 1 ? universe.title : 'One plan a day.'}</h2>
            <div className="stage-chips">
              {step === 0 && <span className="stage-chip"><Sparkles size={15} /> Your progress lives on this device</span>}
              {step === 1 && <span className="stage-chip">{universe.world} world</span>}
              {step === 2 && <span className="stage-chip"><Target size={15} /> {form.dailyMinutes} min a day</span>}
              {step === 2 && <span className="stage-chip">≈ {weeklyLessons} places a week</span>}
            </div>
            {step === 0 && (
              <span className="stage-peeps" aria-hidden>
                <TranshumanAvatar id="pondering" size={64} />
                <TranshumanAvatar id={selTransId} size={80} crop={crop} />
                <TranshumanAvatar id="runner" size={64} />
              </span>
            )}
          </div>
        </ArtStage>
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

        <Card className="onboarding-card animate-rise sky-postcard">
          <h1 ref={heading} tabIndex={-1} className="onboarding-title">{STEPS[step].title}</h1>

          {step === 0 && (
            <div className="onboarding-body">
              <div className="field">
                <span className="field-label">Pick your transhuman</span>
                <div className="trans-picker" role="radiogroup" aria-label="Pick your character">
                  {TRANSHUMANS.map((t) => {
                    const active = selTransId === t.id && form.avatar?.base?.startsWith('trans:');
                    return (
                      <span key={t.id}>
                        <button
                          type="button"
                          role="radio"
                          aria-checked={active}
                          aria-label={`${t.label} — ${t.vibe}`}
                          className={cx('trans-pick', active && 'active')}
                          onClick={() => { haptic('select'); setForm({ ...form, avatar: { ...form.avatar, base: `trans:${t.id}` } }); }}
                        >
                          <TranshumanAvatar id={t.id} size={62} crop={active ? crop : undefined} />
                        </button>
                        <span className="peep-pick-label">{t.label}</span>
                      </span>
                    );
                  })}
                </div>
                <div className="trans-crop">
                  <div className="trans-crop-head">
                    <TranshumanAvatar id={selTransId} size={72} crop={crop} emoji={transById(selTransId)?.emoji} />
                    <span>
                      <b>{transById(selTransId)?.label}</b>{' '}
                      <small>— {transById(selTransId)?.vibe}. Transhumans art (CC0), crop it your way:</small>
                    </span>
                  </div>
                  <label>
                    Zoom
                    <input type="range" className="range" min={1} max={2.4} step={0.05} value={crop.s}
                      aria-label="Avatar zoom"
                      onChange={(e) => setCrop({ s: Number(e.target.value) })} />
                    <output>{crop.s.toFixed(2)}×</output>
                  </label>
                  <label>
                    Pan X
                    <input type="range" className="range" min={0} max={100} step={1} value={crop.x}
                      aria-label="Avatar pan left-right"
                      onChange={(e) => setCrop({ x: Number(e.target.value) })} />
                    <output>{crop.x}%</output>
                  </label>
                  <label>
                    Pan Y
                    <input type="range" className="range" min={0} max={100} step={1} value={crop.y}
                      aria-label="Avatar pan up-down"
                      onChange={(e) => setCrop({ y: Number(e.target.value) })} />
                    <output>{crop.y}%</output>
                  </label>
                </div>
                <span className="field-hint">This becomes your profile picture everywhere. Re-crop anytime in Hero.</span>
              </div>
              <Field label="Your name" hint="The party uses it in chapters, notes and your chats with your companion.">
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
            </div>
          )}

          {step === 1 && (
            <div className="onboarding-body">
              <RadioGroup
                className="onboarding-universes"
                ariaLabel="Learning world"
                options={UNIVERSES.map((item) => ({ value: item.id, label: item.title }))}
                value={form.goal}
                onChange={(value) => { haptic('select'); setForm({ ...form, goal: value as UniverseId }); }}
                optionClassName={(_option, selected) => cx('onboarding-universe', selected && 'active')}
                renderOption={(option) => {
                  const item = UNIVERSES.find((entry) => entry.id === option.value);
                  const peepId = item?.id === 'gate-cs' ? 'coffee' : item?.id === 'web-dev' ? 'pondering' : 'pacheco';
                  return (
                    <>
                      <span className="onboarding-universe-glyph" aria-hidden>{item?.glyph}</span>
                      <span>
                        <b>{item?.title}</b>
                        <small>{item?.blurb}</small>
                      </span>
                      <TranshumanAvatar id={peepId} size={54} className="onboarding-universe-peep" />
                    </>
                  );
                }}
              />
              <p className="muted onboarding-note">You can switch worlds any time; progress is kept per world.</p>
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
                <span className="field-hint">About {weeklyLessons} places a week. The plan is built to fit this.</span>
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
                      <button key={option} type="button" className="option" disabled={diagBusy} onClick={() => void answerDiagnostic(index)}>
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
              : <Button size="lg" onClick={() => { void launch(); }} disabled={busy} iconRight={<ArrowRight size={18} />}>{busy ? 'Entering…' : 'Enter my world'}</Button>}
          </div>
        </Card>

        <p className="onboarding-foot muted">Everything here can be changed later in Hero.</p>
      </div>
    </main>
  );
}
