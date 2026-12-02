import { readdir } from 'node:fs/promises';
import path from 'node:path';

/** Share test discovery between the workspace and real installed consumers. */
export async function findRuntimeTests(directory) {
  const result = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const location = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'temp' && entry.name !== '.tmp') result.push(...(await findRuntimeTests(location)));
    } else if (entry.name.endsWith('.test.cjs')) result.push(location);
  }
  return result.sort();
}

/** Public regressions must run without repository-only scripts or dev dependencies. */
export async function findConsumerTests(directory) {
  return (await findRuntimeTests(directory)).filter((file) => {
    const relative = path.relative(directory, file);
    return relative !== 'build.test.cjs' && relative.split(path.sep)[0] !== 'tooling';
  });
}
