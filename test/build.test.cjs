'use strict';
// Build safety checks use disposable projects, not the working distribution.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { mkdtemp, mkdir, writeFile, readFile, readdir, rm } = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');

async function fixture(fn) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'classnames-build-'));
  try {
    for (const dir of ['src', 'types', 'package/dist', 'docs']) await mkdir(path.join(root, dir), { recursive: true });
    await writeFile(
      path.join(root, 'package.json'),
      JSON.stringify({ name: 'go-classnames', version: '1.0.0', engines: { node: '>=8.0.0' } })
    );
    for (const file of (await import('../scripts/package-layout.mjs')).consumerFiles)
      await writeFile(path.join(root, file), 'fixture');
    {
      const name = 'index';
      await writeFile(path.join(root, `src/${name}.cjs`), 'module.exports = "ok";\n');
      await writeFile(path.join(root, `src/${name}.mjs`), 'export default "ok";\n');
      await writeFile(path.join(root, `types/${name}.d.cts`), 'declare const value: string; export = value;\n');
      await writeFile(path.join(root, `types/${name}.d.mts`), 'declare const value: string; export default value;\n');
    }
    await writeFile(path.join(root, 'src/resolveClassName.cjs'), 'module.exports = () => "ok";\n');
    await writeFile(path.join(root, 'src/mergeClassNames.cjs'), 'module.exports = () => ({});\n');
    await writeFile(path.join(root, 'src/normalizeClassName.cjs'), 'module.exports = value => value;\n');
    await writeFile(path.join(root, 'types/shared.d.cts'), 'export type Value = string;\n');
    await writeFile(path.join(root, 'package/dist/stale.txt'), 'previous build');
    return await fn(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test('build copies all runtime modules and shared declarations, removing stale output', async () => {
  const { buildPackage } = await import('../scripts/build.mjs');
  await fixture(async (root) => {
    await buildPackage(root);
    const names = await readdir(path.join(root, 'package/dist'));
    assert.equal(names.length, 12);
    assert.equal(names.includes('stale.txt'), false);
    assert.ok(names.includes('mergeClassNames.cjs'));
    for (const name of names.filter((name) => !name.startsWith('go-classnames.'))) {
      const source = name.includes('.d.') ? 'types' : 'src';
      assert.equal(
        await readFile(path.join(root, 'package/dist', name), 'utf8'),
        await readFile(path.join(root, source, name), 'utf8')
      );
    }
  });
});

test('invalid source leaves the previous distribution intact', async () => {
  const { buildPackage } = await import('../scripts/build.mjs');
  await fixture(async (root) => {
    await writeFile(path.join(root, 'src/index.cjs'), 'function broken( {');
    await assert.rejects(buildPackage(root), /syntax|check|failed/i);
    assert.equal(await readFile(path.join(root, 'package/dist/stale.txt'), 'utf8'), 'previous build');
    assert.deepEqual(
      (await readdir(root)).sort(),
      [
        ...(await import('../scripts/package-layout.mjs')).consumerFiles.filter((file) => !file.includes('/')),
        'docs',
        'package',
        'package.json',
        'src',
        'types'
      ].sort()
    );
  });
});

test('missing declarations fail without replacing the existing distribution', async () => {
  const { buildPackage } = await import('../scripts/build.mjs');
  await fixture(async (root) => {
    await rm(path.join(root, 'types/shared.d.cts'));
    await assert.rejects(buildPackage(root), /shared|ENOENT/);
    assert.equal(await readFile(path.join(root, 'package/dist/stale.txt'), 'utf8'), 'previous build');
  });
});

test('missing internal normalization module preserves the previous distribution', async () => {
  const { buildPackage } = await import('../scripts/build.mjs');
  await fixture(async (root) => {
    await rm(path.join(root, 'src/normalizeClassName.cjs'));
    await assert.rejects(buildPackage(root), /normalizeClassName|ENOENT/);
    assert.equal(await readFile(path.join(root, 'package/dist/stale.txt'), 'utf8'), 'previous build');
  });
});

test('benchmark CLI executes both consumption modes and emits complete samples', async () => {
  const { spawnSync } = require('node:child_process');
  const temp = await mkdtemp(path.join(os.tmpdir(), 'classnames-benchmark-'));
  try {
    const root = path.resolve(__dirname, '..');
    const output = path.join(temp, 'results.json');
    const result = spawnSync(
      process.execPath,
      [
        'scripts/benchmark.mjs',
        '--filter',
        'Resolve empty',
        '--baseline',
        'package/dist/index.cjs',
        '--rounds',
        '3',
        '--scale',
        '0.0002',
        '--output',
        output
      ],
      { cwd: root, encoding: 'utf8', timeout: 10000 }
    );
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(await readFile(output, 'utf8'));
    assert.deepEqual(
      report.results.map((row) => row.mode),
      ['produce', 'consume']
    );
    for (const row of report.results) {
      assert.equal(row.samplesNs.current.length, 3);
      assert.equal(row.samplesNs.baseline.length, 3);
      assert.ok(row.samplesNs.current.every(Number.isFinite));
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('benchmark rejects invalid configuration and non-equivalent output', () => {
  const { benchmark } = require('../scripts/lib/benchmark-suite.cjs');
  const cn = require('go-classnames');
  assert.throws(() => benchmark(cn, cn, { rounds: 2 }), /rounds/);
  assert.throws(() => benchmark(cn, cn, { scale: 0 }), /scale/);
  assert.throws(() => benchmark(cn, cn, { mode: 'invalid' }), /mode/);
  assert.throws(() => benchmark(cn, cn, { filter: 'unknown scenario' }), /No benchmark/);
  assert.throws(() => benchmark(cn, () => 'incorrect', { filter: 'Resolve empty' }), /mismatch/);
});

for (const extension of ['cjs', 'mjs']) {
  test(`unresolvable ${extension} dependency preserves the previous package`, async () => {
    const { buildPackage } = await import('../scripts/build.mjs');
    await fixture(async (root) => {
      await writeFile(
        path.join(root, `src/index.${extension}`),
        extension === 'cjs'
          ? "module.exports = require('./missing.cjs');\n"
          : "import './missing.cjs'; export default 'ok';\n"
      );
      await assert.rejects(buildPackage(root), /missing|MODULE_NOT_FOUND/);
      assert.equal(await readFile(path.join(root, 'package/dist/stale.txt'), 'utf8'), 'previous build');
      assert.equal(
        (await readdir(root)).some((name) => name.startsWith('.build-')),
        false
      );
    });
  });
}

for (const mode of ['replace', 'rollback']) {
  test(`${mode} failure restores or retains the previous distribution`, async () => {
    const { spawnSync } = require('node:child_process');
    const { pathToFileURL } = require('node:url');
    await fixture(async (root) => {
      const code = `
        const fs = require('node:fs/promises');
        const rename = fs.rename;
        let failed = false;
        fs.rename = async (from, to) => {
          if (to === ${JSON.stringify(path.join(root, 'package'))} && (!failed || ${JSON.stringify(mode)} === 'rollback')) {
            failed = true; throw new Error('Injected replacement failure');
          }
          return rename(from, to);
        };
        require('node:module').syncBuiltinESMExports();
        import(${JSON.stringify(pathToFileURL(path.resolve(__dirname, '../scripts/build.mjs')).href)})
          .then(({buildPackage}) => buildPackage(${JSON.stringify(root)}))
          .catch(error => { console.error(error); process.exitCode = 1; });
      `;
      const result = spawnSync(process.execPath, ['-e', code], { encoding: 'utf8' });
      assert.equal(result.status, 1);
      if (mode === 'replace') {
        assert.equal(await readFile(path.join(root, 'package/dist/stale.txt'), 'utf8'), 'previous build');
        assert.equal(
          (await readdir(root)).some((name) => name.startsWith('.build-')),
          false
        );
      } else {
        const stage = (await readdir(root)).find((name) => name.startsWith('.build-'));
        const backup = path.join(root, stage, 'previous-dist');
        assert.equal(await readFile(path.join(backup, 'dist/stale.txt'), 'utf8'), 'previous build');
        assert.ok(result.stderr.includes(backup), result.stderr);
      }
    });
  });
}

async function primitiveBuildProbe(filename, root, literal, cleanupFails) {
  const assert = require('node:assert/strict'),
    fs = require('node:fs/promises');
  const value = literal === 'undefined' ? undefined : JSON.parse(literal),
    cleanupError = new Error('cleanup denied');
  const remove = fs.rm;
  fs.copyFile = async () => {
    throw value;
  };
  fs.rm = async (...args) => {
    if (cleanupFails) throw cleanupError;
    return remove(...args);
  };
  require('node:module').syncBuiltinESMExports();
  const { buildPackage } = await import(filename);
  let failed = false,
    thrown;
  try {
    await buildPackage(root);
  } catch (error) {
    failed = true;
    thrown = error;
  }
  assert.equal(failed, true, 'A falsy thrown value must not report success');
  if (cleanupFails) {
    assert.ok(thrown instanceof AggregateError);
    assert.equal(thrown.errors[0], value);
    assert.equal(thrown.errors[1], cleanupError);
    assert.equal(thrown.cause, cleanupError);
  } else assert.equal(thrown, value);
}
for (const literal of ['undefined', 'null', 'false', '0', '""'])
  for (const cleanupFails of [false, true]) {
    test('primitive generation failure ' + literal + ', cleanup=' + cleanupFails + ' remains a failure', async () =>
      fixture(async (root) => {
        const { spawnSync } = require('node:child_process'),
          { pathToFileURL } = require('node:url');
        const code =
          '(' +
          primitiveBuildProbe.toString() +
          ')(' +
          [pathToFileURL(path.resolve(__dirname, '../scripts/build.mjs')).href, root, literal, cleanupFails]
            .map(JSON.stringify)
            .join(',') +
          ').catch(error=>{console.error(error);process.exitCode=1;});';
        const result = spawnSync(process.execPath, ['-e', code], { encoding: 'utf8' });
        assert.equal(result.status, 0, result.stderr);
        assert.equal(await readFile(path.join(root, 'package/dist/stale.txt'), 'utf8'), 'previous build');
      })
    );
  }
