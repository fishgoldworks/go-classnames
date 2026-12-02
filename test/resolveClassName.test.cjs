'use strict';
const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const resolveClassName = require('go-classnames');
describe('resolveClassName', () => {
  test('handles single non-empty string', () => {
    assert.strictEqual(resolveClassName('button'), 'button');
  });
  test('ignores empty strings', () => {
    assert.strictEqual(resolveClassName(''), '');
  });
  test('ignores blank strings', () => {
    assert.strictEqual(resolveClassName(' '), '');
  });
  test('combines multiple non-empty strings', () => {
    assert.strictEqual(resolveClassName('button', 'active'), 'button active');
  });
  test('combines multiple non-empty strings with spaces', () => {
    assert.strictEqual(resolveClassName('button  ', '  active'), 'button active');
  });
  test('handles array of strings', () => {
    assert.strictEqual(resolveClassName(['button', 'active']), 'button active');
  });
  test('ignores empty strings in arrays', () => {
    assert.strictEqual(resolveClassName(['button', '']), 'button');
  });
  test('ignores blank strings in arrays', () => {
    assert.strictEqual(resolveClassName(['button', '  ', 'active']), 'button active');
  });
  test('handles object with truthy and falsy values', () => {
    assert.strictEqual(resolveClassName({ button: true, hidden: false }), 'button');
  });
  test('combines strings, arrays, and objects', () => {
    assert.strictEqual(
      resolveClassName('primary', ['button', ''], {
        active: true,
        disabled: false
      }),
      'primary button active'
    );
  });
  test('ignores null and undefined values', () => {
    assert.strictEqual(resolveClassName(null, undefined, 'button'), 'button');
  });
  test('handles falsy numbers and boolean', () => {
    assert.strictEqual(resolveClassName(0, false, 'button'), 'button');
  });
  test('handles truthy numbers and boolean', () => {
    assert.strictEqual(resolveClassName(1, true, 'button'), '1 button');
  });
});
