'use strict';
// Public-behavior regressions, including independent deterministic oracles.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const entry = process.env.CLASSNAMES_TEST_ENTRY || require.resolve('go-classnames');
const resolve = require(entry);
const merge = resolve.merge;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const ascii = (c) => c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === '\f';

// Independent character-by-character oracle; intentionally does not reuse the production regex.
function normalize(text) {
  let output = '',
    separator = false;
  for (const c of text) {
    if (ascii(c)) {
      separator = output.length > 0;
    } else {
      if (separator) output += ' ';
      output += c;
      separator = false;
    }
  }
  return output;
}
function expectedResolve(values) {
  const parts = [];
  function visit(value) {
    if (typeof value === 'string' || typeof value === 'number') {
      if (value) parts.push(String(value));
    } else if (Array.isArray(value)) {
      value.forEach(visit);
    } else if (value !== null && typeof value === 'object') {
      for (const key of Object.keys(value)) if (value[key]) parts.push(key);
    }
  }
  values.forEach(visit);
  return normalize(parts.join(' '));
}
function expectedMerge(values) {
  const result = new Map();
  for (const value of values) {
    if (value == null) continue;
    for (const k of Object.keys(value)) {
      if (typeof value[k] !== 'string') continue;
      result.set(k, normalize(result.has(k) ? result.get(k) + ' ' + value[k] : value[k]));
    }
  }
  return Object.fromEntries(result);
}

const cases = [
  ['empty input', [], ''],
  ['string sequence', ['one', 'two'], 'one two'],
  ['primitive truthiness', [0, -0, NaN, true, false, null, undefined, '', 2, -3], '2 -3'],
  ['infinite numbers are truthy', [Infinity, -Infinity], 'Infinity -Infinity'],
  ['shallow arrays', [['one', 2, null, false, 'two']], 'one 2 two'],
  ['nested arrays and dictionaries in arrays compose', [[['nested'], { active: true }, 'one']], 'nested active one'],
  ['sparse arrays', [Object.assign(new Array(3), { 2: 'last' })], 'last'],
  ['dictionary truthiness', [{ active: [], ready: {}, hidden: 0, unset: undefined }], 'active ready'],
  ['duplicates stay retained', ['one', ['one'], { one: true }], 'one one one'],
  ['single ASCII separators', ['\tone\ntwo\fthree\rfour '], 'one two three four'],
  ['mixed ASCII runs', ['\r\n\t  one \f\r two\t\n'], 'one two'],
  ['only ASCII separators', ['\t\n\f\r '], ''],
  ['NBSP boundary preserved', ['\u00a0one\u00a0'], '\u00a0one\u00a0'],
  ['repeated NBSP preserved', ['one\u00a0\u00a0two'], 'one\u00a0\u00a0two'],
  ['BOM EM SPACE and vertical tab preserved', ['\ufeffone\u2003two\v'], '\ufeffone\u2003two\v'],
  ['numeric keys keep ordinary object order', [{ 10: true, 2: true, a: true }], '2 10 a'],
  ['dictionary class groups normalized', [{ ' one\ttwo ': true }], 'one two'],
  ['own hasOwnProperty handled safely', [{ hasOwnProperty: true, active: true }], 'hasOwnProperty active']
];
for (const [name, args, expected] of cases) test('resolver: ' + name, () => assert.equal(resolve(...args), expected));

