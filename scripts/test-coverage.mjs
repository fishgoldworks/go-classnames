// Report/enforce the optimized CJS implementation coverage, not generated declarations.
import path from 'node:path';
import { root, runNode } from './lib/run.mjs';
import { findRuntimeTests } from './lib/test-files.mjs';
if (process.env.CLASSNAMES_VERIFY_BUILT !== '1') runNode(['scripts/build.mjs']);
const tests = await findRuntimeTests(path.join(root, 'test'));
if (!tests.length) throw new Error('No runtime tests found.');
runNode([
  '--test',
  '--experimental-test-coverage',
  '--test-coverage-include=package/dist/*.cjs',
  '--test-coverage-lines=100',
  '--test-coverage-branches=100',
  '--test-coverage-functions=100',
  ...tests
]);
