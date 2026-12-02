'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');
const resolve = require('go-classnames');

test('resolver visits proxy-array indices in order without using its iterator or enumeration', () => {
  const seen = [];
  const input = new Proxy(['one', ['two'], { three: true }], {
    get(target, key, receiver) {
      if (key === Symbol.iterator) throw new Error('array iterator must not be read');
      if (key === '0' || key === '1' || key === '2') seen.push(key);
      return Reflect.get(target, key, receiver);
    },
    ownKeys() {
      throw new Error('array keys must not be enumerated');
    }
  });
  assert.equal(resolve(input), 'one two three');
  assert.deepEqual(seen, ['0', '1', '2']);
});

test('resolver checks ownership before reading a property and retains getter receiver identity', () => {
  let inheritedReads = 0;
  let ownReads = 0;
  const prototype = Object.defineProperty({}, 'inherited', {
    enumerable: true,
    get() {
      inheritedReads++;
      throw new Error('inherited getter should not run');
    }
  });
  const conditions = Object.create(prototype);
  Object.defineProperty(conditions, 'active', {
    enumerable: true,
    get() {
      assert.equal(this, conditions);
      ownReads++;
      return true;
    }
  });
  assert.equal(resolve([conditions]), 'active');
  assert.equal(inheritedReads, 0);
  assert.equal(ownReads, 1);
});

test('resolver observes child and ancestor array growth only when reached', () => {
  const child = ['seed', 'original-child-tail'];
  const parent = ['root-head', child, 'root-tail'];
  Object.defineProperty(child, 0, {
    get() {
      child.push('late-child');
      parent.push('late-root');
      return 'first-child';
    },
    enumerable: true,
    configurable: true
  });
  assert.equal(
    resolve(parent, 'after'),
    'root-head first-child original-child-tail late-child root-tail late-root after'
  );
});

test('resolver detects cycles exposed by getters but accepts shared noncyclic arrays', () => {
  const outer = ['outer'];
  const inner = ['inner'];
  Object.defineProperty(inner, 1, {
    enumerable: true,
    get() {
      return outer;
    }
  });
  outer.push(inner);
  assert.throws(() => resolve(outer), { name: 'TypeError', message: /cyclic/ });
  const shared = ['shared'];
  assert.equal(resolve([shared, shared], shared), 'shared shared shared');
});

test('resolver uses native array identity instead of class names or Symbol.toStringTag', () => {
  class CustomArray extends Array {}
  const subclassed = new CustomArray();
  subclassed.push('native', { included: true });
  assert.equal(resolve(subclassed), 'native included');
  const fake = Object.create(null);
  fake[0] = 'ignored-value';
  fake.length = 1;
  fake[Symbol.toStringTag] = 'Array';
  assert.equal(resolve(fake), '0 length');
  assert.equal(resolve(runInNewContext('[["foreign"], { included: true }]')), 'foreign included');
});

test('resolver propagates proxy getter failures without retaining state across calls', () => {
  const failure = new Error('user property trap');
  const input = new Proxy(['value'], {
    get(target, key, receiver) {
      if (key === '0') throw failure;
      return Reflect.get(target, key, receiver);
    }
  });
  assert.throws(
    () => resolve(['prefix', input]),
    (err) => err === failure
  );
  assert.equal(resolve(['retry', ['is fine']]), 'retry is fine');
});
