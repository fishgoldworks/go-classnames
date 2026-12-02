'use strict';
// Mutate prototypes only in child processes so tests and benchmarks remain isolated.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { test } = require('node:test');
const path = require('node:path');

for (const kind of ['setter', 'getter', 'readonly']) {
  test(`merge bypasses an inherited ${kind} without reading or invoking it`, () => {
    const entry = require.resolve('go-classnames');
    const code = `
      const assert = require('node:assert/strict');
      const merge = require(${JSON.stringify(entry)}).merge;
      const key = '__classnames_collision_test__';
      let calls = 0;
      const kind = ${JSON.stringify(kind)};
      const descriptor = kind === 'setter' ? { set() { calls++; } }
        : kind === 'getter' ? { get() { calls++; throw Error('inherited getter'); } }
        : { value: 'inherited', writable: false };
      Object.defineProperty(Object.prototype, key, { ...descriptor, configurable: true });
      try {
        const result = merge({ [key]: 'one' }, { [key]: 'two' });
        assert.equal(calls, 0);
        assert.deepEqual(Object.getOwnPropertyDescriptor(result, key), {
          value: 'one two', writable: true, enumerable: true, configurable: true
        });
        assert.equal(Object.getPrototypeOf(result), Object.prototype);
      } finally { delete Object.prototype[key]; }
    `;
    assert.doesNotThrow(() =>
      execFileSync(process.execPath, ['-e', code], {
        cwd: path.resolve(__dirname, '..'),
        encoding: 'utf8'
      })
    );
  });
}
