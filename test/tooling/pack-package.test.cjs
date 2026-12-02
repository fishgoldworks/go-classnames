'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');
const project = path.resolve(__dirname, '../..');

test('standalone packing keeps unverified output separate and refuses retained destinations', () => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'classnames-pack-gate-'));
  try {
    fs.cpSync(path.join(project, 'scripts'), path.join(fixture, 'scripts'), { recursive: true });
    fs.writeFileSync(path.join(fixture, 'scripts/build.mjs'), '');
    fs.mkdirSync(path.join(fixture, 'package'));
    fs.mkdirSync(path.join(fixture, 'artifacts'));
    const manifest = JSON.stringify({ name: 'classnames-pack-fixture', version: '0.0.0' });
    fs.writeFileSync(path.join(fixture, 'package.json'), manifest);
    fs.writeFileSync(path.join(fixture, 'package/package.json'), manifest);
    const filename = 'classnames-pack-fixture-0.0.0.tgz';
    const retained = path.join(fixture, 'artifacts', filename);
    const sidecar = retained + '.integrity.txt';
    fs.writeFileSync(retained, 'previous archive');
    fs.writeFileSync(sidecar, 'previous integrity');
    function pack(...args) {
      const result = spawnSync(process.execPath, ['scripts/pack-package.mjs', ...args], {
        cwd: fixture,
        encoding: 'utf8',
        timeout: 30000
      });
      assert.ifError(result.error);
      return result;
    }
    const unverified = pack();
    assert.equal(unverified.status, 0, unverified.stdout + unverified.stderr);
    assert.ok(fs.existsSync(path.join(fixture, 'artifacts/unverified', filename)));
    assert.equal(fs.readFileSync(retained, 'utf8'), 'previous archive');
    assert.notEqual(pack('--artifact-dir', 'artifacts').status, 0);
    assert.equal(fs.readFileSync(retained, 'utf8'), 'previous archive');
    assert.equal(fs.readFileSync(sidecar, 'utf8'), 'previous integrity');
    fs.unlinkSync(retained);
    assert.notEqual(pack('--artifact-dir', 'artifacts').status, 0);
    assert.equal(fs.existsSync(retained), false);
    assert.equal(fs.readFileSync(sidecar, 'utf8'), 'previous integrity');
  } finally {
    fs.rmSync(fixture, { recursive: true, force: true });
  }
});
