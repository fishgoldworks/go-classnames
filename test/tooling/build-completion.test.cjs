'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, mkdir, writeFile, readFile, readdir, rm } = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');

async function fixture(run) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'classnames-build-completion-'));
  try {
    for (const folder of ['src', 'types', 'package', 'docs']) await mkdir(path.join(root, folder));
    await writeFile(path.join(root, 'package.json'), JSON.stringify({ name: 'go-classnames', version: '1.0.0' }));
    for (const file of (await import('../../scripts/package-layout.mjs')).consumerFiles)
      await writeFile(path.join(root, file), 'fixture');
    {
      const name = 'index';
      await writeFile(path.join(root, `src/${name}.cjs`), 'module.exports = "ok";\n');
      await writeFile(path.join(root, `src/${name}.mjs`), `import value from './${name}.cjs'; export default value;\n`);
      await writeFile(path.join(root, `types/${name}.d.cts`), 'declare const value: string; export = value;\n');
      await writeFile(path.join(root, `types/${name}.d.mts`), 'declare const value: string; export default value;\n');
    }
    await writeFile(path.join(root, 'src/resolveClassName.cjs'), 'module.exports = () => "ok";\n');
    await writeFile(path.join(root, 'src/mergeClassNames.cjs'), 'module.exports = () => ({});\n');
    await writeFile(path.join(root, 'src/normalizeClassName.cjs'), 'module.exports = value => value;\n');
    await writeFile(path.join(root, 'types/shared.d.cts'), 'export type Value = string;\n');
    await writeFile(path.join(root, 'package/previous.txt'), 'retained package');
    await run(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

async function preserved(root) {
  assert.equal(await readFile(path.join(root, 'package/previous.txt'), 'utf8'), 'retained package');
  assert.equal(
    (await readdir(root)).some((name) => name.startsWith('.build-')),
    false
  );
}

test('build rejects an unresolved import even when its probe exits zero', async () => {
  const { buildPackage } = await import('../../scripts/build.mjs');
  await fixture(async (root) => {
    await writeFile(path.join(root, 'src/index.mjs'), "await new Promise(() => {}); export default 'ok';\n");
    await assert.rejects(buildPackage(root), (error) => {
      assert.match(error.message, /^Staged module loading did not finish all identity checks/);
      return true;
    });
    await preserved(root);
  });
});

test('build rejects an early successful process exit before all identities are checked', async () => {
  const { buildPackage } = await import('../../scripts/build.mjs');
  await fixture(async (root) => {
    await writeFile(path.join(root, 'src/index.mjs'), "process.exit(0); export default 'ok';\n");
    await assert.rejects(buildPackage(root), (error) => {
      assert.match(error.message, /^Staged module loading did not finish all identity checks/);
      return true;
    });
    await preserved(root);
  });
});

test('build bounds module loading that retains an active event-loop handle', async () => {
  const { buildPackage } = await import('../../scripts/build.mjs');
  await fixture(async (root) => {
    // Finite control: an implementation without a timeout eventually exits,
    // so a regression cannot leave an orphaned process alive indefinitely.
    await writeFile(
      path.join(root, 'src/index.mjs'),
      "setTimeout(() => {}, 15000); await new Promise(() => {}); export default 'ok';\n"
    );
    await assert.rejects(buildPackage(root), { code: 'ETIMEDOUT' });
    await preserved(root);
  });
});

test('build promotes fully loaded modules even if they write diagnostic output', async () => {
  const { buildPackage } = await import('../../scripts/build.mjs');
  await fixture(async (root) => {
    await writeFile(path.join(root, 'src/index.cjs'), "console.log('module diagnostic'); module.exports = 'ok';\n");
    await buildPackage(root);
    assert.equal(
      await readFile(path.join(root, 'package/dist/index.cjs'), 'utf8'),
      await readFile(path.join(root, 'src/index.cjs'), 'utf8')
    );
    assert.equal(
      (await readdir(root)).some((name) => name.startsWith('.build-')),
      false
    );
  });
});
