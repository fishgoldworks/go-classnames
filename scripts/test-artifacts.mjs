// Verify supplied artifacts without rebuilding away stale output.
import assert from 'node:assert/strict';
import browser from './build-browser.cjs';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { consumerManifest, consumerFiles } from './package-layout.mjs';
import { root, runNode } from './lib/run.mjs';
const runtime = ['index.cjs', 'index.mjs', 'resolveClassName.cjs', 'mergeClassNames.cjs', 'normalizeClassName.cjs'];
const types = ['index.d.cts', 'index.d.mts', 'shared.d.cts'];
const bundles = browser.generateBrowserBundles(root);
for (const [file, content] of bundles)
  assert.equal(await readFile(path.join(root, 'package', file), 'utf8'), content, file);
assert.deepEqual(
  (await readdir(path.join(root, 'package/dist'))).sort(),
  [...runtime, ...types, ...[...bundles.keys()].map((file) => path.basename(file))].sort()
);
for (const [directory, files] of [
  ['src', runtime],
  ['types', types]
]) {
  for (const file of files) {
    assert.deepEqual(
      await readFile(path.join(root, 'package/dist', file)),
      await readFile(path.join(root, directory, file)),
      `Stale artifact: ${file}`
    );
    if (directory === 'src') runNode(['--check', path.join(root, 'package/dist', file)]);
  }
}
console.log('All distribution files match the authored runtime and declarations.');

const directory = path.join(root, 'package');
const metadata = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
assert.deepEqual(JSON.parse(await readFile(path.join(directory, 'package.json'), 'utf8')), consumerManifest(metadata));
const expected = [
  'package.json',
  ...consumerFiles,
  ...bundles.keys(),
  ...runtime.map((file) => 'dist/' + file),
  ...types.map((file) => 'dist/' + file),
  ...runtime.map((file) => 'src/' + file)
];
const actual = (await readdir(directory, { recursive: true }))
  .filter((file) => !['dist', 'src', 'docs'].includes(file))
  .map((file) => file.replaceAll(path.sep, '/'));
assert.deepEqual(actual.sort(), expected.sort(), 'Complete generated package inventory');
for (const file of [...consumerFiles, ...runtime.map((file) => 'src/' + file)])
  assert.deepEqual(
    await readFile(path.join(directory, file)),
    await readFile(path.join(root, file)),
    'Stale package file: ' + file
  );
