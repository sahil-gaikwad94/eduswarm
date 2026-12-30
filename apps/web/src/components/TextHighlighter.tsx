/**
 * Text Highlighter — adapted from Magic UI (MIT, magicui.design).
 * The wash sweeps across highlighted text left→right on first paint; eduSwarm
 * persists each learner's highlights (lessons + reads) and replays the wash
 * on restore. Helpers operate on plain DOM ranges/text nodes so the existing
 * selection bars (Ask / cards / notes) keep working untouched.
 */

export function highlightsKey(scope: string): string {
  return `eduswarm.hl.${scope}`;
}

export function loadHighlights(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch { return []; }
}

export function saveHighlightText(key: string, text: string): string[] {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (!clean) return loadHighlights(key);
  const next = [...new Set([...loadHighlights(key), clean])].slice(-200);
  try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* private mode */ }
  return next;
}

/** Wrap a saved range in a wash mark. Returns the highlighted text or null. */
export function applyHighlightRange(range: Range | null): string | null {
  if (!range || range.collapsed) return null;
  const text = range.toString().trim().replace(/\s+/g, ' ');
  if (!text) return null;
  const mark = document.createElement('mark');
  mark.className = 'hl-wash';
  try {
    range.surroundContents(mark);
  } catch {
    try {
      const frag = range.extractContents();
      mark.appendChild(frag);
      range.insertNode(mark);
    } catch { return null; }
  }
  return text;
}

function collectTextNodes(root: HTMLElement): Text[] {
  const out: Text[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.nodeValue?.trim()) return NodeFilter.FILTER_REJECT;
      const parent = node.parentElement;
      if (parent?.closest('mark.hl-wash, script, style, button, input, textarea, select')) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  let n = walker.nextNode();
  while (n) { out.push(n as Text); n = walker.nextNode(); }
  return out;
}

/** Find `text` in the container's text nodes and wrap the first match. */
export function wrapTextOnce(root: HTMLElement, text: string): boolean {
  const target = text.trim().replace(/\s+/g, ' ');
  if (!target) return false;
  for (const node of collectTextNodes(root)) {
    const hay = (node.nodeValue || '').replace(/\s+/g, ' ');
    const idx = hay.indexOf(target);
    if (idx < 0) continue;
    // Map the normalized index back to raw offsets (whitespace runs ~1:1 here
    // because sources are pre-normalized paragraphs; guard by length).
    const raw = node.nodeValue || '';
    if (raw.length !== hay.length) continue;
    const range = document.createRange();
    range.setStart(node, idx);
    range.setEnd(node, idx + target.length);
    const mark = document.createElement('mark');
    mark.className = 'hl-wash hl-wash-anan';
    try {
      range.surroundContents(mark);
      return true;
    } catch { return false; }
  }
  return false;
}

export function restoreHighlights(root: HTMLElement | null, texts: string[]): void {
  if (!root) return;
  for (const text of texts) wrapTextOnce(root, text);
}
