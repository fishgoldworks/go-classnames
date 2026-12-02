// Test actual tarball consumers, not self-references or symlinked source folders.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cp, lstat, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { root, runNode, npmCli } from './lib/run.mjs';
import { publishVerifiedArtifact } from './publish-verified-artifact.mjs';
import { findConsumerTests } from './lib/test-files.mjs';
import { validateLinks, referenceCoverage } from './documentation-contract.cjs';
import { checkPackage } from './lib/check-library-readme.cjs';

const browserRequired = process.argv.includes('--browser');
if (browserRequired && !process.env.CLASSNAMES_BROWSER) throw Error('test:browser requires CLASSNAMES_BROWSER');
const packageMetadata = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
const defaultTarball = path.join(
  root,
  'artifacts',
  packageMetadata.name.replace(/^@/, '').replaceAll('/', '-') + '-' + packageMetadata.version + '.tgz'
);
const tarballIndex = process.argv.indexOf('--tarball');
if (tarballIndex >= 0 && (!process.argv[tarballIndex + 1] || process.argv[tarballIndex + 1].startsWith('--')))
  throw Error('--tarball requires a path');
const supplied =
  tarballIndex >= 0 ? path.resolve(process.argv[tarballIndex + 1]) : browserRequired ? defaultTarball : null;
