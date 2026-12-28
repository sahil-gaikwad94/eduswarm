/**
 * Multi-file VFS bundler for TS/JS Build projects (Phase 2).
 *
 * Lazy-initializes `esbuild-wasm` in the browser and bundles the learner's
 * virtual file system with a custom resolver plugin: relative imports map
 * to VFS paths (extension + index resolution), `eduswarm/sqlite|http|redis`
 * map to the virtual shims. Node tests inject the native `esbuild` package
 * (same plugin code path): `bundleWithEsbuild(esbuild, files, entry)`.
 */
import { shimSourceFor } from './vfsShims';

export type VfsFileMap = Record<string, string>;

export interface EsbuildLike {
  initialize?: (options: { wasmURL?: string; worker?: boolean }) => Promise<void>;
  build: (options: Record<string, unknown>) => Promise<{ outputFiles?: Array<{ text: string; path: string }> }>;
}

const EXTENSION_CANDIDATES = ['', '.ts', '.tsx', '.js', '.jsx', '.json', '.mjs'];

export function normalizeVfsPath(path: string): string {
  const parts: string[] = [];
  for (const part of String(path || '').replace(/\\/g, '/').split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') { parts.pop(); continue; }
    parts.push(part);
  }
  return parts.join('/');
}

function dirOf(path: string): string {
  const slash = path.lastIndexOf('/');
  return slash >= 0 ? path.slice(0, slash) : '';
}

/** Resolve an import specifier against the VFS (extension/index aware). */
export function resolveVfsPath(files: VfsFileMap, specifier: string, fromPath: string): string | null {
  const spec = String(specifier || '');
  if (!spec) return null;
  let base: string;
  if (spec.startsWith('.')) {
    base = normalizeVfsPath(`${dirOf(fromPath)}/${spec}`);
  } else if (spec.startsWith('/')) {
    base = normalizeVfsPath(spec);
  } else {
    base = normalizeVfsPath(spec);
  }
  const candidates = [
    ...EXTENSION_CANDIDATES.map((ext) => base + ext),
    ...EXTENSION_CANDIDATES.slice(1).map((ext) => `${base}/index${ext}`),
  ];
  for (const candidate of candidates) {
    if (candidate && Object.prototype.hasOwnProperty.call(files, candidate)) return candidate;
  }
  return null;
}

export function findEntryFile(files: VfsFileMap, preferred?: string): string {
  if (preferred && files[preferred] !== undefined) return preferred;
  const preferences = [
    'src/main.ts', 'src/main.tsx', 'src/main.js', 'main.ts', 'main.tsx', 'main.js',
    'src/index.ts', 'index.ts', 'src/App.tsx', 'src/app.ts', 'app.ts',
  ];
  for (const candidate of preferences) if (files[candidate] !== undefined) return candidate;
  const anyTs = Object.keys(files).find((p) => /\.(ts|tsx|js|jsx)$/.test(p) && !/\.test\./.test(p));
  if (anyTs) return anyTs;
  throw new Error('No entry file found — expected src/main.ts (or pass entryFile).');
}

function loaderFor(path: string): 'ts' | 'tsx' | 'js' | 'jsx' | 'json' {
  if (path.endsWith('.tsx')) return 'tsx';
  if (path.endsWith('.ts')) return 'ts';
  if (path.endsWith('.jsx')) return 'jsx';
  if (path.endsWith('.json')) return 'json';
  return 'js';
}

export interface BundleOptions {
  files: VfsFileMap;
  entryFile: string;
  /** When set, bundle this test source as the entry instead of entryFile. */
  testCode?: string;
}

export async function bundleWithEsbuild(
  esbuild: EsbuildLike,
  options: BundleOptions,
): Promise<string> {
  const { files } = options;
  const testEntryPath = '__tests_entry__.ts';
  const plugin = {
    name: 'eduswarm-vfs',
    setup(build: any) {
      build.onResolve({ filter: /^eduswarm\/(sqlite|http|redis)$/ }, (args: any) => ({
        path: args.path,
        namespace: 'eduswarm',
      }));
      build.onResolve({ filter: /.*/ }, (args: any) => {
        if (args.namespace === 'eduswarm') return null;
        const spec: string = args.path;
        if (spec.startsWith('node:') || spec.startsWith('data:') || spec.startsWith('https?:')) return null;
        const rawImporter = args.importer ? String(args.importer) : '';
        // stdin-driven bundles report importers as filesystem paths (or none);
        // only VFS-style relative paths are usable as import bases.
        const isVfsImporter = rawImporter && !/^[\\/]/.test(rawImporter);
        const fromPath = isVfsImporter ? normalizeVfsPath(rawImporter) : options.entryFile;
        const resolved = resolveVfsPath(files, spec, fromPath.includes('__tests_entry__') ? 'tests/__entry__.ts' : fromPath);
        if (resolved) return { path: resolved, namespace: 'vfs' };
        // Unresolved bare imports fail loudly at bundle time with a clear name.
        return { path: spec, namespace: 'vfs-missing' };
      });
      build.onLoad({ filter: /.*/, namespace: 'eduswarm' }, (args: any) => ({
        contents: shimSourceFor(String(args.path)) || 'throw new Error("unknown shim: " + ' + JSON.stringify(String(args.path)) + ');',
        loader: 'js',
      }));
      build.onLoad({ filter: /.*/, namespace: 'vfs' }, (args: any) => {
        const path = normalizeVfsPath(String(args.path));
        return { contents: files[path] ?? '', loader: loaderFor(path) };
      });
      build.onLoad({ filter: /.*/, namespace: 'vfs-missing' }, (args: any) => ({
        contents: `throw new Error('Cannot find module "' + ${JSON.stringify(String(args.path))} + '" in the build VFS');`,
        loader: 'js',
      }));
    },
  };

  const useTests = typeof options.testCode === 'string';
  const entrySource = useTests
    ? { contents: options.testCode as string, loader: 'ts' as const, sourcefile: testEntryPath, resolveDir: 'tests' }
    : {
        contents: files[options.entryFile] ?? '',
        loader: loaderFor(options.entryFile),
        sourcefile: options.entryFile,
        resolveDir: dirOf(options.entryFile) || '.',
      };
  const result = await esbuild.build({
    stdin: entrySource,
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'neutral',
    target: 'es2022',
    outfile: 'bundle.js',
    plugins: [plugin],
    logLevel: 'silent',
  } as Record<string, unknown>);
  const output = result.outputFiles?.[0]?.text;
  if (!output) throw new Error('The bundler produced no output.');
  return output;
}

let esbuildPromise: Promise<EsbuildLike> | null = null;

/** Lazy browser esbuild-wasm (initializes the WASM binary on first use). */
export async function loadBrowserEsbuild(): Promise<EsbuildLike> {
  if (!esbuildPromise) {
    esbuildPromise = (async () => {
      const mod: any = await import('esbuild-wasm');
      const wasm = await import('esbuild-wasm/esbuild.wasm?url');
      const wasmURL = typeof wasm === 'string' ? wasm : (wasm as any).default;
      if (typeof mod.initialize === 'function') {
        await mod.initialize({ wasmURL, worker: true });
      }
      return mod as EsbuildLike;
    })();
  }
  return esbuildPromise;
}

export async function bundleProject(options: BundleOptions): Promise<string> {
  const esbuild = await loadBrowserEsbuild();
  return bundleWithEsbuild(esbuild, options);
}
