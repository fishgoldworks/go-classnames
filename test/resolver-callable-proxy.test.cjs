'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const resolve = require(process.env.CLASSNAMES_TEST_ENTRY || 'go-classnames');

test('revoked callable leaves stay ignored in positional, nested and bound compositions', () => {
  for (const target of [function ordinary() {}, () => {}, class Constructor {}]) {
    const { proxy, revoke } = Proxy.revocable(target, {});
    revoke();
    assert.equal(resolve(proxy), '');
    assert.equal(resolve('before', proxy, 'after'), 'before after');
    assert.equal(resolve(['before', proxy, ['after']]), 'before after');
    assert.equal(resolve.call(null, 'before', proxy), 'before');
    assert.equal(resolve.apply(null, [proxy, 'after']), 'after');
    assert.equal(resolve.bind(null, proxy)('after'), 'after');
    assert.equal(resolve({ callable: proxy }), 'callable');
  }
});

test('active callable leaves never invoke proxy traps', () => {
  const trap = () => {
    throw Error('callable proxy trap must not run');
  };
  const proxy = new Proxy(function ignored() {}, {
    get: trap,
    ownKeys: trap,
    getPrototypeOf: trap,
    getOwnPropertyDescriptor: trap,
    apply: trap,
    construct: trap
  });
  assert.equal(resolve('before', [proxy], 'after'), 'before after');
});

test('revoked object and array leaves still propagate native errors in every composition shape', () => {
  for (const target of [[], {}]) {
    const { proxy, revoke } = Proxy.revocable(target, {});
    revoke();
    assert.throws(() => resolve(proxy), TypeError);
    assert.throws(() => resolve('before', proxy), TypeError);
    assert.throws(() => resolve([proxy]), TypeError);
  }
});
