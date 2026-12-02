import { copyFile, lstat, mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * Publish only an already-verified tarball. Prepare both files before replacing
 * either existing artifact; restore previous files if a promotion step fails.
 */
export async function publishVerifiedArtifact(tarball, integrity, destination) {
  await mkdir(destination, { recursive: true });
  const name = path.basename(tarball);
  if (!name.endsWith('.tgz')) throw new Error('Verified artifact must be a .tgz file');
  const entries = [
    { name, target: path.join(destination, name) },
    { name: `${name}.integrity.txt`, target: path.join(destination, `${name}.integrity.txt`) }
  ];
  for (const entry of entries) {
    try {
      if (!(await lstat(entry.target)).isFile())
        throw new Error('Artifact path is not a regular file: ' + entry.target);
      entry.existing = true;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  const stage = await mkdtemp(path.join(destination, '.publish-'));
  let failed = false;
  let errorToThrow;
  let retainForRecovery = false;
  const backedUp = [];
  const promoted = [];
  try {
    await copyFile(tarball, path.join(stage, 'next-tarball'));
    await writeFile(path.join(stage, 'next-integrity'), integrity + '\n');
    entries[0].prepared = path.join(stage, 'next-tarball');
    entries[1].prepared = path.join(stage, 'next-integrity');
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      if (entry.existing) {
        entry.backup = path.join(stage, `previous-${i}`);
        await rename(entry.target, entry.backup);
        backedUp.push(entry);
      }
    }
    for (const entry of entries) {
      await rename(entry.prepared, entry.target);
      promoted.push(entry);
    }
  } catch (error) {
    failed = true;
    errorToThrow = error;
    try {
      for (const entry of promoted.reverse()) await rm(entry.target, { force: true });
      for (const entry of backedUp.reverse()) await rename(entry.backup, entry.target);
    } catch (rollbackError) {
      retainForRecovery = true;
      errorToThrow = new AggregateError(
        [error, rollbackError],
        'Artifact promotion and rollback failed; previous files may be recovered at ' + stage,
        { cause: rollbackError }
      );
    }
  }
  if (!retainForRecovery) {
    try {
      await rm(stage, { recursive: true, force: true });
    } catch (cleanupError) {
      if (failed) {
        errorToThrow = new AggregateError(
          [errorToThrow, cleanupError],
          'Artifact failure and cleanup failure at ' + stage,
          {
            cause: cleanupError
          }
        );
      } else {
        failed = true;
        errorToThrow = new Error('Artifact published but cleanup failed at ' + stage, { cause: cleanupError });
      }
    }
  }
  if (failed) throw errorToThrow;
}
