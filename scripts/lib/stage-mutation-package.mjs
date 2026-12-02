import { cp } from 'node:fs/promises';

/** Preserve every public package file, including compatibility shims, during mutation testing. */
export async function stageMutationPackage(packageDirectory, destination) {
  await cp(packageDirectory, destination, { recursive: true });
}
