'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { mkdtemp, mkdir, writeFile, rm } = require('node:fs/promises');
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
