'use strict';

// Consumer regression: remove optional host APIs before loading any library entry.
// The subprocesses prevent one capability probe from contaminating other tests.
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const entry = require.resolve('go-classnames');
const moduleUrl = pathToFileURL(entry.replace(/\.cjs$/, '.mjs')).href;

function runDisabled(assignment, format) {
  const program = `
    'use strict';
    const assert = require('node:assert/strict');
    ${assignment}
    const verify = (cn) => {
      assert.strictEqual(cn(' one\\ttwo ', { active: true }), 'one two active');
      assert.strictEqual(cn(['one', 'two']), 'one two');
      assert.strictEqual(cn.merge({ button: ' one ' }, false, { button: '\\ttwo\\n' }).button, 'one two');
      const special = cn.merge(JSON.parse('{"__proto__":" base "}'));
      assert.strictEqual(Object.prototype.hasOwnProperty.call(special, '__proto__'), true);
      assert.strictEqual(special['__proto__'], 'base');
      if (typeof Set === 'function') {
        assert.strictEqual(cn(['one', [{ active: true }, ['two']]]), 'one active two');
        assert.strictEqual(cn.dedupe(' base\\twide ', ['wide', [{ active: true }, 'base']], 'wide'), 'base wide active');
        const cycle = []; cycle.push(cycle);
        assert.throws(() => cn(cycle), TypeError);
      }
      process.stdout.write('CAPABILITY_PASS');
    };
    ${
      format === 'cjs'
        ? `verify(require(${JSON.stringify(entry)}));`
        : `import(${JSON.stringify(moduleUrl)})
        .then(({ default: cn }) => verify(cn))
        .catch((error) => { console.error(error); process.exitCode = 1; });`
    }
  `;
  const result = spawnSync(process.execPath, ['-e', program], {
    encoding: 'utf8',
    timeout: 10000,
    maxBuffer: 1024 * 1024
  });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `${format} with ${assignment}:\n${result.stderr}\n${result.stdout}`);
  assert.equal(result.stdout, 'CAPABILITY_PASS');
}

const absentOptionalApis = {
  'Object.hasOwn': 'Object.hasOwn = undefined;',
  'Object.fromEntries': 'Object.fromEntries = undefined;',
  'Object.entries': 'Object.entries = undefined;',
  'Array.prototype.flat': 'Array.prototype.flat = undefined;',
  'Array.from': 'Array.from = undefined;',
  'String.prototype.replaceAll': 'String.prototype.replaceAll = undefined;',
  globalThis: 'global.globalThis = undefined;',
  Symbol: 'global.Symbol = undefined;',
  BigInt: 'global.BigInt = undefined;',
  Proxy: 'global.Proxy = undefined;',
  Reflect: 'global.Reflect = undefined;',
  Map: 'global.Map = undefined;',
  WeakMap: 'global.WeakMap = undefined;',
  WeakSet: 'global.WeakSet = undefined;',
  TextEncoder: 'global.TextEncoder = undefined;',
  structuredClone: 'global.structuredClone = undefined;',
  Intl: 'global.Intl = undefined;'
};

for (const [capability, assignment] of Object.entries(absentOptionalApis)) {
  test(`fresh CommonJS/ESM imports work without optional ${capability}`, () => {
    runDisabled(assignment, 'cjs');
    runDisabled(assignment, 'esm');
  });
}

test('fresh imports preserve unrelated operations without optional modern APIs together', () => {
  const combined = Object.values(absentOptionalApis).join('\n');
  runDisabled(combined, 'cjs');
  runDisabled(combined, 'esm');
});

test('Set is acquired lazily: missing Set does not break imports or flat operations', () => {
  // Set is part of the Node >=8/ES2017 baseline for recursive cycle detection and deduplication.
  runDisabled('global.Set = undefined;', 'cjs');
  runDisabled('global.Set = undefined;', 'esm');
});
