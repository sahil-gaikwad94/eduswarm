/** Folder-tree builder for the Build workspace Files rail (pure). */
export interface BuildTreeNode {
  name: string;
  path: string;
  kind: 'dir' | 'file';
  children?: BuildTreeNode[];
  badge?: '+' | 'M';
  active?: boolean;
}

export function buildFileTree(
  paths: string[],
  opts: { baseline?: Record<string, string>; files?: Record<string, string>; activeFile?: string } = {},
): BuildTreeNode[] {
  const root: BuildTreeNode = { name: '', path: '', kind: 'dir', children: [] };
  const sorted = [...paths].sort((a, b) => a.localeCompare(b));
  for (const path of sorted) {
    const parts = path.split('/').filter(Boolean);
    let node = root;
    let currentPath = '';
    parts.forEach((part, index) => {
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      const isLast = index === parts.length - 1;
      let child = (node.children || []).find((c) => c.name === part && (isLast ? c.kind === 'file' : c.kind === 'dir'));
      if (!child) {
        child = isLast
          ? { name: part, path, kind: 'file' }
          : { name: part, path: currentPath, kind: 'dir', children: [] };
        node.children!.push(child);
        node.children!.sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'dir' ? -1 : 1));
      }
      node = child;
    });
    const leaf = node;
    if (opts.files && opts.activeFile === path) leaf.active = true;
    if (opts.baseline && opts.files) {
      if (!(path in opts.baseline)) leaf.badge = '+';
      else if (opts.baseline[path] !== opts.files[path]) leaf.badge = 'M';
    }
  }
  return root.children || [];
}

/** Flatten visible tree honoring collapsed dir paths (UI state). */
export function flattenTree(nodes: BuildTreeNode[], collapsed: Set<string>): BuildTreeNode[] {
  const out: BuildTreeNode[] = [];
  const walk = (list: BuildTreeNode[]) => {
    for (const node of list) {
      out.push(node);
      if (node.kind === 'dir' && node.children && !collapsed.has(node.path)) walk(node.children);
    }
  };
  walk(nodes);
  return out;
}
