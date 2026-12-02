'use strict';

/** Remove prose after a dash only when the dash is outside a quoted value. */
function withoutExplanation(text) {
  let quote;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quote) {
      if (char === '\\') index++;
      else if (char === quote) quote = undefined;
    } else if (char === '"' || char === "'" || char === '`') {
      quote = char;
    } else if ((char === '—' || char === '–') && /\s/.test(text[index - 1] ?? '') && /\s/.test(text[index + 1] ?? '')) {
      return text.slice(0, index).trim();
    }
  }
  return text.trim();
}

/** Parse the README's literal expectations; `=>` marks other expressions explicitly. */
function parseExpectation(comment) {
  let text = comment.trim();
  const explicit = text.startsWith('=>');
  if (explicit) text = text.slice(2).trim();
  text = explicit ? text : withoutExplanation(text);
  if (explicit && !text) throw new Error('An explicit README expectation cannot be empty.');
  const thrown = /^throws ([A-Za-z]+Error|Error)$/.exec(text);
  if (explicit && thrown) return { kind: 'throws', name: thrown[1] };
  const exception = /^(TypeError|RangeError|Error):/.exec(text);
  if (exception) return { kind: 'throws', name: exception[1] };
  if (explicit || /^(?:["'[{]|[+-]?(?:\d|Infinity\b|NaN\b)|true\b|false\b|null\b|undefined\b)/.test(text)) {
    return { kind: 'value', expression: text };
  }
  return null;
}

module.exports = { parseExpectation };
