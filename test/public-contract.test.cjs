const assert = require('node:assert/strict');
const { test } = require('node:test');

test('the public resolver is safe and shares helper identity across module formats', async () => {
  const classnames = require('@fishgold/go-classnames');
  const resolveClassName = require('@fishgold/go-classnames/resolveClassName');
  const mergeClassNames = require('@fishgold/go-classnames/mergeClassNames');
  const imported = await import('@fishgold/go-classnames');

  assert.equal(imported.default, classnames);
  assert.equal(resolveClassName, classnames);
  assert.equal(mergeClassNames, classnames.merge);
  assert.equal(classnames(Object.assign(Object.create(null), { active: true })), 'active');
  assert.equal(classnames({ hasOwnProperty: false, active: true }), 'active');
  assert.deepEqual(Object.getOwnPropertyDescriptor(classnames, 'merge'), {
    configurable: false,
    enumerable: true,
    value: mergeClassNames,
    writable: false
  });
});
