/**
 * When a JS test file imports the solution it is testing, the worker must not
 * also concatenate that solution into the entry script: `function add` plus
 * `import { add }` is a fatal redeclaration. Detect that case and let the VFS
 * import be the single source of truth.
 */

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function testsOwnStudentCode(
  code: string,
  testCode: string,
  files: Record<string, string>,
): boolean {
  const source = String(code || '');
  if (!source.trim()) return false;
  const tests = String(testCode || '');
  for (const [path, content] of Object.entries(files || {})) {
    if (content !== source) continue;
    const basename = path.replace(/^.*\//, '').replace(/\.[^.]+$/, '');
    if (!basename) continue;
    const specifier = new RegExp(`(?:from\\s*|require\\(\\s*|import\\s*)['"]\\.?\\/?${escapeRegExp(basename)}(?:\\.(?:js|mjs|cjs))?['"]`);
    if (specifier.test(tests)) return true;
  }
  return false;
}
