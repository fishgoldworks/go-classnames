'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');

const name = 'go-classnames';

// The public path list must behave identically from the contributor checkout
// and the installed tarball. The contributor's self-reference is not a public alias.
test('only the package root is importable as a runtime module', async () => {
  const classnames = require(name);
  assert.deepEqual(classnames.merge({ root: 'base' }, { root: 'wide' }), { root: 'base wide' });
  assert.strictEqual((await import(name)).default, classnames);

  for (const subpath of [
    '/index',
    '/index.cjs',
    '/index.mjs',
    '/README',
    '/shared',
    '/normalizeClassName',
    '/resolveClassName',
    '/resolveClassName.js',
    '/resolveClassName.d.ts',
    '/dist/resolveClassName.cjs',
    '/src/resolveClassName.cjs',
    '/merge',
    '/merge.js',
    '/merge.d.ts',
    '/mergeClassNames',
    '/mergeClassNames.js',
    '/mergeClassNames.d.ts',
    '/dedupe',
    '/src/index.cjs',
    '/dist/index.cjs',
    '/package.json'
  ]) {
    const specifier = name + subpath;
    assert.throws(
      () => require.resolve(specifier),
      {
        code: 'ERR_PACKAGE_PATH_NOT_EXPORTED'
      },
      specifier + ' was unexpectedly public to require()'
    );
    await assert.rejects(
      import(specifier),
      {
        code: 'ERR_PACKAGE_PATH_NOT_EXPORTED'
      },
      specifier + ' was unexpectedly public to import()'
    );
  }
});

test('module formats share the default callable and its immutable helpers', async () => {
  const classnames = require(name);
  const esm = await import(name);
  assert.deepEqual(Object.keys(classnames), ['merge', 'dedupe']);
  assert.equal('resolveClassName' in classnames, false);
  assert.deepEqual(Object.keys(esm), ['default']);
  assert.strictEqual(esm.default.merge, classnames.merge);
  assert.deepEqual(Object.getOwnPropertyDescriptor(classnames, 'merge'), {
    configurable: false,
    enumerable: true,
    writable: false,
    value: classnames.merge
  });
  assert.deepEqual(Object.getOwnPropertyDescriptor(classnames, 'dedupe'), {
    configurable: false,
    enumerable: true,
    writable: false,
    value: classnames.dedupe
  });
});

test('legacy resolvers reach the same root callable and no retired subpath shims', () => {
  const path = require('node:path');
  const main = require.resolve(name);
  const packageDir = path.dirname(path.dirname(main));
  const { existsSync, readFileSync } = require('node:fs');
  const manifest = JSON.parse(readFileSync(path.join(packageDir, 'package.json'), 'utf8'));
  assert.strictEqual(require(path.resolve(packageDir, manifest.main)), require(name));
  for (const filename of [
    'resolveClassName.js',
    'resolveClassName.d.ts',
    'merge.js',
    'merge.d.ts',
    'mergeClassNames.js',
    'mergeClassNames.d.ts'
  ]) {
    assert.equal(existsSync(path.join(packageDir, filename)), false, filename + ' was unexpectedly packaged');
  }
});
