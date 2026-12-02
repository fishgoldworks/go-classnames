const resolveClassName = require('./resolveClassName.cjs');
const merge = require('./mergeClassNames.cjs');

/**
 * Combines class names and keeps the first occurrence of each exact token.
 * @param {...*} classNames Values accepted by the class-name resolver.
 * @returns {string} The normalised class-name string with unique tokens.
 * @see ../docs/API.md#classnamesdedupevalues
 */
function dedupe(...classNames) {
  const tokens = resolveClassName(classNames).split(' ');
  return [...new Set(tokens)].join(' ');
}

Object.defineProperties(resolveClassName, {
  merge: { value: merge, enumerable: true },
  dedupe: { value: dedupe, enumerable: true }
});

module.exports = resolveClassName;
