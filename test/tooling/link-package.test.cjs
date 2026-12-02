'use strict';
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { cp, lstat, mkdir, mkdtemp, readFile, readlink, rm, symlink, writeFile } = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const project = path.resolve(__dirname, '../..');
const name = 'go-classnames';

async function fixture(t) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'classnames-link-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
}

test('development imports use the generated consumer map across rebuilds', async (t) => {
  const { linkDevelopmentPackage } = await import('../../scripts/lib/link-package.mjs');
  const directory = await fixture(t);
  const target = path.join(directory, 'package');
  const link = path.join(directory, 'node_modules', name);
  await writeFile(path.join(directory, 'package.json'), JSON.stringify({ name, private: true }));
  await linkDevelopmentPackage(directory, name);
  assert.equal((await lstat(link)).isSymbolicLink(), true);
  await linkDevelopmentPackage(directory, name); // An expected dangling link is safe before a first build.
  await cp(path.join(project, 'package'), target, { recursive: true });
  const probe = `
    const assert = require('node:assert/strict');
    const name = '${name}';
    const cn = require(name);
    assert.equal(cn(' a ', ['b']), 'a b');
    assert.throws(() => require(name + '/index'), {code: 'ERR_PACKAGE_PATH_NOT_EXPORTED'});
    (async () => {
      assert.equal((await import(name)).default, cn);
      assert.equal((await import(name)).default.merge, cn.merge);
      await assert.rejects(import(name + '/src/index.cjs'), {code: 'ERR_PACKAGE_PATH_NOT_EXPORTED'});
      console.log('consumer map passed');
    })().catch(error => { console.error(error); process.exitCode = 1; });
  `;
  for (let pass = 0; pass < 2; pass++) {
    await linkDevelopmentPackage(directory, name);
    const result = spawnSync(process.execPath, ['-e', probe], { cwd: directory, encoding: 'utf8', timeout: 15000 });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /consumer map passed/);
    if (pass === 0) {
      await rm(target, { recursive: true });
      await cp(path.join(project, 'package'), target, { recursive: true });
    }
  }
});

test('development link refuses existing files, installs and foreign links without changing them', async (t) => {
  const { linkDevelopmentPackage } = await import('../../scripts/lib/link-package.mjs');
  for (const kind of ['file', 'directory', 'link']) {
    const directory = await fixture(t);
    const link = path.join(directory, 'node_modules', name);
    await mkdir(path.dirname(link), { recursive: true });
    if (kind === 'file') await writeFile(link, 'preserve');
    if (kind === 'directory') {
      await mkdir(link);
      await writeFile(path.join(link, 'marker'), 'preserve');
    }
    if (kind === 'link') {
      await mkdir(path.join(directory, 'foreign'));
      await symlink(path.join(directory, 'foreign'), link, process.platform === 'win32' ? 'junction' : 'dir');
    }
    await assert.rejects(linkDevelopmentPackage(directory, name), /would replace an existing path/);
    if (kind === 'file') assert.equal(await readFile(link, 'utf8'), 'preserve');
    if (kind === 'directory') assert.equal(await readFile(path.join(link, 'marker'), 'utf8'), 'preserve');
    if (kind === 'link') assert.equal(path.relative(await readlink(link), path.join(directory, 'foreign')), '');
  }
});

test('development link rejects path-like names before writing', async (t) => {
  const { linkDevelopmentPackage } = await import('../../scripts/lib/link-package.mjs');
  const directory = await fixture(t);
  for (const invalid of ['../escape', '/absolute', '@scope/../../escape', 'a/b', '.']) {
    await assert.rejects(linkDevelopmentPackage(directory, invalid), /Invalid development package name/);
  }
  await assert.rejects(lstat(path.join(directory, 'node_modules')), { code: 'ENOENT' });
});
