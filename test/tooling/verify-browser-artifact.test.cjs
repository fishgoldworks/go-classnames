'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const project = path.resolve(__dirname, '../..');

test('verify:all reuses a retained tarball without packing or rewriting its sidecar', () => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'classnames-retained-gate-'));
  try {
    fs.cpSync(path.join(project, 'scripts'), path.join(fixture, 'scripts'), { recursive: true });
    const artifact = path.join(fixture, 'retained.tgz');
    const bytes = Buffer.from([31, 139, 8, 0]);
    const { createHash } = require('node:crypto');
    const integrity = 'sha512-' + createHash('sha512').update(bytes).digest('base64');
    fs.writeFileSync(artifact, bytes);
    fs.writeFileSync(artifact + '.integrity.txt', integrity + '\n');
    const npmCli = path.join(fixture, 'npm-cli.js');
    fs.writeFileSync(npmCli, '');
    const probe = `
      (async () => {
        const assert = require('node:assert/strict');
        const fs = require('node:fs');
        const checked = [];
        const mode = process.argv[1];
        const candidate = ${JSON.stringify(artifact)};
        require('node:child_process').spawnSync = (_node, args) => {
          assert.notEqual(args[0], 'scripts/pack-package.mjs');
          if (args[0] === 'scripts/test-package.mjs' || args[0] === 'scripts/test-browser-distribution.cjs') {
            assert.equal(args[args.indexOf('--tarball') + 1], candidate);
            checked.push(args[0]);
            if (mode === 'change' && checked.length === 1) fs.appendFileSync(candidate, 'changed');
          }
          return {status: 0};
        };
        require('node:module').syncBuiltinESMExports();
        process.argv = [process.execPath, 'scripts/verify.mjs', '--all', '--tarball', candidate];
        const verify = import(${JSON.stringify(pathToFileURL(path.join(fixture, 'scripts/verify.mjs')).href)});
        if (mode === 'change') {
          await assert.rejects(verify, /Candidate changed|does not match its sidecar/);
          assert.equal(checked.length, 1);
        } else {
          await verify;
          assert.deepEqual(checked, ['scripts/test-package.mjs', 'scripts/test-browser-distribution.cjs']);
        }
      })().catch(error => { console.error(error); process.exitCode = 1; });
    `;
    for (const mode of ['unchanged', 'change']) {
      const result = spawnSync(process.execPath, ['-e', probe, mode], {
        cwd: fixture,
        env: { ...process.env, npm_execpath: npmCli, CLASSNAMES_BROWSER: 'controlled-browser' },
        encoding: 'utf8',
        timeout: 10000
      });
      assert.ifError(result.error);
      assert.equal(result.status, 0, result.stdout + result.stderr);
      assert.equal(fs.readFileSync(artifact + '.integrity.txt', 'utf8'), integrity + '\n');
      if (mode === 'unchanged') assert.deepEqual(fs.readFileSync(artifact), bytes);
    }
    assert.equal(fs.existsSync(path.join(fixture, 'artifacts')), false);
  } finally {
    fs.rmSync(fixture, { recursive: true, force: true });
  }
});

