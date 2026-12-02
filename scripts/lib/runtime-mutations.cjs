'use strict';
// Targeted historical risks. This is not an exhaustive mutation score.
module.exports = [
  {
    name: 'single-number-zero',
    file: 'resolveClassName.cjs',
    before: "return value ? String(value) : '';",
    after: 'return String(value);'
  },
  {
    name: 'single-dirty-string',
    file: 'resolveClassName.cjs',
    before: "if (typeof value === 'string') return normalizeClassName(value);",
    after: "if (typeof value === 'string') return value;"
  },
  {
    name: 'drop-array-dictionaries',
    file: 'resolveClassName.cjs',
    before: "} else if (typeof value === 'object' && value !== null)",
    after: "} else if (!rootArray && typeof value === 'object' && value !== null)"
  },
  {
    name: 'retain-ended-path',
    file: 'resolveClassName.cjs',
    before: 'activeArrays.delete(values);',
    after: '/* forgot ended array */'
  },
  {
    name: 'hide-cycles',
    file: 'resolveClassName.cjs',
    before: "throw new TypeError('resolveClassName does not accept cyclic arrays.');",
    after: 'continue;'
  },
  {
    name: 'include-inherited-conditions',
    file: 'resolveClassName.cjs',
    before: 'Object.prototype.hasOwnProperty.call(value, key) && value[key]',
    after: 'value[key]'
  },
  {
    name: 'skip-first-map-normalization',
    file: 'mergeClassNames.cjs',
    before: 'const normalized = normalizeClassName(value);',
    after: 'const normalized = i === 0 ? value : normalizeClassName(value);'
  },
  {
    name: 'overwrite-overlaps',
    file: 'mergeClassNames.cjs',
    before: 'if (i !== 0 && Object.prototype.hasOwnProperty.call(merged, key))',
    after: 'if (false)'
  },
  {
    name: 'reject-false',
    file: 'mergeClassNames.cjs',
    before: 'obj === null || obj === undefined || obj === false',
    after: 'obj === null || obj === undefined'
  },
  {
    name: 'erase-empty-overlap',
    file: 'mergeClassNames.cjs',
    before: 'previous || normalized',
    after: 'normalized'
  },
  {
    name: 'include-inherited-map',
    file: 'mergeClassNames.cjs',
    before: 'if (!Object.prototype.hasOwnProperty.call(obj, key))',
    after: 'if (false)'
  },
  {
    name: 'broaden-long-whitespace',
    file: 'normalizeClassName.cjs',
    before: '/[\\t\\n\\f\\r ]+/g',
    after: '/\\s+/g'
  },
  {
    name: 'lose-character-after-run',
    file: 'normalizeClassName.cjs',
    before: 'chunkStart = index;',
    after: 'chunkStart = index + 1;'
  },
  {
    name: 'miss-long-trailing-trim',
    file: 'normalizeClassName.cjs',
    before: '? normalized.length - 1 : normalized.length',
    after: '? normalized.length : normalized.length'
  },
  {
    name: 'skip-interior-check',
    file: 'normalizeClassName.cjs',
    before: 'if (!NEEDS_NORMALIZATION_REGEX.test(trimmed)) return trimmed;',
    after: 'return trimmed;'
  },
  {
    name: 'broaden-trimmed-fast-path',
    file: 'normalizeClassName.cjs',
    before: 'const trimmed = value.slice(start, end);',
    after: 'const trimmed = value.trim();'
  }
];
