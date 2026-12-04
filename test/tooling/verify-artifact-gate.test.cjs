'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const project = path.resolve(__dirname, '../..');

test('real npm fails missing or unsuccessful verification scripts despite inherited if-present', async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'classnames-required-scripts-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  mkdirSync(path.join(directory, 'scripts/lib'), { recursive: true });
  for (const file of ['verify.mjs', 'publish-verified-artifact.mjs', 'lib/run.mjs', 'lib/candidate.mjs'])
    cpSync(path.join(project, 'scripts', file), path.join(directory, 'scripts', file));
  writeFileSync(path.join(directory, 'scripts/build.mjs'), '');
  writeFileSync(path.join(directory, 'scripts/test-package.mjs'), '');
  const tarball = path.join(directory, 'retained.tgz');
  const sidecar = tarball + '.integrity.txt';
  const integrity = 'sha512-' + createHash('sha512').update('retained bytes').digest('base64') + '\n';
  writeFileSync(tarball, 'retained bytes');
  writeFileSync(sidecar, integrity);
  const { npmCli } = await import('../../scripts/lib/run.mjs');
  const metadata = require('../../package.json');
  const healthyScripts = Object.fromEntries(Object.keys(metadata.scripts).map((name) => [name, 'node -e ""']));

  for (const [name, value] of [
    ['lint', undefined],
    ['coverage', undefined],
    ['lint', 'node -e "console.error(\'Stage failure control\'); process.exit(7)"']
  ]) {
    const scripts = { ...healthyScripts, [name]: value };
    writeFileSync(path.join(directory, 'package.json'), JSON.stringify({ ...metadata, scripts }));
    const result = spawnSync(process.execPath, ['scripts/verify.mjs', '--tarball', tarball], {
      cwd: directory,
      env: { ...process.env, npm_execpath: npmCli(), npm_config_if_present: 'true' },
      encoding: 'utf8',
      timeout: 15000
    });

    assert.ifError(result.error);
    assert.notEqual(result.status, 0, result.stdout + result.stderr);
    assert.ok(result.stderr.includes(value ? 'Stage failure control' : 'Missing script: "' + name + '"'));
    assert.doesNotMatch(result.stdout, /Verified artifact:/);
    assert.equal(readFileSync(tarball, 'utf8'), 'retained bytes');
    assert.equal(readFileSync(sidecar, 'utf8'), integrity);
  }
});

/** Failure after a successful pack must never publish an unverified candidate. */
test('verification failure preserves an existing release artifact and its integrity sidecar', async () => {
  const temporary = mkdtempSync(path.join(os.tmpdir(), 'classnames-verify-gate-'));
  try {
    const { archiveFilename } = await import('../../scripts/lib/candidate.mjs');
    const filename = archiveFilename(require('../../package.json'));
    for (const folder of ['src', 'types', 'scripts', 'docs'])
      cpSync(path.join(project, folder), path.join(temporary, folder), { recursive: true });
    for (const name of [
      'package.json',
      ...(await import('../../scripts/package-layout.mjs')).consumerFiles.filter((name) => !name.includes('/'))
    ])
      cpSync(path.join(project, name), path.join(temporary, name));
    writeFileSync(
      path.join(temporary, 'scripts/lib/link-package.mjs'),
      'export async function linkDevelopmentPackage() {}\n'
    );
    const destination = path.join(temporary, 'artifacts');
    mkdirSync(destination);
    const retained = path.join(destination, filename);
    const sidecar = `${retained}.integrity.txt`;
    writeFileSync(retained, Buffer.from('existing verified publication artifact'));
    writeFileSync(sidecar, 'existing verified sha512 integrity\n');

    const actualNpm = await import(pathToFileURL(path.join(project, 'scripts/lib/run.mjs')).href);
    const npmCli = actualNpm.npmCli();
    const fakeCli = path.join(temporary, 'npm-cli.js');
    writeFileSync(
      fakeCli,
      `'use strict';\n` +
        `const {spawnSync} = require('node:child_process');\n` +
        `if (process.argv[2] === 'pack') {\n` +
        ` const r=spawnSync(process.execPath, [${JSON.stringify(npmCli)}, ...process.argv.slice(2)], {cwd:process.cwd(),stdio:'inherit'});\n` +
        ` process.exit(r.status===null?1:r.status);\n` +
        `}\n` +
        `if (process.argv[2]==='run' && process.argv[3]==='lint') { console.error('Injected lint failure'); process.exit(23); }\n` +
        `console.error('Unexpected npm command', process.argv.slice(2)); process.exit(24);\n`
    );
    const result = spawnSync(process.execPath, ['scripts/verify.mjs', '--artifact-dir', destination], {
      cwd: temporary,
      env: {
        ...process.env,
        npm_execpath: fakeCli,
        npm_config_update_notifier: 'false',
        NODE_PATH: path.join(project, 'node_modules')
      },
      encoding: 'utf8',
      timeout: 30000
    });
    assert.equal(result.status, 1, `Expected lint-stage failure:\n${result.stdout}\n${result.stderr}`);
    assert.match(result.stderr, /Injected lint failure/);
    assert.equal(
      createHash('sha256').update(readFileSync(retained)).digest('hex'),
      createHash('sha256').update('existing verified publication artifact').digest('hex'),
      'Failed verification replaced the existing tarball'
    );
    assert.equal(readFileSync(sidecar, 'utf8'), 'existing verified sha512 integrity\n');

    const cleanupProbe = `
      (async () => {
        const fs=require('node:fs/promises');
        const os=require('node:os');
        const path=require('node:path');
        const realRm=fs.rm;
        let failedStage;
        fs.rm=async (name, options) => {
          if (path.dirname(String(name)) === os.tmpdir() && path.basename(String(name)).startsWith('classnames-verify-')) {
            failedStage=name;
            throw Error('Injected verification cleanup failure');
          }
          return realRm(name,options);
        };
        require('node:module').syncBuiltinESMExports();
        try {
          await import(${JSON.stringify(pathToFileURL(path.join(temporary, 'scripts/verify.mjs')).href)});
          throw Error('Expected verification failure');
        } catch(e) {
          const assert=require('node:assert/strict');
          assert.ok(e instanceof AggregateError,'Original verification failure must not be masked');
          assert.match(String(e.errors[0]),/Command failed.*run lint/);
          assert.match(String(e.errors[1]),/Injected verification cleanup failure/);
        } finally {
          if(failedStage)await realRm(failedStage,{recursive:true,force:true});
        }
      })().catch(e=>{console.error(e);process.exitCode=1});`;
    const cleanupResult = spawnSync(process.execPath, ['-e', cleanupProbe], {
      cwd: temporary,
      env: {
        ...process.env,
        npm_execpath: fakeCli,
        npm_config_update_notifier: 'false',
        NODE_PATH: path.join(project, 'node_modules')
      },
      encoding: 'utf8',
      timeout: 30000
    });
    assert.equal(cleanupResult.status, 0, cleanupResult.stderr);
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
});
