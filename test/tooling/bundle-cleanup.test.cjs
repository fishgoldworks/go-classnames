'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const project = path.resolve(__dirname, '../..');

function checkCleanup(primaryFails, cleanupFails) {
  const fixture = mkdtempSync(path.join(os.tmpdir(), 'classnames-bundle-cleanup-'));
  try {
    const installed = path.join(fixture, 'node_modules/go-classnames');
    mkdirSync(path.dirname(installed), { recursive: true });
    cpSync(path.join(project, 'package'), installed, { recursive: true });
    if (primaryFails) writeFileSync(path.join(installed, 'dist/index.mjs'), 'export { broken syntax;\n');
    const probe = `
      (async () => {
        const assert = require('node:assert/strict');
        const fs = require('node:fs/promises');
        const realRm = fs.rm;
        const esbuildPath = require.resolve('esbuild');
        const esbuild = require(esbuildPath);
        const cleanup = new Error('Injected bundle cleanup failure');
        let primary, temporary, rejected = false, failure;
        // Keep real compilation, recording the actual error for identity checks.
        require.cache[esbuildPath].exports = { ...esbuild, build: async options => {
          try { return await esbuild.build(options); }
          catch (error) { primary = error; throw error; }
        }};
        fs.rm = async (name, options) => {
          if (require('node:path').basename(name).startsWith('.bundle-check-')) {
            temporary = name;
            if (${cleanupFails}) throw cleanup;
          }
          return realRm(name, options);
        };
        require('node:module').syncBuiltinESMExports();
        delete process.env.CLASSNAMES_BROWSER;
        process.argv = [process.execPath, ${JSON.stringify(path.join(project, 'scripts/test-bundle.mjs'))}, ${JSON.stringify(fixture)}];
        try {
          try { await import(${JSON.stringify(pathToFileURL(path.join(project, 'scripts/test-bundle.mjs')).href)}); }
          catch (error) { rejected = true; failure = error; }
          assert.ok(temporary, 'Bundle staging must be cleaned up');
          assert.equal(rejected, ${primaryFails || cleanupFails});
          if (${primaryFails}) assert.match(primary.message, /Build failed/);
          if (${primaryFails && cleanupFails}) {
            assert.ok(failure instanceof AggregateError, 'Preserve the compilation and cleanup failures');
            assert.deepEqual(failure.errors, [primary, cleanup]);
            assert.strictEqual(failure.errors[0], primary);
            assert.strictEqual(failure.errors[1], cleanup);
            assert.strictEqual(failure.cause, cleanup);
            assert.ok(failure.message.includes(temporary));
          } else if (${primaryFails}) assert.strictEqual(failure, primary);
          else if (${cleanupFails}) assert.strictEqual(failure, cleanup);
          assert.equal(require('node:fs').existsSync(temporary), ${cleanupFails});
        } finally { if (temporary) await realRm(temporary, { recursive: true, force: true }); }
      })().catch(error => { console.error(error); process.exitCode = 1; });
    `;
    const result = spawnSync(process.execPath, ['-e', probe], {
      cwd: project,
      encoding: 'utf8',
      timeout: 30000
    });
    assert.equal(result.error, undefined);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    if (!primaryFails) {
      const variants = Array.from(
        result.stdout.matchAll(/^Minified browser bundle passed: ([\w-]+) /gm),
        ([, name]) => name
      );
      assert.deepEqual(variants, ['all', 'resolver-only']);
    }
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
}

test('bundle validation preserves real compilation and cleanup failures', () => checkCleanup(true, true));
test('bundle validation preserves its compilation failure after cleanup', () => checkCleanup(true, false));
test('bundle validation rejects cleanup failure after successful checks', () => checkCleanup(false, true));
test('bundle validation removes staging after successful checks', () => checkCleanup(false, false));
