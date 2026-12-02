'use strict';
const { test, mock } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const child = require('node:child_process');
const script = path.resolve(__dirname, '../../scripts/test-compatibility.cjs');
const labels = {
  'commonjs.js': 'CommonJS callable and merge',
  'esm.mjs': 'native ESM callable and merge',
  'consumer.cjs': 'compiled TypeScript CommonJS',
  'consumer.mjs': 'compiled TypeScript ESM'
};
for (const silent of Object.keys(labels))
  test('compatibility runner rejects silent exit from ' + silent, () => {
    const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'classnames-marker-'));
    const method = mock.method(child, 'execFileSync', (executable, args) => {
      if (args[0] === '--version') return 'mock-runtime\n';
      if (args[0].endsWith('/tsc') || args[0].endsWith('\\tsc')) return '';
      const file = path.basename(args[0]);
      return file === silent ? '' : 'mock-runtime: ' + labels[file] + ' consumer contracts passed\n';
    });
    delete require.cache[script];
    try {
      assert.throws(() => require(script).runInstalled(temporary), /completion marker/);
    } finally {
      method.mock.restore();
      delete require.cache[script];
      fs.rmSync(temporary, { recursive: true, force: true });
    }
  });
test('supplied missing tarballs fail before install or pack', () => {
  const missing = path.join(os.tmpdir(), 'classnames-absent-' + process.pid + '.tgz');
  const runner = require(script);
  assert.throws(() => runner.parseArguments(['--tarball', missing]), { code: 'ENOENT' });
  assert.throws(() => runner.parseArguments(['--tarball']), /requires a value/);
  const result = child.spawnSync(
    process.execPath,
    [path.resolve(__dirname, '../../scripts/test-package.mjs'), '--tarball', missing],
    { encoding: 'utf8' }
  );
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /ENOENT/);
});

test('installed TypeScript consumers honor the same explicit compiler override as type tests', () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'classnames-compiler-selection-'));
  const previous = process.env.CLASSNAMES_TSC;
  const selectedCompiler = path.join(temporary, 'selected-tsc.js');
  const compilerCalls = [];
  process.env.CLASSNAMES_TSC = selectedCompiler;
  const method = mock.method(child, 'execFileSync', (executable, args) => {
    if (args[0] === '--version') return 'v22.16.0\n';
    if (args[0] === selectedCompiler) {
      compilerCalls.push({ executable, args });
      return '';
    }
    const file = path.basename(args[0]);
    return 'v22.16.0: ' + labels[file] + ' consumer contracts passed\n';
  });
  delete require.cache[script];
  try {
    require(script).runInstalled(temporary);
    assert.equal(compilerCalls.length, 1, 'The selected compiler must compile both installed consumer fixtures');
    assert.equal(compilerCalls[0].executable, process.execPath);
  } finally {
    method.mock.restore();
    delete require.cache[script];
    if (previous === undefined) delete process.env.CLASSNAMES_TSC;
    else process.env.CLASSNAMES_TSC = previous;
    fs.rmSync(temporary, { recursive: true, force: true });
  }
});
