'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { mkdtempSync, writeFileSync, rmSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const os = require('node:os');
const path = require('node:path');

function check(source) {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'classnames-readme-'));
  try {
    const filename = path.join(directory, 'README.md');
    writeFileSync(filename, source + '\n```ts\nconst check: string = classnames("button"); // "button"\n```\n');
    return spawnSync(process.execPath, ['scripts/test-examples.mjs', '--readme', filename], {
      cwd: path.resolve(__dirname, '../..'),
      encoding: 'utf8',
      timeout: 30000
    });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

test('example checker fails an incorrect negative-Infinity expectation', () => {
  const result = check('```js\nclassnames("wrong"); // -Infinity\n```');
  assert.equal(result.error, undefined);
  assert.notEqual(result.status, 0, result.stdout);
  assert.match(result.stderr, /AssertionError/);
});

test('example checker refuses silently skipped JavaScript typecheck-only blocks', () => {
  const result = check('```js typecheck-only\nthrow new Error("must not be skipped");\n```');
  assert.equal(result.error, undefined);
  assert.notEqual(result.status, 0, result.stdout);
  assert.match(result.stderr, /typecheck-only.*TypeScript/);
});

test('example checker executes language aliases, explicit expectations and quoted dashes', () => {
  const result = check(
    '```javascript\nclassnames("x — y"); // "x — y" — explanatory prose\n' +
      'Number.NEGATIVE_INFINITY; // -Infinity\nclassnames("button"); // => String("button")\n```\n' +
      '```typescript typecheck-only\n// @ts-expect-error: nested functions are rejected.\nclassnames([() => "wrong"]);\n```'
  );
  assert.equal(result.error, undefined);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /2 examples executed; 4 outputs\/errors checked; 2 TypeScript examples compiled/);
});

test('example checker fails an incorrect explicit expectation', () => {
  const result = check('```js\nclassnames("actual"); // => "wrong"\n```');
  assert.equal(result.error, undefined);
  assert.notEqual(result.status, 0, result.stdout);
  assert.match(result.stderr, /AssertionError/);
});

test('example checker rejects syntax errors instead of accepting transpiler recovery', () => {
  const result = check('```js\nclassnames("button";\n```');
  assert.equal(result.error, undefined);
  assert.notEqual(result.status, 0, result.stdout);
  assert.match(result.stderr, /syntax error/i);
});

test('example checker rejects a mismatched tag in a JSX recipe', () => {
  const result = check('```jsx\nconst button = <button>Save</span>;\n```');
  assert.equal(result.error, undefined);
  assert.notEqual(result.status, 0, result.stdout);
  assert.match(result.stderr, /syntax error.*corresponding JSX closing tag/i);
});

test('example checker rejects malformed explicit expectation expressions', () => {
  const result = check('```js\nclassnames("button"); // => (\n```');
  assert.equal(result.error, undefined);
  assert.notEqual(result.status, 0, result.stdout);
  assert.match(result.stderr, /syntax error/i);
});

test('example checker executes the documented throws annotation', () => {
  const result = check('~~~javascript\nclassnames.merge(42); // => throws TypeError\n~~~'.replaceAll('~~~', '```'));
  assert.equal(result.error, undefined);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /2 outputs\/errors checked/);
});

test('example checker rejects a promised exception that is not thrown', () => {
  const result = check('~~~javascript\nclassnames("button"); // => throws TypeError\n~~~'.replaceAll('~~~', '```'));
  assert.equal(result.error, undefined);
  assert.notEqual(result.status, 0, result.stdout);
  assert.match(result.stderr, /Missing expected exception/);
});

test('TypeScript documentation examples respect the ES2017 consumer library floor', () => {
  const result = check('```typescript typecheck-only\nObject.hasOwn({}, "button");\n```');
  assert.equal(result.error, undefined);
  assert.notEqual(result.status, 0, result.stdout);
  assert.match(result.stdout + result.stderr, /Property 'hasOwn' does not exist/);
});
