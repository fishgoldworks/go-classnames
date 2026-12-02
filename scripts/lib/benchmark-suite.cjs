'use strict';
// Timing, output comparison and statistics share the canonical workload owner.
const { cases } = require('../../benchmarks/cases.cjs');

function assertSame(actual, expected, label) {
  if (typeof actual === 'string') {
    if (actual !== expected) throw new Error(`${label}: resolver output mismatch`);
  } else {
    const keys = Object.keys(actual),
      other = Object.keys(expected);
    if (Object.getPrototypeOf(actual) !== Object.getPrototypeOf(expected) || keys.length !== other.length)
      throw new Error(`${label}: map shape mismatch`);
    for (let i = 0; i < keys.length; i++)
      if (keys[i] !== other[i] || actual[keys[i]] !== expected[keys[i]])
        throw new Error(`${label}: map value mismatch`);
  }
}

let sink = 0;
function measure(fn, scenario, mode, count, now) {
  const { inputs, merge } = scenario;
  let checksum = 0;
  const start = now();
  for (let i = 0; i < count; i++) {
    const value = fn(...inputs[i % inputs.length]);
    if (merge) {
      // Read every own result key in both modes, not just the first merged slot.
      for (const key in value) {
        if (!Object.hasOwn(value, key)) continue;
        const text = value[key];
        checksum = (checksum + text.length) | 0;
        if (mode === 'consume')
          for (let j = 0; j < text.length; j++) checksum = (Math.imul(checksum, 31) + text.charCodeAt(j)) | 0;
      }
    } else {
      checksum = (checksum + value.length) | 0;
      if (mode === 'consume')
        for (let j = 0; j < value.length; j++) checksum = (Math.imul(checksum, 31) + value.charCodeAt(j)) | 0;
    }
  }
  const elapsed = now() - start;
  sink ^= checksum;
  return (elapsed * 1e6) / count;
}

// Dispersion describes this run, not a confidence interval or a speed guarantee.
function summarizeSamples(samples, iterations) {
  if (!samples.length || samples.some((value) => !Number.isFinite(value) || value < 0)) {
    throw new Error('Timing samples must be nonempty, finite and nonnegative.');
  }
  if (!Number.isInteger(iterations) || iterations <= 0) throw new Error('iterations must be a positive integer.');
  const sorted = [...samples].sort((a, b) => a - b);
  const median = (values) =>
    values.length % 2
      ? values[Math.floor(values.length / 2)]
      : (values[values.length / 2 - 1] + values[values.length / 2]) / 2;
  const medianNs = median(sorted);
  const medianAbsoluteDeviationNs = median(samples.map((value) => Math.abs(value - medianNs)).sort((a, b) => a - b));
  return {
    medianNs,
    minNs: sorted[0],
    maxNs: sorted.at(-1),
    medianAbsoluteDeviationNs,
    relativeMedianAbsoluteDeviation: medianNs === 0 ? null : medianAbsoluteDeviationNs / medianNs,
    minBatchMs: (sorted[0] * iterations) / 1e6,
    medianBatchMs: (medianNs * iterations) / 1e6
  };
}

function benchmark(current, baseline, options = {}) {
  const rounds = options.rounds ?? 7;
  const scale = options.scale ?? 1;
  const modes = options.mode && options.mode !== 'both' ? [options.mode] : ['produce', 'consume'];
  if (!Number.isInteger(rounds) || rounds < 3 || rounds > 51 || rounds % 2 === 0)
    throw new Error('rounds must be an odd integer from 3 through 51.');
  if (!Number.isFinite(scale) || scale <= 0 || scale > 100)
    throw new Error('scale must be greater than zero and at most 100.');
  if (modes.some((mode) => !['produce', 'consume'].includes(mode)))
    throw new Error('mode must be produce, consume or both.');
  const results = [];
  const scenarios = cases().filter(
    (scenario) => !options.filter || scenario.name.toLowerCase().includes(options.filter.toLowerCase())
  );
  if (scenarios.length === 0) throw new Error('No benchmark scenarios matched the filter.');
  const now = () => performance.now();
  for (const mode of modes)
    for (const scenario of scenarios) {
      const implementations = { current: scenario.merge ? current.merge : current };
      if (baseline) implementations.baseline = scenario.merge ? baseline.merge : baseline;
      if (baseline)
        for (const inputs of scenario.inputs)
          assertSame(implementations.current(...inputs), implementations.baseline(...inputs), scenario.name);
      const names = Object.keys(implementations);
      const samplesNs = Object.fromEntries(names.map((name) => [name, []]));
      const iterations = Math.max(10, Math.round(scenario.iterations * scale));
      options.beforeScenario?.();
      for (const fn of Object.values(implementations)) measure(fn, scenario, mode, Math.min(10000, iterations), now);
      for (let round = 0; round < rounds; round++) {
        for (let offset = 0; offset < names.length; offset++) {
          const name = names[(offset + round) % names.length];
          samplesNs[name].push(measure(implementations[name], scenario, mode, iterations, now));
        }
      }
      const statistics = Object.fromEntries(names.map((name) => [name, summarizeSamples(samplesNs[name], iterations)]));
      const medianNs = Object.fromEntries(names.map((name) => [name, statistics[name].medianNs]));
      const result = {
        scenario: scenario.name,
        mode,
        inputPoolSize: scenario.inputs.length,
        iterations,
        medianNs,
        speedup: baseline && medianNs.current > 0 ? medianNs.baseline / medianNs.current : null,
        samplesNs,
        statistics
      };
      results.push(result);
      options.onResult?.(result);
    }
  return { rounds, scale, sink, results };
}

module.exports = { benchmark, cases, summarizeSamples };
