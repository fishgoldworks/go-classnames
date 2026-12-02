'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const project = path.resolve(__dirname, '../..');

function checkCleanup(
  kind,
  primaryFails,
  cleanupFails,
  reportFails = false,
  restoreFails = false,
  primaryLiteral = "new Error('Actual example execution failure')"
) {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'classnames-harness-cleanup-'));
  try {
    fs.cpSync(path.join(project, 'package'), path.join(fixture, 'package'), { recursive: true });
    const cleanupPrefix = {
      examples: '.examples-',
      compatibility: 'classnames-runtime-',
      mutations: 'classnames-mutations-'
    }[kind];
    let filename = path.join(
      project,
      'scripts',
      kind === 'compatibility' ? 'test-compatibility.cjs' : `test-${kind}.mjs`
    );
    let args = [];
    const environment = { ...process.env, CLASSNAMES_VERIFY_BUILT: '1' };
    if (kind === 'examples') {
      const readme = path.join(fixture, 'README.md');
      fs.writeFileSync(
        readme,
        '```javascript\n' +
          (primaryFails ? 'throw globalThis.__cleanupPrimary;\n' : "classnames(' a '); // => 'a'\n") +
          "```\n```typescript typecheck-only\nconst value: string = classnames('a');\n```\n"
      );
      environment.CLASSNAMES_PACKAGE_ROOT = path.join(fixture, 'package');
      args = ['--readme', readme];
    } else if (kind === 'compatibility') {
      const npm = path.join(fixture, 'npm-cli.js');
      fs.writeFileSync(
        npm,
        primaryFails
          ? "throw new Error('Actual controlled npm subprocess failure');\n"
          : `const fs = require('node:fs'); const path = require('node:path'); fs.cpSync(${JSON.stringify(path.join(fixture, 'package'))}, path.join(process.cwd(), 'node_modules/go-classnames'), { recursive: true });\n`
      );
      environment.npm_execpath = npm;
      const tarball = path.join(fixture, 'candidate.tgz');
      fs.writeFileSync(tarball, 'Controlled CLI fixture; no npm installation is performed.');
      args = ['--tarball', tarball, '--esm'];
    } else {
      fs.mkdirSync(path.join(fixture, 'scripts/lib'), { recursive: true });
      fs.mkdirSync(path.join(fixture, 'test'));
      fs.writeFileSync(path.join(fixture, 'package.json'), '{}');
      for (const file of ['test-mutations.mjs', 'lib/run.mjs', 'lib/test-files.mjs', 'lib/stage-mutation-package.mjs'])
        fs.copyFileSync(path.join(project, 'scripts', file), path.join(fixture, 'scripts', file));
      const mutation = { ...require('../../scripts/lib/runtime-mutations.cjs')[0] };
      if (restoreFails && primaryFails) mutation.after = 'return (;';
      fs.writeFileSync(
        path.join(fixture, 'scripts/lib/runtime-mutations.cjs'),
        'module.exports = ' + JSON.stringify([mutation]) + ';\n'
      );
      fs.writeFileSync(
        path.join(fixture, 'test/control.test.cjs'),
        primaryFails && !restoreFails
          ? "throw new Error('Actual mutation baseline failure');\n"
          : "const {test}=require('node:test'); const assert=require('node:assert/strict'); test('zero is omitted',()=>assert.equal(require('go-classnames')(0),''));\n"
      );
      filename = path.join(fixture, 'scripts/test-mutations.mjs');
      if (reportFails) args = ['--output', path.join(fixture, 'missing-report-directory/results.json')];
    }
    const probe = `
      (async () => {
        const assert = require('node:assert/strict');
        const fs = require('node:fs');
        const promises = require('node:fs/promises');
        const child = require('node:child_process');
        const path = require('node:path');
        const remove = promises.rm, removeSync = fs.rmSync;
        const write = promises.writeFile;
        const exec = child.execFileSync, equal = assert.equal;
        const primary = globalThis.__cleanupPrimary = ${primaryLiteral};
        const cleanup = new Error('Injected harness cleanup failure');
        const originalSource = fs.readFileSync(${JSON.stringify(path.join(fixture, 'package/dist/resolveClassName.cjs'))}, 'utf8');
        let originalFailure, temporary, rejected = false, failure;
        child.execFileSync = (...values) => { try { return exec(...values); } catch(error) { originalFailure = error; throw error; } };
        assert.equal = (...values) => { try { return equal(...values); } catch(error) { originalFailure = error; throw error; } };
        const capture = name => {
          if (path.basename(name).startsWith(${JSON.stringify(cleanupPrefix)})) {
            temporary = name;
            if (${cleanupFails}) throw cleanup;
          }
        };
        promises.rm = async (...values) => { capture(values[0]); return remove(...values); };
        promises.writeFile = async (...values) => {
          if (${restoreFails} && path.basename(values[0]) === 'resolveClassName.cjs' && values[1] === originalSource) throw cleanup;
          return write(...values);
        };
        fs.rmSync = (...values) => { capture(values[0]); return removeSync(...values); };
        const make = promises.mkdtemp;
        promises.mkdtemp = async (...values) => { const result = await make(...values); if (path.basename(result).startsWith(${JSON.stringify(cleanupPrefix)})) temporary = result; return result; };
        require('node:module').syncBuiltinESMExports();
        process.argv = [process.execPath, ${JSON.stringify(filename)}, ...${JSON.stringify(args)}];
        try {
          try {
            ${kind === 'compatibility' ? `await require(${JSON.stringify(filename)}).main(${JSON.stringify(args)});` : `await import(${JSON.stringify(pathToFileURL(filename).href)});`}
          } catch(error) { rejected = true; failure = error; }
          assert.equal = equal;
          assert.equal(rejected, ${primaryFails || cleanupFails || reportFails || restoreFails});
          assert.ok(temporary, 'Temporary storage was created');
          const expectedPrimary = ${kind === 'examples' ? 'primary' : 'originalFailure'};
          if (${primaryFails && (cleanupFails || reportFails || restoreFails)}) {
            assert.ok(failure instanceof AggregateError, 'Preserve primary and finalization failures');
            assert.strictEqual(failure.errors[0], expectedPrimary);
            if (${cleanupFails || restoreFails}) assert.strictEqual(failure.errors[1], cleanup);
            if (${reportFails}) assert.equal(failure.errors[1].code, 'ENOENT');
          } else if (${primaryFails}) assert.strictEqual(failure, expectedPrimary);
          else if (${cleanupFails || restoreFails}) assert.strictEqual(failure, cleanup);
          else if (${reportFails}) assert.equal(failure.code, 'ENOENT');
          assert.equal(fs.existsSync(temporary), ${cleanupFails}, 'Cleanup still runs after a report failure');
        } finally {
          assert.equal = equal;
          if (temporary) await remove(temporary, { recursive: true, force: true });
        }
      })().catch(error => { console.error(error); process.exitCode = 1; });
    `;
    const result = spawnSync(process.execPath, ['-e', probe], {
      cwd: project,
      env: environment,
      encoding: 'utf8',
      timeout: 60000
    });
    assert.equal(result.error, undefined);
    assert.equal(result.status, 0, result.stdout + result.stderr);
  } finally {
    fs.rmSync(fixture, { recursive: true, force: true });
  }
}

for (const kind of ['examples', 'compatibility', 'mutations']) {
  test(`${kind} preserves primary and cleanup failures`, () => checkCleanup(kind, true, true));
  test(`${kind} preserves primary failure after successful cleanup`, () => checkCleanup(kind, true, false));
  test(`${kind} rejects cleanup failure after successful checks`, () => checkCleanup(kind, false, true));
  test(`${kind} succeeds and removes temporary storage`, () => checkCleanup(kind, false, false));
}
test('mutation report failure preserves baseline failure and still cleans staging', () =>
  checkCleanup('mutations', true, false, true));
test('mutation report failure after passing checks still cleans staging', () =>
  checkCleanup('mutations', false, false, true));
test('mutation restoration preserves the real syntax failure', () =>
  checkCleanup('mutations', true, false, false, true));
test('mutation restoration failure after detection still cleans staging', () =>
  checkCleanup('mutations', false, false, false, true));

for (const literal of ['undefined', 'null', 'false', '0', '""'])
  for (const cleanupFails of [false, true])
    test(`examples preserve falsy primary ${literal}, cleanup=${cleanupFails}`, () =>
      checkCleanup('examples', true, cleanupFails, false, false, literal));
