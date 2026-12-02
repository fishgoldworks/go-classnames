'use strict';
// Assert installed-package identities in isolated processes for each import order.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { execFileSync } = require('node:child_process');
const { createRequire } = require('node:module');
const path = require('node:path');
const consumer = process.env.CLASSNAMES_CONSUMER_ROOT || path.resolve(__dirname, '..');
const requireConsumer = createRequire(path.join(consumer, 'package.json'));
const name = 'go-classnames';
for (const first of ['CommonJS', 'ESM']) {
  test(`package identities and descriptors: ${first} loaded first`, () => {
    const code = `
      const assert = require('node:assert/strict');
      (async () => {
        const root = '${name}';
        const loaded = '${first}' === 'ESM' ? (await import(root)).default : require(root);
        assert.deepEqual(Object.keys(loaded), ['merge', 'dedupe']);
        assert.equal(typeof loaded.merge, 'function');
        Object.freeze(loaded);
        const c = require(root), m = c.merge;
        const e = await import(root);
        assert.equal(c, loaded); assert.equal(c, e.default);
        assert.deepEqual(m({button:' btn '}, {button:'active'}), {button:'btn active'});
        assert.equal(m, e.default.merge);
        assert.equal(c.dedupe('base', {active:true}, 'base'), 'base active');
        assert.deepEqual(Object.keys(e), ['default']);
        assert.deepEqual(Object.getOwnPropertyDescriptor(c, 'merge'), {value:m,enumerable:true,writable:false,configurable:false});
        assert.equal(c('one\\ttwo'), 'one two');
        assert.equal(c.merge(JSON.parse('{"__proto__":"one"}')).__proto__, 'one');
      })().catch(e => { console.error(e); process.exitCode = 1; });
    `;
    assert.doesNotThrow(() => execFileSync(process.execPath, ['-e', code], { cwd: consumer, encoding: 'utf8' }));
  });
}
test('unexported implementation paths stay encapsulated', () => {
  for (const subpath of ['/src/index.cjs', '/dist/index.cjs', '/normalizeClassName', '/package.json']) {
    assert.throws(() => requireConsumer(name + subpath), { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' });
  }
});
test('default merge cannot be reassigned or deleted in strict mode', () => {
  const c = requireConsumer(name);
  assert.throws(() => {
    c.merge = () => ({});
  }, TypeError);
  assert.throws(() => {
    delete c.merge;
  }, TypeError);
});
