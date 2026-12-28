/**
 * Missions (Part III) — list grouped by lifecycle, hash-bound plan review,
 * a kind-specific step workspace, the full step timeline, adaptation
 * proposals, version history and the events feed. Quiz answers are
 * server-held: issued questions render without answers and grading only
 * ever returns per-question correct flags.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlaskConical,
  AlertTriangle, ArrowLeft, ArrowRight, BookOpen, Brain, Bug, Check, CheckCircle2, Code2, Compass, Eye, Lock, MessageSquare,
  Flame, Minus, Pause, Play, Plus, RefreshCw, ShieldAlert, Sparkles, Target, Wrench, X, Zap,
} from 'lucide-react';
import { useApp } from '../app/store';
import { ApiError, apiGet, apiPost } from '../lib/api';
import {
  EVIDENCE_EXPLAINER, GAP_REASON_LABEL, KIND_LABEL, MISSION_STATUS_LABEL, STEP_STATE_LABEL, VALIDATION_LABEL,
  apiErrorText, evidenceForStep, isVersionConflict, jobFailureText, pollMissionJob, shortHash, shortId,
  type AttemptResponse, type MissionDetail, type MissionEvent, type MissionJob, type MissionListItem, type MissionPlan,
  type MissionStatus, type PlanDiff, type PlanVersionPublic, type PublicStep, type SpaceDetail, type SpaceTemplate, type StepKind,
} from '../lib/missions';
import { cx, formatMinutes, humanDate, newIdempotencyKey, timeAgo } from '../lib/format';
import { Sheet } from '../motion/primitives';
import { Bar, Ring } from '../motion/primitives';
import { Banner, Button, Card, Empty, Input, RadioGroup, Select, Skeleton, Textarea, useToast } from '../components/primitives';
import type { StoredSource } from '../components/sources/types';
import { SpaceStudio } from '../features/spaces/SpaceStudio';

const KIND_ICON: Record<StepKind, typeof BookOpen> = {
  learn: BookOpen, retrieve: Brain, explain: MessageSquare, implement: Code2, debug: Bug,
  read: BookOpen, discover: Compass, practice: Zap, assess: Target, review: Eye,
};

const ACTIONABLE = new Set(['ready', 'in_progress', 'needs_revision', 'awaiting_submission', 'submitted']);
const SKIP_REASONS = ['Too easy', 'Too hard', 'Not relevant', 'Out of time'] as const;

type View = { kind: 'list' } | { kind: 'detail'; id: string } | { kind: 'studio'; id: string };

function statusPill(status: string) {
  const tone = status === 'completed' ? 'pill pill-success'
    : status === 'paused' || status === 'needs_revision' ? 'pill pill-warning'
    : status === 'cancelled' ? 'pill'
    : 'pill pill-accent';
  return <span className={tone}>{MISSION_STATUS_LABEL[status] || status}</span>;
}

function stateIcon(step: PublicStep) {
  if (step.state === 'passed') return <Check size={17} aria-hidden />;
  if (step.state === 'locked') return <Lock size={16} aria-hidden />;
  if (step.state === 'needs_revision' || step.state === 'blocked') return <AlertTriangle size={16} aria-hidden />;
  if (step.state === 'skipped_with_reason') return <Minus size={16} aria-hidden />;
  if (step.state === 'cancelled') return <X size={16} aria-hidden />;
  if (step.state === 'in_progress' || step.state === 'submitted') return <span className="spinner" aria-hidden style={{ width: 16, height: 16 }} />;
  return <span className="sm-ready-dot" aria-hidden />;
}

function diffPlansLocal(oldPlan: MissionPlan, newPlan: MissionPlan) {
  const oldBy = new Map(oldPlan.steps.map((s) => [s.stepId, s]));
  const newBy = new Map(newPlan.steps.map((s) => [s.stepId, s]));
  const added = newPlan.steps.filter((s) => !oldBy.has(s.stepId)).map((s) => s.title);
  const removed = oldPlan.steps.filter((s) => !newBy.has(s.stepId)).map((s) => s.title);
  const changed: Array<{ title: string; fields: string[] }> = [];
  for (const step of newPlan.steps) {
    const prev = oldBy.get(step.stepId);
    if (!prev) continue;
    const fields: string[] = [];
    const keys = ['kind', 'title', 'outcome', 'conceptIds', 'prerequisites', 'sourceRefs', 'expectedOutputs', 'validation', 'effort', 'optional'] as const;
    for (const key of keys) if (JSON.stringify(prev[key]) !== JSON.stringify(step[key])) fields.push(key);
    if (fields.length) changed.push({ title: step.title, fields });
  }
  return { added, removed, changed, reordered: JSON.stringify(oldPlan.steps.filter((s) => newBy.has(s.stepId)).map((s) => s.stepId)) !== JSON.stringify(newPlan.steps.filter((s) => oldBy.has(s.stepId)).map((s) => s.stepId)) };
}

function planValidationText(step: PublicStep | MissionPlan['steps'][number]): string {
  const base = VALIDATION_LABEL[step.validation.type] || step.validation.type;
  const p = step.validation.params || {};
  const bits: string[] = [];
  if (p.passPct !== undefined) bits.push(`pass ≥${p.passPct}%`);
  if (p.questionCount !== undefined) bits.push(`${p.questionCount} questions`);
  if (p.rubricThreshold !== undefined) bits.push(`rubric ≥${p.rubricThreshold}`);
  if (p.minChars !== undefined) bits.push(`≥${p.minChars} chars`);
  return bits.length ? `${base} · ${bits.join(' · ')}` : base;
}

export function MissionsPage() {
  const { guest, openSignIn } = useApp();
  const [view, setView] = useState<View>(() => {
    try {
      const studioPending = sessionStorage.getItem('eduswarm.openSpaceStudioId');
      if (studioPending) { sessionStorage.removeItem('eduswarm.openSpaceStudioId'); return { kind: 'studio', id: studioPending }; }
      const pending = sessionStorage.getItem('eduswarm.pendingMissionId');
      if (pending) { sessionStorage.removeItem('eduswarm.pendingMissionId'); return { kind: 'detail', id: pending }; }
    } catch { /* private mode */ }
    return { kind: 'list' };
  });

  if (guest) {
    return (
      <Card>
        <Empty
          icon={<ShieldAlert size={26} />}
          title="Sign in to use Missions"
          text="Missions live in your Spaces on your account. Sign in to plan one, work its steps and complete it with evidence."
          action={<Button onClick={() => openSignIn(true)}>Sign in</Button>}
        />
      </Card>
    );
  }
  if (view.kind === 'detail') {
    return <MissionDetail missionId={view.id} onBack={() => setView({ kind: 'list' })} onOpenMission={(id) => setView({ kind: 'detail', id })} />;
  }
  if (view.kind === 'studio') {
    return <SpaceStudio spaceId={view.id} onBack={() => setView({ kind: 'list' })} />;
  }
  return <MissionList onOpen={(id) => setView({ kind: 'detail', id })} onOpenStudio={(id) => setView({ kind: 'studio', id })} />;
}

/* ------------------------------------------------------------------- list */

