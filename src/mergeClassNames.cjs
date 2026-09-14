/**
 * MIT License
 * Copyright (c) 2025 Michael Ko.
 */

const resolveClassName = require('./resolveClassName.cjs');

/** Combines maps of class-name strings, normalizing overlapping values. */
function mergeClassNames(...objects) {
  const merged = {};

  for (let i = 0; i < objects.length; i++) {
    const obj = objects[i];
    if (obj == null) {
      continue;
    }

    for (const key in obj) {
      const value = obj[key];
      if (Object.prototype.hasOwnProperty.call(obj, key) && typeof value === 'string') {
        if (Object.prototype.hasOwnProperty.call(merged, key)) {
          merged[key] = resolveClassName(merged[key], value);
        } else {
          merged[key] = value;
        }
      }
    }
  }

  return merged;
}

module.exports = mergeClassNames;
