import { readFile, mkdir, copyFile, cp, writeFile } from 'node:fs/promises';
import path from 'node:path';
export const consumerFiles = ['README.md', 'docs/API.md', 'LICENSE.md', 'CHANGELOG.md'];
export const temporaryDirectoryNames = new Set(['temp', '.tmp']);
export function consumerManifest(metadata) {
  const result = {};
  for (const field of [
    'name',
    'version',
    'description',
    'license',
    'author',
    'keywords',
    'homepage',
    'repository',
    'bugs',
    'dependencies'
  ])
    if (metadata[field] !== undefined) result[field] = metadata[field];
  const entry = [
    {
      types: {
        import: './dist/index.d.mts',
        require: './dist/index.d.cts',
        default: './dist/index.d.cts'
      },
      import: './dist/index.mjs',
      require: './dist/index.cjs',
      default: './dist/index.cjs'
    },
    './dist/index.cjs'
  ];
  // Consumer bundlers may omit unused modules; importing the library requires no setup.
  result.sideEffects = ['./dist/go-classnames.js', './dist/go-classnames.min.js'];
  Object.assign(result, {
    engines: { node: '>=8.0.0' },
    main: './dist/index.cjs',
    module: './dist/index.mjs',
    types: './dist/index.d.cts',
    exports: { '.': entry },
    files: ['dist/', 'src/*.cjs', 'src/*.mjs', ...consumerFiles]
  });
  result.unpkg = result.jsdelivr = './dist/go-classnames.min.js';
  for (const file of ['go-classnames.js', 'go-classnames.js.map', 'go-classnames.min.js', 'go-classnames.min.js.map'])
    result.exports['./dist/' + file] = './dist/' + file;
  // Order only manifest fields; nested conditions and fallback arrays retain their precedence.
  for (const field of ['dependencies', 'optionalDependencies', 'peerDependencies']) {
    if (result[field])
      result[field] = Object.fromEntries(Object.entries(result[field]).sort(([a], [b]) => a.localeCompare(b)));
  }
  const fields = [
    'name',
    'version',
    'description',
    'license',
    'author',
    'contributors',
    'email',
    'keywords',
    'homepage',
    'repository',
    'bugs',
    'funding',
    'type',
    'engines',
    'main',
    'module',
    'browser',
    'types',
    'typesVersions',
    'exports',
    'imports',
    'bin',
    'unpkg',
    'jsdelivr',
    'files',
    'sideEffects',
    'publishConfig',
    'dependencies',
    'optionalDependencies',
    'peerDependencies',
    'peerDependenciesMeta'
  ];
  return Object.fromEntries(
    fields.filter((field) => result[field] !== undefined).map((field) => [field, result[field]])
  );
}
export async function preparePackage(root, directory) {
  const metadata = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
  await writeFile(path.join(directory, 'package.json'), JSON.stringify(consumerManifest(metadata), null, 2) + '\n');
  for (const file of consumerFiles) {
    await mkdir(path.dirname(path.join(directory, file)), { recursive: true });
    await copyFile(path.join(root, file), path.join(directory, file));
  }
  await cp(path.join(root, 'src'), path.join(directory, 'src'), {
    recursive: true,
    filter: (source) => !temporaryDirectoryNames.has(path.basename(source))
  });
}
