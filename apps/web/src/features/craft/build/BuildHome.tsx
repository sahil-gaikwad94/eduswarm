/**
 * Build Home (Phase 2): three zones —
 *  1. Currently Working: Workshop Cards for active builds (stage tag,
 *     runtime pill, segmented commit rail, Resume Workspace) or the
 *     "+ Create a Build with Agent" hero composer when nothing is active.
 *  2. Suggested Builds: catalog cards with folder-tree preview (slide-over)
 *     and Start with Agent.
 *  3. Shipped Archive: completed builds as proof-of-work plaques with
 *     Public Profile, GitHub ship, and .zip actions.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Download, Eye, GitBranch, Hammer, Plus, Sparkles, X } from 'lucide-react';
import { apiGet, apiPatch, apiPost } from '../../../lib/api';
import { cx } from '../../../lib/format';
import { SPRING } from '../../../motion/primitives';
import { Button, Empty, useToast } from '../../../components/primitives';
import { downloadProjectZip } from '../../../lib/zipExport';

export interface BuildHomeProject {
  id: string;
  slug?: string;
  title: string;
  pitch?: string;
  status: string;
  runtime?: string;
  inspectorMode?: string;
  world?: string;
  currentMilestone?: number;
  milestones?: Array<{ index: number; title: string; stageLabel?: string; expanded?: boolean }>;
  totalCommits?: number;
  checksPassedCount?: number;
  publishedToProfile?: boolean;
  githubRepoUrl?: string | null;
  workingFiles?: Record<string, string>;
}

export interface BuildCatalogEntryView {
  id: string;
  title: string;
  pitch?: string;
  world?: string;
  runtime?: string;
  inspectorMode?: string;
  minutes?: number;
  milestoneCount?: number;
  fileCount?: number;
  treePreview?: string[];
  concepts?: string[];
  promptSeed?: string;
}

type Props = {
  goal?: string;
  onOpenWorkspace: (projectId: string) => void;
  onCreateWithAgent?: (prompt: string) => void;
  onOpenProfile?: () => void;
};

function runtimePill(project: BuildHomeProject): string {
  if (project.runtime === 'python') return 'Python';
  return project.inspectorMode === 'api_db' ? 'TS + SQLite' : 'TS';
}

function CommitRail({ project }: { project: BuildHomeProject }) {
  const total = Math.max(1, project.milestones?.length || project.totalCommits || 1);
  const done = Math.min(total, Math.max(0, project.currentMilestone ?? project.totalCommits ?? 0));
  return (
    <div className="build-commit-rail" role="img" aria-label={`${done} of ${total} milestones committed`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cx('build-commit-dot', i < done && 'done', i === done && 'current')} aria-hidden />
      ))}
    </div>
  );
}

export function BuildHome({ goal, onOpenWorkspace, onCreateWithAgent, onOpenProfile }: Props) {
  const { toast } = useToast();
  const [active, setActive] = useState<BuildHomeProject[]>([]);
  const [shipped, setShipped] = useState<BuildHomeProject[]>([]);
  const [catalog, setCatalog] = useState<BuildCatalogEntryView[]>([]);
  const [loading, setLoading] = useState(true);
  const [prompt, setPrompt] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [previewEntry, setPreviewEntry] = useState<BuildCatalogEntryView | null>(null);
  const [shipTarget, setShipTarget] = useState<BuildHomeProject | null>(null);
  const [githubToken, setGithubToken] = useState('');
  const [shipping, setShipping] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const catPath = goal ? `/api/craft/build/catalog?goal=${encodeURIComponent(goal)}` : '/api/craft/build/catalog';
      const [catRes, activeRes, shippedRes] = await Promise.all([
        apiGet(catPath),
        apiGet('/api/builds/projects?status=active&limit=30'),
        apiGet('/api/builds/projects?status=completed&limit=30'),
      ]);
      setCatalog(((catRes as { catalog?: BuildCatalogEntryView[] }).catalog) || []);
      setActive(((activeRes as { projects?: BuildHomeProject[] }).projects) || []);
      setShipped(((shippedRes as { projects?: BuildHomeProject[] }).projects) || []);
    } catch {
      // Catalog/projects are additive; the home still renders.
    } finally {
      setLoading(false);
    }
  }, [goal]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setPreviewEntry(null); setShipTarget(null); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const createWithPrompt = useCallback(async (text: string) => {
    if (!text.trim()) return;
    setBusy(true);
    try {
      const data = (await apiPost('/api/builds/projects/propose', { goal, prompt: text })) as { project?: BuildHomeProject };
      if (data.project?.id) {
        toast({ text: 'Build proposed' });
        onOpenWorkspace(data.project.id);
      }
    } catch (e) {
      toast({ text: (e as Error)?.message || 'Could not propose a build' });
    } finally {
      setBusy(false);
    }
  }, [goal, onOpenWorkspace, toast]);

  const downloadZip = useCallback(async (project: BuildHomeProject) => {
    try {
      const data = (await apiGet(`/api/builds/projects/${encodeURIComponent(project.id)}`)) as { project?: BuildHomeProject };
      const full = data.project || project;
      downloadProjectZip({ title: full.title, pitch: full.pitch, runtime: full.runtime, files: full.workingFiles || {} });
      toast({ text: 'Zip downloaded' });
    } catch (e) {
      toast({ text: (e as Error)?.message || 'Zip export failed.' });
    }
  }, [toast]);

  const togglePublished = useCallback(async (project: BuildHomeProject) => {
    try {
      const data = (await apiPatch(`/api/builds/projects/${encodeURIComponent(project.id)}`, { publishedToProfile: !project.publishedToProfile })) as { project?: BuildHomeProject };
      if (data.project) {
        setShipped((prev) => prev.map((p) => (p.id === project.id ? { ...p, publishedToProfile: data.project!.publishedToProfile } : p)));
        toast({ text: data.project.publishedToProfile ? 'Published to your profile' : 'Unpublished' });
      }
    } catch (e) {
      toast({ text: (e as Error)?.message || 'Could not update publishing.' });
    }
  }, [toast]);

  const shipToGithub = useCallback(async () => {
    if (!shipTarget || !githubToken.trim() || shipping) return;
    setShipping(true);
    try {
      const data = (await apiPost(`/api/builds/projects/${encodeURIComponent(shipTarget.id)}/ship/github`, { repoName: undefined }, { headers: { 'x-github-token': githubToken.trim() } })) as { repoUrl?: string };
      toast({ text: data.repoUrl ? `Shipped to ${data.repoUrl}` : 'Shipped to GitHub' });
      setShipTarget(null);
      setGithubToken('');
      void load();
    } catch (e) {
      toast({ text: (e as Error)?.message || 'GitHub shipping failed.' });
    } finally {
      setShipping(false);
    }
  }, [githubToken, load, shipTarget, shipping, toast]);

  const startCatalogEntry = useCallback(async (entry: BuildCatalogEntryView) => {
    await createWithPrompt(entry.promptSeed || entry.title);
  }, [createWithPrompt]);

  const currentStage = useCallback((project: BuildHomeProject) => {
    const milestones = project.milestones || [];
    const current = milestones.find((m) => m.index === project.currentMilestone) || milestones[project.currentMilestone ?? 0];
    return current?.stageLabel || current?.title || milestones[0]?.stageLabel || '';
  }, []);

  const composer = useMemo(() => (
    <div className="build-home-hero">
      <h2>What do you want to build and master?</h2>
      <textarea
        className="build-home-composer"
        placeholder="Describe a build (e.g. a dispatch backend in TypeScript)…"
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        aria-label="Build prompt"
      />
      <div className="build-home-hero-actions">
        <Button variant="primary" icon={<Sparkles size={15} />} disabled={busy || !prompt.trim()} onClick={() => void createWithPrompt(prompt)}>
          {busy ? 'Proposing…' : '+ Create a Build with Agent'}
        </Button>
        {onCreateWithAgent ? (
          <Button variant="secondary" icon={<Plus size={15} />} onClick={() => onCreateWithAgent(prompt)}>Agent prompt</Button>
        ) : null}
      </div>
      <div className="build-home-chips" aria-label="Starter ideas">
        {['A mini Redis in Python', 'A dispatch backend in TypeScript', 'A raytracer that renders live'].map((idea) => (
          <button key={idea} type="button" className="build-home-chip" disabled={busy} onClick={() => void createWithPrompt(idea)}>{idea}</button>
        ))}
      </div>
    </div>
  ), [busy, createWithPrompt, onCreateWithAgent, prompt]);

  return (
    <div className="build-home">
      {!loading && active.length === 0 ? (
        <header>{composer}</header>
      ) : (
        <section aria-label="Currently Working">
          <div className="build-home-section-head">
            <h2>Currently Working</h2>
            <Button variant="ghost" size="sm" icon={<Plus size={14} />} onClick={() => setComposerOpen((v) => !v)}>New Build</Button>
          </div>
          {composerOpen && composer}
          {loading ? <p className="muted">Loading builds…</p> : active.length === 0 ? (
            <Empty icon={<Hammer size={18} />} title="No active builds" text="Start one from Suggested Builds below." />
          ) : (
            <ul className="build-home-shelf">
              {active.map((project) => (
                <li key={project.id}>
                  <motion.div className="build-workshop-card" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={SPRING.soft}>
                    <div className="build-workshop-main">
                      <span className="build-stage-tag">{currentStage(project) || 'BUILD'}</span>
                      <b className="build-workshop-title">{project.title}</b>
                      <span className="pill">{runtimePill(project)}</span>
                      <CommitRail project={project} />
                      <span className="muted">
                        {project.totalCommits || 0} commits · {project.checksPassedCount || 0} checks green
                      </span>
                    </div>
                    <Button variant="primary" iconRight={<ArrowRight size={15} />} onClick={() => onOpenWorkspace(project.id)}>Resume Workspace</Button>
                  </motion.div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section aria-label="Suggested Builds">
        <h2>Suggested Builds</h2>
        {!catalog.length ? (
          <p className="muted">No catalog entries for this goal.</p>
        ) : (
          <ul className="build-home-shelf">
            {catalog.map((entry) => (
              <li key={entry.id}>
                <div className="build-workshop-card">
                  <div className="build-workshop-main">
                    <b className="build-workshop-title">{entry.title}</b>
                    <span className="pill">{entry.runtime === 'python' ? 'Python' : 'TS'}{entry.inspectorMode ? ` · ${entry.inspectorMode}` : ''}</span>
                    {entry.pitch ? <span className="muted">{entry.pitch}</span> : null}
                    <span className="muted">
                      {entry.milestoneCount ? `${entry.milestoneCount} milestones · ` : ''}{entry.fileCount ? `${entry.fileCount} files · ` : ''}{entry.minutes ? `~${entry.minutes} min` : ''}
                    </span>
                    {entry.concepts?.length ? <span className="muted">{entry.concepts.join(' · ')}</span> : null}
                    {entry.treePreview?.length ? (
                      <pre className="build-tree-preview">{entry.treePreview.slice(0, 4).join('\n')}</pre>
                    ) : null}
                  </div>
                  <span className="build-workshop-actions">
                    <Button variant="ghost" size="sm" icon={<Eye size={14} />} onClick={() => setPreviewEntry(entry)}>Preview Tree</Button>
                    <Button variant="primary" size="sm" icon={<Sparkles size={14} />} disabled={busy} onClick={() => void startCatalogEntry(entry)}>Start with Agent</Button>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {shipped.length > 0 && (
        <section aria-label="Shipped Archive">
          <h2>Shipped Archive</h2>
          <ul className="build-home-shelf">
            {shipped.map((project) => (
              <li key={project.id}>
                <div className="build-workshop-card is-shipped">
                  <div className="build-workshop-main">
                    <b className="build-workshop-title">{project.title}</b>
                    <span className="build-verified-badge"><CheckCircle2 size={13} aria-hidden /> Verified</span>
                    <span className="muted">{project.totalCommits || 0} commits · {project.checksPassedCount || 0} checks passed</span>
                  </div>
                  <span className="build-workshop-actions">
                    <Button variant="ghost" size="sm" onClick={() => void togglePublished(project)}>
                      {project.publishedToProfile ? 'Published ✓' : 'Publish to profile'}
                    </Button>
                    {onOpenProfile ? <Button variant="ghost" size="sm" onClick={onOpenProfile}>Public Profile</Button> : null}
                    <Button variant="ghost" size="sm" icon={<GitBranch size={14} />} onClick={() => setShipTarget(project)}>GitHub</Button>
                    <Button variant="secondary" size="sm" icon={<Download size={14} />} onClick={() => void downloadZip(project)}>.zip</Button>
                    <Button variant="primary" size="sm" onClick={() => onOpenWorkspace(project.id)}>Open</Button>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {previewEntry && (
        <div className="build-sheet" role="dialog" aria-modal="true" aria-label={`Preview ${previewEntry.title}`}>
          <div className="build-sheet-panel">
            <header>
              <b>{previewEntry.title}</b>
              <button type="button" className="icon-btn" aria-label="Close preview" onClick={() => setPreviewEntry(null)}><X size={16} /></button>
            </header>
            {previewEntry.pitch ? <p className="muted">{previewEntry.pitch}</p> : null}
            {previewEntry.treePreview?.length ? <pre className="build-tree-preview is-full">{previewEntry.treePreview.join('\n')}</pre> : null}
            {previewEntry.concepts?.length ? <p className="muted">Concepts: {previewEntry.concepts.join(' · ')}</p> : null}
            <Button variant="primary" icon={<Sparkles size={15} />} disabled={busy} onClick={() => void startCatalogEntry(previewEntry)}>Start with Agent</Button>
          </div>
        </div>
      )}

      {shipTarget && (
        <div className="build-sheet" role="dialog" aria-modal="true" aria-label={`Ship ${shipTarget.title} to GitHub`}>
          <div className="build-sheet-panel">
            <header>
              <b>Ship “{shipTarget.title}” to GitHub</b>
              <button type="button" className="icon-btn" aria-label="Close GitHub shipping" onClick={() => setShipTarget(null)}><X size={16} /></button>
            </header>
            <p className="muted">Your verified commit chain replays onto a new public repo. The token is used once and never stored.</p>
            <label className="field">
              <span className="field-label">GitHub token (public_repo scope)</span>
              <input className="oc-input" type="password" value={githubToken} onChange={(e) => setGithubToken(e.target.value)} placeholder="ghp_…" aria-label="GitHub token" />
            </label>
            <Button variant="secondary" icon={<GitBranch size={15} />} onClick={() => { window.open('/api/auth/github/start', '_blank', 'noopener'); }}>
              Connect GitHub (OAuth)
            </Button>
            <Button variant="primary" icon={<GitBranch size={15} />} disabled={shipping || !githubToken.trim()} onClick={() => void shipToGithub()}>
              {shipping ? 'Shipping…' : 'Ship commits'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
