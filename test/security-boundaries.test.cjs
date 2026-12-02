'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const classnames = require('go-classnames');

// Ordinary JSON maps are untrusted data, not instructions to change prototypes.
test('untrusted JSON cannot pollute prototypes through the merger', () => {
  const crafted = JSON.parse('{"__proto__":{"polluted":true},"constructor":"ctor","toString":" label "}');
  const additional = JSON.parse('{"__proto__":" base ","constructor":" more "}');
  const result = classnames.merge(crafted, additional);

  assert.equal(Object.getPrototypeOf(result), Object.prototype);
  assert.equal(Object.hasOwn(result, '__proto__'), true);
  assert.equal(result.__proto__, 'base');
  assert.equal(result.constructor, 'ctor more');
  assert.equal(result.toString, 'label');
  assert.equal(Object.prototype.polluted, undefined);
  assert.equal({}.polluted, undefined);
  assert.equal(Object.hasOwn(crafted, '__proto__'), true);
  assert.deepEqual(Object.keys(result), ['constructor', 'toString', '__proto__']);
});

test('an inherited accessor cannot execute; an own accessor retains its documented behavior', () => {
  let inheritedReads = 0;
  let ownReads = 0;
  const proto = Object.defineProperty({}, 'poison', {
    enumerable: true,
    get() {
      inheritedReads++;
      throw Error('inherited accessor');
    }
  });
  const map = Object.create(proto);
  Object.defineProperty(map, 'button', {
    enumerable: true,
    get() {
      ownReads++;
      return ' base ';
    }
  });
  assert.deepEqual(classnames.merge(map, { button: 'active' }), { button: 'base active' });
  assert.equal(classnames({ active: true }), 'active');
  assert.equal(ownReads, 1);
  assert.equal(inheritedReads, 0);
});

test('rejected array maps cannot trigger element accessors; legitimate maps are accepted', () => {
  let reads = 0;
  const input = ['safe'];
  Object.defineProperty(input, '0', {
    get() {
      reads++;
      throw Error('array index getter');
    }
  });
  assert.throws(() => classnames.merge(input), TypeError);
  assert.equal(reads, 0);
  assert.deepEqual(classnames.merge({ button: 'base' }, false, { button: 'active' }), { button: 'base active' });
});

test('array cycles terminate with an exception, while reused acyclic subarrays are supported', () => {
  const cyclic = ['safe'];
  cyclic.push(['nested', cyclic]);
  assert.throws(() => classnames(cyclic), { name: 'TypeError', message: /cyclic/ });
  const shared = ['valid', { active: true }];
  assert.equal(classnames([shared, shared]), 'valid active valid active');
  assert.equal(classnames('after failure'), 'after failure');
});
