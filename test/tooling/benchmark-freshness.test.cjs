'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { spawnSync } = require('node:child_process');

const projectRoot = path.resolve(__dirname, '../..');

function withBenchmarkFixture(run) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'classnames-a11-benchmark-'));
  try {
    fs.mkdirSync(path.join(temp, 'scripts/lib'), { recursive: true });
    fs.mkdirSync(path.join(temp, 'package'), { recursive: true });
    fs.copyFileSync(path.join(projectRoot, 'scripts/benchmark.mjs'), path.join(temp, 'scripts/benchmark.mjs'));
    fs.copyFileSync(
      path.join(projectRoot, 'scripts/package-layout.mjs'),
      path.join(temp, 'scripts/package-layout.mjs')
    );
    for (const name of ['run.mjs', 'benchmark-suite.cjs'])
      fs.copyFileSync(path.join(projectRoot, 'scripts/lib', name), path.join(temp, 'scripts/lib', name));
    fs.cpSync(path.join(projectRoot, 'benchmarks'), path.join(temp, 'benchmarks'), { recursive: true });
    fs.copyFileSync(path.join(projectRoot, 'package.json'), path.join(temp, 'package.json'));
    fs.cpSync(path.join(projectRoot, 'src'), path.join(temp, 'src'), { recursive: true });
    fs.cpSync(path.join(projectRoot, 'package/dist'), path.join(temp, 'package/dist'), { recursive: true });
    const execute = (extra = []) =>
      spawnSync(
        process.execPath,
        [
          'scripts/benchmark.mjs',
          '--filter',
          'Resolve empty',
          '--mode',
          'produce',
          '--rounds',
          '3',
          '--scale',
          '0.00001',
          ...extra
        ],
        { cwd: temp, encoding: 'utf8', timeout: 12000 }
      );
    run({ temp, execute });
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

test('benchmark refuses stale source even when installed distribution still runs', () => {
  withBenchmarkFixture(({ temp, execute }) => {
    const fresh = execute();
    assert.equal(fresh.status, 0, fresh.stderr);
    fs.appendFileSync(path.join(temp, 'src/index.cjs'), '\n// Changed after last build.\n');
    const stale = execute();
    assert.notEqual(stale.status, 0, 'stale source must not produce performance results');
    assert.match(stale.stderr, /stale|rebuild|out.of.date/i);
  });
});

test('benchmark rejects a missing compiled runtime module before producing timings', () => {
  withBenchmarkFixture(({ temp, execute }) => {
    fs.rmSync(path.join(temp, 'package/dist/normalizeClassName.cjs'));
    const missing = execute();
    assert.notEqual(missing.status, 0);
    assert.match(missing.stderr, /missing|stale|rebuild|out.of.date/i);
    assert.doesNotMatch(missing.stdout, /ns\/call/);
  });
});

test('benchmark JSON fingerprints current distribution and exact baseline entrypoint', () => {
  withBenchmarkFixture(({ temp, execute }) => {
    const baseline = path.join(temp, 'src/index.cjs');
    const output = path.join(temp, 'measurements.json');
    const run = execute(['--baseline', baseline, '--output', output]);
    assert.equal(run.status, 0, run.stderr);
    const report = JSON.parse(fs.readFileSync(output, 'utf8'));
    assert.match(report.currentRuntimeSha256, /^[0-9a-f]{64}$/);
    const expected = createHash('sha256').update(fs.readFileSync(baseline)).digest('hex');
    assert.equal(report.baselineEntrypointSha256, expected);
    assert.equal(report.baselinePath, baseline);
  });
});

test('benchmark reports whether outputs were actually compared to a baseline', () => {
  withBenchmarkFixture(({ temp, execute }) => {
    const noBaselineOutput = path.join(temp, 'standalone.json');
    const standaloneRun = execute(['--output', noBaselineOutput]);
    assert.equal(standaloneRun.status, 0, standaloneRun.stderr);
    const standalone = JSON.parse(fs.readFileSync(noBaselineOutput, 'utf8'));
    assert.equal(standalone.outputComparison, 'not performed: no baseline');

    const baselineOutput = path.join(temp, 'comparison.json');
    const comparedRun = execute(['--baseline', path.join(temp, 'src/index.cjs'), '--output', baselineOutput]);
    assert.equal(comparedRun.status, 0, comparedRun.stderr);
    const compared = JSON.parse(fs.readFileSync(baselineOutput, 'utf8'));
    assert.equal(compared.outputComparison, 'performed for all prebuilt inputs');
  });
});

test('benchmark rejects extra generated runtime modules before producing timings', () => {
  withBenchmarkFixture(({ temp, execute }) => {
    const fresh = execute();
    assert.equal(fresh.status, 0, fresh.stderr);
    fs.writeFileSync(path.join(temp, 'package/dist/merge.cjs'), 'module.exports = () => {};\n');
    const stale = execute();
    assert.notEqual(stale.status, 0);
    assert.match(stale.stderr, /Generated runtime module inventory differs from authored modules/);
    assert.doesNotMatch(stale.stdout, /ns\/call/);
  });
});
