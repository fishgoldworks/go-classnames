const resolveClassName = require('./resolveClassName.cjs');
const mergeClassNames = require('./mergeClassNames.cjs');

Object.defineProperty(resolveClassName, 'merge', {
  value: mergeClassNames,
  enumerable: true,
  writable: false,
  configurable: false
});

module.exports = resolveClassName;
