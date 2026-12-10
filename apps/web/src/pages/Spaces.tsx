/**
 * Spaces (Part III) — list, a three-step create flow (goal → design job →
 * review/approve), and a space detail (next step, missions, sources,
 * members, settings, lifecycle). The design job never creates a space:
 * creation posts the reviewed config, bound by draftHash when unedited.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Archive, ArrowLeft, ArrowRight, Check, Clock, FolderOpen, Link2, Plus, ShieldAlert, Sparkles, Target, Trash2, Unlink, UserPlus, Users,
} from 'lucide-react';
import { useApp } from '../app/store';
import { ApiError, apiDelete, apiGet, apiPatch, apiPost } from '../lib/api';
import {
  apiErrorText, isVersionConflict, jobFailureText, pollSpaceJob,
  type MissionListItem, type SpaceConfig, type SpaceDetail, type SpaceLevel, type SpaceRole, type SpaceTemplate, type StoredSpace,
} from '../lib/missions';
import { cx, formatMinutes, humanDate, newIdempotencyKey, timeAgo } from '../lib/format';
import { Sheet } from '../motion/primitives';
import { Banner, Button, Card, Chip, Empty, Input, RadioGroup, Select, Skeleton, Textarea, useToast } from '../components/primitives';
import type { StoredSource } from '../components/sources/types';
import { KIND_LABEL, MISSION_STATUS_LABEL } from '../lib/missions';
import { Bar } from '../motion/primitives';

type View = { kind: 'list' } | { kind: 'create' } | { kind: 'detail'; id: string };

const LEVELS: Array<{ id: SpaceLevel; label: string }> = [
  { id: 'beginner', label: 'Beginner' }, { id: 'intermediate', label: 'Intermediate' }, { id: 'advanced', label: 'Advanced' },
];

function roleLabel(role?: SpaceRole | string): string {
  if (role === 'owner') return 'Owner';
  if (role === 'editor') return 'Editor';
  if (role === 'viewer') return 'Viewer';
  return 'Member';
}

function DesignerNote({ source, note }: { source?: string; note?: string }) {
  if (!note) return null;
  return (
    <Banner icon={<Sparkles size={16} aria-hidden />} title={source === 'llm' ? 'Designed for your goal' : 'Draft from the closest template'}>
      {note}
    </Banner>
  );
}

export function Spaces() {
  const { guest, openSignIn, navigate } = useApp();
  const [view, setView] = useState<View>(() => {
    try {
      const pending = sessionStorage.getItem('eduswarm.pendingSpaceId');
      if (pending) { sessionStorage.removeItem('eduswarm.pendingSpaceId'); return { kind: 'detail', id: pending }; }
      if (sessionStorage.getItem('eduswarm.newSpace')) { sessionStorage.removeItem('eduswarm.newSpace'); return { kind: 'create' }; }
    } catch { /* private mode */ }
    return { kind: 'list' };
  });

  if (guest) {
    return (
      <Card>
        <Empty
          icon={<ShieldAlert size={26} />}
          title="Sign in to use Spaces"
          text="Spaces, missions and their sources live on your account. Sign in to create a Space around your goal."
          action={<Button onClick={() => openSignIn(true)}>Sign in</Button>}
        />
      </Card>
    );
  }

  if (view.kind === 'create') {
    return <SpaceCreate onCancel={() => setView({ kind: 'list' })} onCreated={(id) => setView({ kind: 'detail', id })} />;
  }
  if (view.kind === 'detail') {
    return (
      <SpaceDetail
        spaceId={view.id}
        onBack={() => setView({ kind: 'list' })}
        onOpenMission={(missionId) => {
          try { sessionStorage.setItem('eduswarm.pendingMissionId', missionId); } catch { /* private mode */ }
          navigate('missions');
        }}
        onNewMission={(spaceId) => {
          try { sessionStorage.setItem('eduswarm.newMissionSpaceId', spaceId); } catch { /* private mode */ }
          navigate('missions');
        }}
      />
    );
  }
  return <SpaceList onOpen={(id) => setView({ kind: 'detail', id })} onCreate={() => setView({ kind: 'create' })} />;
}

/* ------------------------------------------------------------------- list */

