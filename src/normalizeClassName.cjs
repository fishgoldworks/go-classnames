/**
 * MIT License
 * Copyright (c) 2025 Michael Ko.
 */

// HTML class separators exclude Unicode whitespace that can be part of a token.
const HTML_CLASS_SEPARATORS_REGEX = /[\t\n\f\r ]+/g;
const NEEDS_NORMALIZATION_REGEX = /[\t\n\f\r]| {2}|^ | $/;

/** Returns already normalised input directly; other input is normalised before returning. */
function normalizeClassName(value) {
  if (!NEEDS_NORMALIZATION_REGEX.test(value)) {
    return value;
  }
  // Native replacement scales better for long strings, especially separator-only
  // input. The short-string scanner avoids its extra replacement/trim work.
  if (value.length > 256) {
    const normalized = value.replace(HTML_CLASS_SEPARATORS_REGEX, ' ');
    const start = normalized.charCodeAt(0) === 32 ? 1 : 0;
    const end = normalized.charCodeAt(normalized.length - 1) === 32 ? normalized.length - 1 : normalized.length;
    return normalized.slice(start, end);
  }
  return normalizeWhitespace(value);
}

/** Rewrites separator runs without a replacement string followed by another trim. */
function normalizeWhitespace(value) {
  let start = 0;
  let end = value.length;

  // Most characters exceed ASCII SPACE; keep that common check first. Vertical
  // tab and all non-ASCII whitespace remain valid token characters.
  while (start < end) {
    const code = value.charCodeAt(start);
    if (code > 32 || (code !== 32 && code !== 9 && code !== 10 && code !== 12 && code !== 13)) break;
    start++;
  }
  while (end > start) {
    const code = value.charCodeAt(end - 1);
    if (code > 32 || (code !== 32 && code !== 9 && code !== 10 && code !== 12 && code !== 13)) break;
    end--;
  }

  // Trimming may be the only change required. A native check avoids scanning
  // a sizeable canonical interior again in JavaScript. Small strings avoid the
  // extra regex check; dirty interiors keep the scanner.
  if (end - start >= 128 && (start !== 0 || end !== value.length)) {
    const trimmed = value.slice(start, end);
    if (!NEEDS_NORMALIZATION_REGEX.test(trimmed)) return trimmed;
  }

  let output = '';
  let chunkStart = start;
  for (let index = start; index < end; index++) {
    const code = value.charCodeAt(index);
    if (code > 32 || (code !== 32 && code !== 9 && code !== 10 && code !== 12 && code !== 13)) continue;

    const next = value.charCodeAt(index + 1);
    if (code === 32 && (next > 32 || (next !== 32 && next !== 9 && next !== 10 && next !== 12 && next !== 13))) {
      continue; // An ordinary single separator needs no replacement.
    }

    output += value.slice(chunkStart, index) + ' ';
    // Skip the rest of this run; append whole token spans rather than characters.
    while (++index < end) {
      const nextCode = value.charCodeAt(index);
      if (nextCode > 32 || (nextCode !== 32 && nextCode !== 9 && nextCode !== 10 && nextCode !== 12 && nextCode !== 13))
        break;
    }
    chunkStart = index;
  }
  return output + value.slice(chunkStart, end);
}

module.exports = normalizeClassName;
