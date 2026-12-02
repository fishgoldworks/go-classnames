'use strict';
const assert = require('assert');
module.exports = function (cn) {
  assert.strictEqual(cn(' one\ttwo ', ['three', [{ active: true }, 0, false, null]]), 'one two three active');
  assert.strictEqual(cn('\u00a0one\u00a0'), '\u00a0one\u00a0');
  assert.strictEqual(
    cn(0, 1, NaN, Symbol('ignored'), function () {
      throw Error('called');
    }),
    '1'
  );
  const nullObject = Object.create(null);
  nullObject.active = true;
  nullObject.hasOwnProperty = true;
  assert.strictEqual(cn(nullObject), 'active hasOwnProperty');
  const prototype = {};
  Object.defineProperty(prototype, 'inherited', {
    enumerable: true,
    get() {
      throw Error('inherited getter');
    }
  });
  const dictionary = Object.create(prototype);
  dictionary.own = true;
  assert.strictEqual(cn(dictionary), 'own');
  const calls = [];
  const proxy = new Proxy(
    { active: true },
    {
      getOwnPropertyDescriptor(target, key) {
        calls.push('own:' + key);
        return Object.getOwnPropertyDescriptor(target, key);
      },
      get(target, key) {
        calls.push('get:' + key);
        return target[key];
      }
    }
  );
  assert.strictEqual(cn(proxy), 'active');
  assert.ok(calls.indexOf('own:active') < calls.indexOf('get:active'));
  const cyclic = [];
  cyclic.push(cyclic);
  assert.throws(() => cn(cyclic), TypeError);
  const shared = ['one'];
  assert.strictEqual(cn([shared, shared]), 'one one');
  assert.strictEqual(cn.dedupe('one two', [shared], { two: true, one: false }), 'one two');
  let deep = 'last';
  for (let i = 0; i < 20000; i++) deep = [deep];
  assert.strictEqual(cn(deep), 'last');
  const map = Object.create(prototype);
  map.hasOwnProperty = ' one ';
  map.__proto__ = ' a ';
  const merged = cn.merge(map, { hasOwnProperty: 'two', __proto__: null }, false, null, undefined);
  assert.strictEqual(Object.getPrototypeOf(merged), Object.prototype);
  assert.strictEqual(merged.hasOwnProperty, 'one two');
  assert.strictEqual(
    cn.merge(JSON.parse('{"__proto__":" one "}'), JSON.parse('{"__proto__":" two "}')).__proto__,
    'one two'
  );
  assert.deepStrictEqual(cn.merge({ a: ' one ' }, { a: false }, { a: ' two ' }), { a: 'one two' });
  assert.throws(() => cn.merge([]), TypeError);
  assert.throws(() => cn.merge('invalid'), TypeError);
  for (const length of [127, 128, 129, 256, 1024]) {
    const token = 'x'.repeat(length);
    assert.strictEqual(cn(' \t' + token + '\n '), token);
    assert.strictEqual(cn.merge({ a: ' ' + token + '\t' + token + ' ' }).a, token + ' ' + token);
  }
  const descriptor = Object.getOwnPropertyDescriptor(cn, 'merge');
  assert.deepStrictEqual(descriptor, { value: cn.merge, enumerable: true, writable: false, configurable: false });
  assert.throws(() => {
    cn.merge = function () {};
  }, TypeError);
  assert.throws(() => {
    delete cn.merge;
  }, TypeError);
};
