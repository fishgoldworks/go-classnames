'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const project = path.resolve(__dirname, '../..');

function checkCleanup(
  primaryFails,
  cleanupFails,
  primaryLiteral = "new Error('Injected consumer installation failure')"
) {
  const fixture = mkdtempSync(path.join(os.tmpdir(), 'classnames-consumer-cleanup-test-'));
  try {
    for (const folder of ['scripts', 'src', 'types', 'package', 'docs']) {
      cpSync(path.join(project, folder), path.join(fixture, folder), { recursive: true });
    }
    for (const file of ['package.json', 'README.md']) cpSync(path.join(project, file), path.join(fixture, file));
    // This fixture checks finalization with a coherent previously built package.
    for (const folder of ['src', 'types']) {
      for (const file of require('node:fs').readdirSync(path.join(fixture, folder))) {
        require('node:fs').copyFileSync(path.join(fixture, 'package/dist', file), path.join(fixture, folder, file));
      }
    }
    for (const name of ['README.md', 'docs/API.md'])
      require('node:fs').copyFileSync(path.join(fixture, name), path.join(fixture, 'package', name));
    require('node:fs').rmSync(path.join(fixture, 'package/PROVENANCE.md'), { force: true });
    mkdirSync(path.join(fixture, 'test'));
    // External compiler/runtime processes are outside this cleanup regression.
    writeFileSync(path.join(fixture, 'scripts/test-compatibility.cjs'), 'exports.runInstalled = () => {};\n');
    const tarball = path.join(fixture, 'candidate.tgz');
    writeFileSync(tarball, 'fixture tarball; installation is simulated');

    const probe = `
      (async () => {
        const assert = require('node:assert/strict');
        const fs = require('node:fs');
        const promises = require('node:fs/promises');
        const child = require('node:child_process');
        const path = require('node:path');
        const primary = ${primaryLiteral};
        const cleanup = new Error('Injected consumer cleanup failure');
        const realRm = promises.rm;
        let temporary;
        let rejected = false;
        let failure;
        child.spawnSync = (_executable, args, options) => {
          if (args[1] === 'install') {
            if (${primaryFails}) throw primary;
            fs.cpSync(${JSON.stringify(path.join(fixture, 'package'))},
              path.join(options.cwd, 'node_modules/go-classnames'), { recursive: true });
          }
          return { status: 0, stdout: '', stderr: '' };
        };
        promises.rm = async (name, options) => {
          if (path.basename(String(name)).startsWith('classnames-consumer-')) {
            temporary = name;
            if (${cleanupFails}) throw cleanup;
          }
          return realRm(name, options);
        };
        require('node:module').syncBuiltinESMExports();
        process.argv = [process.execPath, ${JSON.stringify(path.join(fixture, 'scripts/test-package.mjs'))},
          '--tarball', ${JSON.stringify(tarball)}];
        try {
          try {
            await import(${JSON.stringify(pathToFileURL(path.join(fixture, 'scripts/test-package.mjs')).href)});
          } catch (error) {
            rejected = true;
            failure = error;
          }
          assert.ok(temporary, 'Consumer temporary directory must be cleaned up');
          assert.equal(rejected, ${primaryFails || cleanupFails});
          if (${primaryFails && cleanupFails}) {
            assert.ok(failure instanceof AggregateError, 'Both consumer and cleanup failures must be preserved');
            assert.deepEqual(failure.errors, [primary, cleanup]);
            assert.strictEqual(failure.errors[0], primary);
            assert.strictEqual(failure.errors[1], cleanup);
            assert.strictEqual(failure.cause, cleanup);
            assert.ok(failure.message.includes(temporary), 'Cleanup diagnostic must identify retained temporary files');
          } else if (${primaryFails}) {
            assert.strictEqual(failure, primary, 'Preserve the original consumer failure');
          } else if (${cleanupFails}) {
            assert.strictEqual(failure, cleanup, 'Cleanup failure must still fail the command');
          }
          assert.equal(fs.existsSync(temporary), ${cleanupFails});
        } finally {
          if (temporary) await realRm(temporary, { recursive: true, force: true });
        }
      })().catch(error => { console.error(error); process.exitCode = 1; });
    `;
    const result = spawnSync(process.execPath, ['-e', probe], {
      cwd: fixture,
      encoding: 'utf8',
      timeout: 10000
    });
    assert.equal(result.error, undefined);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    if (!primaryFails) assert.match(result.stdout, /Packed consumer checks passed/);
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
}

test('consumer validation preserves both its primary failure and cleanup failure', () => {
  checkCleanup(true, true);
});

test('consumer validation preserves its primary failure after successful cleanup', () => {
  checkCleanup(true, false);
});

test('consumer validation rejects a cleanup failure after successful checks', () => {
  checkCleanup(false, true);
});

test('consumer validation succeeds and removes temporary files after successful checks', () => {
  checkCleanup(false, false);
});

for (const literal of ['undefined', 'null', 'false', '0', '""'])
  for (const cleanupFails of [false, true])
    test(`consumer preserves falsy primary ${literal}, cleanup=${cleanupFails}`, () =>
      checkCleanup(true, cleanupFails, literal));
