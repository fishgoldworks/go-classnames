import { constants } from 'node:fs';
import { copyFile, lstat, mkdir, mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { archiveFilename } from './lib/candidate.mjs';
import { root, require, runNode, npmCli } from './lib/run.mjs';
const args = process.argv.slice(2);
if (args.length && (args.length !== 2 || args[0] !== '--artifact-dir' || !args[1] || args[1].startsWith('--')))
  throw Error('Usage: pack:package [--artifact-dir PATH]');
const destination = path.resolve(args[1] || path.join(root, 'artifacts/unverified'));
const name = archiveFilename(require('./package.json'));
const archive = path.join(destination, name);

async function refuseExisting(file) {
  try {
    await lstat(file);
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw error;
  }
  throw new Error('Packing would overwrite or detach a retained file: ' + file + '. Choose an empty destination.');
}

const sidecar = archive + '.integrity.txt';
await refuseExisting(archive);
await refuseExisting(sidecar);
runNode(['scripts/build.mjs']);
await mkdir(destination, { recursive: true });
const stage = await mkdtemp(path.join(destination, '.pack-'));
try {
  runNode([npmCli(), 'pack', '--ignore-scripts', '--pack-destination', stage], { cwd: path.join(root, 'package') });
  await refuseExisting(sidecar);
  await copyFile(path.join(stage, name), archive, constants.COPYFILE_EXCL);
} catch (error) {
  try {
    await rm(stage, { recursive: true, force: true });
  } catch (cleanupError) {
    throw new AggregateError([error, cleanupError], 'Packing and staging cleanup failed at ' + stage, {
      cause: cleanupError
    });
  }
  throw error;
}
await rm(stage, { recursive: true, force: true });
console.log('Unverified archive: ' + archive);
