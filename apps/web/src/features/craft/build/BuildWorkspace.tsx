/**
 * Build Workspace (Phase 2): desktop 3-pane cockpit + mobile 3-tab studio.
 * Left rail: Files (collapsible tree) | Commits (git rail + diff overlay).
 * Center: focus editor + bottom tray (Checks / Console / Inspector /
 * Architecture). Right rail: Milestone Brief Card above the embedded aware
 * companion (DeanChat bound to the project session with the live build
 * packet). Top bar morphs Run → Commit Step once checks pass; the Commit
 * Ritual drawer carries diff stats, the PR review, an editable conventional
 * message, and an optional FSRS invariant chip.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronRight, FileCode2, Hammer, MessageCircle, Play, RotateCcw, Sparkles, Wrench, X } from 'lucide-react';
import { apiGet, apiPatch, apiPost } from '../../../lib/api';
import { cx } from '../../../lib/format';
import { Button, Empty, useToast } from '../../../components/primitives';
import { FocusCodeEditor, type FocusCodeEditorHandle } from './FocusCodeEditor';
import { runBuildProject, type ProjectRunResult } from './runtime/vfsRunner';
import { registerWebMcpTool, type HighlightLinesRequest, type ProposeFileEditRequest } from '../../../lib/webMcpRegistry';
import { loadBuildDraft, saveBuildDraft, mergeDraftFiles } from '../../../lib/buildDrafts';
import { draftCommitRitual, analyzeIdeAwareness, type IdeRunSnapshot } from '../../../lib/useIdeAwareness';
import { useApp } from '../../../app/store';
import { buildBuildContextPacket, buildWorkspaceContext } from '../../../lib/buildAwarenessPacket';
import { useMediaQuery } from '../../../motion/primitives';
import type { BuildMilestoneDetail } from '../../../lib/agentAwarenessTypes';
import { buildFileTree, flattenTree, type BuildTreeNode } from '../../../lib/buildTree';
import { diffLines, diffStats } from './diff';
import { haptic } from '../../../lib/haptics';
import { DeanChat } from '../../../components/SwarmChat';
import { BranchedMenu, type BranchedKid, type BranchedSection } from '../../../components/BranchedMenu';
import { TaskCard } from '../../../components/TaskCard';
import { Mermaid } from '../../../components/RichText';

/** Map the build file tree onto BranchedMenu sections: folders branch,
 *  files are the leaves traced from the trunk (React Bits Branched Menu). */
function branchedSections(nodes: BuildTreeNode[]): BranchedSection[] {
  const filesOf = (node: BuildTreeNode, prefix: string): BranchedKid[] => {
    const out: BranchedKid[] = [];
    for (const child of node.children || []) {
      if (child.kind === 'file') {
        out.push({
          value: child.path,
          label: prefix ? `${prefix}${child.name}` : child.name,
          badge: child.badge,
        });
      } else {
        out.push(...filesOf(child, `${prefix}${child.name}/`));
      }
    }
    return out;
  };
  return nodes.map((node) =>
    node.kind === 'dir'
      ? { label: `${node.name}/`, value: node.path, children: filesOf(node, '') }
      : { label: node.name, value: node.path },
  );
}

type TrayTab = 'checks' | 'console' | 'inspector' | 'architecture';
type MobileTab = 'guide' | 'code' | 'checks-git';

type MilestoneView = { index: number; title: string; stageLabel?: string; summary?: string; status?: string; expanded?: boolean };
type CommitView = {
  sha: string; parentSha?: string | null; milestoneIndex: number; message: string;
  diffStats?: { added: number; removed: number; files: number }; diffPatch?: string;
  filesSnapshot?: Record<string, string>; createdAt?: string;
};
type ProjectView = {
  id: string; title: string; pitch?: string; runtime?: string; inspectorMode?: string;
  status: string; archetype?: string; world?: string; currentMilestone?: number;
  milestones?: MilestoneView[]; milestoneDetails?: Record<string, BuildMilestoneDetail>;
  workingFiles?: Record<string, string>; architectureMd?: string; mermaidDiagram?: string;
  totalCommits?: number; updatedAt?: string; adrs?: unknown[]; chatSessionId?: string | null;
};

function isTestPath(path: string): boolean {
  return /(^|\/)(test_|tests\/)|\.test\./.test(path);
}

function toIdeSnapshot(result: ProjectRunResult | null): IdeRunSnapshot | null {
  if (!result) return null;
  return {
    passed: result.passed,
    stdoutTail: (result.stdout || '').slice(-400),
    stderrTail: (result.stderr || '').slice(-400),
    failedTests: (result.tests || []).filter((t) => !t.passed).map((t) => ({ name: t.name, error: t.error || '' })),
    durationMs: result.durationMs,
  };
}

