const resolveClassName = require('@fishgold/go-classnames');

describe('resolveClassName', () => {
  test('handles single non-empty string', () => {
    expect(resolveClassName('button')).toBe('button');
  });

  test('ignores empty strings', () => {
    expect(resolveClassName('')).toBe('');
  });

  test('ignores blank strings', () => {
    expect(resolveClassName(' ')).toBe('');
  });

  test('combines multiple non-empty strings', () => {
    expect(resolveClassName('button', 'active')).toBe('button active');
  });

  test('combines multiple non-empty strings with spaces', () => {
    expect(resolveClassName('button  ', '  active')).toBe('button active');
  });

  test('handles array of strings', () => {
    expect(resolveClassName(['button', 'active'])).toBe('button active');
  });

  test('ignores empty strings in arrays', () => {
    expect(resolveClassName(['button', ''])).toBe('button');
  });

  test('ignores blank strings in arrays', () => {
    expect(resolveClassName(['button', '  ', 'active'])).toBe('button active');
  });

  test('handles object with truthy and falsy values', () => {
    expect(resolveClassName({ button: true, hidden: false })).toBe('button');
  });

  test('combines strings, arrays, and objects', () => {
    expect(
      resolveClassName('primary', ['button', ''], {
        active: true,
        disabled: false
      })
    ).toBe('primary button active');
  });

  test('ignores null and undefined values', () => {
    expect(resolveClassName(null, undefined, 'button')).toBe('button');
  });

  test('handles falsy numbers and boolean', () => {
    expect(resolveClassName(0, false, 'button')).toBe('button');
  });

  test('handles truthy numbers and boolean', () => {
    expect(resolveClassName(1, true, 'button')).toBe('1 button');
  });
});
