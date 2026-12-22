/**
 * Tiny line diff for the Build workbench (starter snapshot vs student edits).
 * Pure and dependency-free: O(n*m) LCS for normal source files, with a
 * prefix/suffix fallback so a pathological file cannot stall the phone.
 */
export type DiffLine = {
  kind: 'same' | 'add' | 'remove';
  text: string;
  oldLine?: number;
  newLine?: number;
};

const MAX_DIFF_LINES = 800;

function coarseDiff(before: string[], after: string[]): DiffLine[] {
  let prefix = 0;
  while (prefix < before.length && prefix < after.length && before[prefix] === after[prefix]) prefix += 1;
  let suffix = 0;
  while (
    suffix < before.length - prefix
    && suffix < after.length - prefix
    && before[before.length - 1 - suffix] === after[after.length - 1 - suffix]
  ) suffix += 1;
  const out: DiffLine[] = [];
  for (let i = 0; i < prefix; i += 1) out.push({ kind: 'same', text: before[i], oldLine: i + 1, newLine: i + 1 });
  for (let i = prefix; i < before.length - suffix; i += 1) out.push({ kind: 'remove', text: before[i], oldLine: i + 1 });
  for (let i = prefix; i < after.length - suffix; i += 1) out.push({ kind: 'add', text: after[i], newLine: i + 1 });
  for (let i = suffix; i > 0; i -= 1) {
    const oldIndex = before.length - i;
    const newIndex = after.length - i;
    out.push({ kind: 'same', text: before[oldIndex], oldLine: oldIndex + 1, newLine: newIndex + 1 });
  }
  return out;
}

export function diffLines(before: string, after: string): DiffLine[] {
  if (before === after) {
    return before.split('\n').map((text, index) => ({ kind: 'same' as const, text, oldLine: index + 1, newLine: index + 1 }));
  }
  const a = before.split('\n');
  const b = after.split('\n');
  if (a.length > MAX_DIFF_LINES || b.length > MAX_DIFF_LINES) return coarseDiff(a, b);

  const n = a.length;
  const m = b.length;
  const dp: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      dp[i][j] = a[i] === b[j]
        ? dp[i + 1][j + 1] + 1
        : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.push({ kind: 'same', text: a[i], oldLine: i + 1, newLine: j + 1 });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ kind: 'remove', text: a[i], oldLine: i + 1 });
      i += 1;
    } else {
      out.push({ kind: 'add', text: b[j], newLine: j + 1 });
      j += 1;
    }
  }
  while (i < n) { out.push({ kind: 'remove', text: a[i], oldLine: i + 1 }); i += 1; }
  while (j < m) { out.push({ kind: 'add', text: b[j], newLine: j + 1 }); j += 1; }
  return out;
}

export function diffStats(lines: DiffLine[]): { added: number; removed: number } {
  let added = 0;
  let removed = 0;
  for (const line of lines) {
    if (line.kind === 'add') added += 1;
    else if (line.kind === 'remove') removed += 1;
  }
  return { added, removed };
}