for (const browserFails of [false, true]) {
  test(`verify:all ${browserFails ? 'preserves prior artifacts on browser failure' : 'exports the exact candidate after browser success'}`, () => {
    const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'classnames-browser-gate-'));
    try {
      fs.mkdirSync(path.join(fixture, 'scripts/lib'), { recursive: true });
      for (const file of ['verify.mjs', 'publish-verified-artifact.mjs', 'lib/run.mjs', 'lib/candidate.mjs'])
        fs.copyFileSync(path.join(project, 'scripts', file), path.join(fixture, 'scripts', file));
      fs.writeFileSync(path.join(fixture, 'package.json'), JSON.stringify({ name: 'go-classnames', version: '1.0.0' }));
      const destination = path.join(fixture, 'artifacts');
      fs.mkdirSync(destination);
      const filename = 'go-classnames-1.0.0.tgz';
      const artifact = path.join(destination, filename);
      fs.writeFileSync(artifact, 'previous verified package');
      fs.writeFileSync(artifact + '.integrity.txt', 'previous verified integrity\n');
      const probe = `
        (async () => {
          const assert = require('node:assert/strict');
          const fs = require('node:fs');
          const path = require('node:path');
          const {createHash} = require('node:crypto');
          let tarball, consumerChecked = false, browserChecked = false;
          require('node:child_process').spawnSync = (_node, args) => {
            if (args[0] === 'scripts/pack-package.mjs') {
              const stage = args[args.indexOf('--artifact-dir') + 1];
              assert.notEqual(stage, ${JSON.stringify(destination)});
              tarball = path.join(stage, ${JSON.stringify(filename)});
              fs.writeFileSync(tarball, 'exact staged candidate bytes');
            } else if (args[0] === 'scripts/test-package.mjs') {
              assert.equal(args[args.indexOf('--tarball') + 1], tarball);
              assert.ok(args.includes('--browser'));
              assert.ok(!args.includes('--artifact-dir'), 'Consumer step must not export before standalone browsers');
              consumerChecked = true;
            } else if (args[0] === 'scripts/test-browser-distribution.cjs') {
              assert.equal(consumerChecked, true);
              assert.equal(args[args.indexOf('--tarball') + 1], tarball);
              assert.equal(fs.readFileSync(tarball, 'utf8'), 'exact staged candidate bytes');
              assert.equal(fs.readFileSync(${JSON.stringify(artifact)}, 'utf8'), 'previous verified package');
              assert.equal(fs.readFileSync(${JSON.stringify(artifact + '.integrity.txt')}, 'utf8'), 'previous verified integrity\\n');
              browserChecked = true;
              if (${browserFails}) return {status: 23, stderr: 'Controlled standalone browser failure'};
            }
            return {status: 0, stdout: '', stderr: ''};
          };
          require('node:module').syncBuiltinESMExports();
          process.argv = [process.execPath, ${JSON.stringify(path.join(fixture, 'scripts/verify.mjs'))}, '--all', '--artifact-dir', ${JSON.stringify(destination)}];
          let rejected = false;
          try { await import(${JSON.stringify(pathToFileURL(path.join(fixture, 'scripts/verify.mjs')).href)}); }
          catch(error) { rejected = true; assert.match(error.message, /Controlled standalone browser failure/); }
          assert.equal(rejected, ${browserFails});
          assert.equal(browserChecked, true, 'Standalone distribution browsers must run');
          assert.equal(fs.existsSync(tarball), false, 'Temporary candidate is removed');
          const bytes = ${browserFails} ? 'previous verified package' : 'exact staged candidate bytes';
          assert.equal(fs.readFileSync(${JSON.stringify(artifact)}, 'utf8'), bytes);
          const integrity = ${browserFails} ? 'previous verified integrity\\n' : 'sha512-' + createHash('sha512').update(bytes).digest('base64') + '\\n';
          assert.equal(fs.readFileSync(${JSON.stringify(artifact + '.integrity.txt')}, 'utf8'), integrity);
        })().catch(error => {console.error(error); process.exitCode = 1});`;
      const npmCli = path.join(fixture, 'npm-cli.js');
      fs.writeFileSync(npmCli, '');
      const result = spawnSync(process.execPath, ['-e', probe], {
        cwd: fixture,
        env: { ...process.env, npm_execpath: npmCli, CLASSNAMES_BROWSER: 'controlled-browser' },
        encoding: 'utf8',
        timeout: 10000
      });
      assert.equal(result.error, undefined);
      assert.equal(result.status, 0, result.stdout + result.stderr);
    } finally {
      fs.rmSync(fixture, { recursive: true, force: true });
    }
  });
}