function MissionList({ onOpen, onOpenStudio }: { onOpen: (id: string) => void; onOpenStudio: (spaceId: string) => void }) {
  const { spaces, activeSpaceId, refreshSpaces, navigate, dashboard } = useApp();
  const { toast } = useToast();
  const [items, setItems] = useState<MissionListItem[]>([]);
  const [templates, setTemplates] = useState<SpaceTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [auth, setAuth] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [spaceId, setSpaceId] = useState('');
  const [outcome, setOutcome] = useState('');
  const [deadline, setDeadline] = useState('');
  const [weekly, setWeekly] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [working, setWorking] = useState('');
  const [jobError, setJobError] = useState('');
  const [jobId, setJobId] = useState<string | null>(null);
  const lastPlan = useRef<{ spaceId: string; outcome: string; constraints?: { deadline?: string; weeklyMinutes?: number } } | null>(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiGet('/api/missions?limit=100');
      if (!alive.current) return;
      setItems(Array.isArray(data?.items) ? data.items : []);
      setAuth(false);
    } catch (e) {
      if (!alive.current) return;
      if ((e as ApiError)?.status === 401) setAuth(true);
      else setError(apiErrorText(e, 'Your missions could not be loaded.'));
    } finally {
      if (alive.current) setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); void refreshSpaces(); }, [load, refreshSpaces]);
  useEffect(() => {
    let ok = true;
    try {
      const preset = sessionStorage.getItem('eduswarm.newMissionSpaceId');
      if (preset) { sessionStorage.removeItem('eduswarm.newMissionSpaceId'); setSpaceId(preset); setShowCreate(true); }
    } catch { /* private mode */ }
    apiGet('/api/spaces/templates').then((d) => { if (ok) setTemplates(Array.isArray(d) ? d : []); }).catch(() => {});
    return () => { ok = false; };
  }, []);
  useEffect(() => {
    if (!spaceId && spaces.length) setSpaceId(spaces.find((s) => s.id === activeSpaceId)?.id || spaces[0].id);
  }, [spaces, activeSpaceId, spaceId]);

  const spaceName = (id: string) => spaces.find((s) => s.id === id)?.title || `Space ${shortId(id)}`;

  const runPlan = useCallback(async (payload: { spaceId: string; outcome: string; constraints?: { deadline?: string; weeklyMinutes?: number } }) => {
    setWorking('Planning your mission…');
    setJobError('');
    try {
      const started = await apiPost('/api/missions/plan', payload, { headers: { 'Idempotency-Key': newIdempotencyKey('mission-plan') } });
      if (!started?.jobId || !started?.missionId) throw new Error('The plan did not start. Please retry.');
      if (!alive.current) return;
      setJobId(String(started.jobId));
      const job = await pollMissionJob(String(started.jobId));
      if (!alive.current) return;
      if (job.timedOut) { setJobError('Still planning in the background — your draft mission was created. Open Missions again in a moment to review it.'); void load(); return; }
      if (job.status === 'completed') { onOpen(String(started.missionId)); return; }
      setJobError(jobFailureText(job));
      void load();
    } catch (e) {
      if (alive.current) setJobError(apiErrorText(e, 'The plan could not be started.'));
    } finally {
      if (alive.current) { setWorking(''); setJobId(null); }
    }
  }, [load, onOpen]);

  const planMission = async () => {
    if (!spaceId || outcome.trim().length < 10 || working) return;
    const constraints: { deadline?: string; weeklyMinutes?: number } = {};
    if (deadline) constraints.deadline = deadline;
    const w = Number(weekly);
    if (weekly && Number.isFinite(w) && w >= 30 && w <= 10000) constraints.weeklyMinutes = Math.floor(w);
    const payload = { spaceId, outcome: outcome.trim(), ...(Object.keys(constraints).length ? { constraints } : {}) };
    lastPlan.current = payload;
    void runPlan(payload);
  };

  const templateMission = async () => {
    if (!spaceId || !templateId || working) return;
    setWorking('Creating template mission…');
    setJobError('');
    try {
      const created = await apiPost('/api/missions', { spaceId, templateId }, { headers: { 'Idempotency-Key': newIdempotencyKey('mission-template') } });
      const id = created?.mission?.id;
      if (!id) throw new Error('The template mission was not created.');
      toast({ text: 'Template mission created — review its plan.', tone: 'success' });
      onOpen(String(id));
    } catch (e) {
      setJobError(apiErrorText(e, 'The template mission could not be created.'));
    } finally {
      if (alive.current) setWorking('');
    }
  };

  const cancelJob = async () => {
    if (!jobId) return;
    try { await apiPost(`/api/missions/jobs/${encodeURIComponent(jobId)}/cancel`, {}); } catch { /* poll surfaces it */ }
  };

  const groups: Array<{ key: string; title: string; list: MissionListItem[] }> = [
    { key: 'active', title: 'Active', list: items.filter((m) => ['active', 'ready', 'evaluating'].includes(m.status)) },
    { key: 'drafts', title: 'Drafts awaiting approval', list: items.filter((m) => ['draft', 'awaiting_approval', 'needs_revision'].includes(m.status)) },
    { key: 'paused', title: 'Paused', list: items.filter((m) => m.status === 'paused') },
    { key: 'completed', title: 'Completed', list: items.filter((m) => m.status === 'completed') },
    { key: 'cancelled', title: 'Cancelled', list: items.filter((m) => m.status === 'cancelled') },
  ];

  const heroMission = groups[0].list[0] ?? items[0];
  const heroDone = heroMission?.progress?.requiredPassed ?? 0;
  const heroTotal = heroMission?.progress?.requiredTotal ?? 0;

  const card = (m: MissionListItem) => {
    const done = m.progress?.requiredPassed ?? 0;
    const total = m.progress?.requiredTotal ?? 0;
    return (
      <Card key={m.id} className="sm-card-button card-interactive" role="button" tabIndex={0}
        onClick={() => onOpen(m.id)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(m.id); } }}
        aria-label={`Open mission ${m.outcome}`}>
        <div className="row wrap">
          <span className="pill">{spaceName(m.spaceId)}</span>
          {statusPill(m.status)}
          <span className="grow" /><small className="dim">{timeAgo(m.updatedAt)}</small>
        </div>
        <b className="clamp-2">{m.outcome}</b>
        <div className="sm-progress-line">
          <Bar value={total ? done / total : 0} label={`${done} of ${total} required steps passed`} />
          <span className="sm-num">{done}/{total} passed</span>
        </div>
        {m.nextStep && <p className="muted">Next: {m.nextStep.title} · {KIND_LABEL[m.nextStep.kind] || m.nextStep.kind}</p>}
        {m.status === 'completed' && m.completion?.evidenceLevel && <p className="muted">{EVIDENCE_EXPLAINER[m.completion.evidenceLevel]}</p>}
      </Card>
    );
  };

  return (
    <div className="sm-stack">
      <div className="page-head">
        <div>
          <p className="eyebrow">Missions · this week</p>
          <h1>Quests</h1>
          <p className="lead">A mission is a finite journey to one outcome. Progress is passed steps with evidence — never checkboxes.</p>
        </div>
        <div className="sm-actions">
          {dashboard?.streak?.current ? <span className="h6-streak"><Flame size={13} aria-hidden /> {dashboard.streak.current}-day streak</span> : null}
          <Button icon={<Plus size={16} aria-hidden />} aria-expanded={showCreate} onClick={() => setShowCreate((v) => !v)}>New Mission</Button>
          {spaces.length > 0 && (
            <Button variant="secondary" icon={<FlaskConical size={16} aria-hidden />} onClick={() => onOpenStudio(spaceId || spaces.find((s) => s.id === activeSpaceId)?.id || spaces[0].id)}>Open Studio</Button>
          )}
        </div>
      </div>

      {heroMission && (
        <button type="button" className="mq-hero" onClick={() => onOpen(heroMission.id)} aria-label={`Open mission ${heroMission.outcome}`}>
          <span className="lbl" style={{ color: 'rgba(251,250,246,.55)' }}>In progress · {spaceName(heroMission.spaceId)}</span>
          <span className="mq-hero-title">{heroMission.outcome}</span>
          <span className="mq-hero-meta">{heroDone}/{heroTotal} passed{heroMission.nextStep ? ` · Next: ${heroMission.nextStep.title}` : ''}</span>
          <span className="h6-bar" aria-hidden="true"><i style={{ width: `${heroTotal ? Math.round((heroDone / heroTotal) * 100) : 0}%` }} /></span>
        </button>
      )}

      {working && (
        <Banner title={working} action={<Button variant="secondary" size="sm" disabled={!jobId} onClick={() => void cancelJob()}>Cancel</Button>}>
          This can take a moment. Keep this page open.
        </Banner>
      )}
      {jobError && (
        <Banner tone="error" title="That did not finish" action={lastPlan.current ? <Button variant="secondary" size="sm" disabled={!!working} onClick={() => lastPlan.current && void runPlan(lastPlan.current)}>Retry plan</Button> : undefined}>
          {jobError}
        </Banner>
      )}

      {showCreate && (
        <Card className="sm-stack" aria-label="Create a mission">
          <h2>Plan a mission</h2>
          {spaces.length === 0 ? (
            <p className="sm-muted-note">
              Missions need a workspace. Create one to get started.
              <Button variant="ghost" size="sm" onClick={async () => { await apiPost('/api/spaces', { templateId: 'tpl-gate-cs' }).catch(() => null); await refreshSpaces(); }}>Create workspace</Button>
            </p>
          ) : (
            <>
              <div className="sm-form-grid">
                <Select label="Workspace" value={spaceId} onChange={(e) => setSpaceId(e.target.value)}>
                  {spaces.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                </Select>
                <Input label="Weekly minutes (optional)" type="number" min={30} max={10000} value={weekly} onChange={(e) => setWeekly(e.target.value)} placeholder="Uses the Space rhythm" />
                <div className="sm-span2">
                  <Textarea label="Outcome" hint="One measurable deliverable, in a sentence or two." value={outcome} onChange={(e) => setOutcome(e.target.value)} rows={3} maxLength={1000} placeholder="e.g. Pass a mixed retrieval assessment on operating systems scheduling" />
                </div>
                <Input label="Deadline (optional)" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
              </div>
              <div className="sm-actions">
                <Button icon={<Sparkles size={16} aria-hidden />} loading={!!working} disabled={!spaceId || outcome.trim().length < 10 || !!working} onClick={() => void planMission()}>
                  Plan my mission
                </Button>
                <span className="sm-muted-note">Planning drafts a plan for your approval — nothing starts until you approve it.</span>
              </div>
              {templates.length > 0 && (
                <div className="sm-stack">
                  <div className="sm-form-grid">
                    <Select label="Or start from a template mission" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                      <option value="">Choose a template…</option>
                      {templates.map((t) => <option key={t.templateId} value={t.templateId}>{t.title} starter</option>)}
                    </Select>
                  </div>
                  <div className="sm-actions">
                    <Button variant="secondary" disabled={!templateId || !spaceId || !!working} onClick={() => void templateMission()}>Create from template</Button>
                    <span className="sm-muted-note">Deterministic — no plan job needed. You still approve it.</span>
                  </div>
                </div>
              )}
            </>
          )}
        </Card>
      )}

      {auth ? (
        <Card><Empty icon={<ShieldAlert size={26} />} title="Sign in to see your missions" text="Missions are tied to your account." action={<Button variant="secondary" onClick={() => void load()}>Retry</Button>} /></Card>
      ) : loading ? (
        <div className="sm-grid" aria-busy="true" aria-label="Loading missions"><Skeleton kind="card" /><Skeleton kind="card" /><Skeleton kind="card" /></div>
      ) : error ? (
        <Card><Empty icon={<ShieldAlert size={26} />} title="Missions could not be loaded" text={error} action={<Button variant="secondary" onClick={() => void load()}>Retry</Button>} /></Card>
      ) : items.length === 0 ? (
        <Card>
          <Empty
            icon={<Target size={26} />}
            title="No missions yet"
            text="Plan one around a Space’s goal, or create a deterministic template mission. Either way, you approve the plan before any step exists."
            action={<Button icon={<Plus size={16} aria-hidden />} onClick={() => setShowCreate(true)}>New Mission</Button>}
          />
        </Card>
      ) : (
        groups.map((g) => {
          const list = g.list.filter((m) => m.id !== heroMission?.id);
          if (!list.length) return null;
          return (
            <section key={g.key} aria-label={g.title}>
              <div className="sm-section-title"><h2>{g.title}</h2><span className="pill">{list.length}</span></div>
              <div className="sm-grid">{list.map(card)}</div>
            </section>
          );
        })
      )}
    </div>
  );
}

/* ----------------------------------------------------------------- detail */

