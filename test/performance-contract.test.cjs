'use strict';
// Characterize observable semantics before changing allocation/traversal strategies.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const cn = require(process.env.CLASSNAMES_TEST_ENTRY || 'go-classnames');

function normalize(text) {
  let output = '',
    pending = false;
  for (const char of text) {
    if (char === ' ' || char === '\t' || char === '\n' || char === '\r' || char === '\f') {
      if (output) pending = true;
    } else {
      if (pending) output += ' ';
      output += char;
      pending = false;
    }
  }
  return output;
}

test('fast-path candidates retain empty, primitive, ignored and whitespace-only results', () => {
  for (const value of [undefined, null, false, true, 0, -0, NaN, '', 0n, Symbol('ignored'), () => 'ignored']) {
    assert.equal(cn(value), '');
  }
  assert.equal(cn(), '');
  for (const value of [2, -3, Infinity, -Infinity, Number.MIN_VALUE]) assert.equal(cn(value), String(value));
  for (const value of ['one', 'one two', ' ', '\t\n\r\f ', '\u00a0', 'a\vb', '\ufeff']) {
    assert.equal(cn(value), normalize(value));
  }
});

test('every UTF-16 code unit retains the exact HTML-only normalization contract', () => {
  for (let code = 0; code <= 0xffff; code++) {
    const c = String.fromCharCode(code);
    const input = c + 'a' + c + c + 'b' + c;
    const expected = normalize(input);
    assert.equal(cn(input), expected, `single value, code ${code}`);
    assert.equal(cn(c, 'a' + c + c + 'b', c), normalize(c + ' a' + c + c + 'b ' + c), `fragments, code ${code}`);
    assert.equal(cn.merge({ a: input }).a, expected, `map, code ${code}`);
  }
});

test('empty dictionary keys and whitespace fragments never change token boundaries', () => {
  const inputs = ['', { '': true }, ' \t', [{ '': true, '\t': true }, 'one '], { '\r two': 1 }, '', '\f'];
  assert.equal(cn(...inputs), 'one two');
  assert.equal(cn({ '': true }), '');
  assert.equal(cn('one', { '': true }, 'two'), 'one two');
});

test('nested traversal preserves getter order and reentrant calls', () => {
  const reads = [];
  const flags = {
    get one() {
      reads.push('one');
      assert.equal(cn(['inside', ['call']]), 'inside call');
      return true;
    },
    get hidden() {
      reads.push('hidden');
      return false;
    }
  };
  const inner = [];
  Object.defineProperty(inner, 0, {
    get() {
      reads.push('index');
      return flags;
    }
  });
  assert.equal(
    cn(
      'start',
      [
        inner,
        {
          get two() {
            reads.push('two');
            return 1;
          }
        }
      ],
      'end'
    ),
    'start one two end'
  );
  assert.deepEqual(reads, ['index', 'one', 'hidden', 'two']);
});

test('array length changes inside getters retain live indexed traversal', () => {
  const growing = ['placeholder'];
  Object.defineProperty(growing, 0, {
    get() {
      growing.push('added');
      return 'first';
    }
  });
  assert.equal(cn(growing), 'first added');
  const shrinking = ['placeholder', 'discard'];
  Object.defineProperty(shrinking, 0, {
    get() {
      shrinking.length = 1;
      return 'first';
    }
  });
  assert.equal(cn(shrinking), 'first');
});

test('indexed array access is used even when iteration has been overridden', () => {
  const input = ['one', ['two']];
  input[Symbol.iterator] = () => {
    throw new Error('Do not iterate input arrays');
  };
  assert.equal(cn(input), 'one two');
});

test('mutable inputs are read afresh on every call', () => {
  const flags = { active: true };
  const array = ['one', flags];
  const map = { a: ' one ' };
  assert.equal(cn(array), 'one active');
  assert.equal(cn.merge(map).a, 'one');
  flags.active = false;
  array[0] = 'two';
  map.a = ' two\tthree ';
  assert.equal(cn(array), 'two');
  assert.equal(cn.merge(map).a, 'two three');
});

test('single-object and single-array calls preserve thrown exception identities', () => {
  const error = new Error('user getter');
  const flags = {
    get active() {
      throw error;
    }
  };
  assert.throws(
    () => cn(flags),
    (e) => e === error
  );
  assert.throws(
    () => cn([flags]),
    (e) => e === error
  );
  assert.throws(
    () =>
      cn.merge({
        get a() {
          throw error;
        }
      }),
    (e) => e === error
  );
  const { proxy, revoke } = Proxy.revocable([], {});
  revoke();
  assert.throws(() => cn(proxy), TypeError);
});

test('large composed outputs retain every character and duplicate', () => {
  const tokens = Array.from({ length: 10000 }, (_, i) => `c${i}`);
  assert.equal(cn(tokens), tokens.join(' '));
  const maps = tokens.map((a) => ({ a }));
  assert.equal(cn.merge(...maps).a, tokens.join(' '));
  const shared = ['duplicate'];
  assert.equal(cn(Array.from({ length: 1000 }, () => shared)), Array(1000).fill('duplicate').join(' '));
});

test('short-scanner and long-replacement boundaries produce identical public semantics', () => {
  let seed = 0xc1a55;
  const alphabet = ['x', ' ', '\t', '\n', '\r', '\f', '\v', '\u00a0', '\ufeff', '\ud800', '\0'];
  for (const length of [0, 1, 2, 254, 255, 256, 257, 258, 511, 1024]) {
    for (let sample = 0; sample < 40; sample++) {
      let input = '';
      for (let i = 0; i < length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        input += alphabet[seed % alphabet.length];
      }
      const expected = normalize(input);
      assert.equal(cn(input), expected);
      assert.equal(cn([input]), expected);
      assert.equal(cn.merge({ a: input }).a, expected);
      assert.equal(cn.merge({ a: input }, { a: input }).a, expected ? expected + ' ' + expected : '');
    }
  }
});
