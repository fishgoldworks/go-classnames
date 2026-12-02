import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { lstat, readFile, realpath } from 'node:fs/promises';
import path from 'node:path';

export function archiveFilename({ name, version }) {
  return name.replace(/^@/, '').replaceAll('/', '-') + '-' + version + '.tgz';
}

export async function candidateIntegrity(tarball) {
  assert.ok(path.extname(tarball) === '.tgz' && (await lstat(tarball)).isFile(), 'Expected a regular .tgz archive');
  const integrity =
    'sha512-' +
    createHash('sha512')
      .update(await readFile(tarball))
      .digest('base64');
  const sidecar = await readFile(tarball + '.integrity.txt', 'utf8').catch((error) => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (sidecar !== undefined) assert.equal(sidecar.trim(), integrity, 'Candidate integrity does not match its sidecar');
  return integrity;
}

export async function assertOutsideBuild(tarball, packageRoot) {
  function check(file, directory) {
    const relative = path.relative(directory, file);
    assert.ok(
      relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative),
      'Retained tarball must be outside the generated package directory'
    );
  }
  check(tarball, packageRoot);
  const resolvedPackageRoot = await realpath(packageRoot).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (resolvedPackageRoot !== undefined) check(await realpath(tarball), resolvedPackageRoot);
}
