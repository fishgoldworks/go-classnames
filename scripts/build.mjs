import { copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { preparePackage } from './package-layout.mjs';
import docs from './docs.cjs';
import browser from './build-browser.cjs';
import { linkDevelopmentPackage } from './lib/link-package.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const internalModules = ['mergeClassNames.cjs', 'normalizeClassName.cjs', 'resolveClassName.cjs'];

/**
 * The authored modules already target ES2017. Copy them without bundling
 * or native tooling so CJS/ESM identities, line numbers and license notices stay intact.
 * Standalone browser bundles are generated and smoke-tested in the same staged output.
 */
export async function buildPackage(projectRoot = root) {
  const dist = path.join(projectRoot, 'package');
  const stage = await mkdtemp(path.join(projectRoot, '.build-'));
  const packageOutput = path.join(stage, 'output');
  const output = path.join(packageOutput, 'dist');
  const backup = path.join(stage, 'previous-dist');
  let keepRecoveryFiles = false;
  let failed = false;
  let failure;
  try {
    await mkdir(output, { recursive: true });
    for (const [extension, declaration] of [
      ['cjs', 'd.cts'],
      ['mjs', 'd.mts']
    ]) {
      const target = path.join(output, 'index.' + extension);
      await copyFile(path.join(projectRoot, 'src', 'index.' + extension), target);
      const checked = spawnSync(process.execPath, ['--check', target], { encoding: 'utf8' });
      if (checked.error) throw checked.error;
      if (checked.status !== 0) throw new Error(`Syntax check failed for index.${extension}:\n${checked.stderr}`);
      await copyFile(
        path.join(projectRoot, 'types', 'index.' + declaration),
        path.join(output, 'index.' + declaration)
      );
    }
    for (const filename of internalModules) {
      const target = path.join(output, filename);
      await copyFile(path.join(projectRoot, 'src', filename), target);
      const checked = spawnSync(process.execPath, ['--check', target], { encoding: 'utf8' });
      if (checked.error) throw checked.error;
      if (checked.status !== 0) throw new Error(`Syntax check failed for ${filename}:\n${checked.stderr}`);
    }
    await copyFile(path.join(projectRoot, 'types/shared.d.cts'), path.join(output, 'shared.d.cts'));

    for (const [file, content] of browser.generateBrowserBundles(projectRoot))
      await writeFile(path.join(packageOutput, file), content);
    await preparePackage(projectRoot, packageOutput);
    // Resolve real dependencies and preserve CJS/ESM identities before promotion.
    const completionMarker = 'classnames: all staged module identities checked';
    const loaded = spawnSync(
      process.execPath,
      [
        '-e',
        `
      const path = require('node:path');
      const assert = require('node:assert/strict');
      const { pathToFileURL } = require('node:url');
      (async () => {
        const common = require(path.join(process.argv[1], 'dist/index.cjs'));
        const module = await import(pathToFileURL(path.join(process.argv[1], 'dist/index.mjs')).href);
        assert.equal(module.default, common, 'Root has different CJS/ESM identities');
        console.log(${JSON.stringify(completionMarker)});
      })().catch(error => { console.error(error); process.exitCode = 1; });
    `,
        packageOutput
      ],
      { encoding: 'utf8', cwd: packageOutput, timeout: 10000 }
    );
    if (loaded.error) throw loaded.error;
    if (loaded.status !== 0) throw new Error('Staged module loading failed:\n' + loaded.stderr);
    if (!loaded.stdout.split(/\r?\n/).includes(completionMarker))
      throw new Error('Staged module loading did not finish all identity checks (missing completion marker).');
    // Finish preparation before touching package; restore it if replacement fails.
    let hadPreviousDist = false;
    try {
      await rename(dist, backup);
      hadPreviousDist = true;
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error;
    }
    try {
      await rename(packageOutput, dist);
    } catch (error) {
      if (hadPreviousDist) {
        try {
          await rename(backup, dist);
        } catch (rollbackError) {
          keepRecoveryFiles = true;
          throw new AggregateError([error, rollbackError], `Build failed; previous dist is preserved at ${backup}`, {
            cause: rollbackError
          });
        }
      }
      throw error;
    }
  } catch (error) {
    failed = true;
    failure = error;
  }
  if (!keepRecoveryFiles) {
    try {
      await rm(stage, { force: true, recursive: true });
    } catch (error) {
      if (failed)
        throw new AggregateError([failure, error], 'Build failed; cleanup also failed at ' + stage, {
          cause: error
        });
      throw new Error('Build cleanup failed at ' + stage, { cause: error });
    }
  }
  if (failed) throw failure;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const metadata = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
  await linkDevelopmentPackage(root, metadata.name);
  docs.generate();
  await buildPackage();
  console.log('Built runtime modules, declarations, function entries and readable/minified UMD bundles.');
}
