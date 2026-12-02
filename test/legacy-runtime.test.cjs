'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const cn = require('go-classnames');

test('resolver and merge support hosts without Object.hasOwn', () => {
  const descriptor = Object.getOwnPropertyDescriptor(Object, 'hasOwn');
  Object.defineProperty(Object, 'hasOwn', { value: undefined, configurable: true });
  try {
    const value = Object.create(null);
    value.active = true;
    value.hasOwnProperty = true;
    assert.equal(cn(value), 'active hasOwnProperty');
    const map = Object.create(null);
    map.__proto__ = ' one ';
    map.hasOwnProperty = 'two';
    const result = cn.merge(map, { hasOwnProperty: ' three ' });
    assert.equal(Object.getPrototypeOf(result), Object.prototype);
    assert.equal(result.__proto__, 'one');
    assert.equal(result.hasOwnProperty, 'two three');
  } finally {
    Object.defineProperty(Object, 'hasOwn', descriptor);
  }
});