if (supplied) assert.ok((await lstat(supplied)).isFile(), 'Supplied tarball must be a file');
const skipBundle = process.argv.includes('--skip-bundle');
const outputArg = process.argv.indexOf('--artifact-dir');
if (outputArg >= 0 && (!process.argv[outputArg + 1] || process.argv[outputArg + 1].startsWith('--'))) {
  throw new Error('--artifact-dir requires a directory.');
}
const artifactDir = outputArg < 0 ? null : path.resolve(process.argv[outputArg + 1]);
const temp = await mkdtemp(path.join(os.tmpdir(), 'classnames-consumer-'));
let failed = false;
let failure;
try {
  const env = { ...process.env, npm_config_cache: path.join(temp, 'cache'), npm_config_update_notifier: 'false' };
  // Verify no stale implementation is about to be published.
  for (const folder of ['src', 'types']) {
    for (const filename of await readdir(path.join(root, folder))) {
      if (!/\.(?:cjs|mjs|d\.cts|d\.mts)$/.test(filename)) continue;
      assert.equal(
        await readFile(path.join(root, folder, filename), 'utf8'),
        await readFile(path.join(root, 'package/dist', filename), 'utf8'),
        `Stale dist/${filename}; run the build.`
      );
    }
  }
  // Lifecycle scripts are disabled ONLY for the inner pack, preventing prepack recursion.
  const packed = supplied
    ? null
    : runNode([npmCli(), 'pack', '--ignore-scripts', '--json', '--pack-destination', temp], {
        cwd: path.join(root, 'package'),
        env,
        encoding: 'utf8',
        stdio: 'pipe'
      });
  const metadata = supplied
    ? {
        ...JSON.parse(await readFile(path.join(root, 'package/package.json'), 'utf8')),
        filename: path.basename(supplied),
        files: (await readdir(path.join(root, 'package'), { recursive: true }))
          .filter((file) => !['dist', 'src', 'docs'].includes(file))
          .map((file) => ({ path: file.replaceAll(path.sep, '/') }))
      }
    : JSON.parse(packed.stdout)[0];
  const allowed =
    /^(?:(?:dist|src)\/[^/.][^/]*\.(?:cjs|mjs)|dist\/go-classnames(?:\.min)?\.js(?:\.map)?|dist\/[^/.][^/]*\.d\.(?:cts|mts)|package\.json|README\.md|docs\/API\.md|LICENSE\.md|CHANGELOG\.md)$/;
  for (const file of metadata.files) assert.match(file.path, allowed, `Unexpected packed file: ${file.path}`);
  const required = [
    'README.md',
    'docs/API.md',
    'dist/resolveClassName.cjs',
    'dist/mergeClassNames.cjs',
    'dist/normalizeClassName.cjs',
    'dist/shared.d.cts',
    'dist/index.cjs',
    'dist/index.mjs',
    'dist/index.d.cts',
    'dist/index.d.mts'
  ];
  for (const file of required)
    assert.ok(
      metadata.files.some((entry) => entry.path === file),
      `Missing ${file}`
    );
  const tarball = supplied || path.join(temp, metadata.filename);
  const integrity = `sha512-${createHash('sha512')
    .update(await readFile(tarball))
    .digest('base64')}`;
  if (metadata.integrity) assert.equal(integrity, metadata.integrity);

  const consumer = path.join(temp, 'consumer');
  await mkdir(path.join(consumer, 'test'), { recursive: true });
  await writeFile(
    path.join(consumer, 'package.json'),
    JSON.stringify({ name: 'classnames-consumer-check', private: true })
  );
  runNode(
    [npmCli(), 'install', '--offline', '--ignore-scripts', '--no-package-lock', '--no-audit', '--no-fund', tarball],
    { cwd: consumer, env }
  );
  const installed = path.join(consumer, 'node_modules/go-classnames');
  assert.equal((await lstat(installed)).isSymbolicLink(), false);
  const actualFiles = (await readdir(installed, { recursive: true }))
    .filter((file) => !['dist', 'src', 'docs'].includes(file))
    .map((file) => file.replaceAll(path.sep, '/'));
  assert.deepEqual(actualFiles.sort(), metadata.files.map((file) => file.path).sort(), 'Exact packed inventory');
  for (const file of actualFiles)
    assert.deepEqual(
      await readFile(path.join(installed, file)),
      await readFile(path.join(root, 'package', file)),
      'Packed bytes differ: ' + file
    );
  const manifest = JSON.parse(await readFile(path.join(installed, 'package.json'), 'utf8'));
  assert.equal(manifest.name, 'go-classnames');
  assert.equal(manifest.version, metadata.version);
  assert.equal(Object.keys(manifest.dependencies ?? {}).length, 0);
  function* targets(value) {
    if (typeof value === 'string') yield value;
    else for (const item of Object.values(value)) yield* targets(item);
  }
  for (const target of targets(manifest.exports)) await lstat(path.join(installed, target));

  const documents = {};
  for (const name of ['README.md', 'docs/API.md']) {
    documents[name] = await readFile(path.join(installed, name), 'utf8');
    assert.equal(documents[name], await readFile(path.join(root, name), 'utf8'), 'Stale packed documentation: ' + name);
  }
  checkPackage(installed);
  validateLinks(installed, documents);
  referenceCoverage(documents['docs/API.md']);
  runNode([path.join(root, 'scripts/test-examples.mjs')], { env: { ...env, CLASSNAMES_PACKAGE_ROOT: installed } });

  const testRoot = path.join(root, 'test');
  // Tooling tests stay in the workspace; API tests run against the installed artifact.
  const runtimeFiles = (await findConsumerTests(testRoot)).map((file) => path.relative(testRoot, file));
  for (const filename of runtimeFiles) {
    const target = path.join(consumer, 'test', filename);
    await mkdir(path.dirname(target), { recursive: true });
    await cp(path.join(testRoot, filename), target);
  }
  for (const filename of await readdir(path.join(root, 'test'))) {
    if (/\.(?:cts|mts)$/.test(filename) || /^tsconfig.*\.json$/.test(filename)) {
      await cp(path.join(root, 'test', filename), path.join(consumer, 'test', filename));
    }
  }
  runNode(['--test', ...runtimeFiles.map((name) => path.join(consumer, 'test', name))], { cwd: consumer, env });
  runNode([path.join(root, 'scripts/test-types.mjs'), path.join(consumer, 'test')], { env });
  if (skipBundle) {
    console.warn('SKIPPED browser bundling by explicit --skip-bundle request. This is NOT full release validation.');
  } else {
    runNode([path.join(root, 'scripts/test-bundle.mjs'), ...(browserRequired ? ['--browser'] : []), consumer], { env });
  }
  const { runInstalled } = await import('./test-compatibility.cjs');
  runInstalled(consumer);
  if (artifactDir) {
    assert.equal(skipBundle, false, 'Release artifact export requires the bundle check.');
    await publishVerifiedArtifact(tarball, integrity, artifactDir);
    console.log(`Verified artifact: ${path.join(artifactDir, metadata.filename)}`);
  }
  console.log(`Packed consumer checks passed${skipBundle ? ' (browser bundling excluded)' : ''}: ${metadata.filename}`);
} catch (error) {
  failed = true;
  failure = error;
}
try {
  await rm(temp, { recursive: true, force: true });
} catch (cleanupError) {
  if (failed)
    throw new AggregateError(
      [failure, cleanupError],
      'Consumer validation and temporary cleanup both failed at ' + temp,
      {
        cause: cleanupError
      }
    );
  throw cleanupError;
}
if (failed) throw failure;
