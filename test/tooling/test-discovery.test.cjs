'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { copyFile, mkdtemp, mkdir, writeFile, rm } = require('node:fs/promises');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const os = require('node:os');

test('consumer checks include nested API tests but exclude repository-only tooling', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'classnames-discovery-'));
  try {
    for (const name of ['api', 'tooling']) await mkdir(path.join(directory, name));
    for (const name of [
      'root.test.cjs',
      'build.test.cjs',
      'api/nested.test.cjs',
      'tooling/checker.test.cjs',
      'notes.md'
    ]) {
      await writeFile(path.join(directory, name), '');
    }
    const { findRuntimeTests, findConsumerTests } = await import('../../scripts/lib/test-files.mjs');
    assert.equal((await findRuntimeTests(directory)).length, 4);
    assert.deepEqual(
      (await findConsumerTests(directory)).map((file) => path.relative(directory, file).split(path.sep).join('/')),
      ['api/nested.test.cjs', 'root.test.cjs']
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('coverage rejects an unloaded optimized CJS module despite 100% observed coverage', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'classnames-coverage-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  for (const relative of ['scripts/lib', 'package/dist/nested', 'test']) {
    await mkdir(path.join(directory, relative), { recursive: true });
  }
  for (const script of ['test-coverage.mjs', 'lib/run.mjs', 'lib/test-files.mjs', 'lib/coverage-inventory.mjs']) {
    await copyFile(path.join(__dirname, '../../scripts', script), path.join(directory, 'scripts', script));
  }
  await writeFile(
    path.join(directory, 'test/fixture.test.cjs'),
    "require('node:test')('coverage fixture', () => require('../package/dist/index.cjs'));"
  );
  await writeFile(path.join(directory, 'package/dist/index.cjs'), 'module.exports = 1;');
  await writeFile(path.join(directory, 'package/dist/index.mjs'), 'export default 1;');
  await writeFile(path.join(directory, 'package/dist/nested/out-of-scope.cjs'), 'module.exports = 2;');
  const env = { ...process.env, CLASSNAMES_VERIFY_BUILT: '1' };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_V8_COVERAGE;
  const run = () =>
    spawnSync(process.execPath, ['scripts/test-coverage.mjs'], {
      cwd: directory,
      env,
      encoding: 'utf8',
      timeout: 10000
    });
  const passing = run();
  assert.ifError(passing.error);
  assert.equal(passing.status, 0, passing.stdout + passing.stderr);
  assert.match(passing.stdout, /all files\s*\|\s*100\.00\s*\|\s*100\.00\s*\|\s*100\.00/);

  await writeFile(path.join(directory, 'package/dist/unloaded.cjs'), 'module.exports = 3;');
  const failing = run();
  assert.ifError(failing.error);
  assert.equal(failing.status, 1, failing.stdout + failing.stderr);
  assert.match(failing.stdout, /all files\s*\|\s*100\.00\s*\|\s*100\.00\s*\|\s*100\.00/);
  assert.match(failing.stderr, /Missing source coverage entry: package\/dist\/unloaded\.cjs/);
});
