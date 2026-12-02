'use strict';
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

// The pull-request workflow executes checked-out contributor code. None of its
// jobs needs authenticated git operations after checkout, so do not persist the
// checkout token in a git configuration that those later steps can inspect.
test('all CI checkout steps disable persisted git credentials', () => {
  const source = readFileSync(path.resolve(__dirname, '../../.github/workflows/ci.yml'), 'utf8');
  const lines = source.split(/\r?\n/);
  let checked = 0;

  for (let index = 0; index < lines.length; index++) {
    const match = /^(\s*)- uses:\s+actions\/checkout@\S+(?:\s+#.*)?$/.exec(lines[index]);
    if (!match) continue;
    checked++;
    const stepIndent = match[1].length;
    const step = [];
    for (let next = index + 1; next < lines.length; next++) {
      const current = lines[next];
      if (current.trim() && current.match(/^\s*/)[0].length <= stepIndent) break;
      step.push(current);
    }
    assert.match(
      step.join('\n'),
      /^\s+with:\s*\n\s+persist-credentials:\s*false\s*$/m,
      `checkout step ${checked} must set persist-credentials: false`
    );
  }

  assert.equal(checked, 4, 'Check the producer and all three consumer jobs');
  assert.match(source, /^permissions:\s*\n\s+contents:\s+read\s*$/m);
  assert.doesNotMatch(source, /^\s*pull_request_target\s*:/m);
});

test('CI pins the browser environment and validates the producer archive in every consumer job', () => {
  const source = readFileSync(path.resolve(__dirname, '../../.github/workflows/ci.yml'), 'utf8');
  const actions = [...source.matchAll(/uses:\s+actions\/[^@\s]+@(\S+)/g)];
  assert.ok(actions.length > 0);
  for (const action of actions) assert.match(action[1], /^[a-f0-9]{40}$/);
  assert.match(source, /candidate:\s*\n\s*runs-on: ubuntu-24\.04/);
  assert.doesNotMatch(source, /google-chrome/);
  assert.equal([...source.matchAll(/node scripts\/check-ci-candidate\.mjs/g)].length, 3);
  assert.match(source, /test:package -- --tarball/);
});
