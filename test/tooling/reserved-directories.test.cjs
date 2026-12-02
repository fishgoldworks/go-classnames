'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, mkdir, writeFile, readdir, rm, readFile } = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

test('package source copying preserves experiments locally and excludes reserved directories at every depth', async () => {
  const { preparePackage, consumerFiles } = await import('../../scripts/package-layout.mjs');
  const root = await mkdtemp(path.join(os.tmpdir(), 'classnames-reserved-'));
  try {
    await writeFile(path.join(root, 'package.json'), '{"name":"go-classnames","version":"1.0.0"}');
    for (const file of consumerFiles) {
      await mkdir(path.dirname(path.join(root, file)), { recursive: true });
      await writeFile(path.join(root, file), 'fixture');
    }
    for (const directory of ['src', 'src/temp', 'src/.tmp', 'src/nested/temp', 'src/nested/.tmp']) {
      await mkdir(path.join(root, directory), { recursive: true });
      await writeFile(path.join(root, directory, 'fixture.cjs'), 'module.exports = 1;');
    }
    await mkdir(path.join(root, 'output'));
    await preparePackage(root, path.join(root, 'output'));
    const output = (await readdir(path.join(root, 'output/src'), { recursive: true })).map((file) =>
      file.split(path.sep)
    );
    assert.ok(output.every((parts) => !parts.includes('temp') && !parts.includes('.tmp')));
    assert.equal(await readFile(path.join(root, 'src/nested/temp/fixture.cjs'), 'utf8'), 'module.exports = 1;');
    assert.equal(await readFile(path.join(root, 'output/src/fixture.cjs'), 'utf8'), 'module.exports = 1;');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('runtime and consumer discovery skip experimental tests at every depth', async () => {
  const { findRuntimeTests, findConsumerTests } = await import('../../scripts/lib/test-files.mjs');
  const root = await mkdtemp(path.join(os.tmpdir(), 'classnames-discovery-reserved-'));
  try {
    for (const directory of ['', 'temp', '.tmp', 'nested/temp', 'nested/.tmp', 'nested']) {
      await mkdir(path.join(root, directory), { recursive: true });
      await writeFile(path.join(root, directory, 'fixture.test.cjs'), 'throw Error("not executed");');
    }
    const expected = ['fixture.test.cjs', 'nested/fixture.test.cjs'];
    for (const discover of [findRuntimeTests, findConsumerTests]) {
      assert.deepEqual(
        (await discover(root)).map((file) => path.relative(root, file).split(path.sep).join('/')),
        expected
      );
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