function MissionDetail({ missionId, onBack, onOpenMission }: { missionId: string; onBack: () => void; onOpenMission: (id: string) => void }) {
  const { user, topics, navigate, spaces, refreshSpaces } = useApp();
  const { toast } = useToast();
  const [detail, setDetail] = useState<MissionDetail | null>(null);
  const [plans, setPlans] = useState<PlanVersionPublic[]>([]);
  const [events, setEvents] = useState<MissionEvent[]>([]);
  const [spaceRole, setSpaceRole] = useState<string | null>(null);
  const [space, setSpace] = useState<SpaceDetail | null>(null);
  const [sources, setSources] = useState<StoredSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [startReloadFailed, setStartReloadFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobNote, setJobNote] = useState('');
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [sourcePicks, setSourcePicks] = useState<Record<string, string>>({});
  const [artifactIds, setArtifactIds] = useState<Record<string, string>>({});
  const [quizAnswers, setQuizAnswers] = useState<Record<string, Record<string, number | null>>>({});
  const [attempts, setAttempts] = useState<Record<string, AttemptResponse>>({});
  const [skipStepId, setSkipStepId] = useState<string | null>(null);
  const [skipReason, setSkipReason] = useState<string>(SKIP_REASONS[0]);
  const [skipNote, setSkipNote] = useState('');
  const [adaptOpen, setAdaptOpen] = useState(false);
  const [adaptReason, setAdaptReason] = useState('');
  const [lastAdaptReason, setLastAdaptReason] = useState('');
  const [controlSheet, setControlSheet] = useState<'pause' | 'cancel' | null>(null);
  const [showVersions, setShowVersions] = useState(false);
  const [redesignOutcome, setRedesignOutcome] = useState('');
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const load = useCallback(async (opts?: { quiet?: boolean }): Promise<boolean> => {
    if (!opts?.quiet) setLoading(true);
    setError('');
    try {
      const data = (await apiGet(`/api/missions/${encodeURIComponent(missionId)}`)) as MissionDetail;
      if (!alive.current) return false;
      setDetail(data);
      setNotFound(false);
      setConflict(false);
      setRedesignOutcome((prev) => prev || data.mission.outcome);
      // Events feed (fresh fetch; detail already carries the last 20 as fallback).
      apiGet(`/api/missions/${encodeURIComponent(missionId)}/events?limit=100`)
        .then((ev) => { if (alive.current && Array.isArray(ev?.items)) setEvents(ev.items); })
        .catch(() => { if (alive.current) setEvents(data.events || []); });
      apiGet(`/api/missions/${encodeURIComponent(missionId)}/plans`)
        .then((pv) => { if (alive.current && Array.isArray(pv?.items)) setPlans(pv.items); })
        .catch(() => { /* version history is supplementary */ });
      apiGet(`/api/spaces/${encodeURIComponent(data.mission.spaceId)}`)
        .then((sp: SpaceDetail) => { if (alive.current) { setSpace(sp); setSpaceRole(sp.role); } })
        .catch(() => { /* role-gated buttons fall back to server errors */ });
      return true;
    } catch (e) {
      if (!alive.current) return false;
      if ((e as ApiError)?.status === 404) setNotFound(true);
      else setError(apiErrorText(e, 'This mission could not be loaded.'));
      return false;
    } finally {
      if (alive.current) setLoading(false);
    }
  }, [missionId]);

  useEffect(() => { void load(); void refreshSpaces(); }, [load, refreshSpaces]);
  useEffect(() => {
    let ok = true;
    apiGet('/api/sources?limit=100').then((d) => { if (ok) setSources(Array.isArray(d?.items) ? d.items : []); }).catch(() => {});
    return () => { ok = false; };
  }, []);

  const mission = detail?.mission;
  const steps = useMemo(() => [...(detail?.steps || [])].sort((a, b) => a.order - b.order), [detail?.steps]);
  const currentStep = steps.find((s) => ACTIONABLE.has(s.state)) || null;
  const selectedStep = steps.find((s) => s.stepId === selectedStepId) || currentStep || steps[0] || null;
  const isOwner = spaceRole === 'owner';
  const canEdit = spaceRole === 'owner' || spaceRole === 'editor';
  const spaceName = mission ? (space?.title || spaces.find((s) => s.id === mission.spaceId)?.title || `Space ${shortId(mission.spaceId)}`) : '';
  const stepsById = useMemo(() => new Map(steps.map((s) => [s.stepId, s])), [steps]);
  const planStepsById = useMemo(() => {
    const pv = detail?.planVersion;
    return new Map((pv?.plan.steps || []).map((s) => [s.stepId, s]));
  }, [detail?.planVersion]);

  const replaceStep = useCallback((next: PublicStep) => {
    setDetail((prev) => (prev ? { ...prev, steps: prev.steps.map((s) => (s.stepId === next.stepId ? next : s)) } : prev));
  }, []);

  const runJob = useCallback(async (jobIdToPoll: string, doneText: string) => {
    setJobId(jobIdToPoll);
    setJobNote(doneText);
    try {
      const job = await pollMissionJob(jobIdToPoll, { onTick: () => { if (alive.current) setJobNote(doneText); } });
      if (!alive.current) return job;
      if (job.timedOut) toast({ text: 'Still working in the background — reopen the mission in a little while.' });
      return job;
    } finally {
      if (alive.current) { setJobId(null); setJobNote(''); }
    }
  }, [toast]);

  const cancelCurrentJob = async () => {
    if (!jobId) return;
    try { await apiPost(`/api/missions/jobs/${encodeURIComponent(jobId)}/cancel`, {}); toast({ text: 'Cancellation requested.' }); }
    catch (e) { toast({ text: apiErrorText(e, 'The job could not be cancelled.'), tone: 'error' }); }
  };

  /* ------------------------------------------------------------ mutations */

  const approvePlan = async (pv: PlanVersionPublic) => {
    if (!mission || busy) return;
    setBusy('approve-plan');
    setConflict(false);
    try {
      await apiPost(`/api/missions/${encodeURIComponent(missionId)}/approve-plan`, {
        planVersion: pv.version, payloadHash: pv.payloadHash, expectedVersion: mission.version,
      }, { headers: { 'Idempotency-Key': newIdempotencyKey('approve-plan') } });
      toast({ text: 'Plan approved — steps are ready.', tone: 'success' });
      void load({ quiet: true });
    } catch (e) {
      const conflictErr = isVersionConflict(e);
      if (conflictErr) setConflict(true);
      toast({ text: apiErrorText(e, 'The plan could not be approved.'), tone: 'error' });
    } finally {
      if (alive.current) setBusy(null);
    }
  };

  const redesign = async () => {
    if (!mission || redesignOutcome.trim().length < 10 || busy) return;
    setBusy('redesign');
    try {
      const started = await apiPost('/api/missions/plan', { spaceId: mission.spaceId, outcome: redesignOutcome.trim() },
        { headers: { 'Idempotency-Key': newIdempotencyKey('mission-redesign') } });
      if (!started?.jobId) throw new Error('The redesign did not start.');
      const job = await runJob(String(started.jobId), 'Redesigning…');
      if (job?.status === 'completed' && started.missionId) {
        toast({ text: 'A new draft mission was created from your redesign.', tone: 'success' });
        onOpenMission(String(started.missionId));
      } else if (job && !job.timedOut) {
        toast({ text: jobFailureText(job), tone: 'error' });
      }
    } catch (e) {
      toast({ text: apiErrorText(e, 'The redesign could not be started.'), tone: 'error' });
    } finally {
      if (alive.current) setBusy(null);
    }
  };

  const pauseMission = async () => {
    if (!mission || busy) return;
    const prev = mission;
    setBusy('pause');
    setDetail((d) => (d ? { ...d, mission: { ...d.mission, status: 'paused' } } : d));
    try {
      const updated = await apiPost(`/api/missions/${encodeURIComponent(missionId)}/pause`, { expectedVersion: prev.version });
      if (alive.current && updated?.id) setDetail((d) => (d ? { ...d, mission: updated as MissionDetail['mission'] } : d));
      toast({ text: 'Mission paused. Nothing runs in the background while you are away.' });
    } catch (e) {
      if (alive.current) {
        setDetail((d) => (d ? { ...d, mission: prev } : d));
        if (isVersionConflict(e)) setConflict(true);
        else toast({ text: apiErrorText(e, 'The mission could not be paused.'), tone: 'error' });
      }
    } finally {
      if (alive.current) { setBusy(null); setControlSheet(null); }
    }
  };

  const resumeMission = async () => {
    if (!mission || busy) return;
    const prev = mission;
    setBusy('resume');
    setDetail((d) => (d ? { ...d, mission: { ...d.mission, status: 'active' } } : d));
    try {
      const updated = await apiPost(`/api/missions/${encodeURIComponent(missionId)}/resume`, { expectedVersion: prev.version });
      if (alive.current && updated?.id) setDetail((d) => (d ? { ...d, mission: updated as MissionDetail['mission'] } : d));
      toast({ text: 'Mission resumed.', tone: 'success' });
    } catch (e) {
      if (alive.current) {
        setDetail((d) => (d ? { ...d, mission: prev } : d));
        if (isVersionConflict(e)) setConflict(true);
        else toast({ text: apiErrorText(e, 'The mission could not be resumed.'), tone: 'error' });
      }
    } finally {
      if (alive.current) setBusy(null);
    }
  };

  const cancelMission = async () => {
    if (!mission || busy) return;
    setBusy('cancel-mission');
    try {
      const updated = await apiPost(`/api/missions/${encodeURIComponent(missionId)}/cancel`, { expectedVersion: mission.version });
      if (alive.current && updated?.id) setDetail((d) => (d ? { ...d, mission: updated as MissionDetail['mission'] } : d));
      toast({ text: 'Mission cancelled.' });
    } catch (e) {
      if (isVersionConflict(e)) setConflict(true);
      else toast({ text: apiErrorText(e, 'The mission could not be cancelled.'), tone: 'error' });
    } finally {
      if (alive.current) { setBusy(null); setControlSheet(null); }
    }
  };

  const submitAdapt = async () => {
    if (!mission || adaptReason.trim().length < 3 || busy) return;
    setBusy('adapt');
    setLastAdaptReason(adaptReason.trim());
    try {
      const started = await apiPost(`/api/missions/${encodeURIComponent(missionId)}/adapt`, { reason: adaptReason.trim() },
        { headers: { 'Idempotency-Key': newIdempotencyKey('mission-adapt') } });
      if (!started?.jobId) throw new Error('The adaptation did not start.');
      const job = await runJob(String(started.jobId), 'Proposing an adapted plan…');
      if (job?.status === 'completed') {
        setAdaptOpen(false);
        setAdaptReason('');
        toast({ text: job.result?.needsRevision ? 'The adaptation needs revision — see the proposal for its issues.' : 'Adaptation proposed — review and approve it below.', tone: 'success' });
      } else if (job && !job.timedOut) {
        toast({ text: jobFailureText(job), tone: 'error' });
      }
      void load({ quiet: true });
    } catch (e) {
      toast({ text: apiErrorText(e, 'The adaptation could not be started.'), tone: 'error' });
    } finally {
      if (alive.current) setBusy(null);
    }
  };

  const approveAdaptation = async () => {
    const pending = detail?.pendingPlanVersion;
    if (!mission || !pending || busy) return;
    setBusy('approve-adaptation');
    setConflict(false);
    try {
      await apiPost(`/api/missions/${encodeURIComponent(missionId)}/approve-adaptation`, {
        payloadHash: pending.payloadHash, expectedVersion: mission.version,
      }, { headers: { 'Idempotency-Key': newIdempotencyKey('approve-adaptation') } });
      toast({ text: 'Adaptation approved — the new plan is live. Passed steps kept their original version.', tone: 'success' });
      void load({ quiet: true });
    } catch (e) {
      if (isVersionConflict(e)) setConflict(true);
      else toast({ text: apiErrorText(e, 'The adaptation could not be approved.'), tone: 'error' });
    } finally {
      if (alive.current) setBusy(null);
    }
  };

  const startStep = async (step: PublicStep) => {
    if (busy) return;
    const snapshot = step;
    setBusy(`start:${step.stepId}`);
    setStartReloadFailed(false);
    replaceStep({ ...step, state: 'in_progress' });
    try {
      const next = (await apiPost(`/api/missions/${encodeURIComponent(missionId)}/steps/${encodeURIComponent(step.stepId)}/start`, {})) as PublicStep;
      if (alive.current && next?.stepId) { replaceStep(next); void load({ quiet: true }); }
    } catch (e) {
      // Revert the optimistic in_progress first — a failed reload must not
      // leave a phantom started step on screen.
      if (alive.current) replaceStep(snapshot);
      toast({ text: apiErrorText(e, 'The step could not be started.'), tone: 'error' });
      const ok = await load({ quiet: true });
      if (alive.current && !ok) {
        // Reload failed too: clear the full-page error load() set and keep
        // the reverted step visible behind a manual reload banner.
        setError('');
        setStartReloadFailed(true);
      }
    } finally {
      if (alive.current) setBusy(null);
    }
  };

  const submitStep = async (step: PublicStep) => {
    if (busy) return;
    const text = (texts[step.stepId] || '').trim();
    const sourceId = sourcePicks[step.stepId] || undefined;
    const artifactId = (artifactIds[step.stepId] || '').trim() || undefined;
    const output: Record<string, unknown> = {};
    if (text) output.text = text;
    if (sourceId) output.sourceId = sourceId;
    if (artifactId) output.artifactId = artifactId;
    setBusy(`submit:${step.stepId}`);
    try {
      const res = await apiPost(`/api/missions/${encodeURIComponent(missionId)}/steps/${encodeURIComponent(step.stepId)}/submit`,
        { output }, { headers: { 'Idempotency-Key': newIdempotencyKey('step-submit') } });
      const next = res?.step as PublicStep | undefined;
      if (alive.current && next) replaceStep(next);
      toast({ text: step.validation.type === 'quiz' ? 'Submitted — assess to receive your questions.' : 'Work submitted — assess it to check the evidence.', tone: 'success' });
    } catch (e) {
      toast({ text: apiErrorText(e, 'That work could not be submitted.'), tone: 'error' });
      void load({ quiet: true });
    } finally {
      if (alive.current) setBusy(null);
    }
  };

  const assessStep = async (step: PublicStep) => {
    if (busy) return;
    setBusy(`assess:${step.stepId}`);
    try {
      const started = await apiPost(`/api/missions/${encodeURIComponent(missionId)}/steps/${encodeURIComponent(step.stepId)}/assess`, {},
        { headers: { 'Idempotency-Key': newIdempotencyKey('step-assess') } });
      if (!started?.jobId) throw new Error('The assessment did not start.');
      const job = await runJob(String(started.jobId), 'Assessing your work…');
      if (job?.status === 'completed') {
        const outcomeText = String(job.result?.outcome || '');
        if (outcomeText === 'passed_advisory') toast({ text: 'Teach-back passed the rubric — the Space owner still needs to confirm this final step.', tone: 'success' });
        else if (outcomeText === 'awaiting_submission') toast({ text: 'Questions issued below — answer from memory.', tone: 'success' });
        else if (outcomeText === 'passed') toast({ text: 'Step passed.', tone: 'success' });
        else toast({ text: 'Assessment finished — see the feedback on this step.' });
      } else if (job && !job.timedOut) {
        toast({ text: jobFailureText(job), tone: 'error' });
      }
      void load({ quiet: true });
    } catch (e) {
      toast({ text: apiErrorText(e, 'The assessment could not be started.'), tone: 'error' });
    } finally {
      if (alive.current) setBusy(null);
    }
  };

  const attemptStep = async (step: PublicStep) => {
    if (busy) return;
    const answers = quizAnswers[step.stepId] || {};
    const missing = (step.issuedQuestions || []).filter((q) => answers[q.id] === undefined || answers[q.id] === null);
    if (missing.length) { toast({ text: `Answer all ${step.issuedQuestions?.length || ''} questions first (${missing.length} left).`, tone: 'error' }); return; }
    setBusy(`attempt:${step.stepId}`);
    try {
      const res = (await apiPost(`/api/missions/${encodeURIComponent(missionId)}/steps/${encodeURIComponent(step.stepId)}/attempt`, { answers })) as AttemptResponse;
      if (!alive.current) return;
      setAttempts((prev) => ({ ...prev, [step.stepId]: res }));
      if (res.step) replaceStep(res.step);
      toast({
        text: res.passed ? `Passed — ${res.correct}/${res.total} (${res.score}%).` : `Not yet — ${res.correct}/${res.total} (${res.score}%, pass ≥${res.threshold}%).`,
        tone: res.passed ? 'success' : 'error',
      });
      void load({ quiet: true });
    } catch (e) {
      toast({ text: apiErrorText(e, 'That attempt could not be graded.'), tone: 'error' });
    } finally {
      if (alive.current) setBusy(null);
    }
  };

  const confirmStep = async (step: PublicStep) => {
    if (busy) return;
    setBusy(`confirm:${step.stepId}`);
    try {
      const next = (await apiPost(`/api/missions/${encodeURIComponent(missionId)}/steps/${encodeURIComponent(step.stepId)}/confirm`, { confirm: true })) as PublicStep;
      if (alive.current && next?.stepId) replaceStep(next);
      toast({ text: 'Teach-back confirmed by the Space owner.', tone: 'success' });
      void load({ quiet: true });
    } catch (e) {
      toast({ text: apiErrorText(e, 'This step could not be confirmed.'), tone: 'error' });
    } finally {
      if (alive.current) setBusy(null);
    }
  };

  const skipStep = async () => {
    const step = stepsById.get(skipStepId || '');
    if (!step || busy) return;
    const reason = `${skipReason}${skipNote.trim() ? ` — ${skipNote.trim()}` : ''}`;
    setBusy(`skip:${step.stepId}`);
    try {
      const next = (await apiPost(`/api/missions/${encodeURIComponent(missionId)}/steps/${encodeURIComponent(step.stepId)}/skip`, { reason })) as unknown as PublicStep;
      if (alive.current && next?.stepId) replaceStep(next);
      toast({ text: step.optional ? 'Step skipped.' : 'Step skipped. As a required step, it will show as a gap at final review.' });
      void load({ quiet: true });
    } catch (e) {
      toast({ text: apiErrorText(e, 'This step could not be skipped.'), tone: 'error' });
    } finally {
      if (alive.current) { setBusy(null); setSkipStepId(null); setSkipNote(''); }
    }
  };

  const completeReview = async () => {
    if (!mission || busy) return;
    setBusy('complete-review');
    try {
      const started = await apiPost(`/api/missions/${encodeURIComponent(missionId)}/complete-review`, {},
        { headers: { 'Idempotency-Key': newIdempotencyKey('complete-review') } });
      if (!started?.jobId) throw new Error('The final review did not start.');
      const job = await runJob(String(started.jobId), 'Reviewing completion evidence…');
      if (job?.status === 'completed') {
        if (job.result?.outcome === 'completed') toast({ text: 'Mission completed.', tone: 'success' });
        else toast({ text: 'Final review found gaps — see the exact list below.' });
      } else if (job && !job.timedOut) {
        toast({ text: jobFailureText(job), tone: 'error' });
      }
      void load({ quiet: true });
    } catch (e) {
      toast({ text: apiErrorText(e, 'The final review could not be started.'), tone: 'error' });
    } finally {
      if (alive.current) setBusy(null);
    }
  };

  /* -------------------------------------------------------------- render */

  if (loading && !detail) {
    return <div className="sm-stack" aria-busy="true" aria-label="Loading this mission"><Skeleton kind="card" /><Skeleton kind="card" /></div>;
  }
  if (notFound) {
    return <Card><Empty icon={<Target size={26} />} title="Mission not found" text="It may have been deleted, or you may no longer be a member of its Space." action={<Button variant="secondary" onClick={onBack}>All missions</Button>} /></Card>;
  }
  if (error || !detail || !mission) {
    return <Card><Empty icon={<ShieldAlert size={26} />} title="This mission could not be loaded" text={error || 'Please retry.'} action={<span className="sm-actions"><Button variant="secondary" onClick={onBack}>All missions</Button><Button variant="secondary" onClick={() => void load()}>Retry</Button></span>} /></Card>;
  }

  const progress = detail.progress;
  const requiredPct = progress.requiredTotal ? progress.requiredPassed / progress.requiredTotal : 0;
  const pv = detail.planVersion;
  const pendingPv = detail.pendingPlanVersion || null;
  const planIssues = pv?.issues || [];
  const planErrors = planIssues.filter((i) => i.severity === 'error');
  const planWarnings = planIssues.filter((i) => i.severity === 'warning');
  const needsPlanReview = Boolean(pv && ['draft', 'awaiting_approval'].includes(mission.status) && (pv.status === 'draft' || pv.status === 'needs_revision'));
  const skipTarget = skipStepId ? stepsById.get(skipStepId) : null;
  const currentPlan = plans.find((p) => p.version === mission.currentPlanVersion) || pv;
  const prevPlan = plans.filter((p) => p.version < mission.currentPlanVersion).sort((a, b) => b.version - a.version)[0] || null;
  const versionDiff = currentPlan && prevPlan ? diffPlansLocal(prevPlan.plan, currentPlan.plan) : null;
  const showFinalReview = steps.length > 0 && ['active', 'paused', 'ready', 'needs_revision', 'evaluating'].includes(mission.status);
  const evidenceLevel = mission.completion?.evidenceLevel;
  const gaps = mission.completion?.gaps || [];

  const openTopic = (topicId: string) => navigate('lesson', topicId);
  const openSource = (sourceId: string) => {
    try { sessionStorage.setItem('eduswarm.pendingSourceId', sourceId); } catch { /* private */ }
    navigate('sources');
  };

  const renderConcepts = (step: PublicStep) => (
    <div className="sm-chips" aria-label="Concepts">
      {step.conceptIds.map((cid) => {
        const found = topics.find((t) => t.id === cid);
        return found
          ? <button key={cid} type="button" className="pill pill-accent" style={{ minHeight: 44 }} onClick={() => openTopic(cid)} aria-label={`Open lesson ${found.title}`}>{found.title}</button>
          : <span key={cid} className="pill">{cid}</span>;
      })}
      {(step.customConcepts || []).map((c) => <span key={c.id} className="pill">Custom: {c.label || c.id}</span>)}
    </div>
  );

  const renderAssessment = (step: PublicStep) => {
    const a = step.assessment;
    if (!a && !step.awaitingConfirm) return null;
    return (
      <div className="sm-stack" role="status">
        {step.awaitingConfirm && (
          <Banner tone="warning" title="Teach-back passed the rubric — owner confirmation needed" action={isOwner ? <Button size="sm" loading={busy === `confirm:${step.stepId}`} disabled={busy !== null} onClick={() => void confirmStep(step)}>Confirm step</Button> : undefined}>
            Score {step.awaitingConfirm.score ?? '—'}{step.awaitingConfirm.feedback ? ` · ${step.awaitingConfirm.feedback}` : ''}. A rubric pass is advisory only — every teach-back needs owner confirmation before it counts. {!isOwner && 'Only the Space owner can confirm.'}
          </Banner>
        )}
        {a && (
          <p className="sm-muted-note">
            <b>{a.passed ? 'Passed' : a.advisoryPassed ? 'Advisory pass' : 'Needs revision'}</b>
            {a.score !== null && a.score !== undefined ? ` · score ${a.score}${a.threshold !== undefined && a.threshold !== null ? ` (threshold ${a.threshold})` : ''}` : ''}
            {` · ${a.kind === 'manual_ack' ? 'self-acknowledged (unverified)' : a.kind === 'deterministic' ? 'deterministic check' : a.kind === 'owner_confirmed' ? 'owner-confirmed teach-back' : 'teach-back rubric (advisory)'}`}
            {a.feedback ? ` — ${a.feedback}` : ''}
          </p>
        )}
      </div>
    );
  };

  const renderWorkspace = (step: PublicStep) => {
    const Icon = KIND_ICON[step.kind] || BookOpen;
    const attempt = attempts[step.stepId];
    const liveAttempt = attempt || (step.assessment?.details?.perQuestion
      ? { score: step.assessment.score ?? null, correct: Number(step.assessment.details.correct || 0), total: Number(step.assessment.details.total || 0), passed: step.assessment.passed, threshold: step.assessment.threshold ?? null, step } as AttemptResponse
      : null);
    const partIV = (step.kind === 'implement' || step.kind === 'debug')
      && (currentPlan?.issues || pv?.issues || []).some((i) => i.code === 'PART_IV_PENDING' && (!i.stepId || i.stepId === step.stepId));
    const linkedSourceIds = [...new Set([...(step.sourceRefs || []), ...(space?.sourceIds || [])])];
    const isQuizIssued = step.state === 'awaiting_submission' && Boolean(step.issuedQuestions?.length);
    const canSubmit = ACTIONABLE.has(step.state) && !isQuizIssued;
    const textDraft = texts[step.stepId] || (step.state === 'submitted' && step.output?.text ? step.output.text : '');
    const minChars = step.expectedOutputs.minChars || 0;
    const hasEvidence = Boolean(textDraft.trim() || sourcePicks[step.stepId] || (artifactIds[step.stepId] || '').trim());

    return (
      <Card className="sm-stack" aria-label={`Step workspace: ${step.title}`}>
        <div className="row wrap">
          <span className="pill pill-accent"><Icon size={13} aria-hidden /> {KIND_LABEL[step.kind] || step.kind}</span>
          <span className="pill">{STEP_STATE_LABEL[step.state] || step.state}</span>
          <span className="pill">{planValidationText(step)}</span>
          {step.optional && <span className="pill">Optional</span>}
          <span className="grow" />
          <small className="dim sm-num">{formatMinutes(step.effort?.minMinutes || 0)}–{formatMinutes(step.effort?.maxMinutes || 0)}</small>
        </div>
        <h3>{step.title}</h3>
        <p>{step.outcome}</p>
        {step.rationale && <p className="sm-muted-note">{step.rationale}</p>}
        {renderConcepts(step)}
        {step.prerequisites.length > 0 && (
          <p className="sm-muted-note">After: {step.prerequisites.map((p) => stepsById.get(p)?.title || planStepsById.get(p)?.title || p).join(', ')}</p>
        )}
        {linkedSourceIds.length > 0 && (
          <div className="sm-actions" aria-label="Linked sources for this step">
            {linkedSourceIds.slice(0, 4).map((sid) => (
              <Button key={sid} variant="ghost" size="sm" onClick={() => openSource(sid)} aria-label={`Open linked source ${sources.find((s) => s.id === sid)?.title || sid}`}>
                <BookOpen size={14} aria-hidden /> {sources.find((s) => s.id === sid)?.title || `Source ${shortId(sid)}`}
              </Button>
            ))}
          </div>
        )}
        {renderAssessment(step)}
        {step.skippedReason && <p className="sm-muted-note" role="status">Skipped: {step.skippedReason}</p>}
        {step.state === 'blocked' && (
          <Banner tone="error" title="Blocked — a linked source was deleted" action={canEdit ? <Button variant="secondary" size="sm" onClick={() => setAdaptOpen(true)}>Adapt plan</Button> : undefined}>
            Adapt the plan to continue this mission.
          </Banner>
        )}
        {step.state === 'locked' && <p className="muted">Locked — pass the earlier steps first. They unlock automatically.</p>}

        {(step.state === 'passed' || step.state === 'skipped_with_reason' || step.state === 'cancelled') && (
          <div className="sm-stack">
            <span className="field-label">Submitted evidence</span>
            {step.output?.text ? <p className="sm-output">{step.output.text}</p> : <p className="sm-muted-note">No text was submitted for this step.</p>}
            {step.output?.artifactId && <p className="sm-mono">Artifact: {step.output.artifactId}</p>}
            {step.output?.sourceId && <p className="sm-mono">Source: {step.output.sourceId}</p>}
            <p className="sm-muted-note">{evidenceForStep(step)}{step.output?.submittedAt ? ` · submitted ${timeAgo(step.output.submittedAt)}` : ''}</p>
          </div>
        )}

        {isQuizIssued && (
          <form className="sm-stack" onSubmit={(e) => { e.preventDefault(); void attemptStep(step); }} aria-label="Retrieval questions">
            <p className="sm-muted-note">Answer from memory. Correct answers stay hidden until you submit.</p>
            {(step.issuedQuestions || []).map((q, qi) => {
              const picked = (quizAnswers[step.stepId] || {})[q.id];
              return (
                <fieldset key={q.id} className="sm-question" style={{ border: 0, margin: 0, padding: '12px 0' }}>
                  <legend><b>Q{qi + 1}. {q.question}</b></legend>
                  <RadioGroup
                    className="options"
                    ariaLabel={`Question ${qi + 1} options`}
                    options={q.options.map((opt, oi) => ({ value: String(oi), label: opt }))}
                    value={picked !== undefined && picked !== null ? String(picked) : ''}
                    onChange={(value) => setQuizAnswers((prev) => ({ ...prev, [step.stepId]: { ...(prev[step.stepId] || {}), [q.id]: Number(value) } }))}
                    optionClassName={(_option, selected) => cx('option', selected && 'selected')}
                    renderOption={(option) => (
                      <>
                        <span className="option-key">{String.fromCharCode(65 + Number(option.value))}</span><span>{option.label as string}</span>
                      </>
                    )}
                  />
                  {picked !== undefined && picked !== null && (
                    <Button variant="ghost" size="sm" onClick={() => setQuizAnswers((prev) => ({ ...prev, [step.stepId]: { ...(prev[step.stepId] || {}), [q.id]: null } }))}>Clear answer</Button>
                  )}
                </fieldset>
              );
            })}
            <div className="sm-actions">
              <Button type="submit" loading={busy === `attempt:${step.stepId}`} disabled={busy !== null}>Submit answers</Button>
              <span className="sm-muted-note">Pass mark ≥{step.validation.params?.passPct ?? 70}%.</span>
            </div>
          </form>
        )}

        {liveAttempt && step.state === 'needs_revision' && (
          <Banner tone="error" title={`Last attempt: ${liveAttempt.correct}/${liveAttempt.total} (${liveAttempt.score ?? '—'}%) — pass ≥${liveAttempt.threshold ?? step.validation.params?.passPct ?? 70}%`}>
            {(liveAttempt.step.assessment?.details?.perQuestion || []).map((pq, i) => {
              const q = step.issuedQuestions?.find((x) => x.id === pq.id);
              return <span key={pq.id} style={{ display: 'block' }}>Q{i + 1}{q ? `: ${q.question}` : ''} — {pq.correct ? 'correct' : 'not yet'}</span>;
            })}
            Revisit the concepts above, then try again — fresh questions are issued on the next assessment.
          </Banner>
        )}

        {canSubmit && (
          <form className="sm-stack" onSubmit={(e) => { e.preventDefault(); void submitStep(step); }}>
            {(step.state === 'ready' || step.state === 'needs_revision') && (
              <div className="sm-actions">
                <Button type="button" variant="secondary" icon={<Play size={15} aria-hidden />} loading={busy === `start:${step.stepId}`} disabled={busy !== null} onClick={() => void startStep(step)}>
                  {step.kind === 'learn' ? 'Mark started' : 'Start step'}
                </Button>
              </div>
            )}
            {step.expectedOutputs.accepts.includes('text') && (
              <Textarea
                label={step.kind === 'explain' ? 'Teach this back as if to a junior' : step.kind === 'read' || step.kind === 'discover' ? 'Your notes from this source' : step.kind === 'implement' || step.kind === 'debug' ? 'Your work — describe it, link it, or paste the key output' : 'Your work'}
                hint={minChars > 0 ? `At least ${minChars} characters.` : undefined}
                value={textDraft}
                onChange={(e) => setTexts((prev) => ({ ...prev, [step.stepId]: e.target.value }))}
                rows={6}
                maxLength={step.expectedOutputs.maxChars || 200000}
                placeholder={step.kind === 'explain' ? 'Explain the idea in your own words, with an example…' : 'Write or paste your evidence here…'}
              />
            )}
            {step.expectedOutputs.accepts.includes('source') && (
              <Select label="Linked source (optional)" value={sourcePicks[step.stepId] || ''}
                onChange={(e) => setSourcePicks((prev) => ({ ...prev, [step.stepId]: e.target.value }))}>
                <option value="">No source — text only</option>
                {(space?.sourceIds || []).map((sid) => (
                  <option key={sid} value={sid}>{sources.find((s) => s.id === sid)?.title || `Source ${shortId(sid)}`}</option>
                ))}
              </Select>
            )}
            {step.expectedOutputs.accepts.includes('artifact') && (
              <Input label="Artifact id (optional)" hint="Paste an artifact id from the Source Library, or use text/a source instead. There is no artifacts list endpoint yet."
                value={artifactIds[step.stepId] || ''} onChange={(e) => setArtifactIds((prev) => ({ ...prev, [step.stepId]: e.target.value }))} maxLength={128} placeholder="Artifact id" />
            )}
            {(step.kind === 'read' || step.kind === 'discover') && (
              <p className="sm-muted-note">
                Need a new source? <button type="button" className="link" onClick={() => navigate('sources')}>Import one in the Source Library</button>, then link it to this Space.
              </p>
            )}
            {partIV && <Banner tone="warning" title="Build Studio arrives in Part IV">Build Studio arrives in Part IV — submit your work as text/link for now.</Banner>}
            <div className="sm-actions">
              <Button type="submit" loading={busy === `submit:${step.stepId}`} disabled={busy !== null || (!hasEvidence && step.validation.type !== 'quiz')}>
                {step.state === 'submitted' ? 'Submit again' : 'Submit work'}
              </Button>
              {step.validation.type === 'quiz' && !hasEvidence && <span className="sm-muted-note">Quiz steps submit empty, then issue questions on assessment.</span>}
              <Button type="button" variant="ghost" disabled={busy !== null} onClick={() => { setSkipStepId(step.stepId); setSkipReason(SKIP_REASONS[0]); }}>
                Skip step…
              </Button>
            </div>
          </form>
        )}

        {step.state === 'submitted' && !isQuizIssued && (
          <div className="sm-actions">
            <Button icon={<CheckCircle2 size={16} aria-hidden />} loading={busy === `assess:${step.stepId}`} disabled={busy !== null} onClick={() => void assessStep(step)}>
              Assess step
            </Button>
            <span className="sm-muted-note">Checking runs deterministic rules first{step.validation.type === 'teach_back' ? '; the rubric is advisory' : ''}.</span>
          </div>
        )}
        {step.state === 'in_progress' && step.output?.text && <p className="sm-muted-note">An earlier submission is saved below.</p>}
      </Card>
    );
  };

  return (
    <div className="sm-stack">
      <div className="sm-actions">
        <Button variant="ghost" size="sm" icon={<ArrowLeft size={15} aria-hidden />} onClick={onBack}>All missions</Button>
        <span className="sm-muted-note">Workspace: {spaceName}</span>
      </div>

      <Card className="sm-stack sky-mission-dossier" data-status={mission.status}>
        <p className="sky-mono-code">Flight board · {mission.status === 'completed' ? 'Completed — stamped' : mission.status === 'needs_revision' || mission.status === 'paused' ? 'Needs attention' : mission.status === 'ready' || mission.status === 'active' ? 'Ready to fly' : 'Briefing'}</p>
        <div className="row wrap">
          {statusPill(mission.status)}
          <span className="pill sm-mono">plan v{mission.currentPlanVersion}</span>
          {mission.templateId && <span className="pill">Template mission</span>}
          {mission.adaptationSuggested && <span className="pill pill-warning">Adaptation suggested</span>}
          <span className="grow" /><small className="dim">Updated {timeAgo(mission.updatedAt)}</small>
        </div>
        <h1>{mission.outcome}</h1>
        <div className="sm-progress-line">
          <Ring value={requiredPct} size={72} stroke={8} label={`${progress.requiredPassed} of ${progress.requiredTotal} required steps passed`}>
            <b className="sm-num">{progress.requiredPassed}<small>/{progress.requiredTotal}</small></b>
          </Ring>
          <div className="grow">
            <Bar value={requiredPct} label="Mission progress" />
            <p className="muted sm-num">{progress.requiredPassed} of {progress.requiredTotal} required steps passed · {progress.passed}/{progress.total} including optional</p>
          </div>
        </div>
        {evidenceLevel && (
          <>
          <span className="sky-passport-stamp" role="status">Passport stamp · {evidenceLevel}</span>
          <Banner tone="success" title={evidenceLevel === 'verified' ? 'Completed — verified evidence' : evidenceLevel === 'mixed' ? 'Completed — mixed evidence' : 'Completed — self-acknowledged evidence'}>
            {EVIDENCE_EXPLAINER[evidenceLevel]}
            {mission.completion?.completedAt ? ` Completed ${humanDate(mission.completion.completedAt)}.` : ''}
          </Banner>
          </>
        )}
        {mission.status !== 'completed' && gaps.length > 0 && (
          <Banner tone="warning" title="Final review gaps — exact list">
            {gaps.map((g) => (
              <span key={g.stepId} style={{ display: 'block' }}>{stepsById.get(g.stepId)?.title || planStepsById.get(g.stepId)?.title || g.stepId}: {GAP_REASON_LABEL[g.reason] || g.reason}</span>
            ))}
          </Banner>
        )}
        {jobNote && (
          <Banner title={jobNote} action={jobId ? <Button variant="secondary" size="sm" onClick={() => void cancelCurrentJob()}>Cancel job</Button> : undefined}>
            Keep this page open while it works.
          </Banner>
        )}
        {conflict && (
          <Banner tone="error" title="Changed in another tab" action={<Button variant="secondary" size="sm" onClick={() => void load()}>Reload</Button>}>
            This mission changed since you loaded it. Reload before retrying — nothing was overwritten.
          </Banner>
        )}
        {startReloadFailed && (
          <Banner tone="error" title="Could not refresh after starting that step" action={<Button variant="secondary" size="sm" onClick={() => void (async () => { const ok = await load({ quiet: true }); if (ok && alive.current) { setError(''); setStartReloadFailed(false); } })()}>Reload page</Button>}>
            The step was restored to its previous state. Reload to check the server state before trying again.
          </Banner>
        )}
        <div className="sm-actions">
          {mission.status === 'paused' && canEdit && <Button icon={<Play size={15} aria-hidden />} loading={busy === 'resume'} disabled={busy !== null} onClick={() => void resumeMission()}>Resume mission</Button>}
          {['active', 'ready'].includes(mission.status) && canEdit && <Button variant="secondary" icon={<Pause size={15} aria-hidden />} disabled={busy !== null} onClick={() => setControlSheet('pause')}>Pause</Button>}
          {['active', 'paused', 'ready', 'needs_revision'].includes(mission.status) && canEdit && <Button variant="secondary" icon={<Wrench size={15} aria-hidden />} disabled={busy !== null} onClick={() => setAdaptOpen(true)}>Adapt…</Button>}
          {!['completed', 'cancelled'].includes(mission.status) && isOwner && <Button variant="danger" disabled={busy !== null} onClick={() => setControlSheet('cancel')}>Cancel mission</Button>}
          {!canEdit && spaceRole && <span className="sm-muted-note">Viewers can read this mission; working its steps needs editor access.</span>}
        </div>
      </Card>

      {needsPlanReview && pv && (
        <section aria-label="Plan review">
          <div className="sm-section-title"><h2>{pv.status === 'needs_revision' ? 'Plan needs revision' : 'Review this plan'}</h2></div>
          <Card className="sm-stack">
            <p><b>Outcome:</b> {pv.plan.outcome}</p>
            <div>
              <span className="field-label">Success means</span>
              <ul className="sm-check-list">
                {pv.plan.successCriteria.map((c, i) => <li key={i}><CheckCircle2 size={17} aria-hidden /> {c}</li>)}
              </ul>
            </div>
            {planErrors.length > 0 && (
              <Banner tone="error" title="Validator errors — this plan cannot be approved">
                <span className="sm-issue-list" role="list">
                  {planErrors.map((issue, i) => <span key={i} role="listitem" style={{ display: 'block' }}>{issue.stepId ? `${issue.stepId}: ` : ''}{issue.message} <span className="sm-mono">({issue.code})</span></span>)}
                </span>
              </Banner>
            )}
            {planWarnings.length > 0 && (
              <Banner tone="warning" title="Validator warnings">
                <span className="sm-issue-list" role="list">
                  {planWarnings.map((issue, i) => <span key={i} role="listitem" style={{ display: 'block' }}>{issue.stepId ? `${issue.stepId}: ` : ''}{issue.message} <span className="sm-mono">({issue.code})</span></span>)}
                </span>
              </Banner>
            )}
            <ol className="sm-stack" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {pv.plan.steps.map((s, i) => {
                const Icon = KIND_ICON[s.kind] || BookOpen;
                return (
                  <li key={s.stepId} className="sm-member-row" style={{ alignItems: 'flex-start' }}>
                    <span className="sm-step-dot" aria-hidden>{i + 1}</span>
                    <span className="grow" style={{ display: 'grid', gap: 4 }}>
                      <span className="row wrap">
                        <span className="pill pill-accent"><Icon size={12} aria-hidden /> {KIND_LABEL[s.kind] || s.kind}</span>
                        <b>{s.title}</b>
                        {s.optional && <span className="pill">Optional</span>}
                        <span className="pill">{planValidationText(s)}</span>
                        <span className="pill sm-num">{formatMinutes(s.effort.minMinutes)}–{formatMinutes(s.effort.maxMinutes)}</span>
                      </span>
                      <small>{s.outcome}</small>
                      {s.rationale && <small className="dim">{s.rationale}</small>}
                      {s.prerequisites.length > 0 && <small className="dim">After: {s.prerequisites.map((p) => pv.plan.steps.find((x) => x.stepId === p)?.title || p).join(', ')}</small>}
                      {(s.conceptIds.length > 0 || (s.customConcepts || []).length > 0) && (
                        <span className="sm-chips">
                          {s.conceptIds.map((cid) => {
                            const found = topics.find((t) => t.id === cid);
                            return found
                              ? <button key={cid} type="button" className="pill pill-accent" style={{ minHeight: 44 }} onClick={() => openTopic(cid)}>{found.title}</button>
                              : <span key={cid} className="pill">{cid}</span>;
                          })}
                          {(s.customConcepts || []).map((c) => <span key={c.id} className="pill">Custom: {c.label || c.id}</span>)}
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>
            <p className="sm-mono" title={pv.payloadHash}>Payload hash: {pv.payloadHash}</p>
            <p className="sm-muted-note">Approving binds this exact payload (v{pv.version}) and materializes its steps.{isOwner ? '' : ' Only the Space owner can approve.'}</p>
            <div className="sm-actions">
              <Button loading={busy === 'approve-plan'} disabled={busy !== null || !isOwner || planErrors.length > 0} onClick={() => void approvePlan(pv)}>
                Approve plan
              </Button>
              <Button variant="secondary" disabled={busy !== null} onClick={() => void load()}>Reload latest draft</Button>
            </div>
            {pv.status === 'needs_revision' && (
              <div className="sm-stack">
                <Textarea label="Redesign outcome" hint="Redesigning creates a new draft mission — this needs-revision draft is kept for the record." value={redesignOutcome} onChange={(e) => setRedesignOutcome(e.target.value)} rows={3} maxLength={1000} />
                <div className="sm-actions">
                  <Button variant="secondary" loading={busy === 'redesign'} disabled={busy !== null || redesignOutcome.trim().length < 10} onClick={() => void redesign()} icon={<RefreshCw size={15} aria-hidden />}>Redesign as new draft</Button>
                </div>
              </div>
            )}
          </Card>
        </section>
      )}

      {pendingPv && (
        <section aria-label="Adaptation proposal">
          <div className="sm-section-title"><h2>Adaptation proposal</h2><span className="pill pill-warning">Awaiting approval</span></div>
          <Card className="sm-stack">
            <p className="sm-muted-note">
              {lastAdaptReason ? `Reason: “${lastAdaptReason}”` : 'An adapted plan is waiting. The reason recorded when it was proposed is not returned by the API on reload.'}
              {' '}Approving swaps in plan v{pendingPv.version}; passed steps keep the version they completed under.
            </p>
            {(() => {
              const apiDiff = pendingPv.diff as PlanDiff | undefined;
              const diff = pv ? diffPlansLocal(pv.plan, pendingPv.plan) : null;
              const added = apiDiff ? apiDiff.added.map((id) => pendingPv.plan.steps.find((s) => s.stepId === id)?.title || id) : (diff?.added || []);
              const removed = apiDiff ? apiDiff.removed.map((id) => pv?.plan.steps.find((s) => s.stepId === id)?.title || id) : (diff?.removed || []);
              const changed = apiDiff ? apiDiff.changed.map((c) => ({ title: pendingPv.plan.steps.find((s) => s.stepId === c.stepId)?.title || c.stepId, fields: c.fields })) : (diff?.changed || []);
              return (
                <>
                  {added.length > 0 && <div className="sm-diff-group"><h4>Added</h4>{added.map((t) => <p key={t}><Plus size={14} aria-hidden /> {t}</p>)}</div>}
                  {removed.length > 0 && <div className="sm-diff-group"><h4>Removed</h4>{removed.map((t) => <p key={t}><Minus size={14} aria-hidden /> {t}</p>)}</div>}
                  {changed.length > 0 && <div className="sm-diff-group"><h4>Changed</h4>{changed.map((c) => <p key={c.title}>{c.title} — {c.fields.join(', ')}</p>)}</div>}
                  {apiDiff?.reordered && <p className="sm-muted-note">Steps were also reordered.</p>}
                  {!added.length && !removed.length && !changed.length && <p className="sm-muted-note">No step-title changes were returned for this proposal.</p>}
                </>
              );
            })()}
            {(pendingPv.issues || []).filter((i) => i.severity === 'error').length > 0 && (
              <Banner tone="error" title="This adaptation cannot be approved yet">
                {(pendingPv.issues || []).filter((i) => i.severity === 'error').map((i, idx) => <span key={idx} style={{ display: 'block' }}>{i.message} <span className="sm-mono">({i.code})</span></span>)}
              </Banner>
            )}
            <p className="sm-mono" title={pendingPv.payloadHash}>Payload hash: {shortHash(pendingPv.payloadHash)} (v{pendingPv.version})</p>
            <p className="sm-muted-note">There is no discard endpoint in the API — approving replaces the current plan, or cancel the mission to clear it.</p>
            <div className="sm-actions">
              <Button loading={busy === 'approve-adaptation'} disabled={busy !== null || !isOwner || (pendingPv.issues || []).some((i) => i.severity === 'error')} onClick={() => void approveAdaptation()}>
                Approve adaptation
              </Button>
              {!isOwner && <span className="sm-muted-note">Only the Space owner can approve an adaptation.</span>}
            </div>
          </Card>
        </section>
      )}

      {steps.length > 0 && (
        <div className="sm-two">
          <section aria-label="Step workspace">
            <div className="sm-section-title"><h2>Current step</h2></div>
            {selectedStep ? renderWorkspace(selectedStep) : <Card><p>No step is available yet.</p></Card>}
          </section>

          <section aria-label="All steps">
            <div className="sm-section-title"><h2>Plan steps</h2><span className="pill sm-num">{progress.passed}/{progress.total} passed</span></div>
            <Card>
              <ol className="sm-timeline">
                {steps.map((step) => {
                  const depsPassed = step.prerequisites.length > 0 && step.prerequisites.every((p) => {
                    const dep = stepsById.get(p);
                    return dep ? dep.state === 'passed' || (dep.state === 'skipped_with_reason' && dep.optional) : false;
                  });
                  const Icon = KIND_ICON[step.kind] || BookOpen;
                  return (
                    <li key={step.id} className={cx('sm-step-row', depsPassed && 'deps-passed')}>
                      <span className={cx('sm-step-dot', step.state)} aria-hidden>{stateIcon(step)}</span>
                      <div className="sm-step-main">
                        <div className="sm-step-head">
                          <button type="button" className={cx('sm-step-open', selectedStep?.stepId === step.stepId && 'selected')}
                            aria-current={selectedStep?.stepId === step.stepId ? 'true' : undefined}
                            aria-label={`${step.title}, ${STEP_STATE_LABEL[step.state] || step.state}${step.skippedReason ? `, skipped: ${step.skippedReason}` : ''}`}
                            title={step.skippedReason || undefined}
                            onClick={() => setSelectedStepId(step.stepId)}>
                            <Icon size={15} aria-hidden /> <span>{step.title}</span>
                          </button>
                          <span className="pill">{STEP_STATE_LABEL[step.state] || step.state}</span>
                          {step.optional && <span className="pill">Optional</span>}
                        </div>
                        {step.skippedReason && <small className="dim">Skipped: {step.skippedReason}</small>}
                        {step.assessment && <small className="dim">{evidenceForStep(step)}{step.assessment.score !== null && step.assessment.score !== undefined ? ` · ${step.assessment.score}` : ''}</small>}
                        <div className="sm-actions">
                          {(step.state === 'ready' || step.state === 'needs_revision') && canEdit && (
                            <Button size="sm" variant="soft" loading={busy === `start:${step.stepId}`} disabled={busy !== null} onClick={() => void startStep(step)}>Start</Button>
                          )}
                          {step.state === 'submitted' && canEdit && (
                            <Button size="sm" variant="soft" loading={busy === `assess:${step.stepId}`} disabled={busy !== null} onClick={() => void assessStep(step)}>Assess</Button>
                          )}
                          {step.awaitingConfirm && isOwner && (
                            <Button size="sm" variant="soft" loading={busy === `confirm:${step.stepId}`} disabled={busy !== null} onClick={() => void confirmStep(step)}>Confirm teach-back</Button>
                          )}
                          {!['passed', 'skipped_with_reason', 'cancelled'].includes(step.state) && canEdit && (
                            <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => { setSkipStepId(step.stepId); setSkipReason(SKIP_REASONS[0]); }}>Skip…</Button>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </Card>
          </section>
        </div>
      )}

      {showFinalReview && pv && (
        <section aria-label="Final review">
          <div className="sm-section-title"><h2>Final review</h2></div>
          <Card className="sm-stack">
            <span className="field-label">Success criteria mapped to step evidence</span>
            <ul className="sm-check-list">
              {pv.plan.successCriteria.map((criterion, i) => {
                const mapped = steps.filter((s) => s.state === 'passed');
                return (
                  <li key={i}>
                    {mapped.length >= pv.plan.successCriteria.length ? <CheckCircle2 size={18} aria-hidden /> : <span className="sm-ready-dot" style={{ marginTop: 6 }} aria-hidden />}
                    <span>{criterion}</span>
                  </li>
                );
              })}
            </ul>
            <ul className="sm-check-list" aria-label="Step evidence">
              {steps.map((s) => (
                <li key={s.id}>
                  {s.state === 'passed' ? <Check size={17} aria-hidden /> : s.state === 'skipped_with_reason' ? <Minus size={17} aria-hidden /> : <span className="sm-ready-dot" style={{ marginTop: 6 }} aria-hidden />}
                  <span><b>{s.title}</b> — {evidenceForStep(s)}{s.optional ? ' (optional)' : ''}</span>
                </li>
              ))}
            </ul>
            <p className="sm-muted-note">Completion requires every required step passed (skipped optional steps are allowed). The review lists exact gaps when that rule is not met.</p>
            <div className="sm-actions">
              <Button loading={busy === 'complete-review'} disabled={busy !== null || !isOwner} onClick={() => void completeReview()} icon={<Eye size={15} aria-hidden />}>
                Request final review
              </Button>
              {!isOwner && <span className="sm-muted-note">Only the Space owner can request the final review.</span>}
            </div>
          </Card>
        </section>
      )}

      <section aria-label="Plan versions">
        <div className="sm-section-title">
          <h2>Version history</h2>
          <Button variant="ghost" size="sm" aria-expanded={showVersions} onClick={() => setShowVersions((v) => !v)}>{showVersions ? 'Hide versions' : 'Show versions'}</Button>
        </div>
        {showVersions && (
          <Card className="sm-stack">
            {plans.length === 0 ? (
              <p className="sm-muted-note">No version history was returned for this mission.</p>
            ) : (
              <>
                <div>
                  {[...plans].sort((a, b) => b.version - a.version).map((version) => (
                    <div key={version.id} className="sm-version-row">
                      <b className="sm-num">v{version.version}</b>
                      <span className="sm-mono" title={version.payloadHash}>{shortHash(version.payloadHash)}</span>
                      <span className="pill">{version.status}</span>
                      {version.source && <span className="pill">{version.source}</span>}
                      {version.version === mission.currentPlanVersion && <span className="pill pill-success">Current</span>}
                      {pendingPv && version.version === pendingPv.version && <span className="pill pill-warning">Pending</span>}
                      <span className="grow" />
                      <small className="dim">
                        {version.approval ? `Approved by ${shortId(version.approval.by)} · ${humanDate(version.approval.at)}` : version.createdAt ? humanDate(version.createdAt) : ''}
                      </small>
                    </div>
                  ))}
                </div>
                {versionDiff && prevPlan && currentPlan && (
                  <div className="sm-stack" aria-label="Diff of current versus previous plan">
                    <h3>Diff: v{prevPlan.version} → v{currentPlan.version}</h3>
                    {versionDiff.added.length > 0 && <div className="sm-diff-group"><h4>Added</h4>{versionDiff.added.map((t) => <p key={t}><Plus size={14} aria-hidden /> {t}</p>)}</div>}
                    {versionDiff.removed.length > 0 && <div className="sm-diff-group"><h4>Removed</h4>{versionDiff.removed.map((t) => <p key={t}><Minus size={14} aria-hidden /> {t}</p>)}</div>}
                    {versionDiff.changed.length > 0 && <div className="sm-diff-group"><h4>Changed</h4>{versionDiff.changed.map((c) => <p key={c.title}>{c.title} — {c.fields.join(', ')}</p>)}</div>}
                    {versionDiff.reordered && <p className="sm-muted-note">Common steps were reordered.</p>}
                    {!versionDiff.added.length && !versionDiff.removed.length && !versionDiff.changed.length && !versionDiff.reordered && <p className="sm-muted-note">No step changes between these versions.</p>}
                  </div>
                )}
              </>
            )}
          </Card>
        )}
      </section>

      <section aria-label="Mission events">
        <div className="sm-section-title"><h2>Activity</h2><Button variant="ghost" size="sm" onClick={() => void load({ quiet: true })}>Refresh</Button></div>
        <Card>
          {(events.length ? events : detail.events).length === 0 ? (
            <p className="sm-muted-note">No activity recorded yet.</p>
          ) : (
            <ul className="sm-event-list">
              {[...(events.length ? events : detail.events)].sort((a, b) => a.sequence - b.sequence).map((event) => {
                const stepTitle = event.stepId ? (stepsById.get(event.stepId)?.title || planStepsById.get(event.stepId)?.title) : null;
                return (
                  <li key={event.id}>
                    <b>{event.type.replace(/_/g, ' ')}</b>
                    {stepTitle && <span>{stepTitle}</span>}
                    <span className="dim">{event.actorId === user?.id ? 'You' : shortId(event.actorId)}</span>
                    <span className="grow" />
                    <small className="dim sm-num">{timeAgo(event.createdAt)} · #{event.sequence}</small>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </section>

      {/* ---------------------------------------------------------------- sheets */}
      <Sheet open={skipStepId !== null} onClose={() => setSkipStepId(null)} title="Skip this step?" eyebrow="Step control"
        footer={(
          <>
            <Button variant="ghost" onClick={() => setSkipStepId(null)}>Keep step</Button>
            <Button variant="danger" loading={busy !== null} disabled={busy !== null} onClick={() => void skipStep()}>Confirm skip</Button>
          </>
        )}>
        <div className="sm-sheet-copy">
          <p><b>{skipTarget?.title}</b> will be marked skipped with your reason.</p>
          {!skipTarget?.optional && <Banner tone="warning" title="Required step">Skipping a required step leaves a gap at final review — completion will list it exactly.</Banner>}
          <div>
            <span className="field-label" id="skip-reason-label">Reason</span>
            <RadioGroup
              className="sm-skip-chips"
              style={{ marginTop: 8 }}
              ariaLabelledBy="skip-reason-label"
              options={SKIP_REASONS.map((reason) => ({ value: reason, label: reason }))}
              value={skipReason}
              onChange={(value) => setSkipReason(value)}
              optionClassName={(_option, selected) => cx('chip', selected && 'active')}
            />
          </div>
          <Textarea label="Add a note (optional)" value={skipNote} onChange={(e) => setSkipNote(e.target.value)} rows={3} maxLength={400} placeholder="Only include what helps your future self…" />
        </div>
      </Sheet>

      <Sheet open={adaptOpen} onClose={() => setAdaptOpen(false)} title="Adapt this plan" eyebrow="Mission adaptation" className="sky-route-change"
        footer={(
          <>
            <Button variant="ghost" onClick={() => setAdaptOpen(false)}>Not now</Button>
            <Button loading={busy === 'adapt'} disabled={busy !== null || adaptReason.trim().length < 3} onClick={() => void submitAdapt()} icon={<Sparkles size={15} aria-hidden />}>Propose adaptation</Button>
          </>
        )}>
        <div className="sm-sheet-copy">
          <p>Describe what should change and why. EduSwarm will propose a new plan version with a step-by-step diff for your approval — passed steps keep their evidence and version.</p>
          <Textarea label="Reason for adapting" value={adaptReason} onChange={(e) => setAdaptReason(e.target.value)} rows={4} maxLength={1000} placeholder="e.g. The teach-back felt redundant; add a review checkpoint instead" />
          {jobNote && <p role="status">{jobNote}</p>}
        </div>
      </Sheet>

      <Sheet open={controlSheet !== null} onClose={() => setControlSheet(null)} title={controlSheet === 'pause' ? 'Pause this mission?' : 'Cancel this mission?'} eyebrow="Mission control"
        footer={(
          <>
            <Button variant="ghost" onClick={() => setControlSheet(null)}>Keep mission</Button>
            {controlSheet === 'pause' && <Button loading={busy === 'pause'} disabled={busy !== null} onClick={() => void pauseMission()}>Pause mission</Button>}
            {controlSheet === 'cancel' && <Button variant="danger" loading={busy === 'cancel-mission'} disabled={busy !== null} onClick={() => void cancelMission()}>Cancel mission</Button>}
          </>
        )}>
        <div className="sm-sheet-copy">
          {controlSheet === 'pause' && <p>Pausing saves everything exactly as it is. No background work runs while you are away, and you can resume when you return.</p>}
          {controlSheet === 'cancel' && <p>Cancelling stops this mission and cancels its unfinished steps. Passed steps remain in your history, but the mission cannot be resumed.</p>}
        </div>
      </Sheet>

    </div>
  );
}
