/**
 * Craft Build workspace (Part 3): progressive commits, Focus-Zone editor,
 * 3-card brief, in-worker test runner (tests + chaos), silent client-side
 * verification with up to two repair cycles, diff-aware co-pilot and GitHub
 * export with an ephemeral token.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, ArrowLeft, CheckCircle2, ChevronLeft, ChevronRight, ExternalLink, Upload,
  ListChecks, Loader2, Lock, MessageCircle, Play, Save, ShieldAlert, ShieldCheck, Sparkles, XCircle,
} from 'lucide-react';
import { apiPatch, apiPost, MODEL_TIMEOUT_MS } from '../../../lib/api';
import { cx, newIdempotencyKey, safeExternalHref } from '../../../lib/format';
import { BuildCopilotDrawer } from './BuildCopilotDrawer';
import { FocusCodeEditor } from './FocusCodeEditor';
import { runProjectSuite } from './runtime/ExecutionAdapter';
import { verifyBlueprintReference, type VerificationOutcome } from './runtime/verify';
import {
  MAX_REPAIR_ATTEMPTS,
  allCommitsPassed,
  clampCommitIndex,
  commitAt,
  defaultRepoName,
  difficultyLabel,
  failureText,
  formatTestName,
  initialWorkspaceFromBlueprint,
  isBrowserRuntime,
  passedCommitSet,
  replaceWorkspaceFile,
  runtimeLabel,
  runtimeShortLabel,
  sanitizeSvgForDisplay,
  seedForCommit,
  stripBuildSentinels,
  verificationLabel,
  workspaceContent,
  type BuildBlueprint,
  type BuildCommit,
  type BuildSession,
  type TestRow,
  type WorkspaceFile,
} from './model';

export type BuildWorkspaceProps = {
  blueprint: BuildBlueprint;
  session: BuildSession;
  onBlueprintChange: (blueprint: BuildBlueprint) => void;
  onSessionChange: (session: BuildSession) => void;
  onBack: () => void;
  onOpenRead?: () => void;
  onAskPassage?: (passage: string, title: string, itemId: string) => void;
};

type MobileTab = 'brief' | 'code' | 'tests' | 'copilot';
type SuiteKind = 'tests' | 'chaos';

/** Compare seed text ignoring the line-ending/trailing-newline normalisation
 *  applied when workspace files are saved. */
function sameSeedContent(a: string, b: string): boolean {
  const normalize = (value: string) => String(value ?? '').replace(/\r\n/g, '\n').replace(/^\n+|\n+$/g, '');
  return normalize(a) === normalize(b);
}

