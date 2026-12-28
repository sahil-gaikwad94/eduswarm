/**
 * Instant .zip export (Phase 3): packages the full VFS + README +
 * package.json/requirements.txt entirely in the browser via fflate
 * (< 50ms at project scale, zero server cost).
 */
import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';

export interface ZipProjectInput {
  title: string;
  pitch?: string;
  runtime?: string;
  files: Record<string, string>;
}

export function buildProjectZipFiles(input: ZipProjectInput): Record<string, string> {
  const files: Record<string, string> = { ...input.files };
  if (!files['README.md']) {
    files['README.md'] = [
      `# ${input.title}`,
      '',
      input.pitch || 'Built milestone-by-milestone in EduSwarm Build Studio.',
      '',
      '## Run',
      input.runtime === 'python'
        ? 'Run the entry file with Python 3 (`python3 server.py` or your project entry).'
        : 'Bundle with esbuild (`npx esbuild src/main.ts --bundle`) or run via your TypeScript toolchain.',
      '',
    ].join('\n');
  }
  if (input.runtime === 'python') {
    if (!files['requirements.txt']) files['requirements.txt'] = '# No extra dependencies — runs on the standard library.\n';
  } else if (!files['package.json']) {
    files['package.json'] = JSON.stringify({
      name: input.title.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '') || 'eduswarm-build',
      private: true,
      type: 'module',
      scripts: { start: 'esbuild src/main.ts --bundle --outfile=dist/app.js && node dist/app.js' },
      devDependencies: { esbuild: '^0.28.0' },
    }, null, 2) + '\n';
  }
  return files;
}

export function buildProjectZip(input: ZipProjectInput): Blob {
  const files = buildProjectZipFiles(input);
  const entries: Record<string, Uint8Array> = {};
  for (const [path, content] of Object.entries(files)) {
    entries[path] = strToU8(content);
  }
  const zipped = zipSync(entries, { level: 6 });
  return new Blob([zipped.buffer as ArrayBuffer], { type: 'application/zip' });
}

export function zipFileNames(blob: Blob): Promise<string[]> {
  return blob.arrayBuffer().then((buf) => Object.keys(unzipSync(new Uint8Array(buf))) as string[]);
}

export function readZipText(data: Uint8Array, path: string): string | undefined {
  const entries = unzipSync(data);
  const entry = entries[path];
  return entry ? strFromU8(entry) : undefined;
}

export function downloadProjectZip(input: ZipProjectInput): void {
  const blob = buildProjectZip(input);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const slug = input.title.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '') || 'build';
  anchor.href = url;
  anchor.download = `${slug}.zip`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
