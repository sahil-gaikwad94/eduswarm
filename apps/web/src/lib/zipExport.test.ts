import test from 'node:test';
import assert from 'node:assert/strict';
import { buildProjectZip, buildProjectZipFiles, readZipText } from './zipExport';

test('zip export carries VFS files plus generated README and package.json', async () => {
  const blob = buildProjectZip({
    title: 'Dispatch Backend', pitch: 'Match drivers', runtime: 'typescript',
    files: { 'src/main.ts': 'export const x = 1;' },
  });
  const data = new Uint8Array(await blob.arrayBuffer());
  assert.equal(readZipText(data, 'src/main.ts'), 'export const x = 1;');
  assert.match(readZipText(data, 'README.md') || '', /Dispatch Backend/);
  assert.match(readZipText(data, 'package.json') || '', /esbuild/);
});

test('python zip gets requirements.txt and keeps an authored README', () => {
  const files = buildProjectZipFiles({
    title: 'Mini Redis', runtime: 'python',
    files: { 'server.py': 'print(1)', 'README.md': '# Mine' },
  });
  assert.equal(files['README.md'], '# Mine');
  assert.match(files['requirements.txt'] || '', /standard library/);
});
