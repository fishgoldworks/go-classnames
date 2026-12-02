// Reuse the public fixtures against an isolated built or installed package.
import { cp, copyFile, mkdtemp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { root, require, runNode } from './lib/run.mjs';

const compiler = process.env.CLASSNAMES_TSC
  ? path.resolve(process.env.CLASSNAMES_TSC)
  : require.resolve('typescript/bin/tsc');
const version = runNode([compiler, '--version'], { stdio: 'pipe', encoding: 'utf8' }).stdout.trim();
const match = /^Version (\d+)\.(\d+)/.exec(version);
if (!match) throw new Error('Unrecognised compiler version: ' + version);
const major = Number(match[1]);
const project = path.resolve(process.argv[2] ?? path.join(root, 'test'));
const installed = process.argv[2]
  ? path.dirname(path.dirname(createRequire(path.join(project, 'consumer.cjs')).resolve('go-classnames')))
  : path.join(root, 'package');
const temporary = await mkdtemp(path.join(os.tmpdir(), 'classnames-types-'));
try {
  await mkdir(path.join(temporary, 'node_modules'), { recursive: true });
  await cp(installed, path.join(temporary, 'node_modules/go-classnames'), { recursive: true });
  await mkdir(path.join(temporary, 'test'));
  for (const name of await readdir(project)) {
    if (/\.(?:cts|mts)$/.test(name) || /^tsconfig.*\.json$/.test(name))
      await copyFile(path.join(project, name), path.join(temporary, 'test', name));
  }
  const compile = (args) => runNode([compiler, ...args], { cwd: temporary });
  const configs = ['tsconfig.json', 'tsconfig.indexed.json', 'tsconfig.es2017.json'];
  if (major >= 5) configs.push('tsconfig.bundler.json');
  for (const config of configs)
    for (const exact of ['true', 'false'])
      compile(['-p', 'test/' + config, '--exactOptionalPropertyTypes', exact, '--skipLibCheck', 'false']);
  compile(['-p', 'test/tsconfig.indexed.json', '--module', 'Node16', '--moduleResolution', 'Node16']);
  await writeFile(
    path.join(temporary, 'legacy.json'),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        noEmit: true,
        skipLibCheck: false,
        target: 'ES2020',
        module: 'commonjs',
        moduleResolution: 'node',
        noUncheckedIndexedAccess: true,
        types: []
      },
      include: ['test/*.cts']
    })
  );
  for (const exact of ['true', 'false'])
    compile([
      '-p',
      'legacy.json',
      '--exactOptionalPropertyTypes',
      exact,
      ...(major >= 6 ? ['--ignoreDeprecations', '6.0'] : [])
    ]);
  await copyFile(path.join(root, 'test/compatibility/consumer.cts'), path.join(temporary, 'consumer.cts'));
  await copyFile(path.join(root, 'test/compatibility/consumer.mts'), path.join(temporary, 'consumer.mts'));
  compile([
    'consumer.cts',
    'consumer.mts',
    '--strict',
    '--target',
    'ES2017',
    '--module',
    'NodeNext',
    '--moduleResolution',
    'NodeNext',
    '--outDir',
    'compiled'
  ]);
  runNode(['compiled/consumer.cjs'], { cwd: temporary });
  runNode(['compiled/consumer.mjs'], { cwd: temporary });
  console.log(version + ': installed declaration contracts and emitted CommonJS/ESM passed.');
} finally {
  await rm(temporary, { recursive: true, force: true });
}