test('resolver: unsupported JS values are not implicitly coerced', () => {
  let calls = 0;
  const fn = () => {
    calls++;
    return 'fn';
  };
  assert.equal(resolve(1n, Symbol('s'), fn), '');
  assert.equal(calls, 0);
});
test('resolver: null-prototype dictionary and own __proto__ key', () => {
  const input = Object.assign(Object.create(null), { active: true });
  input.__proto__ = true;
  assert.equal(resolve(input), 'active __proto__');
});
test('resolver: inherited throwing getter is never read', () => {
  const proto = Object.defineProperty({}, 'bad', {
    enumerable: true,
    get() {
      throw Error('inherited');
    }
  });
  assert.equal(resolve(Object.assign(Object.create(proto), { active: true })), 'active');
});
test('resolver: symbol and non-enumerable keys are ignored', () => {
  const input = { active: true, [Symbol('ignored')]: true };
  Object.defineProperty(input, 'hidden', {
    get() {
      throw Error('hidden');
    }
  });
  assert.equal(resolve(input), 'active');
});
test('resolver: own getters evaluated once and exceptions propagate', () => {
  let reads = 0;
  assert.equal(
    resolve({
      get active() {
        reads++;
        return true;
      }
    }),
    'active'
  );
  assert.equal(reads, 1);
  const failure = Error('own getter');
  assert.throws(
    () =>
      resolve({
        get active() {
          throw failure;
        }
      }),
    (e) => e === failure
  );
});
test('resolver: self-referential arrays throw a clear error', () => {
  const input = ['one'];
  input.push(input);
  assert.throws(() => resolve(input), /cyclic/);
});
test('resolver: large separator-only input terminates and normalizes', () => {
  assert.equal(resolve(' \t\r\n\f'.repeat(20000)), '');
});
test('merge: empty and nullish maps', () => assert.deepEqual(merge(null, undefined, {}), {}));
test('merge: normal maps and filtered values', () => {
  assert.deepEqual(merge({ a: 'one', b: false }, { a: 'two', b: 3, c: 'three' }), { a: 'one two', c: 'three' });
});
test('merge: first string and empty overlaps are normalized', () => {
  assert.deepEqual(merge({ a: '  one\t ' }), { a: 'one' });
  assert.deepEqual(merge({ a: '  one\t ' }, { a: '' }), { a: 'one' });
});
test('merge: null and non-string do not clear values', () => {
  assert.deepEqual(merge({ a: 'one' }, { a: null }, { a: false }, { a: 0 }), { a: 'one' });
});
test('merge: own __proto__ preserves ordinary output prototype and data descriptor', () => {
  const output = merge(JSON.parse('{"__proto__":"one"}'), JSON.parse('{"__proto__":"two"}'));
  assert.equal(Object.getPrototypeOf(output), Object.prototype);
  assert.deepEqual(Object.getOwnPropertyDescriptor(output, '__proto__'), {
    value: 'one two',
    enumerable: true,
    writable: true,
    configurable: true
  });
});
test('merge: every ordinary prototype-name key works', () => {
  const names = ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf', 'isPrototypeOf'];
  const a = Object.fromEntries(names.map((k) => [k, 'one']));
  const b = Object.fromEntries(names.map((k) => [k, 'two']));
  const output = merge(a, b);
  for (const k of names) {
    assert.equal(own(output, k), true);
    assert.equal(output[k], 'one two');
  }
});
test('merge: inherited throwing getter is never read', () => {
  const proto = Object.defineProperty({}, 'bad', {
    enumerable: true,
    get() {
      throw Error('inherited');
    }
  });
  assert.deepEqual(merge(Object.assign(Object.create(proto), { active: 'one' })), { active: 'one' });
});
test('merge: own getter evaluated once and its errors propagate', () => {
  let reads = 0;
  assert.deepEqual(
    merge({
      get a() {
        reads++;
        return 'one';
      }
    }),
    { a: 'one' }
  );
  assert.equal(reads, 1);
  const error = Error('own');
  assert.throws(
    () =>
      merge({
        get a() {
          throw error;
        }
      }),
    (e) => e === error
  );
});
test('merge: non-enumerable and symbol properties ignored', () => {
  const input = { a: 'one', [Symbol('ignored')]: 'bad' };
  Object.defineProperty(input, 'hidden', {
    get() {
      throw Error('hidden');
    }
  });
  assert.deepEqual(merge(input), { a: 'one' });
});
test('merge: frozen null-prototype input stays untouched; output is new and writable', () => {
  const input = Object.freeze(Object.assign(Object.create(null), { a: 'one' }));
  const output = merge(input, Object.freeze({ a: 'two' }));
  assert.equal(input.a, 'one');
  assert.notEqual(output, input);
  assert.equal(output.a, 'one two');
  output.a = 'changed';
  assert.equal(output.a, 'changed');
});
test('merge: repeated non-ASCII whitespace remains a token character', () => {
  assert.deepEqual(merge({ a: '\u00a0one' }, { a: 'two\u00a0\u00a0three\u00a0' }), {
    a: '\u00a0one two\u00a0\u00a0three\u00a0'
  });
});
test('merge: missing and filtered keys are absent at runtime', () => {
  const output = merge({ a: 'one', optional: undefined, filtered: 42 });
  assert.equal(output.optional, undefined);
  assert.equal(output.filtered, undefined);
  assert.equal(output.missing, undefined);
});

let seed = 0x71f0963a;
function random(n) {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return (seed >>> 0) % n;
}
const chars = ['a', 'b', 'c', ' ', '\t', '\r', '\n', '\f', '\u00a0', '\ufeff', '\u2003', '\v', '😀'];
function text() {
  let s = '';
  const length = random(14);
  for (let i = 0; i < length; i++) s += chars[random(chars.length)];
  return s;
}
function primitive() {
  return [text(), undefined, null, false, true, 0, NaN, -2, Infinity][random(9)];
}
function map() {
  const obj = random(2) ? {} : Object.create(null);
  for (let i = random(6); i > 0; i--) {
    const key = [text(), '__proto__', 'constructor', 'hasOwnProperty', 'a', '2'][random(6)];
    Object.defineProperty(obj, key, { value: primitive(), enumerable: true, configurable: true, writable: true });
  }
  return obj;
}
test('differential: 5000 resolver cases agree with independent character-scan oracle', () => {
  for (let n = 0; n < 5000; n++) {
    const args = Array.from(
      { length: random(8) },
      () => [primitive(), map(), [primitive(), primitive(), ['nested'], { active: true }]][random(3)]
    );
    assert.equal(resolve(...args), expectedResolve(args), `resolver case ${n}`);
  }
});
test('differential: 5000 merge cases agree with Map-based oracle', () => {
  for (let n = 0; n < 5000; n++) {
    const args = Array.from({ length: random(6) }, () => (random(4) === 0 ? null : map()));
    assert.deepEqual(merge(...args), expectedMerge(args), `merge case ${n}`);
  }
});