const FILE_LINE_RE = /([\w./-]+\.(?:ts|tsx|js|jsx|py|sql)):(\d+)/g;

export function BuildWorkspace({ projectId, onBack }: { projectId: string; onBack: () => void }) {
  const { toast } = useToast();
  const { topics } = useApp();
  const isNarrow = useMediaQuery('(max-width: 900px)');
  const [project, setProject] = useState<ProjectView | null>(null);
  const [files, setFiles] = useState<Record<string, string>>({});
  const [baselineFiles, setBaselineFiles] = useState<Record<string, string>>({});
  const [activeFile, setActiveFile] = useState('');
  const [trayTab, setTrayTab] = useState<TrayTab>('checks');
  const [mobileTab, setMobileTab] = useState<MobileTab>('code');
  const [leftMode, setLeftMode] = useState<'files' | 'commits'>('files');
  const [railOpen, setRailOpen] = useState(true);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [consoleLines, setConsoleLines] = useState<string[]>([]);
  const [lastResult, setLastResult] = useState<ProjectRunResult | null>(null);
  const [detail, setDetail] = useState<BuildMilestoneDetail | null>(null);
  const [expanding, setExpanding] = useState<number | null>(null);
  const [adrChoices, setAdrChoices] = useState<Record<string, string>>({});
  const [checkedAcceptance, setCheckedAcceptance] = useState<Set<number>>(new Set());
  const [commits, setCommits] = useState<CommitView[]>([]);
  const [selectedCommit, setSelectedCommit] = useState<CommitView | null>(null);
  const [commitDrawerOpen, setCommitDrawerOpen] = useState(false);
  const [commitMessage, setCommitMessage] = useState('');
  const [commitPrReview, setCommitPrReview] = useState('');
  const [fsrsChip, setFsrsChip] = useState(false);
  const [committing, setCommitting] = useState(false);
  const editorRef = useRef<FocusCodeEditorHandle | null>(null);
  const filesRef = useRef(files);
  const projectRef = useRef(project);
  filesRef.current = files;
  projectRef.current = project;

  const loadCommits = useCallback(async (id: string) => {
    try {
      const data = (await apiGet(`/api/builds/projects/${encodeURIComponent(id)}/commits`)) as { commits?: CommitView[] };
      setCommits(data.commits || []);
    } catch { /* commits are additive */ }
  }, []);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const data = (await apiGet(`/api/builds/projects/${encodeURIComponent(projectId)}`)) as { ok?: boolean; project?: ProjectView };
        if (!alive || !data?.project) return;
        const project = data.project;
        const draft = await loadBuildDraft(project.id);
        const nextFiles = mergeDraftFiles(project.workingFiles || {}, project.updatedAt ?? null, draft);
        setProject(project);
        setFiles(nextFiles);
        setBaselineFiles({ ...(project.workingFiles || {}) });
        setActiveFile(Object.keys(nextFiles)[0] || '');
        const currentDetail = project.milestoneDetails?.[String(project.currentMilestone ?? 0)];
        if (currentDetail) setDetail(currentDetail);
        void loadCommits(project.id);
      } catch (e) {
        toast({ text: (e as Error)?.message || 'Could not load the build.' });
      }
    })();
    return () => { alive = false; };
  }, [loadCommits, projectId, toast]);

  // Debounced draft autosave: IndexedDB first, then the server PATCH.
  useEffect(() => {
    if (!project?.id) return;
    const timer = window.setTimeout(() => {
      void saveBuildDraft({ projectId: project.id, files, activeFile, updatedAt: new Date().toISOString() }).catch(() => undefined);
      void apiPatch(`/api/builds/projects/${encodeURIComponent(project.id)}`, { workingFiles: files }).catch(() => undefined);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [files, activeFile, project?.id]);

  // ⌘B toggles the left rail; Esc closes overlays.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'b') {
        event.preventDefault();
        setRailOpen((v) => !v);
      }
      if (event.key === 'Escape') {
        setSelectedCommit(null);
        setCommitDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const awareness = useMemo(() => analyzeIdeAwareness({
    activeFile: activeFile || (Object.keys(files)[0] || ''),
    files,
    lastRun: toIdeSnapshot(lastResult),
    previousRun: null,
  }), [activeFile, files, lastResult]);

  const packet = useMemo(() => {
    if (!project) return null;
    return buildBuildContextPacket({
      project,
      files,
      baselineFiles,
      activeFile: activeFile || Object.keys(files)[0] || '',
      lastRun: lastResult ? {
        passed: lastResult.passed,
        durationMs: lastResult.durationMs,
        stdoutTail: (lastResult.stdout || '').slice(-600),
        stderrTail: (lastResult.stderr || '').slice(-600),
        failedTests: (lastResult.tests || []).filter((t) => !t.passed).map((t) => ({ name: t.name, error: t.error || '' })),
        consecutiveSameError: awareness.kind === 'repeated-failure' ? awareness.consecutiveSameError : 0,
      } : undefined,
    });
  }, [activeFile, awareness, baselineFiles, files, lastResult, project]);

  // WebMCP tool registration for the workspace.
  useEffect(() => {
    const unregisters = [
      registerWebMcpTool(
        { name: 'read_workspace_file', description: 'Read a file from the Build workspace VFS.' },
        async (args: Record<string, unknown>) => filesRef.current[String(args.path || '')] ?? null,
      ),
      registerWebMcpTool(
        { name: 'highlight_lines', description: 'Wash and scroll editor lines.' },
        async (args: Record<string, unknown>) => {
          const request: HighlightLinesRequest = {
            path: String(args.path || ''),
            fromLine: Number(args.fromLine ?? 1),
            toLine: Number(args.toLine ?? 1),
            message: typeof args.message === 'string' ? args.message : undefined,
          };
          editorRef.current?.highlightLines(request);
          return 'highlighted';
        },
      ),
      registerWebMcpTool(
        { name: 'propose_file_edit', description: 'Propose an inline edit for a file range.' },
        async (args: Record<string, unknown>) => {
          const request: ProposeFileEditRequest = {
            path: String(args.path || ''),
            before: String(args.before || ''),
            after: String(args.after || ''),
            fromLine: typeof args.fromLine === 'number' ? args.fromLine : undefined,
            toLine: typeof args.toLine === 'number' ? args.toLine : undefined,
          };
          const view = editorRef.current;
          if (view) {
            const beforeLines = request.before ? request.before.split('\n').length : 0;
            const afterLines = request.after ? request.after.split('\n').length : 0;
            view.showInlineDiff({ fromLine: request.fromLine ?? 1, toLine: request.toLine ?? Math.max(beforeLines, afterLines), newText: request.after });
          }
          return 'proposed';
        },
      ),
      registerWebMcpTool(
        { name: 'run_workspace_tests', description: 'Run the workspace test entry in the active runtime.' },
        async () => {
          const path = Object.keys(filesRef.current).find((p) => isTestPath(p));
          if (!path) throw new Error('No test entry in the workspace VFS.');
          const result = await runBuildProject({
            files: filesRef.current,
            runtime: projectRef.current?.runtime === 'python' ? 'python' : 'typescript',
            entryFile: path,
            mode: 'tests',
          });
          setLastResult(result);
          return result.passed ? 'tests passed' : 'tests failed';
        },
      ),
    ];
    return () => { unregisters.forEach((unregister) => unregister()); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = useCallback(async (mode: 'run' | 'tests') => {
    if (!project) return;
    let testPath: string | undefined;
    if (mode === 'tests') {
      testPath = Object.keys(files).find((p) => isTestPath(p));
      if (!testPath) {
        toast({ text: 'No test entry in the workspace VFS.' });
        return;
      }
    }
    if (isNarrow) setMobileTab('checks-git');
    else setTrayTab(mode === 'tests' ? 'checks' : 'console');
    try {
      const result = await runBuildProject({
        files,
        runtime: project.runtime === 'python' ? 'python' : 'typescript',
        entryFile: mode === 'tests' ? testPath : undefined,
        testCode: mode === 'tests' ? files[testPath!] : undefined,
        mode,
      });
      setLastResult(result);
      setConsoleLines((lines) => [...lines, `--- ${mode} ${result.passed ? 'passed' : 'failed'} (${result.durationMs}ms)`]);
      const stdout = result.stdout || '';
      const stderr = result.stderr || '';
      if (stdout) setConsoleLines((lines) => [...lines, ...stdout.split('\n').filter(Boolean)]);
      if (stderr) setConsoleLines((lines) => [...lines, ...stderr.split('\n').filter(Boolean).slice(0, 20)]);
      if (result.passed) haptic('success');
    } catch (e) {
      setLastResult(null);
      setConsoleLines((lines) => [...lines, `error: ${(e as Error)?.message || e}`]);
    }
  }, [files, isNarrow, project, toast]);

  const expandMilestone = useCallback(async (index: number, regenerate: boolean) => {
    if (!project || expanding !== null) return;
    setExpanding(index);
    try {
      const path = regenerate
        ? `/api/builds/projects/${encodeURIComponent(project.id)}/milestones/${index}/regenerate`
        : `/api/builds/projects/${encodeURIComponent(project.id)}/milestones/${index}/expand`;
      const data = (await apiPost(path, { adrs: project.adrs })) as { ok?: boolean; project?: ProjectView; detail?: BuildMilestoneDetail };
      if (data?.detail) {
        setDetail(data.detail);
        setFiles((prev) => {
          const next = { ...prev };
          for (const file of data.detail!.files) {
            if (!(file.path in next)) next[file.path] = file.content;
          }
          return next;
        });
        if (data.detail.entryFile) setActiveFile(data.detail.entryFile);
      }
      if (data?.project) {
        setProject(data.project);
        setBaselineFiles({ ...(data.project.workingFiles || {}) });
      }
      toast({ text: regenerate ? 'Milestone regenerated' : 'Milestone expanded' });
    } catch (e) {
      toast({ text: (e as Error)?.message || 'Milestone could not be expanded.' });
    } finally {
      setExpanding(null);
    }
  }, [expanding, project, toast]);

  const saveAdrs = useCallback(async () => {
    if (!project) return;
    const adrs = Object.entries(adrChoices).map(([decision, choice]) => ({ decision, choice }));
    if (!adrs.length) return;
    try {
      const data = (await apiPatch(`/api/builds/projects/${encodeURIComponent(project.id)}`, { adrs })) as { ok?: boolean; project?: ProjectView };
      if (data?.project) setProject(data.project);
      toast({ text: 'Architecture decisions saved' });
    } catch (e) {
      toast({ text: (e as Error)?.message || 'Decisions could not be saved.' });
    }
  }, [adrChoices, project, toast]);

  const checksPassed = Boolean(lastResult?.passed && lastResult.tests?.length && lastResult.tests.every((t) => t.passed));

  const openCommitDrawer = useCallback(() => {
    if (!project || !lastResult) return;
    const milestone = project.milestones?.find((m) => m.index === project.currentMilestone) || project.milestones?.[project.milestones.length - 1];
    const ritual = draftCommitRitual({
      milestoneTitle: milestone?.title || project.title,
      moduleId: milestone?.title,
      concepts: [project.title, ...(milestone?.title ? [milestone.title] : [])],
      invariants: detail?.acceptance?.slice(0, 2) || ['a green check suite'],
      filesChanged: Object.keys(files),
    });
    setCommitMessage(ritual.message);
    setCommitPrReview(ritual.prReview);
    setCommitDrawerOpen(true);
  }, [detail, files, lastResult, project]);

  const diffTotals = useMemo(() => {
    let added = 0; let removed = 0; let changedFiles = 0;
    for (const [path, content] of Object.entries(files)) {
      const before = baselineFiles[path];
      if (before === content) continue;
      changedFiles += 1;
      const stats = diffStats(diffLines(before || '', content));
      added += stats.added; removed += stats.removed;
    }
    return { added, removed, files: changedFiles };
  }, [baselineFiles, files]);

  const confirmCommit = useCallback(async () => {
    if (!project || !checksPassed || committing || !commitMessage.trim()) return;
    setCommitting(true);
    try {
      const data = (await apiPost(`/api/builds/projects/${encodeURIComponent(project.id)}/commits`, {
        message: commitMessage.trim(),
        milestoneIndex: project.currentMilestone ?? 0,
        workingFiles: files,
        testSummary: { passed: lastResult!.tests!.length, total: lastResult!.tests!.length, durationMs: lastResult!.durationMs },
        invariants: detail?.acceptance?.slice(0, 4) || [],
        adrs: project.adrs,
        prReviewNote: commitPrReview,
      })) as { ok?: boolean; project?: ProjectView; nextDetail?: BuildMilestoneDetail | null; commit?: CommitView };
      // Optional FSRS chip: mint one card per acceptance invariant (best effort).
      if (fsrsChip && detail?.acceptance?.length) {
        const topic = topics.find((t) => detail.acceptance!.some((a) => a.toLowerCase().includes(t.title.toLowerCase().slice(0, 8)))) || topics[0];
        if (topic) {
          for (const invariant of detail.acceptance.slice(0, 3)) {
            await apiPost('/api/flashcards/mint', {
              topicId: topic.id,
              question: `In ${project.title}: ${invariant}`,
              answer: invariant,
            }).catch(() => undefined);
          }
        }
      }
      haptic('celebrate');
      toast({ text: data.commit?.sha ? `Committed ${data.commit.sha}` : 'Committed' });
      setCommitDrawerOpen(false);
      if (data.project) {
        setProject(data.project);
        setFiles(data.project.workingFiles || files);
        setBaselineFiles({ ...(data.project.workingFiles || files) });
      }
      if (data.nextDetail) setDetail(data.nextDetail);
      void loadCommits(project.id);
      setLastResult(null);
    } catch (e) {
      toast({ text: (e as Error)?.message || 'Commit failed.' });
    } finally {
      setCommitting(false);
    }
  }, [checksPassed, committing, commitMessage, commitPrReview, detail, files, fsrsChip, loadCommits, project, toast, topics, lastResult]);

  const openCommit = useCallback(async (sha: string) => {
    if (!project) return;
    try {
      const data = (await apiGet(`/api/builds/projects/${encodeURIComponent(project.id)}/commits/${encodeURIComponent(sha)}`)) as { commit?: CommitView };
      if (data.commit) setSelectedCommit(data.commit);
    } catch (e) {
      toast({ text: (e as Error)?.message || 'Commit could not be loaded.' });
    }
  }, [project, toast]);

  const jumpToFileLine = useCallback((path: string, line: number) => {
    if (files[path]) setActiveFile(path);
    const targetPath = files[path] ? path : Object.keys(files).find((p) => p.endsWith(path)) || path;
    if (files[targetPath]) setActiveFile(targetPath);
    if (isNarrow) setMobileTab('code');
    window.setTimeout(() => editorRef.current?.highlightLines({ fromLine: line, toLine: line }), 60);
  }, [files, isNarrow]);

  const tree = useMemo(
    () => buildFileTree(Object.keys(files), { baseline: baselineFiles, files, activeFile }),
    [activeFile, baselineFiles, files],
  );
  const flatTree = useMemo(() => flattenTree(tree, collapsed), [collapsed, tree]);
  const activeContent = activeFile ? files[activeFile] ?? '' : '';
  const milestones = project?.milestones || [];
  const currentMilestone = project?.currentMilestone ?? 0;

  const renderConsoleText = useCallback((line: string, key: number) => {
    const parts: Array<{ text: string; path?: string; line?: number }> = [];
    let last = 0;
    for (const match of line.matchAll(FILE_LINE_RE)) {
      const start = match.index ?? 0;
      if (start > last) parts.push({ text: line.slice(last, start) });
      parts.push({ text: match[0], path: match[1], line: Number(match[2]) });
      last = start + match[0].length;
    }
    if (last < line.length) parts.push({ text: line.slice(last) });
    return (
      <div key={key}>
        {parts.map((part, i) => (part.path && part.line
          ? <button key={i} type="button" className="build-console-link" onClick={() => jumpToFileLine(part.path!, part.line!)}>{part.text}</button>
          : <span key={i}>{part.text}</span>))}
      </div>
    );
  }, [jumpToFileLine]);

  const filesRail = (
    <div className="build-rail-body">
      <div className="build-rail-toggle" role="tablist" aria-label="Rail mode">
        <button type="button" role="tab" aria-selected={leftMode === 'files'} className={cx(leftMode === 'files' && 'active')} onClick={() => setLeftMode('files')}>Files</button>
        <button type="button" role="tab" aria-selected={leftMode === 'commits'} className={cx(leftMode === 'commits' && 'active')} onClick={() => setLeftMode('commits')}>Commits</button>
      </div>
      {leftMode === 'files' ? (
        <nav aria-label="Workspace files" className="build-filetree">
          {Object.keys(files).length ? (
            <BranchedMenu
              items={branchedSections(tree)}
              defaultOpen={branchedSections(tree).map((_, i) => i)}
              activeValue={activeFile}
              onSelect={(value) => { setActiveFile(value); haptic('select'); }}
              width="100%"
              indent={34}
              rowHeight={34}
              fontSize={13}
            />
          ) : (
            <p className="muted">No files yet.</p>
          )}
        </nav>
      ) : (
        <ol className="build-commits-rail" aria-label="Commits">
          {commits.map((commit) => (
            <li key={commit.sha}>
              <button type="button" className="build-commit-row" onClick={() => void openCommit(commit.sha)}>
                <span className="build-commit-sha">{commit.sha.slice(0, 7)}</span>
                <span className="build-commit-msg">{commit.message}</span>
              </button>
            </li>
          ))}
          {!commits.length && <p className="muted">No commits yet — green checks unlock the Commit Ritual.</p>}
        </ol>
      )}
    </div>
  );

  const briefCard = (
    <section className="build-brief" aria-label="Milestone brief">
      <h3>
        Step {currentMilestone + 1}/{Math.max(1, milestones.length)}
        {milestones[currentMilestone]?.title ? ` · ${milestones[currentMilestone].title}` : ''}
      </h3>
      {detail?.briefWhy ? <p><b>Why:</b> {detail.briefWhy}</p> : <p className="muted">Expand the current milestone for its brief.</p>}
      {detail?.briefPitfall ? <p className="muted"><b>Pitfall:</b> {detail.briefPitfall}</p> : null}
      {detail?.acceptance?.length ? (
        <TaskCard
          title="Acceptance checks"
          subtitle="Tick each one as the milestone earns it"
          items={detail.acceptance.map((item, i) => ({
            id: String(i),
            label: item,
            done: checkedAcceptance.has(i),
          }))}
          onToggle={(id, done) => setCheckedAcceptance((prev) => {
            const next = new Set(prev);
            if (done) next.add(Number(id)); else next.delete(Number(id));
            return next;
          })}
        />
      ) : null}
      {milestones.length > 0 && (
        <div className="build-milestone-actions">
          {milestones.filter((m) => !m.expanded).slice(0, 1).map((m) => (
            <Button key={m.index} variant="soft" size="sm" icon={<Sparkles size={13} />} disabled={expanding !== null} onClick={() => void expandMilestone(m.index, false)}>
              {expanding === m.index ? 'Expanding…' : `Expand: ${m.title}`}
            </Button>
          ))}
          {detail && (
            <Button variant="ghost" size="sm" icon={<RotateCcw size={13} />} disabled={expanding !== null} onClick={() => void expandMilestone(currentMilestone, true)}>
              {expanding === currentMilestone ? 'Regenerating…' : 'Regenerate milestone'}
            </Button>
          )}
        </div>
      )}
      {detail?.adrOptions?.length ? (
        <fieldset className="build-adr-choices">
          <legend>Architecture decisions</legend>
          {detail.adrOptions.map((option) => (
            <div key={option.decision} className="build-adr-choice">
              <span>{option.decision}</span>
              {option.options.map((choice) => (
                <label key={choice}>
                  <input type="radio" name={`adr-${option.decision}`} checked={adrChoices[option.decision] === choice} onChange={() => setAdrChoices((prev) => ({ ...prev, [option.decision]: choice }))} /> {choice}
                </label>
              ))}
            </div>
          ))}
          <Button variant="secondary" size="sm" disabled={!Object.keys(adrChoices).length} onClick={() => void saveAdrs()}>Save decisions</Button>
        </fieldset>
      ) : null}
    </section>
  );

  const embeddedChat = project ? (
    <DeanChat
      sessionId={project.chatSessionId || undefined}
      onSession={(id) => {
        if (id && id !== project.chatSessionId) {
          setProject({ ...project, chatSessionId: id });
          void apiPatch(`/api/builds/projects/${encodeURIComponent(project.id)}`, { chatSessionId: id }).catch(() => undefined);
        }
      }}
      workspaceContext={packet ? buildWorkspaceContext(packet) : undefined}
      className="build-embedded-chat"
    />
  ) : null;

  const inspectorBody = (() => {
    const dump = lastResult?.stateDump;
    if (!dump) return <p className="muted">Run the project to inspect its live state.</p>;
    const mode = project?.inspectorMode || 'none';
    const sqlite = (dump.sqlite || {}) as { tables?: Record<string, unknown[]> };
    const http = (dump.http || {}) as { routes?: string[] };
    const redis = (dump.redis || {}) as { entries?: Record<string, unknown> };
    const history = (dump.history || []) as Array<{ step: number; loss: number }>;
    const tensors = (dump.tensors || []) as Array<{ name: string; shape: number[] }>;
    if (mode === 'api_db') {
      return (
        <div className="build-inspector">
          <h4>API routes</h4>
          {http.routes?.length ? <ul>{http.routes.map((r) => <li key={r}><code>{r}</code></li>)}</ul> : <p className="muted">No routes registered — use `eduswarm/http` in an entry file.</p>}
          <h4>SQLite tables</h4>
          {sqlite.tables && Object.keys(sqlite.tables).length ? (
            Object.entries(sqlite.tables).map(([table, rows]) => (
              <div key={table} className="build-table-view">
                <b>{table}</b> <span className="muted">({Array.isArray(rows) ? rows.length : 0} rows)</span>
                <pre>{JSON.stringify(rows, null, 1).slice(0, 1200)}</pre>
              </div>
            ))
          ) : <p className="muted">No tables yet — use `eduswarm/sqlite`.</p>}
        </div>
      );
    }
    if (mode === 'metrics') {
      const maxLoss = Math.max(0.001, ...history.map((h) => h.loss));
      const points = history.map((h, i) => `${(i / Math.max(1, history.length - 1)) * 100},${100 - (h.loss / maxLoss) * 92}`).join(' ');
      return (
        <div className="build-inspector">
          <h4>Loss curve</h4>
          {history.length ? (
            <svg viewBox="0 0 100 100" className="build-loss-chart" role="img" aria-label={`Loss fell to ${history[history.length - 1].loss.toFixed(3)}`}>
              <polyline points={points} fill="none" />
            </svg>
          ) : <p className="muted">No training history in the state dump yet.</p>}
          <h4>Tensors</h4>
          {tensors.length ? <ul>{tensors.map((t) => <li key={t.name}><code>{t.name}</code> [{t.shape.join(' × ')}]</li>)}</ul> : <p className="muted">No tensors reported.</p>}
        </div>
      );
    }
    if (mode === 'protocol') {
      const entries = Object.entries(redis);
      return (
        <div className="build-inspector">
          <h4>Keyspace</h4>
          {entries.length ? <ul>{entries.map(([k, v]) => <li key={k}><code>{k}</code> = {JSON.stringify(v).slice(0, 120)}</li>)}</ul> : <p className="muted">No keys yet — use `eduswarm/redis`.</p>}
          {http.routes?.length ? <><h4>Wire routes</h4><ul>{http.routes.map((r) => <li key={r}><code>{r}</code></li>)}</ul></> : null}
          <pre>{JSON.stringify(dump).slice(0, 1200)}</pre>
        </div>
      );
    }
    return <pre>{JSON.stringify(dump, null, 2).slice(0, 4000)}</pre>;
  })();

  const trayPanels = (
    <>
      {trayTab === 'checks' && (
        <div className="build-workspace-tabpanel">
          {!lastResult?.tests?.length ? (
            <Empty icon={<Play size={18} />} title="No checks yet" text="Run checks to execute the test entry." />
          ) : (
            <ul className="build-check-list">
              {lastResult.tests.map((t, i) => (
                <li key={i} className={t.passed ? 'ok' : 'fail'}>
                  <span>{t.passed ? '✓' : '✗'} {t.name}</span>
                  <span className="muted">{t.durationMs}ms</span>
                  {!t.passed && t.error ? <pre className="build-check-error">{t.error}</pre> : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {trayTab === 'console' && (
        <div className="build-workspace-tabpanel build-console">
          {consoleLines.length ? consoleLines.map((line, i) => renderConsoleText(line, i)) : <p className="muted">Console is quiet.</p>}
        </div>
      )}
      {trayTab === 'inspector' && <div className="build-workspace-tabpanel">{inspectorBody}</div>}
      {trayTab === 'architecture' && (
        <div className="build-workspace-tabpanel">
          {project?.mermaidDiagram ? (
            <Mermaid chart={project.mermaidDiagram} chartId={`build-${project.id}`} title={project.title} />
          ) : project?.architectureMd ? <pre>{project.architectureMd}</pre> : (
            <p className="muted">Architecture notes appear as milestones are expanded.</p>
          )}
        </div>
      )}
    </>
  );

  const editorPane = (
    <>
      {awareness.kind !== 'none' && (
        <p className="build-workspace-awareness" role="status">
          {awareness.message}{' '}
          <button type="button" className="link" onClick={() => void run('tests')}>Run checks</button>
        </p>
      )}
      {activeFile ? (
        <FocusCodeEditor
          ref={(node) => { editorRef.current = node; }}
          value={activeContent}
          onChange={(next) => setFiles((prev) => ({ ...prev, [activeFile]: next }))}
          fileKey={activeFile}
          onRun={() => void run('run')}
          ariaLabel={`Workspace file ${activeFile}`}
        />
      ) : (
        <Empty icon={<RotateCcw size={18} />} title="No file open" text="Pick a file from the rail." />
      )}
    </>
  );

  const header = (
    <header className="build-workspace-top">
      <button type="button" className="btn btn-ghost btn-sm" onClick={onBack} aria-label="Back to Build Home">
        <ArrowLeft size={15} /> Home
      </button>
      <div className="build-workspace-title">
        <h2>{project?.title || 'Build workspace'}</h2>
        <span className="muted">
          Step {currentMilestone + 1}/{Math.max(1, milestones.length)} · {project?.runtime || 'typescript'} · {Object.keys(files).length} file(s)
        </span>
      </div>
      <div className="build-workspace-actions">
        <Button variant="secondary" icon={<Play size={15} />} onClick={() => void run('run')}>Run (⌘⏎)</Button>
        {checksPassed ? (
          <Button variant="accent" icon={<Hammer size={15} />} onClick={openCommitDrawer}>Commit Step</Button>
        ) : (
          <Button variant="primary" icon={<Wrench size={15} />} onClick={() => void run('tests')}>Run checks</Button>
        )}
      </div>
    </header>
  );

  const commitOverlay = selectedCommit && (
    <div className="build-commit-overlay" role="dialog" aria-modal="true" aria-label={`Commit ${selectedCommit.sha}`}>
      <div className="build-commit-overlay-panel">
        <header>
          <b><code>{selectedCommit.sha.slice(0, 7)}</code> {selectedCommit.message}</b>
          <button type="button" className="icon-btn" aria-label="Close commit diff (Esc)" onClick={() => setSelectedCommit(null)}><X size={16} /></button>
        </header>
        <p className="muted">
          +{selectedCommit.diffStats?.added ?? 0} −{selectedCommit.diffStats?.removed ?? 0} across {selectedCommit.diffStats?.files ?? 0} file(s)
          {selectedCommit.createdAt ? ` · ${selectedCommit.createdAt}` : ''}
        </p>
        <pre className="build-diff-view">{selectedCommit.diffPatch || 'No textual patch recorded for this commit.'}</pre>
      </div>
    </div>
  );

  const commitDrawer = commitDrawerOpen && (
    <div className="build-commit-overlay" role="dialog" aria-modal="true" aria-label="Commit ritual">
      <div className="build-commit-overlay-panel">
        <header>
          <b>Commit Step {currentMilestone + 1}</b>
          <button type="button" className="icon-btn" aria-label="Close commit drawer" onClick={() => setCommitDrawerOpen(false)}><X size={16} /></button>
        </header>
        <p className="muted">Diff: +{diffTotals.added} −{diffTotals.removed} in {diffTotals.files} file(s) · SHA chain extends on confirm.</p>
        <p className="build-pr-review"><b>PR review:</b> {commitPrReview}</p>
        <label className="field">
          <span className="field-label">Commit message</span>
          <input className="oc-input" value={commitMessage} onChange={(e) => setCommitMessage(e.target.value)} aria-label="Commit message" maxLength={200} />
        </label>
        <label className="build-fsrs-chip">
          <input type="checkbox" checked={fsrsChip} onChange={(e) => setFsrsChip(e.target.checked)} />
          Save key invariants as FSRS flashcards (Sentinel chip)
        </label>
        <div className="build-workspace-actions">
          <Button variant="ghost" onClick={() => setCommitDrawerOpen(false)}>Cancel</Button>
          <Button variant="accent" icon={<Hammer size={15} />} disabled={!commitMessage.trim() || committing} onClick={() => void confirmCommit()}>
            {committing ? 'Committing…' : 'Confirm commit'}
          </Button>
        </div>
      </div>
    </div>
  );

  if (isNarrow) {
    return (
      <div className="build-workspace is-narrow">
        {header}
        <div className="build-mobile-tabs" role="tablist" aria-label="Workspace">
          {(['guide', 'code', 'checks-git'] as MobileTab[]).map((tabId) => (
            <button key={tabId} type="button" role="tab" aria-selected={mobileTab === tabId} className={cx('build-mobile-tab', mobileTab === tabId && 'active')} onClick={() => setMobileTab(tabId)}>
              {tabId === 'guide' ? 'Guide & Companion' : tabId === 'code' ? 'Code' : 'Checks & Git'}
            </button>
          ))}
        </div>
        {mobileTab === 'guide' && (
          <div className="build-narrow-guide">
            {briefCard}
            {embeddedChat}
          </div>
        )}
        {mobileTab === 'code' && (
          <div className="build-narrow-code">
            <details className="build-file-sheet">
              <summary>Files</summary>
              {filesRail}
            </details>
            {editorPane}
          </div>
        )}
        {mobileTab === 'checks-git' && (
          <div className="build-narrow-checks">
            <div className="build-workspace-body" role="tablist" aria-label="Tray tabs">
              {(['checks', 'console', 'inspector', 'architecture'] as TrayTab[]).map((tabId) => (
                <button key={tabId} type="button" role="tab" aria-selected={trayTab === tabId} className={cx('build-workspace-tab', trayTab === tabId && 'active')} onClick={() => setTrayTab(tabId)}>
                  {tabId === 'checks' ? 'Checks' : tabId === 'console' ? 'Console' : tabId === 'inspector' ? 'Inspector' : 'Architecture'}
                </button>
              ))}
            </div>
            {trayPanels}
            {filesRail}
          </div>
        )}
        {commitOverlay}
        {commitDrawer}
      </div>
    );
  }

  return (
    <div className="build-workspace">
      {header}
      <div className={cx('build-cockpit', !railOpen && 'rail-closed')}>
        {railOpen && <aside className="build-left-rail" aria-label="Files and commits">{filesRail}</aside>}
        <section className="build-center" aria-label="Editor and tray">
          {editorPane}
          <div className="build-workspace-body" role="tablist" aria-label="Tray tabs">
            {(['checks', 'console', 'inspector', 'architecture'] as TrayTab[]).map((tabId) => (
              <button key={tabId} type="button" role="tab" aria-selected={trayTab === tabId} className={cx('build-workspace-tab', trayTab === tabId && 'active')} onClick={() => setTrayTab(tabId)}>
                {tabId.charAt(0).toUpperCase() + tabId.slice(1)}
              </button>
            ))}
          </div>
          {trayPanels}
        </section>
        <aside className="build-right-rail" aria-label="Guide and companion">
          {briefCard}
          {embeddedChat}
        </aside>
      </div>
      {commitOverlay}
      {commitDrawer}
    </div>
  );
}
