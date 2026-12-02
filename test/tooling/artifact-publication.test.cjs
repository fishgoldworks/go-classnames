'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { mkdtemp, mkdir, readFile, readdir, rm, writeFile } = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const helper = path.resolve(__dirname, '../../scripts/publish-verified-artifact.mjs');

async function fixture(run) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'classnames-artifact-'));
  const source = path.join(root, 'candidate.tgz');
  const destination = path.join(root, 'artifacts');
  const name = path.basename(source);
  const output = path.join(destination, name);
  const sidecar = `${output}.integrity.txt`;
  try {
    await mkdir(destination);
    await writeFile(source, 'new package');
    await writeFile(output, 'previous package');
    await writeFile(sidecar, 'previous integrity\n');
    await run({ root, source, destination, output, sidecar });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

function publish() {
  return import(pathToFileURL(helper).href);
}

test('publish replaces the two verified files without leftover staging', async () => {
  const { publishVerifiedArtifact } = await publish();
  await fixture(async ({ source, destination, output, sidecar }) => {
    await publishVerifiedArtifact(source, 'sha512-new', destination);
    assert.equal(await readFile(output, 'utf8'), 'new package');
    assert.equal(await readFile(sidecar, 'utf8'), 'sha512-new\n');
    assert.deepEqual((await readdir(destination)).sort(), ['candidate.tgz', 'candidate.tgz.integrity.txt']);
  });
});

test('failed preparation preserves both existing publication files', async () => {
  const { publishVerifiedArtifact } = await publish();
  await fixture(async ({ source, destination, output, sidecar }) => {
    await rm(source);
    await assert.rejects(publishVerifiedArtifact(source, 'sha512-new', destination), /ENOENT/);
    assert.equal(await readFile(output, 'utf8'), 'previous package');
    assert.equal(await readFile(sidecar, 'utf8'), 'previous integrity\n');
    assert.deepEqual((await readdir(destination)).sort(), ['candidate.tgz', 'candidate.tgz.integrity.txt']);
  });
});

test('failed second promotion restores both original files', async () => {
  await fixture(async ({ source, destination, output, sidecar }) => {
    const script = `
      (async () => {
        const fs = require('node:fs/promises');
        const rename = fs.rename;
        let injected = false;
        fs.rename = async (from,to) => {
          if (!injected && to === ${JSON.stringify(sidecar)} && from.includes('next-integrity')) {
            injected = true; throw Error('Injected second promotion failure');
          }
          return rename(from,to);
        };
        require('node:module').syncBuiltinESMExports();
        const { publishVerifiedArtifact } = await import(${JSON.stringify(pathToFileURL(helper).href)});
        try { await publishVerifiedArtifact(${JSON.stringify(source)}, 'sha512-new', ${JSON.stringify(destination)}); }
        catch(e) { require('node:assert/strict').match(String(e), /Injected second promotion failure/); return; }
        throw Error('Expected second-promotion failure');
      })().catch(e=>{console.error(e);process.exitCode=1});`;
    execFileSync(process.execPath, ['-e', script], { encoding: 'utf8' });
    assert.equal(await readFile(output, 'utf8'), 'previous package');
    assert.equal(await readFile(sidecar, 'utf8'), 'previous integrity\n');
    assert.deepEqual((await readdir(destination)).sort(), ['candidate.tgz', 'candidate.tgz.integrity.txt']);
  });
});

test('existing non-file artifact path is not replaced or destroyed', async () => {
  const { publishVerifiedArtifact } = await publish();
  await fixture(async ({ source, destination, output, sidecar }) => {
    await rm(sidecar);
    await mkdir(sidecar);
    await assert.rejects(publishVerifiedArtifact(source, 'sha512-new', destination), /not a regular file/i);
    assert.equal(await readFile(output, 'utf8'), 'previous package');
    assert.deepEqual(await readdir(sidecar), []);
  });
});

test('rollback failure retains prior files in a reported recovery directory', async () => {
  await fixture(async ({ source, destination, sidecar }) => {
    const script = `
      (async () => {
        const fs = require('node:fs/promises');
        const rename = fs.rename;
        fs.rename = async (from,to) => {
          if (to === ${JSON.stringify(sidecar)} && (from.includes('next-integrity') || from.includes('previous-1')))
            throw Error('Injected restore/promotion failure');
          return rename(from,to);
        };
        require('node:module').syncBuiltinESMExports();
        const { publishVerifiedArtifact } = await import(${JSON.stringify(pathToFileURL(helper).href)});
        try { await publishVerifiedArtifact(${JSON.stringify(source)}, 'sha512-new', ${JSON.stringify(destination)}); }
        catch(e) {
          const assert = require('node:assert/strict');
          assert.ok(e instanceof AggregateError);
          assert.equal(e.errors.length, 2);
          assert.match(e.message, /may be recovered at (.+)$/);
          const recovered = e.message.match(/may be recovered at (.+)$/)[1];
          assert.equal(await fs.readFile(recovered + '/previous-1', 'utf8'), 'previous integrity\\n');
          return;
        }
        throw Error('Expected rollback failure');
      })().catch(e=>{console.error(e);process.exitCode=1});`;
    // The backup path appears in the failure, allowing operators to recover bytes.
    execFileSync(process.execPath, ['-e', script], { encoding: 'utf8' });
    const staging = (await readdir(destination)).filter((f) => f.startsWith('.publish-'));
    assert.equal(staging.length, 1);
    assert.equal(await readFile(path.join(destination, staging[0], 'previous-1'), 'utf8'), 'previous integrity\n');
  });
});
