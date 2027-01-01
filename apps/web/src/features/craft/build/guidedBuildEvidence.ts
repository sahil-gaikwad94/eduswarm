/**
 * Evidence derivation for guided Build plans (BuildStudio reading-derived
 * flow). Finish is a commit, so its checks/diff claims must come from
 * measured runs of the exact code now on screen — never assumed.
 *
 * A step counts as verified only when:
 *  - its language is runnable in the inline sandbox, and
 *  - the learner ran it and it passed, and
 *  - the code that ran is byte-identical to the code currently shown
 *    (editing after a pass invalidates the pass until a re-run).
 * `diffNonEmpty` means the learner actually edited at least one snippet
 * away from the plan's original code.
 */

export interface GuidedStepLike {
  code: string;
  language: string;
}

export interface GuidedStepRun {
  passed: boolean;
  /** Exact source text that was executed. */
  source: string;
  language: string;
}

export interface GuidedBuildEvidence {
  checksPassed: boolean;
  diffNonEmpty: boolean;
  runnableCount: number;
  verifiedCount: number;
  /** Step indexes that are runnable but not (yet) verified on current code. */
  pendingSteps: number[];
}

export function normalizeSandboxLanguage(language: string): 'python' | 'javascript' | 'sql' | null {
  const lang = String(language || '').toLowerCase();
  if (lang === 'python' || lang === 'py') return 'python';
  if (lang === 'javascript' || lang === 'js') return 'javascript';
  if (lang === 'sql' || lang === 'sqlite' || lang === 'sqlite3') return 'sql';
  // Deliberately NOT typescript: the inline sandbox executes JS, and a TS
  // step cannot be run there, so it must not count as pending-runnable.
  return null;
}

export function deriveGuidedBuildEvidence(
  steps: GuidedStepLike[],
  sources: Record<number, string>,
  runs: Record<number, GuidedStepRun>,
): GuidedBuildEvidence {
  const pendingSteps: number[] = [];
  let runnableCount = 0;
  let verifiedCount = 0;
  let edited = false;
  steps.forEach((step, index) => {
    const current = sources[index] ?? step.code;
    if (current !== step.code) edited = true;
    const lang = normalizeSandboxLanguage(step.language);
    // Steps without code render no runnable block at all, so they can never
    // be run — counting them pending would block verification forever.
    if (!lang || !step.code) return;
    runnableCount += 1;
    const run = runs[index];
    const verified = Boolean(
      run && run.passed && run.source === current && normalizeSandboxLanguage(run.language) === lang,
    );
    if (verified) verifiedCount += 1;
    else pendingSteps.push(index);
  });
  return {
    checksPassed: runnableCount > 0 && pendingSteps.length === 0,
    diffNonEmpty: edited,
    runnableCount,
    verifiedCount,
    pendingSteps,
  };
}
