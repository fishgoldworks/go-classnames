// Report/enforce the optimized CJS implementation coverage, not generated declarations.
import { spawnSync } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { root, runNode } from './lib/run.mjs';
import { findRuntimeTests } from './lib/test-files.mjs';
import { assertCoverageInventory } from './lib/coverage-inventory.mjs';
if (process.env.CLASSNAMES_VERIFY_BUILT !== '1') runNode(['scripts/build.mjs']);
const tests = await findRuntimeTests(path.join(root, 'test'));
if (!tests.length) throw new Error('No runtime tests found.');
const env = { ...process.env };
delete env.NODE_TEST_CONTEXT;
const result = spawnSync(
  process.execPath,
  [
    '--test',
    '--test-reporter=tap',
    '--experimental-test-coverage',
    '--test-coverage-include=package/dist/*.cjs',
    '--test-coverage-lines=100',
    '--test-coverage-branches=100',
    '--test-coverage-functions=100',
    ...tests
  ],
  { cwd: root, env, stdio: ['inherit', 'pipe', 'inherit'], encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
);
if (result.error) throw result.error;
process.stdout.write(result.stdout);
process.exitCode = result.status ?? 1;
if (result.status === 0) {
  const modules = (await readdir(path.join(root, 'package/dist'), { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith('.cjs'))
    .map((entry) => 'package/dist/' + entry.name)
    .sort();

  assertCoverageInventory(result.stdout, modules);
}
