// Prebuilt, varied inputs; compare output production and full character consumption separately.
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { root, require } from './lib/run.mjs';

const flags = new Map();
for (let i = 2; i < process.argv.length; i += 2) {
  const flag = process.argv[i],
    value = process.argv[i + 1];
  if (!['--baseline', '--output', '--rounds', '--scale', '--mode', '--filter'].includes(flag))
    throw new Error(`Unknown option: ${flag}`);
  if (value === undefined || value.startsWith('--')) throw new Error(`${flag} requires a value.`);
  if (flags.has(flag)) throw new Error(`Duplicate option: ${flag}`);
  flags.set(flag, value);
}
const { benchmark } = require(path.join(root, 'scripts/lib/benchmark-suite.cjs'));

// Benchmarks measure the generated package; reject stale copies before timing.
// Development-only I/O happens outside the measured workload.
async function verifyBenchmarkDistribution() {
  const source = path.join(root, 'src');
  const output = path.join(root, 'package/dist');
  const runtimeFile = /\.(?:cjs|mjs)$/;
  let authored;
  let generated;
  try {
    authored = (await readdir(source)).filter((name) => runtimeFile.test(name)).sort();
    generated = (await readdir(output)).filter((name) => runtimeFile.test(name)).sort();
    if (authored.join('\n') !== generated.join('\n'))
      throw new Error('Generated runtime module inventory differs from authored modules.');
    const digest = createHash('sha256');
    for (const filename of authored) {
      const [left, right] = await Promise.all([
        readFile(path.join(source, filename)),
        readFile(path.join(output, filename))
      ]);
      if (!left.equals(right)) throw new Error(`Stale benchmark distribution: ${filename}.`);
      digest.update(filename).update('\0').update(right).update('\0');
    }
    return digest.digest('hex');
  } catch (error) {
    throw new Error(
      `Cannot benchmark out-of-date or missing runtime artifacts: ${error.message} Run the build first.`,
      { cause: error }
    );
  }
}
const currentRuntimeSha256 = await verifyBenchmarkDistribution();
const current = require(path.join(root, 'package/dist/index.cjs'));
const baselinePath = flags.has('--baseline') ? path.resolve(flags.get('--baseline')) : null;
const baseline = baselinePath ? require(baselinePath) : null;
// This identifies the baseline entrypoint, not its entire dependency graph.
const baselineEntrypointSha256 = baselinePath
  ? createHash('sha256')
      .update(await readFile(require.resolve(baselinePath)))
      .digest('hex')
  : null;
const output = benchmark(current, baseline, {
  rounds: flags.has('--rounds') ? Number(flags.get('--rounds')) : 7,
  scale: flags.has('--scale') ? Number(flags.get('--scale')) : 1,
  mode: flags.get('--mode') ?? 'both',
  filter: flags.get('--filter'),
  beforeScenario: globalThis.gc ? () => globalThis.gc() : undefined,
  onResult({ scenario, mode, medianNs, speedup, statistics }) {
    console.log(
      `[${mode}] ${scenario}: current ${medianNs.current.toFixed(1)} ns/call${baseline ? `; baseline ${medianNs.baseline.toFixed(1)}; ${speedup === null ? 'below timer resolution' : speedup.toFixed(2) + 'x baseline/current'}` : ''}; current MAD ${statistics.current.medianAbsoluteDeviationNs.toFixed(1)} ns; median batch ${statistics.current.medianBatchMs.toFixed(2)} ms`
    );
  }
});
const report = {
  node: process.version,
  v8: process.versions.v8,
  platform: process.platform,
  arch: process.arch,
  cpu: os.cpus()[0]?.model,
  currentVersion: require(path.join(root, 'package.json')).version,
  baselinePath,
  currentRuntimeSha256,
  baselineEntrypointSha256,
  outputComparison: baseline ? 'performed for all prebuilt inputs' : 'not performed: no baseline',
  explicitGcBetweenScenarios: Boolean(globalThis.gc),
  ...output,
  methodology:
    'Prebuilt changing input pools where indicated. Baseline output equality is checked before timing only when a baseline is supplied. Warm-up followed by alternating implementation order when comparing. Produce reads all result lengths; consume additionally reads every character. Timings include loop, call and consumption overhead, not input construction. All samples, median absolute deviations and batch durations are retained. Dispersion is descriptive, not a confidence interval. No global cache or timing pass/fail gate.',
  caveat:
    'Local microbenchmarks are not application-level speedups, allocation measurements or guarantees for other engines.'
};
if (flags.has('--output')) await writeFile(path.resolve(flags.get('--output')), JSON.stringify(report, null, 2) + '\n');