export function BuildWorkspace({
  blueprint,
  session,
  onBlueprintChange,
  onSessionChange,
  onBack,
  onOpenRead,
  onAskPassage,
}: BuildWorkspaceProps) {
  const commits = useMemo(() => blueprint.commits || [], [blueprint.commits]);
  const runtime = blueprint.runtime || 'webworker_js';
  const totalCommits = Math.max(1, commits.length);

  const [commitIndex, setCommitIndex] = useState(() => clampCommitIndex(blueprint, session.currentCommitIndex ?? 0));
  const [files, setFiles] = useState<WorkspaceFile[]>(() => (
    session.workspaceFiles && session.workspaceFiles.length
      ? session.workspaceFiles.map((file) => ({ path: file.path, content: file.content }))
      : initialWorkspaceFromBlueprint(blueprint)
  ));
  const [passed, setPassed] = useState<number[]>(() => [...passedCommitSet(session)].sort((a, b) => a - b));
  const [chaosPassed, setChaosPassed] = useState<boolean>(Boolean(session.chaosPassed));
  const [hints, setHints] = useState<Record<string, number>>(() => ({ ...(session.hintLevelByCommit || {}) }));
  const [githubUrl, setGithubUrl] = useState<string | null>(session.githubRepoUrl || null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  const [activeTab, setActiveTab] = useState<MobileTab>('brief');
  const [copilotOpen, setCopilotOpen] = useState(false);

  const [verifying, setVerifying] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState('');
  const [verifyErrors, setVerifyErrors] = useState<string[]>([]);
  const verifyKeyRef = useRef('');
  const terminalFailureRef = useRef('');

  const [testsRunning, setTestsRunning] = useState(false);
  const [suiteKind, setSuiteKind] = useState<SuiteKind | null>(null);
  const [testResults, setTestResults] = useState<TestRow[]>([]);
  const [visibleTests, setVisibleTests] = useState(0);
  const [testError, setTestError] = useState('');
  const [testBootMsg, setTestBootMsg] = useState('');
  const revealTimerRef = useRef<number | null>(null);

  const [resetBusy, setResetBusy] = useState(false);

  const [githubOpen, setGithubOpen] = useState(false);
  const [repoName, setRepoName] = useState(() => defaultRepoName(blueprint.title));
  const [repoPrivate, setRepoPrivate] = useState(true);
  const [githubToken, setGithubToken] = useState('');
  const [githubBusy, setGithubBusy] = useState(false);
  const [githubError, setGithubError] = useState('');
  const [githubResult, setGithubResult] = useState<{ repoUrl: string; fullName: string; filesUploaded: number } | null>(null);

  const onBlueprintChangeRef = useRef(onBlueprintChange);
  const onSessionChangeRef = useRef(onSessionChange);
  onBlueprintChangeRef.current = onBlueprintChange;
  onSessionChangeRef.current = onSessionChange;

  const sessionRef = useRef(session);
  sessionRef.current = session;
  const filesRef = useRef(files);
  filesRef.current = files;
  const passedRef = useRef(passed);
  passedRef.current = passed;
  const commitIndexRef = useRef(commitIndex);
  commitIndexRef.current = commitIndex;
  const chaosRef = useRef(chaosPassed);
  chaosRef.current = chaosPassed;
  const hintsRef = useRef(hints);
  hintsRef.current = hints;
  const saveTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (revealTimerRef.current) window.clearInterval(revealTimerRef.current);
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  // Hydrate from server session when a new blueprint/repair lands.
  useEffect(() => {
    const hydratedIndex = clampCommitIndex(blueprint, session.currentCommitIndex ?? 0);
    setCommitIndex(hydratedIndex);
    commitIndexRef.current = hydratedIndex;
    const hydratedPassed = passedCommitSet(session);
    let nextFiles = session.workspaceFiles && session.workspaceFiles.length
      ? session.workspaceFiles.map((file) => ({ path: file.path, content: file.content }))
      : initialWorkspaceFromBlueprint(blueprint);
    // Restored progress can point at an unpassed commit whose file still holds
    // another commit's untouched seed (e.g. before a reload). Align it to the
    // commit the learner is actually on without touching edited files.
    const hydratedCommit = commits.find((entry) => entry.index === hydratedIndex);
    if (hydratedCommit && !hydratedPassed.has(hydratedIndex)) {
      const currentContent = workspaceContent(nextFiles, hydratedCommit.focusFile, '');
      const untouchedSeed = Boolean(currentContent) && commits.some(
        (entry) => entry.focusFile === hydratedCommit.focusFile && sameSeedContent(entry.seedCode, currentContent),
      );
      if (untouchedSeed && !sameSeedContent(currentContent, hydratedCommit.seedCode)) {
        nextFiles = replaceWorkspaceFile(nextFiles, hydratedCommit.focusFile, hydratedCommit.seedCode);
      }
    }
    setFiles(nextFiles);
    filesRef.current = nextFiles;
    const nextPassed = [...hydratedPassed].sort((a, b) => a - b);
    setPassed(nextPassed);
    passedRef.current = nextPassed;
    setChaosPassed(Boolean(session.chaosPassed));
    chaosRef.current = Boolean(session.chaosPassed);
    const nextHints = { ...(session.hintLevelByCommit || {}) };
    setHints(nextHints);
    hintsRef.current = nextHints;
    setGithubUrl(session.githubRepoUrl || null);
    setTestResults([]);
    setVisibleTests(0);
    setTestError('');
    // Only re-hydrate when the server-side blueprint identity/repair changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blueprint.id, blueprint.repairAttempts, session.id]);

  useEffect(() => {
    setRepoName(defaultRepoName(blueprint.title));
  }, [blueprint.id, blueprint.title]);

  const commit: BuildCommit | null = commits.length ? commits[Math.min(commitIndex, commits.length - 1)] : null;
  const focusPath = commit?.focusFile || '';
  const focusCode = commit ? workspaceContent(files, focusPath, commit.seedCode) : '';
  const seedCode = commit ? seedForCommit(blueprint, commitIndex) : '';
  const passedSet = useMemo(() => new Set(passed), [passed]);
  const allDone = allCommitsPassed(blueprint, passed);
  const status = blueprint.verificationStatus || 'pending_client_verify';
  const attempts = Number(blueprint.repairAttempts || 0);
  const offline = blueprint.generatedBy === 'local';
  const busy = verifying || testsRunning;

  /* --------------------------------------------------------- persistence */

  const persistWorkspace = useCallback((overrides: {
    workspaceFiles?: WorkspaceFile[];
    passedCommits?: number[];
    currentCommitIndex?: number;
    chaosPassed?: boolean;
    hintLevelByCommit?: Record<string, number>;
  } = {}) => {
    const sessionId = sessionRef.current.id;
    if (!sessionId) return;
    const payload = {
      workspaceFiles: overrides.workspaceFiles ?? filesRef.current,
      passedCommits: overrides.passedCommits ?? passedRef.current,
      currentCommitIndex: overrides.currentCommitIndex ?? commitIndexRef.current,
      chaosPassed: overrides.chaosPassed ?? chaosRef.current,
      hintLevelByCommit: overrides.hintLevelByCommit ?? hintsRef.current,
    };
    setSaveState('saving');
    apiPatch(`/api/craft/build/sessions/${encodeURIComponent(sessionId)}/workspace`, payload)
      .then((data) => {
        if (!mountedRef.current) return;
        setSaveState('saved');
        if (data?.session) onSessionChangeRef.current({ ...sessionRef.current, ...(data.session as BuildSession) });
      })
      .catch(() => { if (mountedRef.current) setSaveState('error'); });
  }, []);

  const scheduleFileSave = useCallback(() => {
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      persistWorkspace();
    }, 700);
  }, [persistWorkspace]);

  /* --------------------------------------------------- client verification */

  useEffect(() => {
    const currentStatus = blueprint.verificationStatus || 'pending_client_verify';
    const currentAttempts = Number(blueprint.repairAttempts || 0);
    if (currentStatus === 'verified') {
      setVerifying(false);
      setVerifyMessage('');
      setVerifyErrors([]);
      return undefined;
    }
    if (!isBrowserRuntime(blueprint.runtime)) {
      setVerifyErrors(['This blueprint targets a cloud runtime; browser verification is unavailable here.']);
      return undefined;
    }
    const key = `${blueprint.id}:${currentAttempts}:${currentStatus}`;
    const terminalKey = `${blueprint.id}:${currentAttempts}`;
    if (verifyKeyRef.current === key || terminalFailureRef.current === terminalKey) {
      setVerifying(false);
      return undefined;
    }
    if (currentStatus === 'failed' && currentAttempts >= MAX_REPAIR_ATTEMPTS) {
      setVerifying(false);
      setVerifyErrors(blueprint.verificationErrors || []);
      return undefined;
    }
    verifyKeyRef.current = key;
    const controller = new AbortController();
    let cancelled = false;

    const markFailedOnServer = async (targetId: string, errors: string[]) => {
      try {
        const res = await apiPost(`/api/craft/build/${encodeURIComponent(targetId)}/verify`, {
          status: 'failed', errors: errors.slice(0, 20),
        }, { signal: controller.signal });
        if (!cancelled && res?.blueprint) onBlueprintChangeRef.current(res.blueprint as BuildBlueprint);
      } catch {
        // Keep the local failure banner even when the network is flaky.
      }
    };

    const run = async () => {
      setVerifying(true);
      setVerifyErrors([]);
      setVerifyMessage('Checking reference solutions in your browser…');
      let current = blueprint;
      let outcome: VerificationOutcome | null = null;
      let repairsDone = 0;
      // Verify -> repair -> re-verify. The blueprint returned by the final
      // repair cycle is always verified in the browser before it is marked
      // verified or failed. MAX_REPAIR_ATTEMPTS repairs means at most
      // MAX_REPAIR_ATTEMPTS + 1 browser verification passes.
      for (let cycle = 0; cycle <= MAX_REPAIR_ATTEMPTS; cycle += 1) {
        if (cancelled) return;
        try {
          outcome = await verifyBlueprintReference(current, {
            signal: controller.signal,
            onProgress: (message) => { if (!cancelled) setVerifyMessage(message); },
          });
        } catch (error: any) {
          if (error?.name === 'AbortError' || cancelled) return;
          setVerifyErrors([String(error?.message || 'Browser verification could not finish.')]);
          setVerifying(false);
          setVerifyMessage('');
          return;
        }
        if (outcome.status === 'verified') {
          setVerifyMessage('Reference solutions passed — marking blueprint verified.');
          try {
            const res = await apiPost(`/api/craft/build/${encodeURIComponent(current.id)}/verify`, {
              status: 'verified',
            }, { signal: controller.signal });
            if (!cancelled && res?.blueprint) onBlueprintChangeRef.current(res.blueprint as BuildBlueprint);
          } catch {
            if (!cancelled) setVerifyMessage('Verified in your browser, but the mark could not be saved yet.');
          }
          if (!cancelled) {
            setVerifying(false);
            setVerifyMessage('');
            setVerifyErrors([]);
          }
          return;
        }
        const usedAttempts = Number(current.repairAttempts || 0);
        if (repairsDone >= MAX_REPAIR_ATTEMPTS || usedAttempts >= MAX_REPAIR_ATTEMPTS) break;
        try {
          setVerifyMessage(`Repairing blueprint (cycle ${usedAttempts + 1} of ${MAX_REPAIR_ATTEMPTS})…`);
          const res = await apiPost(`/api/craft/build/${encodeURIComponent(current.id)}/repair`, {
            failureTrace: outcome.trace,
          }, { signal: controller.signal, timeoutMs: MODEL_TIMEOUT_MS });
          if (cancelled) return;
          if (!res?.blueprint) throw new Error('The repair service returned no blueprint.');
          repairsDone += 1;
          current = res.blueprint as BuildBlueprint;
          if (res.session) onSessionChangeRef.current(res.session as BuildSession);
          onBlueprintChangeRef.current(current);
          setVerifyErrors([]);
          // The next loop iteration re-verifies the repaired blueprint in the worker.
        } catch (error: any) {
          if (error?.name === 'AbortError' || cancelled) return;
          terminalFailureRef.current = `${current.id}:${usedAttempts}`;
          const errors = outcome.errors.length ? outcome.errors : ['The reference solution failed in this browser.'];
          setVerifyErrors(errors);
          setVerifyMessage(`Automatic repair unavailable: ${String(error?.message || 'please retry later.')}`);
          await markFailedOnServer(current.id, errors);
          if (!cancelled) setVerifying(false);
          return;
        }
      }
      const errors = outcome?.errors?.length ? outcome.errors : ['Browser verification failed.'];
      if (!cancelled) {
        terminalFailureRef.current = `${current.id}:${Number(current.repairAttempts || 0)}`;
        setVerifyErrors(errors);
        setVerifyMessage('');
        setVerifying(false);
      }
      await markFailedOnServer(current.id, errors);
    };

    void run();
    return () => {
      cancelled = true;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blueprint.id, blueprint.repairAttempts, blueprint.verificationStatus]);

  /* ----------------------------------------------------------- test runner */

  const revealResults = useCallback((count: number) => {
    if (revealTimerRef.current) {
      window.clearInterval(revealTimerRef.current);
      revealTimerRef.current = null;
    }
    if (count <= 1) {
      setVisibleTests(count);
      return;
    }
    setVisibleTests(1);
    let shown = 1;
    revealTimerRef.current = window.setInterval(() => {
      shown += 1;
      setVisibleTests(shown);
      if (shown >= count) {
        if (revealTimerRef.current) window.clearInterval(revealTimerRef.current);
        revealTimerRef.current = null;
      }
    }, 40);
  }, []);

  const runSuite = useCallback(async (kind: SuiteKind) => {
    if (testsRunning || verifying || !commit) return;
    if (revealTimerRef.current) {
      window.clearInterval(revealTimerRef.current);
      revealTimerRef.current = null;
    }
    const commitBeingTested = commit;
    const testedIndex = commitIndex;
    const code = workspaceContent(filesRef.current, commitBeingTested.focusFile, commitBeingTested.seedCode);
    const focus = stripBuildSentinels(code);
    if (!focus.trim()) {
      setTestError('The focus file is empty — restore the seed or write your implementation first.');
      return;
    }
    setTestsRunning(true);
    setSuiteKind(kind);
    setTestError('');
    setTestResults([]);
    setVisibleTests(0);
    setTestBootMsg(runtime === 'pyodide'
      ? 'Booting Python WASM (first load can take up to 90s)…'
      : runtime === 'sqljs' ? 'Loading SQLite WASM…' : 'Running in Web Worker…');
    try {
      const outcome = await runProjectSuite(runtime, {
        focusFile: commitBeingTested.focusFile,
        focusCode: focus,
        testCode: kind === 'tests' ? commitBeingTested.testCode : '',
        chaosCode: kind === 'chaos' ? (commitBeingTested.chaosTestCode || '') : '',
      }, (message) => { if (mountedRef.current) setTestBootMsg(message); });
      if (!mountedRef.current) return;
      let rows: TestRow[] = outcome.results.map((entry) => ({
        passed: Boolean(entry.passed),
        name: String(entry.name || 'test'),
        error: entry.error ? String(entry.error) : undefined,
        durationMs: entry.durationMs,
      }));
      if (!rows.length || outcome.status === 'timeout' || outcome.status === 'unavailable' || outcome.status === 'error') {
        if (!rows.length) {
          rows = [{
            passed: false,
            name: outcome.status === 'timeout' ? 'watchdog' : outcome.status === 'error' ? 'runtime' : 'runner',
            error: outcome.error || 'The test runner could not finish.',
          }];
        }
        if (outcome.status === 'timeout') {
          setTestError(outcome.error || 'Watchdog killed the worker after a long-running loop.');
        } else if (outcome.status === 'unavailable' || outcome.status === 'error') {
          setTestError(outcome.error || 'The test runner could not start.');
        }
      }
      setTestResults(rows);
      revealResults(rows.length);
      const allPassed = outcome.status === 'completed' && rows.length > 0 && rows.every((row) => row.passed);
      if (kind === 'chaos') {
        if (allPassed) {
          setChaosPassed(true);
          chaosRef.current = true;
          persistWorkspace({ chaosPassed: true });
        }
      } else if (allPassed) {
        const nextPassed = [...new Set([...passedRef.current, testedIndex])].sort((a, b) => a - b);
        setPassed(nextPassed);
        passedRef.current = nextPassed;
        let nextIndex = commitIndexRef.current;
        let nextFiles = filesRef.current;
        const nextCommit = commits.find((entry) => entry.index > testedIndex && !nextPassed.includes(entry.index))
          || commits.find((entry) => !nextPassed.includes(entry.index));
        if (nextCommit) {
          // Same focus file: reseed it with canonical earlier code + next stub.
          // Different focus file: only add the seed if the learner has not
          // created/edited that file yet, so earlier work is never overwritten.
          const sameFocusFile = nextCommit.focusFile === commitBeingTested.focusFile;
          const nextFileExists = filesRef.current.some((file) => file.path === nextCommit.focusFile);
          const nextContent = workspaceContent(filesRef.current, nextCommit.focusFile, '');
          // An untouched seed from another commit is swapped for the target
          // seed; a file the learner already edited in a different focus file
          // is preserved.
          const untouchedNext = Boolean(nextContent)
            && commits.some((entry) => entry.focusFile === nextCommit.focusFile && sameSeedContent(entry.seedCode, nextContent));
          if (sameFocusFile || !nextFileExists || (untouchedNext && !sameSeedContent(nextContent, nextCommit.seedCode))) {
            nextFiles = replaceWorkspaceFile(filesRef.current, nextCommit.focusFile, nextCommit.seedCode);
            setFiles(nextFiles);
            filesRef.current = nextFiles;
          }
          nextIndex = nextCommit.index;
          setCommitIndex(nextIndex);
          commitIndexRef.current = nextIndex;
          if (revealTimerRef.current) {
            window.clearInterval(revealTimerRef.current);
            revealTimerRef.current = null;
          }
          setTestResults([]);
          setVisibleTests(0);
        }
        persistWorkspace({ passedCommits: nextPassed, currentCommitIndex: nextIndex, workspaceFiles: nextFiles });
      }
    } catch (error: any) {
      if (mountedRef.current) {
        setTestError(String(error?.message || 'The test runner failed unexpectedly.'));
        setTestResults([{ passed: false, name: 'runner', error: String(error?.message || 'Unexpected runner error') }]);
        setVisibleTests(1);
      }
    } finally {
      if (mountedRef.current) {
        setTestsRunning(false);
        setTestBootMsg('');
      }
    }
  }, [commit, commitIndex, commits, persistWorkspace, revealResults, runtime, testsRunning, verifying]);

  /* ------------------------------------------------------------- actions */

  const updateFiles = (next: WorkspaceFile[]) => {
    setFiles(next);
    filesRef.current = next;
  };

  const selectCommit = (index: number) => {
    const clamped = clampCommitIndex(blueprint, index);
    if (clamped === commitIndex) return;
    // Viewing another unpassed commit shows that commit's own seed when the
    // target file still holds an untouched seed from a different commit.
    const target = commits.find((entry) => entry.index === clamped);
    let nextFiles: WorkspaceFile[] | undefined;
    if (target && !passedRef.current.includes(clamped)) {
      const currentContent = workspaceContent(filesRef.current, target.focusFile, '');
      const untouched = Boolean(currentContent) && commits.some(
        (entry) => entry.focusFile === target.focusFile && sameSeedContent(entry.seedCode, currentContent),
      );
      if (untouched && !sameSeedContent(currentContent, target.seedCode)) {
        nextFiles = replaceWorkspaceFile(filesRef.current, target.focusFile, target.seedCode);
        updateFiles(nextFiles);
      }
    }
    setCommitIndex(clamped);
    commitIndexRef.current = clamped;
    setTestResults([]);
    setVisibleTests(0);
    setTestError('');
    persistWorkspace({ currentCommitIndex: clamped, ...(nextFiles ? { workspaceFiles: nextFiles } : {}) });
  };

  const resetFocus = () => {
    if (!commit || resetBusy) return;
    setResetBusy(true);
    const next = replaceWorkspaceFile(filesRef.current, commit.focusFile, commit.seedCode);
    updateFiles(next);
    const nextPassed = passedRef.current.filter((entry) => entry !== commitIndex);
    setPassed(nextPassed);
    passedRef.current = nextPassed;
    setTestResults([]);
    setVisibleTests(0);
    setTestError('');
    persistWorkspace({ workspaceFiles: next, passedCommits: nextPassed });
    window.setTimeout(() => setResetBusy(false), 200);
  };

  const handleEditorChange = (nextCode: string) => {
    if (!commit) return;
    const nextFiles = replaceWorkspaceFile(filesRef.current, commit.focusFile, nextCode);
    updateFiles(nextFiles);
    scheduleFileSave();
  };

  const askCopilot = () => {
    if (activeTab === 'copilot') setActiveTab('code');
    setCopilotOpen(true);
  };

  const closeCopilot = () => {
    setCopilotOpen(false);
    if (activeTab === 'copilot') setActiveTab('code');
  };

  const openGithub = () => {
    setGithubOpen(true);
    // On phones, GitHub export lives in the Tests tab.
    if (window.matchMedia('(max-width: 680px)').matches) setActiveTab('tests');
    window.setTimeout(() => {
      document.getElementById('bwe-github')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  const exportToGithub = async () => {
    if (githubBusy) return;
    const token = githubToken.trim();
    if (!token) {
      setGithubError('Paste a GitHub access token for this export. It is sent once and never stored.');
      return;
    }
    setGithubBusy(true);
    setGithubError('');
    try {
      const data = await apiPost('/api/craft/github/export', {
        blueprintId: blueprint.id,
        sessionId: sessionRef.current.id,
        githubAccessToken: token,
        repoName: repoName.trim() || defaultRepoName(blueprint.title),
        private: repoPrivate,
      }, {
        headers: { 'Idempotency-Key': newIdempotencyKey('craft-github-export') },
        timeoutMs: 180_000,
      });
      const url = String(data?.repoUrl || '');
      const nextSession = { ...sessionRef.current, githubRepoUrl: url || sessionRef.current.githubRepoUrl || null };
      if (url) {
        setGithubUrl(url);
        onSessionChangeRef.current(nextSession);
      }
      setGithubResult({
        repoUrl: url,
        fullName: String(data?.fullName || ''),
        filesUploaded: Number(data?.filesUploaded || 0),
      });
    } catch (error: any) {
      setGithubError(String(error?.message || 'GitHub export failed — please retry.'));
    } finally {
      // The token is ephemeral: never kept in state after the request settles.
      setGithubToken('');
      setGithubBusy(false);
    }
  };

  const askDean = () => {
    if (!commit || !onAskPassage) return;
    const draft = workspaceContent(filesRef.current, commit.focusFile, commit.seedCode);
    const failures = failureText(testResults);
    const passage = [
      `Build: ${blueprint.title}`,
      `Commit ${commitIndex + 1}/${totalCommits}: ${commit.title}`,
      `Contract: ${commit.contractSpec}`,
      `Mental model: ${commit.mentalModel}`,
      failures ? `Failing tests:\n${failures.slice(0, 600)}` : '',
      `My ${commit.focusFile} draft:\n${draft.slice(0, 900)}`,
    ].filter(Boolean).join('\n').slice(0, 1800);
    onAskPassage(passage, blueprint.title, blueprint.sourceCardId || blueprint.id);
  };

  /* ---------------------------------------------------------------- render */

  if (!commit) {
    return (
      <section className="bwe bwe-empty">
        <button type="button" className="craft-action quiet" onClick={onBack}><ArrowLeft size={13} aria-hidden /> Back</button>
        <div className="bwe-banner bad">
          <AlertTriangle size={15} aria-hidden />
          <div><b>This blueprint has no commits.</b><p>Recompile the build to generate a runnable project.</p></div>
        </div>
      </section>
    );
  }

  const seedZone = commit.seedCode;
  const currentForHint = focusCode || seedZone;
  const hintLevel = Number(hints[String(commitIndex)] || 0);
  const failuresText = failureText(testResults);
  const chaosFailuresText = suiteKind === 'chaos' ? failuresText : '';
  const copilotFailure = suiteKind === 'chaos' ? '' : failuresText;
  const svg = sanitizeSvgForDisplay(commit.diagramSvg);
  const shownVerifyErrors = verifyErrors.length
    ? verifyErrors
    : (status === 'failed' ? (blueprint.verificationErrors || []) : []);
  const saveLabel = saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? 'Saved' : saveState === 'error' ? 'Save failed — retry on next change' : '';
  const isPassed = passedSet.has(commitIndex);
  const hasChaos = Boolean(commit.chaosTestCode && commit.chaosTestCode.trim());
  const safeRepoUrl = safeExternalHref(githubUrl);

  const runButtons = (
    <div className="bwe-test-actions">
      <button
        type="button"
        className="bwe-primary-btn"
        onClick={() => void runSuite('tests')}
        disabled={busy}
      >
        {testsRunning && suiteKind === 'tests' ? <Loader2 size={14} className="bwe-spin" aria-hidden /> : <Play size={14} aria-hidden />}
        {testsRunning && suiteKind === 'tests' ? 'Running…' : 'Run tests'}
      </button>
      {hasChaos && (
        <button
          type="button"
          className="bwe-chaos-btn"
          onClick={() => void runSuite('chaos')}
          disabled={busy}
          title="Adversarial edge-case tests for this commit"
        >
          {testsRunning && suiteKind === 'chaos' ? <Loader2 size={14} className="bwe-spin" aria-hidden /> : <Sparkles size={14} aria-hidden />}
          {testsRunning && suiteKind === 'chaos' ? 'Chaos…' : 'Chaos tests'}
          {chaosPassed && <CheckCircle2 size={13} aria-hidden />}
        </button>
      )}
    </div>
  );

  return (
    <section className="bwe" aria-label={`Build workspace: ${blueprint.title}`}>
      <header className="bwe-head">
        <div className="bwe-head-main">
          <button type="button" className="craft-action quiet bwe-back" onClick={onBack}>
            <ArrowLeft size={13} aria-hidden /> All projects
          </button>
          <div className="bwe-title-row">
            <div>
              <span className="bwe-eyebrow"><Sparkles size={12} aria-hidden /> {runtimeShortLabel(runtime)} build · {offline ? 'offline blueprint' : 'compiled blueprint'}</span>
              <h2>{blueprint.title}</h2>
              {blueprint.subtitle && <p className="bwe-subtitle">{blueprint.subtitle}</p>}
            </div>
            <div className="bwe-head-actions">
              <button type="button" className="bwe-secondary-btn" onClick={askCopilot}>
                <MessageCircle size={14} aria-hidden /> Co-pilot
              </button>
              <button type="button" className="bwe-secondary-btn" onClick={openGithub}>
                <Upload size={14} aria-hidden /> Export
              </button>
            </div>
          </div>
          <div className="bwe-badges">
            <span className={cx('bwe-pill', status === 'verified' ? 'good' : status === 'failed' ? 'bad' : 'pending')}>
              {verifying
                ? <><Loader2 size={11} className="bwe-spin" aria-hidden /> Verifying in browser…</>
                : status === 'verified'
                  ? <><ShieldCheck size={11} aria-hidden /> {verificationLabel(status)}</>
                  : status === 'failed'
                    ? <><ShieldAlert size={11} aria-hidden /> {verificationLabel(status)}</>
                    : <><ShieldCheck size={11} aria-hidden /> {verificationLabel(status)}</>}
            </span>
            <span className="bwe-pill">{runtimeLabel(runtime)}</span>
            <span className="bwe-pill">{difficultyLabel(blueprint.difficulty)}</span>
            <span className="bwe-pill">~{blueprint.estimatedMins || 45} min</span>
            <span className="bwe-pill">{passed.length}/{totalCommits} commits passed</span>
            {saveLabel && <span className={cx('bwe-save', saveState === 'error' && 'bad')}><Save size={11} aria-hidden /> {saveLabel}</span>}
          </div>
        </div>
      </header>

      {offline && (
        <p className="bwe-banner info" role="status">
          <AlertTriangle size={15} aria-hidden />
          <span>The compiler runtime was unavailable, so this offline blueprint was generated locally. It still runs and verifies fully in your browser.</span>
        </p>
      )}
      {verifying && (
        <p className="bwe-banner pending" role="status">
          <Loader2 size={15} className="bwe-spin" aria-hidden />
          <span>{verifyMessage || 'Checking reference solutions in your browser…'} No tests are sent to the server.</span>
        </p>
      )}
      {!verifying && verifyMessage && status !== 'verified' && (
        <p className="bwe-banner info" role="status"><AlertTriangle size={15} aria-hidden /><span>{verifyMessage}</span></p>
      )}
      {!verifying && status === 'failed' && (
        <div className="bwe-banner bad" role="alert">
          <ShieldAlert size={16} aria-hidden />
          <div>
            <b>Browser verification could not confirm this blueprint{attempts ? ` after ${attempts} repair ${attempts === 1 ? 'cycle' : 'cycles'}` : ''}.</b>
            {shownVerifyErrors.length > 0 && (
              <ul className="bwe-error-list">
                {shownVerifyErrors.slice(0, 6).map((entry, index) => <li key={index}>{entry}</li>)}
              </ul>
            )}
            <p>You can still edit and run the seed in your browser. Recompile the card to try a fresh blueprint.</p>
          </div>
        </div>
      )}

      <div className="bwe-tabs" role="tablist" aria-label="Workspace sections">
        {([
          ['brief', 'Brief'],
          ['code', 'Code'],
          ['tests', 'Tests'],
          ['copilot', 'Co-Pilot'],
        ] as Array<[MobileTab, string]>).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            className={cx('bwe-tab', activeTab === id && 'active')}
            onClick={() => {
              if (id === 'copilot') { setActiveTab('copilot'); setCopilotOpen(true); }
              else { setActiveTab(id); setCopilotOpen(false); }
            }}
          >
            {label}
            {id === 'tests' && testError && <i className="bwe-tab-dot bad" aria-hidden />}
          </button>
        ))}
      </div>

      <div className="bwe-layout">
        {/* ------------------------------------------------ brief + timeline */}
        <div className={cx('bwe-col bwe-col-brief', activeTab === 'brief' && 'mobile-active')}>
          <div className="bwe-commit-strip">
            <button
              type="button"
              className="bwe-arrow-btn"
              onClick={() => selectCommit(commitIndex - 1)}
              disabled={commitIndex <= 0}
              aria-label="Previous commit"
            >
              <ChevronLeft size={15} aria-hidden />
            </button>
            <div className="bwe-commit-strip-main">
              <span className="bwe-eyebrow">Commit {commitIndex + 1} of {totalCommits} · <code>{commit.hash}</code></span>
              <b>{commit.title}</b>
            </div>
            <button
              type="button"
              className="bwe-arrow-btn"
              onClick={() => selectCommit(commitIndex + 1)}
              disabled={commitIndex >= totalCommits - 1}
              aria-label="Next commit"
            >
              <ChevronRight size={15} aria-hidden />
            </button>
          </div>

          <nav className="bwe-timeline" aria-label="Build commits">
            {commits.map((entry) => {
              const done = passedSet.has(entry.index);
              const active = entry.index === commitIndex;
              return (
                <button
                  key={entry.index}
                  type="button"
                  className={cx('bwe-timeline-item', active && 'active', done && 'done')}
                  aria-current={active ? 'step' : undefined}
                  onClick={() => selectCommit(entry.index)}
                  title={`${entry.title} (${entry.focusFile})`}
                >
                  <span className="bwe-timeline-mark" aria-hidden>
                    {done ? <CheckCircle2 size={14} /> : <span>{entry.index + 1}</span>}
                  </span>
                  <span className="bwe-timeline-text">
                    <b>{entry.title}</b>
                    <small><code>{entry.hash}</code> · {entry.focusFile}</small>
                  </span>
                </button>
              );
            })}
          </nav>

          {allDone && (
            <div className="bwe-done" role="status">
              <span className="bwe-done-mark" aria-hidden><CheckCircle2 size={20} /></span>
              <div>
                <b>All {totalCommits} commits passed.</b>
                <p>Export your working project to GitHub, or revisit any commit to experiment further.</p>
                <button type="button" className="bwe-secondary-btn" onClick={openGithub}><Upload size={13} aria-hidden /> Export to GitHub</button>
              </div>
            </div>
          )}

          <div className="bwe-brief-grid">
            <article className="bwe-card">
              <span className="bwe-card-label"><Lock size={11} aria-hidden /> Mental model</span>
              <p>{commit.mentalModel || 'Read the contract below and connect each requirement to the tests.'}</p>
              {svg && (
                <div className="bwe-diagram" aria-label="Commit dataflow diagram" dangerouslySetInnerHTML={{ __html: svg }} />
              )}
            </article>
            <article className="bwe-card">
              <span className="bwe-card-label"><ListChecks size={11} aria-hidden /> Contract spec</span>
              <p className="bwe-preline">{commit.contractSpec || 'Implement the focus zone so the shipped tests pass.'}</p>
            </article>
            <article className="bwe-card">
              <span className="bwe-card-label"><AlertTriangle size={11} aria-hidden /> Production reality</span>
              <p className="bwe-preline">{commit.productionReality || 'Watch boundary inputs and invalid states.'}</p>
            </article>
          </div>

          <div className="bwe-brief-foot">
            <span className="bwe-focus-file"><Lock size={11} aria-hidden /> Focus file: <code>{commit.focusFile}</code></span>
            {onOpenRead && blueprint.sourceCardId && (
              <button type="button" className="craft-action quiet" onClick={onOpenRead}>Open the source reading</button>
            )}
            {onAskPassage && (
              <button type="button" className="craft-action quiet" onClick={askDean}>
                <MessageCircle size={13} aria-hidden /> Ask the Dean about this commit
              </button>
            )}
          </div>
        </div>

        {/* ------------------------------------------------------------ code */}
        <div className={cx('bwe-col bwe-col-code', activeTab === 'code' && 'mobile-active')}>
          <div className="bwe-code-head">
            <div>
              <span className="bwe-eyebrow">Step {commitIndex + 1} · write the focus zone</span>
              <b>{commit.title}</b>
            </div>
            <div className="bwe-code-head-meta">
              {isPassed && <span className="bwe-pill good"><CheckCircle2 size={11} aria-hidden /> Passed</span>}
              <button type="button" className="bwe-ghost-btn" onClick={askCopilot}><MessageCircle size={12} aria-hidden /> Stuck? Co-pilot</button>
            </div>
          </div>
          <FocusCodeEditor
            code={focusCode}
            fileName={commit.focusFile}
            language={blueprint.language || 'javascript'}
            runtime={runtime}
            onChange={handleEditorChange}
            onRunShortcut={() => void runSuite('tests')}
            onReset={resetFocus}
            busy={testsRunning}
            resetLabel="Reset to seed"
          />
          <p className="bwe-shortcut-hint">
            <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Enter</kbd> runs tests in this browser worker. Locked lines are read-only.
          </p>
        </div>

        {/* ----------------------------------------------- tests + github */}
        <div className={cx('bwe-col bwe-col-tests', activeTab === 'tests' && 'mobile-active')}>
          <div className="bwe-test-panel">
            <header className="bwe-test-head">
              <div>
                <span className="bwe-eyebrow"><ListChecks size={12} aria-hidden /> Test runner · runs in your browser</span>
                <b>Verify commit {commitIndex + 1} · {commit.title}</b>
              </div>
              {runButtons}
            </header>

            {testBootMsg && (
              <p className="bwe-test-boot" role="status"><Loader2 size={13} className="bwe-spin" aria-hidden /> {testBootMsg}</p>
            )}
            {testError && <p className="bwe-error" role="alert">{testError}</p>}

            {!testResults.length && !testsRunning && !testError && (
              <div className="bwe-test-empty">
                <Play size={20} aria-hidden />
                <p>Write your implementation in the focus zone, then run the tests. Everything executes client-side in a Web Worker.</p>
                {hasChaos && <small>Chaos tests add adversarial inputs (duplicates, empty values, malformed payloads).</small>}
              </div>
            )}

            {testResults.length > 0 && (
              <ul className="bwe-test-list" aria-live="polite">
                {testResults.slice(0, visibleTests).map((row, index) => (
                  <li key={`${row.name}-${index}`} className={cx('bwe-test-row', row.passed ? 'pass' : 'fail')}>
                    <span className="bwe-test-icon" aria-hidden>
                      {row.passed ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                    </span>
                    <div className="bwe-test-body">
                      <b>{formatTestName(row.name)}</b>
                      {row.error && <pre>{row.error}</pre>}
                      {typeof row.durationMs === 'number' && row.passed && (
                        <small>{row.durationMs < 1 ? '<1' : Math.round(row.durationMs)} ms</small>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {testsRunning && !testResults.length && (
              <div className="bwe-test-running" role="status">
                <Loader2 size={15} className="bwe-spin" aria-hidden /> Running {suiteKind === 'chaos' ? 'chaos tests' : 'tests'}…
              </div>
            )}
            {testResults.length > 0 && (
              <footer className="bwe-test-foot">
                <span>
                  {testResults.filter((row) => row.passed).length}/{testResults.length} passed
                  {suiteKind === 'chaos' ? ' · chaos suite' : ''}
                </span>
                {failuresText && (
                  <button type="button" className="craft-action quiet" onClick={askCopilot}>
                    <MessageCircle size={12} aria-hidden /> Ask co-pilot about this failure
                  </button>
                )}
              </footer>
            )}
            {chaosPassed && (
              <p className="bwe-chaos-pass"><Sparkles size={12} aria-hidden /> Chaos suite passed — adversarial edge cases hold.</p>
            )}
          </div>

          <div className="bwe-github-panel" id="bwe-github">
            <button
              type="button"
              className="bwe-github-toggle"
              onClick={() => setGithubOpen((open) => !open)}
              aria-expanded={githubOpen}
            >
              <span><Upload size={14} aria-hidden /> Export to GitHub</span>
              <small>{githubUrl ? 'Exported' : 'Create a repo and push commits'}</small>
            </button>
            {githubOpen && (
              <div className="bwe-github-body">
                <p className="bwe-github-note">
                  Your token is sent only with this export request and is never stored or logged. Files are pushed without EduSwarm focus sentinels.
                </p>
                {githubUrl && safeRepoUrl && (
                  <p className="bwe-github-current">
                    <CheckCircle2 size={13} aria-hidden /> Last export: <a href={safeRepoUrl} target="_blank" rel="noopener noreferrer">{githubUrl.replace(/^https?:\/\//, '')} <ExternalLink size={11} aria-hidden /></a>
                  </p>
                )}
                <div className="bwe-github-fields">
                  <label>
                    <span>Repository name</span>
                    <input
                      type="text"
                      value={repoName}
                      onChange={(event) => setRepoName(event.target.value)}
                      placeholder={defaultRepoName(blueprint.title)}
                      autoComplete="off"
                      spellCheck={false}
                    />
                  </label>
                  <label className="bwe-github-token">
                    <span>GitHub access token (fine-grained, repo scope)</span>
                    <input
                      type="password"
                      value={githubToken}
                      onChange={(event) => setGithubToken(event.target.value)}
                      placeholder="ghp_… (never stored)"
                      autoComplete="off"
                      spellCheck={false}
                    />
                  </label>
                  <label className="bwe-toggle">
                    <input type="checkbox" checked={repoPrivate} onChange={(event) => setRepoPrivate(event.target.checked)} />
                    <span>Private repository</span>
                  </label>
                </div>
                {githubError && <p className="bwe-error" role="alert">{githubError}</p>}
                {githubResult?.repoUrl && (
                  <p className="bwe-github-success" role="status">
                    <CheckCircle2 size={13} aria-hidden /> Pushed {githubResult.filesUploaded} files to{' '}
                    <a href={safeExternalHref(githubResult.repoUrl) || '#'} target="_blank" rel="noopener noreferrer">{githubResult.fullName || githubResult.repoUrl}</a>
                  </p>
                )}
                <button type="button" className="bwe-primary-btn" onClick={() => void exportToGithub()} disabled={githubBusy}>
                  {githubBusy ? <Loader2 size={14} className="bwe-spin" aria-hidden /> : <Upload size={14} aria-hidden />}
                  {githubBusy ? 'Exporting…' : githubUrl ? 'Re-export to GitHub' : 'Export to GitHub'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <BuildCopilotDrawer
        open={copilotOpen}
        onClose={closeCopilot}
        blueprint={blueprint}
        commit={commit}
        commitIndex={commitIndex}
        seedCode={seedZone}
        currentCode={currentForHint}
        failure={copilotFailure}
        chaosFailure={chaosFailuresText}
        hintLevel={hintLevel}
        onLevelUsed={(level) => {
          const next = { ...hintsRef.current, [String(commitIndex)]: Math.max(Number(hintsRef.current[String(commitIndex)] || 0), level) };
          setHints(next);
          hintsRef.current = next;
          persistWorkspace({ hintLevelByCommit: next });
        }}
      />
    </section>
  );
}
