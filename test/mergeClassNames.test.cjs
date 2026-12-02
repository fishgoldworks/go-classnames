'use strict';
const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const classnames = require('go-classnames');
const mergeClassNames = classnames.merge;
describe('mergeClassNames', () => {
  test('is exposed as an immutable enumerable property of the public resolver', () => {
    assert.deepStrictEqual(Object.getOwnPropertyDescriptor(classnames, 'merge'), {
      configurable: false,
      enumerable: true,
      value: mergeClassNames,
      writable: false
    });
  });
  test('combines class names from multiple objects', () => {
    const result = mergeClassNames({ button: 'btn' }, { button: 'btn-primary', text: 'muted' }, { text: 'small' });
    assert.deepStrictEqual(result, { button: 'btn btn-primary', text: 'muted small' });
  });
  test('handles single object input', () => {
    const result = mergeClassNames({ header: 'main' });
    assert.deepStrictEqual(result, { header: 'main' });
  });
  test('ignores non-string values', () => {
    const result = mergeClassNames({ button: 'btn' }, { button: null, text: 123 });
    assert.deepStrictEqual(result, { button: 'btn' });
  });
  test('handles no overlapping keys', () => {
    const result = mergeClassNames({ button: 'btn' }, { text: 'muted' });
    assert.deepStrictEqual(result, { button: 'btn', text: 'muted' });
  });
  test('handles all keys overlap', () => {
    const result = mergeClassNames({ button: 'btn' }, { button: 'btn-primary' });
    assert.deepStrictEqual(result, { button: 'btn btn-primary' });
  });
  test('handles mixed string and non-string values', () => {
    const result = mergeClassNames({ button: 'btn', active: true }, { button: 'btn-primary', active: false });
    assert.deepStrictEqual(result, { button: 'btn btn-primary' });
  });
  test('handles empty objects', () => {
    const result = mergeClassNames({}, {});
    assert.deepStrictEqual(result, {});
  });
  test('returns empty object when no arguments are provided', () => {
    const result = mergeClassNames();
    assert.deepStrictEqual(result, {});
  });
  // New test cases
  test('handles strings with excess spaces', () => {
    const result = mergeClassNames({ button: ' btn   ' }, { button: ' btn-primary   ' });
    assert.deepStrictEqual(result, { button: 'btn btn-primary' });
  });
  test('ignores boolean and number values', () => {
    const result = mergeClassNames({ button: true, active: false, count: 123 }, { button: 'visible' });
    assert.deepStrictEqual(result, { button: 'visible' });
  });
  test('handles mixed valid and invalid values', () => {
    const result = mergeClassNames(
      { button: 'btn', active: true },
      {
        button: 'btn-primary',
        active: null,
        text: 'text',
        count: 123
      }
    );
    assert.deepStrictEqual(result, { button: 'btn btn-primary', text: 'text' });
  });
});
