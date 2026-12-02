'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { copyFile, mkdtemp, rm, readdir, readFile } = require('node:fs/promises');
const { spawnSync } = require('node:child_process');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '../..');

test('mutation sandbox contains the complete public package, including both root entry files', async () => {
  const sandbox = await mkdtemp(path.join(os.tmpdir(), 'classnames-mutation-stage-'));
  try {
    const { stageMutationPackage } = await import('../../scripts/lib/stage-mutation-package.mjs');
    await stageMutationPackage(path.join(root, 'package'), sandbox);
    const sourceFiles = (await readdir(path.join(root, 'package'), { recursive: true })).sort();
    const stagedFiles = (await readdir(sandbox, { recursive: true })).sort();
    assert.deepEqual(stagedFiles, sourceFiles);
    for (const relative of ['package.json', 'dist/index.cjs', 'dist/index.mjs']) {
      assert.deepEqual(
        await readFile(path.join(sandbox, relative)),
        await readFile(path.join(root, 'package', relative))
      );
    }
    const publicTest = path.join(sandbox, 'export-surface.test.cjs');
    await copyFile(path.join(root, 'test/export-surface.test.cjs'), publicTest);
    const result = spawnSync(process.execPath, ['--test', publicTest], {
      cwd: sandbox,
      encoding: 'utf8',
      timeout: 10000
    });
    assert.equal(result.error, undefined);
    assert.equal(
      result.status,
      0,
      `Staged package must pass export-surface tests:\n${result.stdout}\n${result.stderr}`
    );
  } finally {
    await rm(sandbox, { recursive: true, force: true });
  }
});