function SpaceList({ onOpen, onCreate }: { onOpen: (id: string) => void; onCreate: () => void }) {
  const { user } = useApp();
  const [items, setItems] = useState<StoredSpace[]>([]);
  const [templates, setTemplates] = useState<SpaceTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [auth, setAuth] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiGet('/api/spaces?limit=100');
      setItems(Array.isArray(data?.items) ? data.items : []);
      setAuth(false);
    } catch (e) {
      if ((e as ApiError)?.status === 401) setAuth(true);
      else setError(apiErrorText(e, 'Your Spaces could not be loaded.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    let alive = true;
    apiGet('/api/spaces/templates')
      .then((data) => { if (alive) setTemplates(Array.isArray(data) ? data : []); })
      .catch(() => { /* templates are an enhancement to the empty state */ });
    return () => { alive = false; };
  }, []);

  const active = items.filter((s) => s.status !== 'archived');
  const archived = items.filter((s) => s.status === 'archived');

  const card = (space: StoredSpace) => {
    const mine = space.ownerId === user?.id;
    return (
      <Card key={space.id} className="sm-card-button card-interactive" role="button" tabIndex={0}
        onClick={() => onOpen(space.id)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(space.id); } }}
        aria-label={`Open space ${space.title}`}>
        <div className="row wrap">
          <span className="pill pill-accent"><FolderOpen size={13} aria-hidden /> Space</span>
          <span className={cx('pill', mine ? 'pill-success' : '')}>{mine ? 'Owner' : 'Member'}</span>
          {space.status === 'archived' && <span className="pill">Archived</span>}
          <span className="grow" />
          <small className="dim sm-num">{timeAgo(space.updatedAt)}</small>
        </div>
        <h3 style={{ marginTop: 8 }}>{space.title}</h3>
        <p className="sm-goal-snippet clamp-2">{space.goal}</p>
        <div className="sm-chips" aria-label="Domains">
          {space.domains.slice(0, 4).map((d) => <span key={d} className="pill">{d}</span>)}
          {space.domains.length > 4 && <span className="pill">+{space.domains.length - 4} more</span>}
        </div>
        <p className="dim">{space.level ? `${space.level} · ` : ''}{formatMinutes(space.weeklyMinutes)}/week · {space.sourceIds.length} source{space.sourceIds.length === 1 ? '' : 's'} linked</p>
      </Card>
    );
  };

  return (
    <>
      <div className="page-head sky-island-banner">
        <div>
          <span className="sky-mono-code">Atlas · Islands</span>
          <p className="eyebrow">Learn · Spaces</p>
          <h1>Your Spaces</h1>
          <p className="lead">A Space is the long-lived home for one goal — its missions, linked sources and weekly rhythm.</p>
        </div>
        <div className="sm-actions">
          <Button icon={<Plus size={16} aria-hidden />} onClick={onCreate}>New Space</Button>
        </div>
      </div>

      {auth ? (
        <Card><Empty icon={<ShieldAlert size={26} />} title="Sign in to see your Spaces" text="Spaces are tied to your account. Sign in, then retry." action={<Button variant="secondary" onClick={() => void load()}>Retry</Button>} /></Card>
      ) : loading ? (
        <div className="sm-grid" aria-busy="true" aria-label="Loading your Spaces"><Skeleton kind="card" /><Skeleton kind="card" /><Skeleton kind="card" /></div>
      ) : error ? (
        <Card><Empty icon={<ShieldAlert size={26} />} title="Your Spaces could not be loaded" text={error} action={<Button variant="secondary" onClick={() => void load()}>Retry</Button>} /></Card>
      ) : items.length === 0 ? (
        <div className="sm-stack">
          <Card>
            <Empty
              icon={<FolderOpen size={26} />}
              title="No Spaces yet"
              text="Describe a goal and EduSwarm drafts a Space around it — domains, level and a weekly rhythm you can edit before anything is created. Or start from a curated template."
              action={<Button icon={<Sparkles size={16} aria-hidden />} onClick={onCreate}>Describe a goal</Button>}
            />
          </Card>
          {templates.length > 0 && (
            <section aria-label="Space templates">
              <div className="sm-section-title"><h2>Start from a template</h2></div>
              <div className="sm-grid">
                {templates.map((t) => (
                  <Card key={t.templateId}>
                    <span className="pill pill-accent">{t.title}</span>
                    <p className="sm-goal-snippet" style={{ marginTop: 8 }}>{t.goalText}</p>
                    <div className="sm-actions" style={{ marginTop: 10 }}>
                      <Button size="sm" variant="secondary" onClick={onCreate}>Use template</Button>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        <div className="sm-stack">
          <h2 className="sr-only">Active spaces</h2>
          <div className="sm-grid">{active.map(card)}</div>
          {archived.length > 0 && (
            <section aria-label="Archived spaces">
              <div className="sm-section-title">
                <h2>Archived</h2>
                <Button variant="ghost" size="sm" aria-expanded={showArchived} onClick={() => setShowArchived((v) => !v)}>
                  {showArchived ? 'Hide archived' : `Show ${archived.length} archived`}
                </Button>
              </div>
              {showArchived && <div className="sm-grid">{archived.map(card)}</div>}
            </section>
          )}
        </div>
      )}
    </>
  );
}

/* ----------------------------------------------------------------- create */

type DraftSource = 'design' | 'template' | 'manual';
type DraftState = { config: SpaceConfig; draftHash?: string; source: DraftSource; designSource?: string; note?: string; templateId?: string; templateConfig?: SpaceConfig };

function blankConfig(goal = ''): SpaceConfig {
  return { title: '', goal, domains: [], level: 'beginner', weeklyMinutes: 300 };
}

function SpaceCreate({ onCancel, onCreated }: { onCancel: () => void; onCreated: (id: string) => void }) {
  const { topics, setActiveSpace, refreshSpaces } = useApp();
  const { toast } = useToast();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [goalText, setGoalText] = useState('');
  const [showDetails, setShowDetails] = useState(false);
  const [ansLevel, setAnsLevel] = useState('');
  const [ansMinutes, setAnsMinutes] = useState('');
  const [ansDeadline, setAnsDeadline] = useState('');
  const [ansStack, setAnsStack] = useState('');
  const [templates, setTemplates] = useState<SpaceTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [designing, setDesigning] = useState(false);
  const [designError, setDesignError] = useState('');
  const [designNote, setDesignNote] = useState('');
  const [lastJobId, setLastJobId] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftState | null>(null);
  const [form, setForm] = useState<SpaceConfig>(() => blankConfig());
  const [customDomain, setCustomDomain] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const pollAlive = useRef(true);
  useEffect(() => { pollAlive.current = true; return () => { pollAlive.current = false; }; }, []);

  useEffect(() => {
    let alive = true;
    apiGet('/api/spaces/templates')
      .then((data) => { if (alive) setTemplates(Array.isArray(data) ? data : []); })
      .catch(() => { /* design still works without the template list */ });
    return () => { alive = false; };
  }, []);

  const catalogModules = [...new Set([...topics.map((t) => t.module), ...form.domains])];
  const selectedTemplate = templates.find((t) => t.templateId === selectedTemplateId) || null;

  const finishDesignPoll = useCallback(async (jobId: string) => {
    setDesigning(true);
    setDesignError('');
    setDesignNote('Designing your Space…');
    try {
      const job = await pollSpaceJob(jobId, {
        onTick: (j) => { if (pollAlive.current) setDesignNote(j.status === 'running' ? 'Designing your Space…' : 'Queued…'); },
      });
      if (!pollAlive.current) return;
      if (job.timedOut) {
        setDesignNote('Still designing in the background. Check again in a moment.');
        setLastJobId(jobId);
        return;
      }
      if (job.status === 'completed' && job.result?.draftConfig) {
        const cfg = job.result.draftConfig;
        setDraft({ config: cfg, draftHash: job.result.draftHash, source: 'design', designSource: job.result.source, note: job.result.note, templateId: job.result.templateId });
        setForm({ ...cfg, domains: [...cfg.domains] });
        setStep(3);
      } else if (job.status === 'cancelled') {
        setDesignError('The design was cancelled. You can design again or create the Space manually below.');
      } else {
        setDesignError(jobFailureText(job));
      }
    } catch (e) {
      if (pollAlive.current) setDesignError(apiErrorText(e, 'The design job could not be checked.'));
    } finally {
      if (pollAlive.current) setDesigning(false);
    }
  }, []);

  const startDesign = async () => {
    const goal = goalText.trim();
    if (goal.length < 10) { setDesignError('Describe the goal in a sentence or two (at least 10 characters).'); return; }
    const answers: Record<string, unknown> = {};
    if (ansLevel) answers.level = ansLevel;
    const mins = Number(ansMinutes);
    if (ansMinutes && Number.isFinite(mins)) answers.weeklyMinutes = Math.floor(mins);
    if (ansDeadline) answers.deadline = ansDeadline;
    if (ansStack.trim()) answers.stack = ansStack.trim();
    setDesignError('');
    setStep(2);
    try {
      const data = await apiPost('/api/spaces/design', { goalText: goal, answers },
        { headers: { 'Idempotency-Key': newIdempotencyKey('space-design') } });
      if (!data?.jobId) throw new Error('The design did not start. Please retry.');
      setLastJobId(data.jobId);
      void finishDesignPoll(String(data.jobId));
    } catch (e) {
      setStep(1);
      setDesignError(apiErrorText(e, 'The design could not be started.'));
    }
  };

  const cancelDesign = async () => {
    if (!lastJobId) return;
    try { await apiPost(`/api/spaces/jobs/${encodeURIComponent(lastJobId)}/cancel`, {}); } catch { /* poll will surface state */ }
    setDesignNote('Cancelling…');
  };

  const reviewTemplate = (tpl: SpaceTemplate) => {
    setSelectedTemplateId(tpl.templateId);
    setDraft({ config: tpl.config, source: 'template', templateId: tpl.templateId, templateConfig: tpl.config });
    setForm({ ...tpl.config, domains: [...tpl.config.domains] });
    setDesignError('');
    setStep(3);
  };

  const manualForm = () => {
    setDraft({ config: blankConfig(goalText.trim()), source: 'manual' });
    setForm({ ...blankConfig(goalText.trim()), domains: [] });
    setSelectedTemplateId(null);
    setDesignError('');
    setStep(3);
  };

  const toggleDomain = (d: string) => {
    setForm((prev) => ({ ...prev, domains: prev.domains.includes(d) ? prev.domains.filter((x) => x !== d) : [...prev.domains, d] }));
  };

  const formValid = form.title.trim().length >= 3 && form.goal.trim().length >= 10 && form.domains.length >= 1
    && form.weeklyMinutes >= 30 && form.weeklyMinutes <= 10000;

  const approve = async () => {
    if (!formValid || creating) return;
    setCreating(true);
    setCreateError('');
    const config: SpaceConfig = {
      title: form.title.trim(), goal: form.goal.trim(), domains: [...new Set(form.domains.map((d) => d.trim()).filter(Boolean))],
      level: form.level, weeklyMinutes: Math.floor(form.weeklyMinutes),
      ...(form.templateId ? { templateId: form.templateId } : {}),
    };
    let body: Record<string, unknown>;
    const sameAs = (a?: SpaceConfig) => a && JSON.stringify({ ...a, domains: [...(a.domains || [])].sort() }) === JSON.stringify({ ...config, domains: [...config.domains].sort() });
    if (draft?.source === 'template' && draft.templateId && sameAs(draft.templateConfig || draft.config)) {
      body = { templateId: draft.templateId };
    } else if (draft?.source === 'design' && draft.draftHash && sameAs(draft.config)) {
      body = { config, draftHash: draft.draftHash };
    } else {
      // Edited (or manual) drafts create without a hash — the API accepts manual creates.
      body = { config };
    }
    try {
      const space = (await apiPost('/api/spaces', body, { headers: { 'Idempotency-Key': newIdempotencyKey('space-create') } })) as StoredSpace;
      await refreshSpaces();
      setActiveSpace(space.id);
      toast({ text: 'Space created.', tone: 'success' });
      onCreated(space.id);
    } catch (e) {
      setCreateError(apiErrorText(e, 'The Space could not be created.'));
      toast({ text: apiErrorText(e, 'The Space could not be created.'), tone: 'error' });
    } finally {
      setCreating(false);
    }
  };

  const stepper = (
    <ol className="sm-stepper" aria-label="Create a Space steps">
      {[{ n: 1, label: 'Your goal' }, { n: 2, label: 'Design' }, { n: 3, label: 'Review & create' }].map((s) => (
        <li key={s.n} className={cx(step === s.n && 'active', step > s.n && 'done')} aria-current={step === s.n ? 'step' : undefined}>
          <span className="sm-stepper-num" aria-hidden>{step > s.n ? <Check size={14} /> : s.n}</span>{s.label}
        </li>
      ))}
    </ol>
  );

  return (
    <div className="sm-stack">
      <div className="page-head">
        <div>
          <p className="eyebrow">Spaces · New Space</p>
          <h1>Create a Space</h1>
          <p className="lead">Nothing is created until you review and approve the draft.</p>
        </div>
        <div className="sm-actions"><Button variant="ghost" icon={<ArrowLeft size={15} aria-hidden />} onClick={onCancel}>Back to Spaces</Button></div>
      </div>
      {stepper}

      {step === 1 && (
        <Card className="sm-stack">
          <Textarea
            label="What do you want to achieve?"
            hint="A sentence or two — for example “Crack GATE Computer Science with structured topic coverage”."
            value={goalText}
            onChange={(e) => setGoalText(e.target.value)}
            rows={4}
            maxLength={1000}
            placeholder="Describe the goal for this Space…"
          />
          <div>
            <Button variant="ghost" size="sm" aria-expanded={showDetails} onClick={() => setShowDetails((v) => !v)}>
              {showDetails ? 'Hide details' : 'Add details (optional)'}
            </Button>
            {showDetails && (
              <div className="sm-form-grid" style={{ marginTop: 10 }}>
                <Select label="Your level" value={ansLevel} onChange={(e) => setAnsLevel(e.target.value)}>
                  <option value="">Not sure yet</option>
                  {LEVELS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
                </Select>
                <Input label="Minutes per week" type="number" min={30} max={10000} value={ansMinutes} onChange={(e) => setAnsMinutes(e.target.value)} placeholder="300" />
                <Input label="Deadline (optional)" type="date" value={ansDeadline} onChange={(e) => setAnsDeadline(e.target.value)} />
                <Input label="Stack / context (optional)" value={ansStack} onChange={(e) => setAnsStack(e.target.value)} maxLength={300} placeholder="e.g. React + Node, or GATE syllabus" />
              </div>
            )}
          </div>
          {designError && <Banner tone="error" title="Design could not start">{designError}</Banner>}
          <div className="sm-actions">
            <Button icon={<Sparkles size={16} aria-hidden />} disabled={goalText.trim().length < 10} onClick={() => void startDesign()}>
              Design my Space
            </Button>
            <Button variant="secondary" onClick={manualForm}>Create manually</Button>
          </div>

          {templates.length > 0 && (
            <section aria-label="Start from a template" className="sm-stack">
              <div className="sm-section-title"><h2>Start from a template</h2></div>
              <RadioGroup
                ariaLabel="Space templates"
                className="sm-stack"
                options={templates.map((tpl) => ({ value: tpl.templateId, label: tpl.title }))}
                value={selectedTemplateId || ''}
                onChange={(value) => setSelectedTemplateId(value)}
                optionClassName={(_option, selected) => cx('sm-radio-card', selected && 'selected')}
                renderOption={(option) => {
                  const tpl = templates.find((item) => item.templateId === option.value);
                  return (
                    <>
                      <span className="sm-radio-dot" aria-hidden />
                      <span className="sm-radio-copy"><b>{tpl?.title}</b><small>{tpl?.goalText}</small></span>
                    </>
                  );
                }}
              />
              {selectedTemplate && (
                <div className="sm-actions">
                  <Button variant="secondary" disabled={!selectedTemplate} onClick={() => reviewTemplate(selectedTemplate)}>
                    Review template <ArrowRight size={15} aria-hidden />
                  </Button>
                </div>
              )}
            </section>
          )}
        </Card>
      )}

      {step === 2 && (
        <Card className="sm-stack" aria-busy={designing}>
          <h2>{designNote || 'Designing…'}</h2>
          <p className="sm-muted-note">EduSwarm is drafting title, goal, domains, level and weekly rhythm. You will review and edit everything before a Space exists.</p>
          <div className="sm-actions">
            <span className="spinner" aria-hidden />
            <span role="status">{designing ? 'Working…' : ''}</span>
            <Button variant="secondary" size="sm" disabled={!lastJobId} onClick={() => void cancelDesign()}>Cancel design</Button>
          </div>
          {designError && (
            <>
              <Banner tone="error" title="Design did not finish">{designError}</Banner>
              <div className="sm-actions">
                <Button variant="secondary" onClick={() => { setStep(1); setDesignError(''); }}>Try again</Button>
                <Button variant="ghost" onClick={manualForm}>Create manually</Button>
              </div>
            </>
          )}
        </Card>
      )}

      {step === 3 && (
        <div className="sm-stack">
          {draft?.note && <DesignerNote source={draft.designSource} note={draft.note} />}
          {draft?.source === 'template' && <Banner title="Template draft">This starts from the {draft.templateId} template. Edit freely — creating an edited copy is a manual Space.</Banner>}
          {draft?.source === 'manual' && <Banner title="Manual draft">Fill this in yourself. Manual Spaces are created without a design hash.</Banner>}
          {draft?.source === 'design' && !draft.note && <p className="sm-muted-note">Editing this draft creates it as a manual Space (no design hash) — that is fine, nothing is lost.</p>}
          <Card className="sm-stack">
            <h2>Review your Space</h2>
            <div className="sm-form-grid">
              <div className="sm-span2">
                <Input label="Title" value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} maxLength={160} placeholder="e.g. GATE CSE" error={form.title.trim().length > 0 && form.title.trim().length < 3 ? 'Title needs at least 3 characters.' : undefined} />
              </div>
              <div className="sm-span2">
                <Textarea label="Goal" value={form.goal} onChange={(e) => setForm((p) => ({ ...p, goal: e.target.value }))} rows={4} maxLength={1000} />
              </div>
              <Select label="Level" value={form.level} onChange={(e) => setForm((p) => ({ ...p, level: e.target.value as SpaceLevel }))}>
                {LEVELS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
              </Select>
              <Input label="Minutes per week" type="number" min={30} max={10000} value={form.weeklyMinutes} onChange={(e) => setForm((p) => ({ ...p, weeklyMinutes: Number(e.target.value) }))} error={form.weeklyMinutes < 30 || form.weeklyMinutes > 10000 ? 'Between 30 and 10,000 minutes.' : undefined} />
            </div>
            <div className="sm-stack">
              <span className="field-label">Domains</span>
              <div className="sm-chips" role="group" aria-label="Domain topics">
                {catalogModules.map((d) => (
                  <Chip key={d} active={form.domains.includes(d)} aria-pressed={form.domains.includes(d)} onClick={() => toggleDomain(d)}>{d}</Chip>
                ))}
              </div>
              <div className="sm-actions">
                <div className="grow">
                  <Input label="Add a domain" value={customDomain} onChange={(e) => setCustomDomain(e.target.value)} maxLength={80} placeholder="e.g. Operating Systems" />
                </div>
                <Button variant="secondary" size="sm" disabled={!customDomain.trim()} onClick={() => { const d = customDomain.trim(); if (d && !form.domains.includes(d)) setForm((p) => ({ ...p, domains: [...p.domains, d] })); setCustomDomain(''); }}>
                  Add domain
                </Button>
              </div>
              {form.domains.length === 0 && <p className="field-error" role="alert">Pick at least one domain.</p>}
            </div>
            {form.templateId && <p className="sm-mono">Template: {form.templateId}</p>}
            {draft?.draftHash && <p className="sm-mono">Draft hash: {draft.draftHash.slice(0, 16)}…</p>}
            {createError && <Banner tone="error" title="The Space could not be created">{createError}</Banner>}
            <div className="sm-actions">
              <Button loading={creating} disabled={!formValid || creating} onClick={() => void approve()}>
                {creating ? 'Creating…' : 'Approve & create'}
              </Button>
              <Button variant="ghost" onClick={() => { setStep(1); setCreateError(''); }}>Back to goal</Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------- detail */

function mergeSpace(detail: SpaceDetail, updated: StoredSpace): SpaceDetail {
  return { ...updated, role: detail.role, members: detail.members };
}

function SpaceDetail({ spaceId, onBack, onOpenMission, onNewMission }: {
  spaceId: string; onBack: () => void; onOpenMission: (id: string) => void; onNewMission: (spaceId: string) => void;
}) {
  const { user, navigate, setActiveSpace, refreshSpaces, activeSpaceId } = useApp();
  const { toast } = useToast();
  const [detail, setDetail] = useState<SpaceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [missions, setMissions] = useState<MissionListItem[]>([]);
  const [missionsError, setMissionsError] = useState('');
  const [sources, setSources] = useState<StoredSource[]>([]);
  const [title, setTitle] = useState('');
  const [goal, setGoal] = useState('');
  const [weekly, setWeekly] = useState(300);
  const [conflict, setConflict] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmKind, setConfirmKind] = useState<'archive' | 'restore' | 'delete' | null>(null);
  const [removeMemberId, setRemoveMemberId] = useState<string | null>(null);
  const [memberUserId, setMemberUserId] = useState('');
  const [memberRole, setMemberRole] = useState<'editor' | 'viewer'>('editor');
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkChosen, setLinkChosen] = useState<Set<string>>(new Set());
  const alive = useRef(true);
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const space = (await apiGet(`/api/spaces/${encodeURIComponent(spaceId)}`)) as SpaceDetail;
      if (!alive.current) return;
      setDetail(space);
      setTitle(space.title);
      setGoal(space.goal);
      setWeekly(space.weeklyMinutes);
      setNotFound(false);
      setConflict(false);
    } catch (e) {
      if (!alive.current) return;
      if ((e as ApiError)?.status === 404) setNotFound(true);
      else setError(apiErrorText(e, 'This Space could not be loaded.'));
    } finally {
      if (alive.current) setLoading(false);
    }
  }, [spaceId]);

  const loadMissions = useCallback(async () => {
    setMissionsError('');
    try {
      const data = await apiGet(`/api/missions?spaceId=${encodeURIComponent(spaceId)}&summary=next&limit=100`);
      if (alive.current) setMissions(Array.isArray(data?.items) ? data.items : []);
    } catch (e) {
      if (alive.current) setMissionsError(apiErrorText(e, 'Missions for this Space could not be loaded.'));
    }
  }, [spaceId]);

  useEffect(() => { void load(); void loadMissions(); }, [load, loadMissions]);
  useEffect(() => {
    let ok = true;
    apiGet('/api/sources?limit=100')
      .then((data) => { if (ok) setSources(Array.isArray(data?.items) ? data.items : []); })
      .catch(() => { /* picker shows an honest empty note */ });
    return () => { ok = false; };
  }, []);

  const role = detail?.role;
  const isOwner = role === 'owner';
  const canEdit = role === 'owner' || role === 'editor';
  const sourceTitle = (id: string) => sources.find((s) => s.id === id)?.title || `Source ${id.slice(0, 8)}…`;
  const activeMissions = missions.filter((m) => ['active', 'ready', 'evaluating', 'needs_revision'].includes(m.status));
  const nextMission = missions.find((m) => m.nextStep) || null;

  const saveSettings = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!detail || busy) return;
    const prev = detail;
    setBusy('settings');
    setConflict(false);
    setDetail({ ...prev, title: title.trim(), goal: goal.trim(), weeklyMinutes: weekly });
    try {
      const updated = (await apiPatch(`/api/spaces/${encodeURIComponent(spaceId)}`, {
        title: title.trim(), goal: goal.trim(), weeklyMinutes: Math.floor(weekly), expectedVersion: prev.version,
      })) as StoredSpace;
      if (alive.current) { setDetail((cur) => (cur ? mergeSpace(cur, updated) : cur)); toast({ text: 'Space settings saved.', tone: 'success' }); void refreshSpaces(); }
    } catch (e) {
      if (alive.current) {
        setDetail(prev); setTitle(prev.title); setGoal(prev.goal); setWeekly(prev.weeklyMinutes);
        if (isVersionConflict(e)) setConflict(true);
        else toast({ text: apiErrorText(e, 'Settings could not be saved.'), tone: 'error' });
      }
    } finally {
      if (alive.current) setBusy(null);
    }
  };

  const applyLifecycle = async (kind: 'archive' | 'restore') => {
    if (!detail || busy) return;
    const prev = detail;
    setBusy(kind);
    setDetail({ ...prev, status: kind === 'archive' ? 'archived' : 'active' });
    try {
      const updated = (await apiPost(`/api/spaces/${encodeURIComponent(spaceId)}/${kind}`, { expectedVersion: prev.version })) as StoredSpace;
      if (alive.current) { setDetail((cur) => (cur ? mergeSpace(cur, updated) : cur)); toast({ text: kind === 'archive' ? 'Space archived.' : 'Space restored.', tone: 'success' }); void refreshSpaces(); }
    } catch (e) {
      if (alive.current) {
        setDetail(prev);
        if (isVersionConflict(e)) setConflict(true);
        else toast({ text: apiErrorText(e, 'That change could not be saved.'), tone: 'error' });
      }
    } finally {
      if (alive.current) setBusy(null);
      setConfirmKind(null);
    }
  };

  const deleteSpace = async () => {
    if (!detail || busy) return;
    setBusy('delete');
    try {
      await apiDelete(`/api/spaces/${encodeURIComponent(spaceId)}`, { body: { confirm: true } });
      await refreshSpaces();
      toast({ text: 'Space deleted. Linked sources were kept.', tone: 'success' });
      onBack();
      window.requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: false }));
    } catch (e) {
      toast({ text: apiErrorText(e, 'The Space could not be deleted.'), tone: 'error' });
      setBusy(null);
      setConfirmKind(null);
    }
  };

  const unlinkSource = async (sourceId: string) => {
    if (!detail || busy) return;
    const prev = detail;
    setBusy(`unlink:${sourceId}`);
    setDetail({ ...prev, sourceIds: prev.sourceIds.filter((id) => id !== sourceId) });
    try {
      const updated = (await apiDelete(`/api/spaces/${encodeURIComponent(spaceId)}/sources/${encodeURIComponent(sourceId)}`)) as StoredSpace;
      if (alive.current) setDetail((cur) => (cur ? mergeSpace(cur, updated) : cur));
    } catch (e) {
      if (alive.current) { setDetail(prev); toast({ text: apiErrorText(e, 'The source could not be unlinked.'), tone: 'error' }); }
    } finally {
      if (alive.current) setBusy(null);
    }
  };

  const linkSources = async () => {
    if (!detail || busy || !linkChosen.size) return;
    setBusy('link');
    try {
      let cur = detail;
      for (const sourceId of linkChosen) {
        cur = mergeSpace(cur, (await apiPost(`/api/spaces/${encodeURIComponent(spaceId)}/sources`, { sourceId })) as StoredSpace);
      }
      if (alive.current) { setDetail(cur); setLinkChosen(new Set()); setLinkOpen(false); toast({ text: 'Sources linked.', tone: 'success' }); void refreshSpaces(); }
    } catch (e) {
      toast({ text: apiErrorText(e, 'A source could not be linked.'), tone: 'error' });
      void load();
    } finally {
      if (alive.current) setBusy(null);
    }
  };

  const addMember = async (event: React.FormEvent) => {
    event.preventDefault();
    const target = memberUserId.trim();
    if (!target || busy) return;
    setBusy('member-add');
    try {
      await apiPost(`/api/spaces/${encodeURIComponent(spaceId)}/members`, { userId: target, role: memberRole });
      setMemberUserId('');
      toast({ text: 'Member added.', tone: 'success' });
      void load();
    } catch (e) {
      toast({ text: apiErrorText(e, 'That member could not be added.'), tone: 'error' });
    } finally {
      if (alive.current) setBusy(null);
    }
  };

  const removeMember = async (targetId: string) => {
    setBusy(`member-remove:${targetId}`);
    try {
      await apiDelete(`/api/spaces/${encodeURIComponent(spaceId)}/members/${encodeURIComponent(targetId)}`);
      toast({ text: 'Member removed.' });
      void load();
    } catch (e) {
      toast({ text: apiErrorText(e, 'That member could not be removed.'), tone: 'error' });
    } finally {
      if (alive.current) setBusy(null);
      setRemoveMemberId(null);
    }
  };

  if (loading && !detail) {
    return <div className="sm-stack" aria-busy="true" aria-label="Loading this Space"><Skeleton kind="card" /><Skeleton kind="card" /></div>;
  }
  if (notFound) {
    return <Card><Empty icon={<FolderOpen size={26} />} title="Space not found" text="It may have been deleted, or you may no longer be a member." action={<Button variant="secondary" onClick={onBack}>All Spaces</Button>} /></Card>;
  }
  if (error || !detail) {
    return <Card><Empty icon={<ShieldAlert size={26} />} title="This Space could not be loaded" text={error || 'Please retry.'} action={<span className="sm-actions"><Button variant="secondary" onClick={onBack}>All Spaces</Button><Button variant="secondary" onClick={() => void load()}>Retry</Button></span>} /></Card>;
  }

  const isActiveSpace = detail.id === activeSpaceId;

  return (
    <div className="sm-stack">
      <div className="sm-actions">
        <Button variant="ghost" size="sm" icon={<ArrowLeft size={15} aria-hidden />} onClick={onBack}>All Spaces</Button>
        {!isActiveSpace && (
          <Button variant="secondary" size="sm" onClick={() => { setActiveSpace(detail.id); toast({ text: `${detail.title} is now your active Space.` }); }}>Make active Space</Button>
        )}
      </div>

      <Card className="sm-stack sky-island">
        <div className="row wrap">
          <span className={cx('pill', detail.status === 'archived' ? '' : 'pill-success')}>{detail.status === 'archived' ? 'Archived' : 'Active'}</span>
          <span className="pill pill-accent">{roleLabel(role)}</span>
          <span className="pill">{formatMinutes(detail.weeklyMinutes)}/week · {detail.level}</span>
          <span className="sm-mono">v{detail.version}</span>
          <span className="grow" />
          <small className="dim">Updated {timeAgo(detail.updatedAt)} · {humanDate(detail.updatedAt)}</small>
        </div>
        <h1 ref={headingRef} tabIndex={-1}>{detail.title}</h1>
        <p className="lead" style={{ maxWidth: '68ch' }}>{detail.goal}</p>
        <div className="sm-chips" aria-label="Domains">{detail.domains.map((d) => <span key={d} className="pill">{d}</span>)}</div>
        <div className="sm-stat-row">
          <div className="sm-stat"><b>{activeMissions.length}</b><small>Active missions</small></div>
          <div className="sm-stat"><b>{missions.length}</b><small>Missions total</small></div>
          <div className="sm-stat"><b>{detail.sourceIds.length}</b><small>Sources linked</small></div>
          <div className="sm-stat"><b>{detail.members.length}</b><small>Members</small></div>
        </div>
        {canEdit && (
          <div className="sm-actions">
            {detail.status === 'active'
              ? <Button variant="secondary" size="sm" icon={<Archive size={15} aria-hidden />} disabled={busy !== null} onClick={() => setConfirmKind('archive')}>Archive Space</Button>
              : <Button variant="secondary" size="sm" disabled={busy !== null} onClick={() => setConfirmKind('restore')}>Restore Space</Button>}
            {isOwner && <Button variant="danger" size="sm" icon={<Trash2 size={15} aria-hidden />} disabled={busy !== null} onClick={() => setConfirmKind('delete')}>Delete Space</Button>}
          </div>
        )}
        {!canEdit && <p className="sm-muted-note">You can read this Space. Editors and the owner can change it.</p>}
      </Card>

      {conflict && (
        <Banner tone="error" title="Changed in another tab" action={<Button variant="secondary" size="sm" onClick={() => void load()}>Reload</Button>}>
          This Space changed since you loaded it. Reload before saving — your edit was not applied.
        </Banner>
      )}

      {nextMission?.nextStep && (
        <Card className="sm-hero-next">
          <div className="grow" style={{ minWidth: 0 }}>
            <p className="eyebrow">Your next step</p>
            <h2>{nextMission.nextStep.title}</h2>
            <p className="muted">{KIND_LABEL[nextMission.nextStep.kind] || nextMission.nextStep.kind} · {nextMission.outcome}</p>
          </div>
          <Button iconRight={<ArrowRight size={16} aria-hidden />} onClick={() => onOpenMission(nextMission.id)}>Continue</Button>
        </Card>
      )}

      <div className="sm-two">
        <div className="sm-stack">
          <section aria-label="Missions in this Space">
            <div className="sm-section-title">
              <h2>Missions</h2>
              {canEdit && <Button size="sm" variant="secondary" icon={<Target size={15} aria-hidden />} onClick={() => onNewMission(detail.id)}>New Mission</Button>}
            </div>
            {missionsError ? (
              <Card><p role="alert">{missionsError}</p><Button variant="secondary" size="sm" onClick={() => void loadMissions()}>Retry</Button></Card>
            ) : missions.length === 0 ? (
              <Card><Empty icon={<Target size={26} />} title="No missions yet" text={canEdit ? 'Plan a mission around this Space’s goal, or start from a template mission.' : 'The owner or an editor can plan a mission here.'} action={canEdit ? <Button size="sm" onClick={() => onNewMission(detail.id)}>New Mission</Button> : undefined} /></Card>
            ) : (
              <div className="sm-stack">
                {missions.map((m) => {
                  const done = m.progress ? m.progress.requiredPassed : 0;
                  const total = m.progress ? m.progress.requiredTotal : 0;
                  return (
                    <Card key={m.id} className="sm-card-button card-interactive" role="button" tabIndex={0}
                      onClick={() => onOpenMission(m.id)}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpenMission(m.id); } }}
                      aria-label={`Open mission ${m.outcome}`}>
                      <div className="row wrap">
                        <span className="pill pill-accent">{MISSION_STATUS_LABEL[m.status] || m.status}</span>
                        <span className="sm-mono">plan v{m.currentPlanVersion}</span>
                        <span className="grow" /><small className="dim">{timeAgo(m.updatedAt)}</small>
                      </div>
                      <b className="clamp-2">{m.outcome}</b>
                      <div className="sm-progress-line">
                        <Bar value={total ? done / total : 0} label={`${done} of ${total} required steps passed`} />
                        <span className="sm-num">{done}/{total}</span>
                      </div>
                      {m.nextStep && <p className="muted">Next: {m.nextStep.title}</p>}
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <div className="sm-stack">
          <section aria-label="Linked sources">
            <div className="sm-section-title">
              <h2>Linked sources</h2>
              {canEdit && <Button size="sm" variant="secondary" icon={<Link2 size={15} aria-hidden />} aria-expanded={linkOpen} onClick={() => setLinkOpen((v) => !v)}>Link sources</Button>}
            </div>
            <Card className="sm-stack">
              {detail.sourceIds.length === 0 ? (
                <p className="sm-muted-note">No sources linked yet. Linked sources stay in your Source Library — linking only groups them here.</p>
              ) : (
                <div className="sm-link-list">
                  {detail.sourceIds.map((id) => (
                    <div key={id} className="sm-member-row">
                      <span className="grow"><b>{sourceTitle(id)}</b><br /><small className="sm-mono">{id}</small></span>
                      <Button variant="ghost" size="sm" icon={<ArrowRight size={14} aria-hidden />} onClick={() => { try { sessionStorage.setItem('eduswarm.pendingSourceId', id); } catch { /* private */ } navigate('sources'); }}>Open</Button>
                      {canEdit && <Button variant="ghost" size="sm" icon={<Unlink size={14} aria-hidden />} disabled={busy !== null} onClick={() => void unlinkSource(id)} aria-label={`Unlink ${sourceTitle(id)}`}>Unlink</Button>}
                    </div>
                  ))}
                </div>
              )}
              {linkOpen && canEdit && (
                <div className="sm-stack">
                  <p className="sm-muted-note">Pick from your Source Library. Already-linked sources are excluded.</p>
                  {sources.filter((s) => !detail.sourceIds.includes(s.id)).length === 0 ? (
                    <p className="sm-muted-note">No unlinked sources found. Import one from the Source Library first.</p>
                  ) : sources.filter((s) => !detail.sourceIds.includes(s.id)).slice(0, 30).map((s) => {
                    const checked = linkChosen.has(s.id);
                    return (
                      <button key={s.id} type="button" role="checkbox" aria-checked={checked} className="sm-checkbox-row"
                        onClick={() => setLinkChosen((prev) => { const next = new Set(prev); if (next.has(s.id)) next.delete(s.id); else next.add(s.id); return next; })}>
                        <span className="sm-checkbox-box" aria-hidden>{checked && <Check size={14} />}</span>
                        <span className="grow"><b>{s.title || 'Untitled source'}</b><br /><small className="dim">{s.status}</small></span>
                      </button>
                    );
                  })}
                  <div className="sm-actions">
                    <Button size="sm" disabled={!linkChosen.size || busy !== null} loading={busy === 'link'} onClick={() => void linkSources()}>
                      Link {linkChosen.size || ''} selected
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => { setLinkOpen(false); setLinkChosen(new Set()); }}>Cancel</Button>
                  </div>
                </div>
              )}
            </Card>
          </section>

          <section aria-label="Members">
            <div className="sm-section-title"><h2>Members</h2><span className="pill"><Users size={12} aria-hidden /> {detail.members.length}</span></div>
            <Card className="sm-stack">
              {detail.members.map((member) => {
                const isMe = member.userId === user?.id;
                return (
                  <div key={member.id} className="sm-member-row">
                    <span className="grow">
                      <b>{member.role === 'owner' ? 'Owner' : roleLabel(member.role)}</b>{isMe ? ' (you)' : ''}
                      <br /><small className="sm-mono">{member.userId}</small>
                    </span>
                    <span className="pill pill-accent">{roleLabel(member.role)}</span>
                    {isOwner && member.userId !== detail.ownerId && (
                      <Button variant="ghost" size="sm" disabled={busy !== null} onClick={() => setRemoveMemberId(member.userId)} aria-label={`Remove member ${member.userId}`}>Remove</Button>
                    )}
                  </div>
                );
              })}
              {isOwner && (
                <form className="sm-inline-form" onSubmit={(e) => void addMember(e)}>
                  <Input label="Add by user id" value={memberUserId} onChange={(e) => setMemberUserId(e.target.value)} placeholder="User id" maxLength={128} />
                  <Select label="Role" value={memberRole} onChange={(e) => setMemberRole(e.target.value as 'editor' | 'viewer')}>
                    <option value="editor">Editor</option>
                    <option value="viewer">Viewer</option>
                  </Select>
                  <Button type="submit" size="sm" icon={<UserPlus size={15} aria-hidden />} disabled={!memberUserId.trim() || busy !== null} loading={busy === 'member-add'}>Add member</Button>
                </form>
              )}
              {!isOwner && <p className="sm-muted-note">Only the owner can add or remove members.</p>}
            </Card>
          </section>
        </div>
      </div>

      {canEdit && (
        <section aria-label="Space settings">
          <div className="sm-section-title"><h2>Settings</h2></div>
          <Card>
            <form className="sm-stack" onSubmit={(e) => void saveSettings(e)}>
              <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} />
              <Textarea label="Goal" value={goal} onChange={(e) => setGoal(e.target.value)} rows={4} maxLength={1000} />
              <Input label="Minutes per week" type="number" min={30} max={10000} value={weekly} onChange={(e) => setWeekly(Number(e.target.value))} />
              <div className="sm-actions">
                <Button type="submit" loading={busy === 'settings'} disabled={busy !== null || title.trim().length < 3 || goal.trim().length < 10}>Save settings</Button>
                <span className="sm-muted-note">Saving uses the version you loaded (v{detail.version}).</span>
              </div>
            </form>
          </Card>
        </section>
      )}

      <Sheet open={confirmKind !== null} onClose={() => setConfirmKind(null)} title={confirmKind === 'delete' ? 'Delete this Space?' : confirmKind === 'archive' ? 'Archive this Space?' : 'Restore this Space?'} eyebrow="Space lifecycle"
        footer={(
          <>
            <Button variant="ghost" onClick={() => setConfirmKind(null)}>Keep Space</Button>
            {confirmKind === 'archive' && <Button loading={busy === 'archive'} disabled={busy !== null} onClick={() => void applyLifecycle('archive')}>Archive Space</Button>}
            {confirmKind === 'restore' && <Button loading={busy === 'restore'} disabled={busy !== null} onClick={() => void applyLifecycle('restore')}>Restore Space</Button>}
            {confirmKind === 'delete' && <Button variant="danger" loading={busy === 'delete'} disabled={busy !== null} onClick={() => void deleteSpace()}>Delete Space and its missions</Button>}
          </>
        )}>
        <div className="sm-sheet-copy">
          {confirmKind === 'archive' && <p>Archiving hides this Space from your active list. Its missions and linked sources are kept, and you can restore it any time. You cannot edit an archived Space.</p>}
          {confirmKind === 'restore' && <p>Restoring returns this Space to your active list with its missions and linked sources intact.</p>}
          {confirmKind === 'delete' && (
            <p>
              This permanently deletes the Space and <b>all of its missions</b>, steps and history.
              Linked sources and artifacts are <b>kept</b> in your Source Library — they are only unlinked.
              This cannot be undone.
            </p>
          )}
          <p className="sm-mono">Space {detail.id} · v{detail.version}</p>
        </div>
      </Sheet>

      <Sheet open={removeMemberId !== null} onClose={() => setRemoveMemberId(null)} title="Remove this member?" eyebrow="Members"
        footer={(
          <>
            <Button variant="ghost" onClick={() => setRemoveMemberId(null)}>Keep member</Button>
            <Button variant="danger" loading={busy !== null} disabled={busy !== null} onClick={() => removeMemberId && void removeMember(removeMemberId)}>Remove member</Button>
          </>
        )}>
        <div className="sm-sheet-copy">
          <p>They lose access to this Space immediately. Their own account, sources and progress are not affected.</p>
          <p className="sm-mono">{removeMemberId}</p>
          <p className="sm-muted-note"><Clock size={13} aria-hidden /> Role: share links are not used — membership is by account.</p>
        </div>
      </Sheet>
    </div>
  );
}
