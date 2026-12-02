import { lstat, mkdir, readlink, symlink } from 'node:fs/promises';
import path from 'node:path';

// Exercise the generated consumer's actual export map during development.
// Never replace an existing install or a link owned by another checkout.
export async function linkDevelopmentPackage(projectRoot, packageName) {
  if (!/^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/.test(packageName))
    throw new Error('Invalid development package name: ' + packageName);
  const target = path.resolve(projectRoot, 'package');
  const link = path.resolve(projectRoot, 'node_modules', ...packageName.split('/'));
  let existing;
  try {
    existing = await lstat(link);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (existing) {
    if (existing.isSymbolicLink()) {
      const destination = path.resolve(path.dirname(link), await readlink(link));
      if (path.relative(destination, target) === '') return;
    }
    throw new Error('Development package link would replace an existing path: ' + link);
  }
  await mkdir(path.dirname(link), { recursive: true });
  await symlink(target, link, process.platform === 'win32' ? 'junction' : 'dir');
}
