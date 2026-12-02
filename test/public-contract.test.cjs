const assert = require('node:assert/strict');
const { test } = require('node:test');

test('the public resolver is safe and shares helper identity across module formats', async () => {
  const classnames = require('go-classnames');
  const merge = classnames.merge;
  const imported = await import('go-classnames');

  assert.equal(imported.default, classnames);
  assert.equal(imported.default.merge, merge);
  assert.equal(merge, classnames.merge);
  assert.equal(classnames(Object.assign(Object.create(null), { active: true })), 'active');
  assert.equal(classnames({ hasOwnProperty: false, active: true }), 'active');
  assert.deepEqual(Object.getOwnPropertyDescriptor(classnames, 'merge'), {
    configurable: false,
    enumerable: true,
    value: merge,
    writable: false
  });
});

test('dedupe keeps the first occurrence of each exact class token', () => {
  const classnames = require('go-classnames');
  const { dedupe } = classnames;

  assert.equal(dedupe(' base\twide ', ['wide', [{ 'base active': true }]], 2, '2 Base'), 'base wide active 2 Base');
  assert.equal(dedupe('active', { active: false }), 'active');
  assert.equal(dedupe('a\u00a0b a b a\u00a0b'), 'a\u00a0b a b');
  assert.equal(dedupe(false, [], '\n '), '');
  const cycle = [];
  cycle.push(cycle);
  assert.throws(() => dedupe(cycle), TypeError);

  assert.equal(classnames('right labeled', 'right floated'), 'right labeled right floated');
  assert.deepEqual(classnames.merge({ root: 'one two' }, { root: 'one' }), { root: 'one two one' });
});
