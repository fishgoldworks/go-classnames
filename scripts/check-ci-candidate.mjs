import assert from 'node:assert/strict';
import { candidateIntegrity } from './lib/candidate.mjs';

const [tarball] = process.argv.slice(2);
const expected = process.env.CLASSNAMES_CANDIDATE_INTEGRITY;
assert.ok(tarball && expected, 'Supply the transferred tarball and the producer integrity');
assert.equal(await candidateIntegrity(tarball), expected, 'Transferred archive differs from the CI producer');
