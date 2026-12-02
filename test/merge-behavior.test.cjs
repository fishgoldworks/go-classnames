'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const vm = require('node:vm');
const { merge } = require('go-classnames');

test('merge preserves own key insertion order and all safe data-property descriptors with leading sentinels', () => {
  const input = Object.create(null);
  for (const key of ['label', '__proto__', 'toString', 'constructor', '', '12', '2', '01']) {
    Object.defineProperty(input, key, { value: ' \tone  ', enumerable: true, writable: true, configurable: true });
  }
  const result = merge(false, undefined, input, { label: 'two', toString: '' });
  assert.equal(Object.getPrototypeOf(result), Object.prototype);
  assert.deepEqual(Object.keys(result), ['2', '12', 'label', '__proto__', 'toString', 'constructor', '', '01']);
  for (const key of Object.keys(input)) {
    assert.deepEqual(Object.getOwnPropertyDescriptor(result, key), {
      value: key === 'label' ? 'one two' : 'one',
      enumerable: true,
      configurable: true,
      writable: true
    });
    assert.equal(input[key], ' \tone  ');
  }
});

test('merge only reads own enumerable values, including through a proxy', () => {
  let ownReads = 0;
  let ignoredReads = 0;
  const raw = Object.create(
    Object.defineProperty({}, 'inherited', {
      enumerable: true,
      get() {
        ignoredReads++;
        throw Error('inherited getter');
      }
    })
  );
  Object.defineProperty(raw, 'visible', {
    enumerable: true,
    configurable: true,
    get() {
      ownReads++;
      assert.equal(this, proxy);
      return '\t one\n';
    }
  });
  Object.defineProperty(raw, 'hidden', {
    enumerable: false,
    get() {
      ignoredReads++;
      throw Error('non-enumerable getter');
    }
  });
  Object.defineProperty(raw, Symbol('symbol'), {
    enumerable: true,
    get() {
      ignoredReads++;
      throw Error('symbol getter');
    }
  });
  let proxyGets = 0;
  const proxy = new Proxy(raw, {
    get(target, key, receiver) {
      proxyGets++;
      return Reflect.get(target, key, receiver);
    }
  });
  assert.deepEqual(merge(proxy), { visible: 'one' });
  assert.equal(ownReads, 1);
  assert.equal(proxyGets, 1);
  assert.equal(ignoredReads, 0);
});

test('merge observes later input values when an earlier own getter modifies them', () => {
  const later = { title: ' before ', newKey: ' ahead ' };
  const first = {
    get button() {
      later.title = '\t after\n';
      delete later.newKey;
      Object.defineProperty(later, 'hidden', { value: 'not visible', enumerable: false });
      return ' base ';
    }
  };
  assert.deepEqual(merge(first, later), { button: 'base', title: 'after' });
  assert.deepEqual(Object.keys(later), ['title']);
});

test('merge stops at the first getter exception without visiting later maps', () => {
  const error = new Error('own getter failed');
  let laterReads = 0;
  assert.throws(
    () =>
      merge(
        {
          a: 'ok',
          get b() {
            throw error;
          }
        },
        {
          get c() {
            laterReads++;
            return 'not reached';
          }
        }
      ),
    (candidate) => candidate === error
  );
  assert.equal(laterReads, 0);
});

test('merge rejects invalid middle arguments with original argument positions', () => {
  let accessed = 0;
  const after = {
    get later() {
      accessed++;
      return 'never reached';
    }
  };
  assert.throws(
    () => merge(null, { button: 'one' }, ['invalid'], after),
    (error) => error instanceof TypeError && /argument 3/.test(error.message)
  );
  assert.equal(accessed, 0);
});

test('merge treats cross-realm instances as non-array property bags without reading inherited accessors', () => {
  const input = vm.runInNewContext(`(() => {
    class Styles { constructor() { this.button = '  base '; this.icon = ' icon\\t'; } }
    Object.defineProperty(Styles.prototype, 'inherited', { enumerable: true, get() { throw Error('inherited'); } });
    return Object.freeze(new Styles());
  })()`);
  const output = merge(input, { button: 'primary' });
  assert.deepEqual(output, { button: 'base primary', icon: 'icon' });
  assert.notEqual(output, input);
  assert.equal(input.button, '  base ');
});

test('merge retains empty strings as own entries and never clears existing entries with unsupported values', () => {
  const data = merge(
    { empty: '', button: 'base' },
    {
      empty: '  \t ',
      button: null,
      skipped: undefined,
      new: '\t next  '
    },
    {
      empty: 'active',
      button: false,
      skipped: 42,
      new: ''
    }
  );
  assert.deepEqual(data, { empty: 'active', button: 'base', new: 'next' });
  assert.equal(Object.hasOwn(data, 'skipped'), false);
});

test('merge is associative for stable class maps, including non-string and empty contributions', () => {
  const a = Object.freeze({ first: '  one ', second: '', filtered: true });
  const b = Object.freeze({ first: '', second: ' two \n', third: '\u00a0three\u00a0' });
  const c = Object.freeze({ first: 'three', second: 2, third: ' four' });
  assert.deepEqual(merge(a, b, c), merge(merge(a, b), c));
  assert.deepEqual(merge(a, b, c), merge(a, merge(b, c)));
});

test('merge handles reentrant calls, including an inner failure, without sharing intermediate state', () => {
  const nested = [];
  const outer = {
    get first() {
      nested.push(merge({ x: ' one ' }, { x: ' two ' }));
      assert.throws(
        () =>
          merge({
            get crash() {
              throw Error('nested');
            }
          }),
        /nested/
      );
      nested.push(merge({ y: '\tthree\n' }));
      return ' base ';
    },
    second: ' ready '
  };
  assert.deepEqual(merge(outer, { first: 'active' }), { first: 'base active', second: 'ready' });
  assert.deepEqual(nested, [{ x: 'one two' }, { y: 'three' }]);
});
