// Build before package-name imports, then run every runtime and tooling test.
import { runNode } from './lib/run.mjs';
runNode(['scripts/build.mjs']);
runNode(['scripts/test-suites.mjs']);
