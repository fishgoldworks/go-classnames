'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { benchmark, summarizeSamples } = require('../../scripts/lib/benchmark-suite.cjs');
const { cases } = require('../../benchmarks/cases.cjs');
const cn = require('go-classnames');

test('benchmark dispersion is calculated without modifying the raw samples', () => {
  const samples = Object.freeze([30, 10, 20, 100, 25]);
  assert.deepEqual(summarizeSamples(samples, 100000), {
    medianNs: 25,
    minNs: 10,
    maxNs: 100,
    medianAbsoluteDeviationNs: 5,
    relativeMedianAbsoluteDeviation: 0.2,
    minBatchMs: 1,
    medianBatchMs: 2.5
  });
});
test('benchmark summary validates data and handles measurements below timer resolution', () => {
  assert.throws(() => summarizeSamples([], 1), /samples/);
  assert.throws(() => summarizeSamples([NaN], 1), /samples/);
  assert.throws(() => summarizeSamples([-1], 1), /samples/);
  assert.throws(() => summarizeSamples([1], 0), /iterations/);
  assert.equal(summarizeSamples([0, 0, 0], 10).relativeMedianAbsoluteDeviation, null);
});
test('normalization benchmark pools straddle the actual scanner crossover', () => {
  for (const length of [129, 130, 131, 255, 256, 257]) {
    for (const kind of ['trim-only', 'separator-heavy']) {
      const scenario = cases().find((item) => item.name === `Resolve ${length}-unit ${kind}`);
      assert.ok(scenario);
      assert.equal(scenario.inputs.length, 32);
      for (const [input] of scenario.inputs) assert.equal(input.length, length);
    }
  }
});
test('benchmark result retains both sample vectors and dispersion for each implementation', () => {
  const report = benchmark(cn, cn, { filter: 'Resolve empty', rounds: 3, scale: 0.0002 });
  for (const row of report.results)
    for (const name of ['current', 'baseline']) {
      assert.equal(row.samplesNs[name].length, 3);
      assert.deepEqual(row.statistics[name], summarizeSamples(row.samplesNs[name], row.iterations));
      assert.equal(row.medianNs[name], row.statistics[name].medianNs);
    }
});

test('benchmark rejects incompatible resolver outputs before timing', () => {
  function incorrect() {
    return 'wrong';
  }
  incorrect.merge = cn.merge;
  assert.throws(
    () => benchmark(cn, incorrect, { filter: 'Resolve single token', rounds: 3, scale: 0.0001 }),
    /resolver output mismatch/
  );
});

test('benchmark rejects incompatible map results including inherited-name entries', () => {
  function incorrect() {
    return cn();
  }
  incorrect.merge = () => ({ toString: 'wrong' });
  assert.throws(
    () => benchmark(cn, incorrect, { filter: 'Merge prototype-named keys', rounds: 3, scale: 0.0001 }),
    /map (shape|value) mismatch/
  );
});
