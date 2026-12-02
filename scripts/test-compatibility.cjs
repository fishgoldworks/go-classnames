'use strict';
// Modern orchestration; consumers run using the explicitly selected Node binary.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');

function run(executable, args, directory) {
  try {
    return execFileSync(executable, args, {
      cwd: directory,
      encoding: 'utf8',
      timeout: 60000,
      stdio: ['ignore', 'pipe', 'pipe']
    });
  } catch (error) {
    if (error.stdout) process.stderr.write(error.stdout);
    if (error.stderr) process.stderr.write(error.stderr);
    throw error;
  }
}

function runInstalled(consumer, executable = process.execPath, esm = true) {
  const fixtures = path.join(consumer, 'compatibility');
  fs.mkdirSync(fixtures, { recursive: true });
  for (const name of fs.readdirSync(path.join(root, 'test/compatibility'))) {
    fs.copyFileSync(path.join(root, 'test/compatibility', name), path.join(fixtures, name));
  }
  const version = run(executable, ['--version'], consumer).trim();
  const checkConsumer = (file, label) => {
    const output = run(executable, [path.join(fixtures, file)], consumer);
    assert.ok(
      output.split(/\r?\n/).includes(version + ': ' + label + ' consumer contracts passed'),
      file + ' exited without its completion marker; async checks may not have finished'
    );
    process.stdout.write(output);
  };
  checkConsumer('commonjs.js', 'CommonJS callable and merge');
  if (esm) checkConsumer('esm.mjs', 'native ESM callable and merge');

  // Use the same explicit compiler selection as test-types.mjs for offline diagnostics.
  const compiler = process.env.CLASSNAMES_TSC
    ? path.resolve(process.env.CLASSNAMES_TSC)
    : path.join(root, 'node_modules/typescript/bin/tsc');
  const output = path.join(fixtures, 'compiled');
  run(
    process.execPath,
    [
      compiler,
      '--module',
      'NodeNext',
      '--moduleResolution',
      'NodeNext',
      '--target',
      'ES2017',
      '--lib',
      'ES2020',
      '--strict',
      '--outDir',
      output,
      path.join(fixtures, 'consumer.cts'),
      ...(esm ? [path.join(fixtures, 'consumer.mts')] : [])
    ],
    consumer
  );
  checkConsumer('compiled/consumer.cjs', 'compiled TypeScript CommonJS');
  if (esm) checkConsumer('compiled/consumer.mjs', 'compiled TypeScript ESM');
  return { version, commonjs: true, esm, compiledTypeScript: true };
}

function parseArguments(args) {
  const options = { executable: process.execPath, esm: args.length === 0 };
  for (let i = 0; i < args.length; i++) {
    const argument = args[i];
    if (argument === '--esm') options.esm = true;
    else if (argument === '--node' || argument === '--tarball') {
      const value = args[++i];
      assert.ok(value && !value.startsWith('--'), argument + ' requires a value');
      options[argument === '--node' ? 'executable' : 'tarball'] = path.resolve(value);
    } else throw new Error('Usage: npm run test:runtime -- [--node PATH] [--esm] [--tarball PATH]');
  }
  if (options.tarball) assert.ok(fs.statSync(options.tarball).isFile(), 'Supplied tarball must be a file');
  return options;
}

async function main(args = process.argv.slice(2)) {
  const options = parseArguments(args);
  const { npmCli } = await import('./lib/run.mjs');
  const npmPath = npmCli();
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'classnames-runtime-'));
  const npm = (args, cwd) => run(process.execPath, [npmPath, ...args], cwd);
  let failed = false;
  let failure;
  try {
    let tarball = options.tarball;
    if (!tarball) {
      const [packed] = JSON.parse(
        npm(['pack', '--ignore-scripts', '--json', '--pack-destination', temporary], path.join(root, 'package'))
      );
      tarball = path.join(temporary, packed.filename);
    }
    const sha256 = crypto.createHash('sha256').update(fs.readFileSync(tarball)).digest('hex');
    const consumer = path.join(temporary, 'consumer');
    fs.mkdirSync(consumer);
    fs.writeFileSync(path.join(consumer, 'package.json'), JSON.stringify({ name: 'runtime-consumer', private: true }));
    npm(
      ['install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund', '--package-lock=false', tarball],
      consumer
    );
    console.log(JSON.stringify({ tarball, sha256, ...runInstalled(consumer, options.executable, options.esm) }));
  } catch (error) {
    failed = true;
    failure = error;
  }
  try {
    assert.equal(path.dirname(temporary), path.resolve(os.tmpdir()));
    fs.rmSync(temporary, { recursive: true, force: true });
  } catch (cleanupError) {
    if (failed)
      throw new AggregateError([failure, cleanupError], 'Runtime validation and cleanup both failed at ' + temporary, {
        cause: cleanupError
      });
    throw cleanupError;
  }
  if (failed) throw failure;
}

module.exports = { runInstalled, parseArguments, main };
if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
