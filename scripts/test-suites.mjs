// Discover every node:test regression file; new .test.cjs files cannot be silently skipped.
import path from 'node:path';
import { root, runNode } from './lib/run.mjs';
import { findRuntimeTests } from './lib/test-files.mjs';

const tests = await findRuntimeTests(path.join(root, 'test'));
if (!tests.length) throw new Error('No node:test files found.');
runNode(['--test', ...tests]);
