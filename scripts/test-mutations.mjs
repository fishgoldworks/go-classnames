// Confirm that public tests detect selected regressions, in disposable package copies.
import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { root, require, runNode } from './lib/run.mjs';
import { findConsumerTests } from './lib/test-files.mjs';
import { stageMutationPackage } from './lib/stage-mutation-package.mjs';
const mutations = require('./scripts/lib/runtime-mutations.cjs');
const args = process.argv.slice(2);
assert.ok(
  args.length === 0 || (args.length === 2 && args[0] === '--output' && !args[1].startsWith('--')),
  'Usage: node scripts/test-mutations.mjs [--output <json>]'
);
if (process.env.CLASSNAMES_VERIFY_BUILT !== '1') runNode(['scripts/build.mjs']);
const temp = await mkdtemp(path.join(os.tmpdir(), 'classnames-mutations-'));
const results = [];
let failed = false;
let failure;
try {
  await stageMutationPackage(path.join(root, 'package'), temp);
  const tests = await findConsumerTests(path.join(root, 'test'));
  assert.ok(tests.length, 'No public tests available for mutation checks.');
  const files = [];
  for (const file of tests) {
    const filename = path.join(temp, 'test', path.relative(path.join(root, 'test'), file));
    await mkdir(path.dirname(filename), { recursive: true });
    await cp(file, filename);
    files.push(filename);
  }
  const env = { ...process.env };
  delete env.CLASSNAMES_TEST_ENTRY;
  delete env.CLASSNAMES_CONSUMER_ROOT;
  delete env.NODE_TEST_CONTEXT;
  const run = () =>
    spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...files], {
      cwd: temp,
      env,
      encoding: 'utf8',
      timeout: 30000,
      maxBuffer: 16 * 1024 * 1024
    });
  const baseline = run();
  if (baseline.error) throw baseline.error;
  assert.equal(baseline.status, 0, `Unmodified public tests must pass first:\n${baseline.stdout}\n${baseline.stderr}`);
  for (const mutation of mutations) {
    const file = path.join(temp, 'dist', mutation.file);
    const original = await readFile(file, 'utf8');
    assert.equal(
      original.split(mutation.before).length - 1,
      1,
      `Mutation ${mutation.name} is stale or ambiguous; update its exact target.`
    );
    let mutationFailed = false;
    let mutationFailure;
    try {
      await writeFile(file, original.replace(mutation.before, mutation.after));
      const syntax = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
      if (syntax.error) throw syntax.error;
      assert.equal(syntax.status, 0, `Invalid mutation syntax: ${mutation.name}`);
      const runResult = run();
      if (runResult.error) throw runResult.error;
      assert.equal(runResult.signal, null, `Mutation process terminated: ${mutation.name}`);
      const failedTests = runResult.stdout.split(/\r?\n/).filter((line) => /^not ok \d+ - /.test(line));
      const detected = runResult.status === 1 && failedTests.length > 0;
      results.push({ name: mutation.name, file: mutation.file, detected, failedTests });
      console.log(`${detected ? 'DETECTED' : 'SURVIVED'}: ${mutation.name}`);
    } catch (error) {
      mutationFailed = true;
      mutationFailure = error;
    }
    try {
      await writeFile(file, original);
    } catch (restoreError) {
      if (mutationFailed)
        throw new AggregateError(
          [mutationFailure, restoreError],
          'Mutation validation and restoration both failed at ' + file,
          { cause: restoreError }
        );
      throw restoreError;
    }
    if (mutationFailed) throw mutationFailure;
  }
  assert.ok(
    results.every((result) => result.detected),
    'Some selected regressions survived the public tests.'
  );
  console.log(`Detected all ${results.length} selected runtime mutations. This is not an exhaustive mutation score.`);
} catch (error) {
  failed = true;
  failure = error;
}
try {
  if (args.length)
    await writeFile(path.resolve(args[1]), JSON.stringify({ node: process.version, results }, null, 2) + '\n');
} catch (reportError) {
  failure = failed
    ? new AggregateError([failure, reportError], 'Mutation validation and report writing both failed', {
        cause: reportError
      })
    : reportError;
  failed = true;
}
try {
  await rm(temp, { recursive: true, force: true });
} catch (cleanupError) {
  if (failed)
    throw new AggregateError([failure, cleanupError], 'Mutation validation and cleanup both failed at ' + temp, {
      cause: cleanupError
    });
  throw cleanupError;
}
if (failed) throw failure;
