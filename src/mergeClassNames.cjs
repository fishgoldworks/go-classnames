/**
 * MIT License
 * Copyright (c) 2025 Michael Ko.
 */

const normalizeClassName = require('./normalizeClassName.cjs');

/**
 * Combines named class maps into a new object.
 * Only own enumerable string keys with primitive string values contribute.
 * Shared keys append normalised strings in input order. Other property values do
 * not erase existing entries. Inputs are not mutated and duplicates are retained.
 * @param {...*} objects Non-array objects, `false`, `null` or `undefined`.
 * The three sentinels are ignored; non-string property values are skipped.
 * @returns {Object} A fresh mutable object inheriting from `Object.prototype`.
 * Its own entries contain normalised strings. Use ownership checks for dynamic keys.
 * @throws {TypeError} If a whole-map argument has an unsupported type.
 * Own enumerable getter and proxy-trap errors propagate unchanged.
 * @example
 * const base = { button: "btn", icon: "icon" };
 * const variant = { button: "primary" };
 * classnames.merge(base, variant);  // => { button: "btn primary", icon: "icon" }
 * @see ../docs/API.md#classnamesmergemaps
 */
function merge(...objects) {
  const merged = {};

  for (let i = 0; i < objects.length; i++) {
    const obj = objects[i];
    if (obj === null || obj === undefined || obj === false) {
      continue;
    }
    if (typeof obj !== 'object' || Array.isArray(obj)) {
      throw new TypeError(`classnames.merge argument ${i + 1} must be a non-array object, false, null, or undefined.`);
    }

    for (const key in obj) {
      // Check ownership before reading the value so inherited getters never run.
      if (!Object.prototype.hasOwnProperty.call(obj, key)) {
        continue;
      }
      const value = obj[key];
      if (typeof value !== 'string') {
        continue;
      }
      const normalized = normalizeClassName(value);
      // The first map cannot repeat an own key, so no result-ownership lookup is needed.
      if (i !== 0 && Object.prototype.hasOwnProperty.call(merged, key)) {
        const previous = merged[key];
        merged[key] = previous && normalized ? previous + ' ' + normalized : previous || normalized;
      } else if (!(key in merged)) {
        // Ordinary names avoid descriptor allocation.
        merged[key] = normalized;
      } else {
        // Preserve collisions as data instead of invoking inherited setters.
        Object.defineProperty(merged, key, {
          value: normalized,
          enumerable: true,
          writable: true,
          configurable: true
        });
      }
    }
  }

  return merged;
}

module.exports = merge;
