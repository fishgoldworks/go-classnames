'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { parseExpectation } = require('../../scripts/lib/readme-expectation.cjs');

test('README expectations recognize negative infinities and explicit expressions', () => {
  assert.deepEqual(parseExpectation('-Infinity'), { kind: 'value', expression: '-Infinity' });
  assert.deepEqual(parseExpectation('=> Number.NEGATIVE_INFINITY'), {
    kind: 'value',
    expression: 'Number.NEGATIVE_INFINITY'
  });
  assert.deepEqual(parseExpectation('=> /x — y/.test("x — y")'), {
    kind: 'value',
    expression: '/x — y/.test("x — y")'
  });
  assert.deepEqual(parseExpectation('=> -2'), { kind: 'value', expression: '-2' });
});

test('README explanations do not truncate quoted en/em dashes or escaped quotes', () => {
  for (const expression of ['"x — y"', '"x – y"', '{ a: "x — y" }', '"a \\" — b"']) {
    assert.deepEqual(parseExpectation(`${expression} — explanatory prose`), { kind: 'value', expression });
  }
});

test('README expectations distinguish ordinary prose, values and exceptions', () => {
  assert.equal(parseExpectation('Useful for mapping static classes.'), null);
  assert.deepEqual(parseExpectation('undefined — filtered'), { kind: 'value', expression: 'undefined' });
  assert.deepEqual(parseExpectation('TypeError: cyclic arrays are rejected'), { kind: 'throws', name: 'TypeError' });
  assert.deepEqual(parseExpectation('=> TypeError: invalid input'), { kind: 'throws', name: 'TypeError' });
  assert.throws(() => parseExpectation('=>'), /empty/i);
});
