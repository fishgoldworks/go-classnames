// Complete non-browser gate; inner pack disables hooks so prepack cannot recurse.
import path from 'node:path';
import { publishVerifiedArtifact } from './publish-verified-artifact.mjs';
import os from 'node:os';
import { mkdtemp, rm } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import assert from 'node:assert/strict';
import { archiveFilename, assertOutsideBuild, candidateIntegrity } from './lib/candidate.mjs';
import { root, require, runNode, npmCli } from './lib/run.mjs';
const { values } = parseArgs({
  args: process.argv.slice(2),
  options: { all: { type: 'boolean' }, tarball: { type: 'string' }, 'artifact-dir': { type: 'string' } }
});
const all = values.all;
assert.ok(
  values.tarball === undefined || values['artifact-dir'] === undefined,
  'Use --tarball to recheck an existing archive or --artifact-dir to export a newly verified archive.'
);
const supplied = values.tarball === undefined ? null : path.resolve(values.tarball);
let integrity;
if (supplied) {
  integrity = await candidateIntegrity(supplied);
  await assertOutsideBuild(supplied, path.join(root, 'package'));
}
if (all && !process.env.CLASSNAMES_BROWSER)
  process.env.CLASSNAMES_BROWSER = require('playwright').chromium.executablePath();
const artifactDir = path.resolve(values['artifact-dir'] ?? path.join(root, 'artifacts'));
// A candidate must not enter the release directory until every gate has passed.
const stage = supplied ? null : await mkdtemp(path.join(os.tmpdir(), 'classnames-verify-'));
let failed = false;
let failure;
try {
  let tarball = supplied;
  if (supplied) {
    runNode(['scripts/build.mjs']);
  } else {
    runNode(['scripts/pack-package.mjs', '--artifact-dir', stage]);
    tarball = path.join(stage, archiveFilename(require('./package.json')));
    integrity = await candidateIntegrity(tarball);
  }
  process.env.CLASSNAMES_VERIFY_BUILT = '1';
  for (const command of ['lint', 'format:check', 'test:docs']) runNode([npmCli(), 'run', command]);
  // Coverage includes every runtime and tooling node:test file.
  runNode([npmCli(), 'run', 'coverage']);
  for (const command of ['test:types', 'test:artifacts', 'test:mutations']) runNode([npmCli(), 'run', command]);
  // The installed-package check compares every shipped file with the checked build.
  async function assertUnchanged() {
    assert.equal(await candidateIntegrity(tarball), integrity, 'Candidate changed during verification');
  }
  await assertUnchanged();
  runNode(['scripts/test-package.mjs', '--tarball', tarball, ...(all ? ['--browser'] : [])]);
  await assertUnchanged();
  if (all) {
    runNode(['scripts/test-browser-distribution.cjs', '--tarball', tarball]);
    await assertUnchanged();
  }
  if (!supplied) await publishVerifiedArtifact(tarball, integrity, artifactDir);
  console.log('Verified artifact: ' + (supplied || path.join(artifactDir, path.basename(tarball))));
  console.log('Integrity: ' + integrity);
} catch (error) {
  failed = true;
  failure = error;
}
try {
  if (stage) await rm(stage, { recursive: true, force: true });
} catch (cleanupError) {
  if (failed)
    throw new AggregateError(
      [failure, cleanupError],
      'Verification and temporary-artifact cleanup both failed at ' + stage,
      {
        cause: cleanupError
      }
    );
  throw cleanupError;
}
if (failed) throw failure;
