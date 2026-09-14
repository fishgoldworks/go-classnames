/**
 * MIT License
 * Copyright (c) 2025 Michael Ko.
 */

const MULTI_SPACES_REGEX = /\s{2,}/g;

/**
 * Constructs a normalized class-name string from strings, shallow arrays,
 * numbers, and dictionaries of truthy values.
 */
function resolveClassName(...classNames) {
  const classes = [];

  for (let i = 0; i < classNames.length; i++) {
    const value = classNames[i];
    if (value && (typeof value === 'string' || typeof value === 'number')) {
      classes.push(value);
    } else if (Array.isArray(value)) {
      for (let j = 0; j < value.length; j++) {
        const element = value[j];
        if (element && (typeof element === 'string' || typeof element === 'number')) {
          classes.push(element);
        }
      }
    } else if (typeof value === 'object' && value !== null) {
      for (const key in value) {
        if (Object.prototype.hasOwnProperty.call(value, key) && value[key]) {
          classes.push(key);
        }
      }
    }
  }

  return classes.join(' ').replace(MULTI_SPACES_REGEX, ' ').trim();
}

module.exports = resolveClassName;
