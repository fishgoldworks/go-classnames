/**
 * MIT License
 * Copyright (c) 2025 Michael Ko.
 */

const normalizeClassName = require('./normalizeClassName.cjs');

/**
 * Combines class names into a single string.
 * Strings and truthy numbers supply text; arrays supply nested values and objects
 * supply own enumerable string keys with truthy values. Inputs are not mutated.
 * HTML ASCII whitespace is collapsed and trimmed. Duplicates are retained.
 * @param {...*} classNames Values to combine. Boolean and nullish leaves are ignored.
 * Unsupported bigint, symbol and function leaves are ignored without coercion or execution.
 * @returns {string} The normalised class-name string, or `""` when no input contributes.
 * @throws {TypeError} If an array contains a cycle. Getter and proxy-trap errors propagate.
 * Traversed arrays are live; changing them from getters can prevent termination.
 * @example
 * const flags = { active: true, disabled: false };
 * classnames("button", flags);   // => "button active"
 * classnames(false, null);       // => ""
 * @see ../docs/API.md#classnamesvalues
 */
function resolveClassName(...classNames) {
  // Simple calls bypass the token collector and array-traversal bookkeeping.
  if (classNames.length === 0) return '';
  if (classNames.length === 1) {
    const value = classNames[0];
    if (typeof value === 'string') return normalizeClassName(value);
    if (typeof value === 'number') return value ? String(value) : '';
    if (typeof value !== 'object' || value === null) return '';
  }

  const classes = [];
  let values = classNames;
  let index = 0;
  let rootArray;
  let rootIndex = 0;
  let parents;
  let activeArrays;

  while (true) {
    if (index >= values.length) {
      if (parents && parents.length > 0) {
        activeArrays.delete(values);
        const parent = parents.pop();
        values = parent.values;
        index = parent.index;
      } else if (rootArray) {
        if (activeArrays) activeArrays.delete(rootArray);
        rootArray = undefined;
        values = classNames;
        index = rootIndex;
      } else {
        break;
      }
      continue;
    }

    const value = values[index++];
    if (value && (typeof value === 'string' || typeof value === 'number')) {
      classes.push(value);
    } else if (typeof value === 'object' && Array.isArray(value)) {
      if (!rootArray) {
        // Flat arrays only need an index; traversal containers are lazy.
        rootArray = value;
        rootIndex = index;
        if (activeArrays) activeArrays.add(value);
      } else {
        if (!parents) {
          parents = [];
          activeArrays = new Set([rootArray]);
        }
        if (activeArrays.has(value)) {
          throw new TypeError('resolveClassName does not accept cyclic arrays.');
        }
        activeArrays.add(value);
        parents.push({ values, index });
      }
      values = value;
      index = 0;
    } else if (typeof value === 'object' && value !== null) {
      for (const key in value) {
        if (Object.prototype.hasOwnProperty.call(value, key) && value[key]) {
          classes.push(key);
        }
      }
    }
  }

  return normalizeClassName(classes.join(' '));
}

module.exports = resolveClassName;
