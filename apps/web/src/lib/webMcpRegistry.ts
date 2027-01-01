/**
 * WebMCP tool plane for the Build Studio (Phase 2).
 *
 * The workspace registers typed client tools (`read_workspace_file`,
 * `highlight_lines`, `propose_file_edit`, `run_workspace_tests`); the editor
 * and companion widgets call them through this registry. Where the browser
 * exposes `navigator.modelContext`, the same tools are progressively bound
 * for host agents. No tool runs without the workspace handler behind it.
 */

export interface WebMcpToolDefinition {
  name: string;
  description: string;
  inputSchema?: Record<string, unknown>;
}

export type WebMcpHandler = (args: Record<string, unknown>) => Promise<unknown> | unknown;

const handlers = new Map<string, { def: WebMcpToolDefinition; handler: WebMcpHandler }>();

export function registerWebMcpTool(def: WebMcpToolDefinition, handler: WebMcpHandler): () => void {
  handlers.set(def.name, { def, handler });
  bindNavigatorModelContext();
  return () => { handlers.delete(def.name); };
}

export function listWebMcpTools(): WebMcpToolDefinition[] {
  return [...handlers.values()].map((entry) => entry.def);
}

export async function callWebMcpTool(name: string, args: Record<string, unknown> = {}): Promise<unknown> {
  const entry = handlers.get(name);
  if (!entry) throw new Error(`Client tool "${name}" is not available in this workspace.`);
  return entry.handler(args);
}

export function hasWebMcpTool(name: string): boolean {
  return handlers.has(name);
}

/**
 * Synchronous content fingerprint for optimistic-concurrency checks on
 * workspace files (FNV-1a + length). This is a revision tag for "did the
 * file change since the agent read it?" — not a security hash.
 */
export function workspaceContentHash(content: string): string {
  let hash = 0x811c9dc5;
  const text = String(content || '');
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `fnv1a:${hash.toString(16).padStart(8, '0')}:${text.length}`;
}

/* ------------------------------------------------------- editor event bus */

export interface HighlightLinesRequest {
  path: string;
  fromLine: number;
  toLine: number;
  message?: string;
}

export interface ProposeFileEditRequest {
  path: string;
  before: string;
  after: string;
  fromLine?: number;
  toLine?: number;
}

export const HIGHLIGHT_LINES_EVENT = 'eduswarm:highlight-lines';
export const PROPOSE_FILE_EDIT_EVENT = 'eduswarm:propose-file-edit';

export function requestHighlightLines(request: HighlightLinesRequest): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(HIGHLIGHT_LINES_EVENT, { detail: request }));
}

export function requestProposeFileEdit(request: ProposeFileEditRequest): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(PROPOSE_FILE_EDIT_EVENT, { detail: request }));
}

/* ------------------------------------------------- navigator.modelContext */

let bound = false;

function bindNavigatorModelContext(): void {
  if (bound || typeof navigator === 'undefined') return;
  const mc = (navigator as unknown as { modelContext?: { registerTool?: (tool: unknown) => void } }).modelContext;
  if (!mc || typeof mc.registerTool !== 'function') return;
  try {
    for (const { def } of handlers.values()) {
      mc.registerTool({
        name: def.name,
        description: def.description,
        inputSchema: def.inputSchema,
        execute: async (args: Record<string, unknown>) => {
          const result = await callWebMcpTool(def.name, args || {});
          return { content: [{ type: 'text', text: typeof result === 'string' ? result : JSON.stringify(result) }] };
        },
      });
    }
    bound = true;
  } catch {
    /* progressive enhancement only */
  }
}
