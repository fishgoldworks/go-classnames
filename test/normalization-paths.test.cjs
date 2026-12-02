'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const cn = require('go-classnames');

// Public results, not a dependency on the private normalizer's implementation.
const trim = (text) => text.replace(/[\t\n\f\r ]+/g, ' ').replace(/^ | $/g, '');

test('trim-only paths preserve entire token spans on both sides of the strategy cutoff', () => {
  const separators = [' ', '\t', '\r\n', '\f', ' \t\r\n\f '];
  for (const length of [1, 2, 16, 127, 128, 250, 251, 252, 253, 254, 255, 256, 257, 258, 1024]) {
    for (const left of separators)
      for (const right of separators) {
        const body = 'x'.repeat(length);
        const input = left + body + right;
        assert.equal(cn(input), body);
        assert.equal(cn.merge({ a: input }).a, body);
        assert.equal(cn([input]), body);
      }
  }
});

test('trimming preserves non-ASCII token boundaries and still normalizes interior separators', () => {
  for (const token of ['\u00a0', '\u2003', '\ufeff', '\v', '\0', '\ud800', '\udc00', '😀']) {
    for (const width of [0, 1, 120, 240, 250, 256, 512]) {
      for (const middle of [' ', '\t', '  ', '\n\f\r']) {
        const input = '\t' + token + 'x'.repeat(width) + middle + token + '\r\n';
        assert.equal(cn(input), trim(input));
        assert.equal(cn.merge({ a: input }, { a: input }).a, trim(input) + ' ' + trim(input));
      }
    }
  }
});

test('repeated calls cross normalization strategies without regex state leaking', () => {
  const values = [' one ', 'x'.repeat(300) + '\n', '\u00a0', '\n'.repeat(500), 'a\tb', 'clean', ''];
  for (let repeat = 0; repeat < 100; repeat++)
    for (const value of values) {
      assert.equal(cn(value), trim(value));
    }
});

test('sparse arrays use indexed access without enumerating unrelated array properties', () => {
  let reads = 0;
  const prototype = Object.create(Array.prototype, {
    0: {
      get() {
        reads++;
        return 'inherited-index';
      }
    }
  });
  const values = new Array(3);
  values[2] = 'own-index';
  values.extra = 'not-an-index';
  Object.setPrototypeOf(values, prototype);
  assert.equal(cn(values), 'inherited-index own-index');
  assert.equal(reads, 1);
});
