/**
 * Client VFS manifest (Phase 2): path/status/exports/lines for the awareness
 * packet and IDE drift detection. Mirrors the server's extractor.
 */

export function extractExports(path: string, content: string): string[] {
  const names = new Set<string>();
  if (path.endsWith('.py')) {
    for (const m of String(content || '').matchAll(/^(?:async\s+)?def\s+([A-Za-z_][A-Za-z0-9_]*)/gm)) names.add(m[1]);
    for (const m of String(content || '').matchAll(/^class\s+([A-Za-z_][A-Za-z0-9_]*)/gm)) names.add(m[1]);
  } else {
    for (const m of String(content || '').matchAll(/export\s+(?:async\s+)?(?:function|class|const|let|var|interface|type|enum)\s+([A-Za-z_$][A-Za-z0-9_$]*)/g)) names.add(m[1]);
    for (const m of String(content || '').matchAll(/export\s*\{([^}]+)\}/g)) {
      for (const part of m[1].split(',')) {
        const name = part.trim().split(/\s+as\s+/)[0]?.trim();
        if (name && /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name)) names.add(name);
      }
    }
  }
  return [...names].slice(0, 24);
}

export interface VfsManifestEntry {
  path: string;
  status: 'clean' | 'modified' | 'added';
  exports: string[];
  lines: number;
}

export function buildVfsManifest(
  files: Record<string, string>,
  baseline?: Record<string, string>,
): VfsManifestEntry[] {
  return Object.entries(files)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, content]) => ({
      path,
      status: !baseline || !(path in baseline) ? 'added' : baseline[path] === content ? 'clean' : 'modified',
      exports: extractExports(path, content),
      lines: content ? content.split('\n').length : 0,
    }));
}
