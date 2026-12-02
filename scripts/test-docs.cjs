'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { render, generate } = require('./docs.cjs');
const { referenceCoverage, validateLinks } = require('./documentation-contract.cjs');
const repository = path.resolve(__dirname, '..');

test('current metadata, documentation and remotes use the approved GitHub owner', () => {
  require('./lib/check-library-readme.cjs').checkRepository(repository);
});

function prepare(root) {
  for (const name of ['src', 'LICENSE.md', 'CHANGELOG.md', 'scripts/API.template.md']) {
    fs.cpSync(path.join(repository, name), path.join(root, name), { recursive: true });
  }
}

const pkg = { name: 'fixture', version: '2.3.4', license: 'MIT', engines: { node: '>=18' } };
test('renders metadata and heading links without changing authored examples', () => {
  const template =
    '# Fixture\n{{VERSION}} {{LICENSE}}\n{{TOC}}\n## Hello world\n```js\n## not a heading\nconsole.log(123);\n```\n## Hello world\n';
  const output = render(template, pkg);
  assert.match(output, /2\.3\.4 MIT/);
  assert.match(output, /\[Hello world\]\(#hello-world\)/);
  assert.match(output, /\[Hello world\]\(#hello-world-1\)/);
  assert.ok(output.includes('## not a heading\nconsole.log(123);'));
  assert.ok(!output.includes('[not a heading]'));
});
test('rejects unresolved template metadata', () => {
  assert.throws(() => render('{{UNKNOWN}}', pkg), /Unknown documentation token/);
});
test('generation is repeatable and check rejects drift without writing', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-command-'));
  try {
    fs.mkdirSync(path.join(root, 'scripts'));
    prepare(root);
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify(pkg));
    fs.writeFileSync(
      path.join(root, 'scripts/README.template.md'),
      '# Fixture\n{{VERSION}}\n## Contents\n{{TOC}}\n## Installation\n### Runtime support\n## API summary\n{{API_SUMMARY}}\n## Usage\ntext\n'
    );
    generate({ root });
    const before = fs.readFileSync(path.join(root, 'README.md'));
    generate({ root, check: true });
    generate({ root });
    assert.deepEqual(fs.readFileSync(path.join(root, 'README.md')), before);
    fs.appendFileSync(path.join(root, 'README.md'), '\nstale');
    const stale = fs.readFileSync(path.join(root, 'README.md'));
    assert.throws(() => generate({ root, check: true }), /README.md is stale/);
    assert.deepEqual(fs.readFileSync(path.join(root, 'README.md')), stale);
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ ...pkg, version: '9.0.0' }));
    generate({ root });
    assert.match(fs.readFileSync(path.join(root, 'README.md'), 'utf8'), /9\.0\.0/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('checks CRLF checkouts without rewriting them', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-crlf-'));
  try {
    fs.mkdirSync(path.join(root, 'scripts'));
    prepare(root);
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify(pkg));
    fs.writeFileSync(
      path.join(root, 'scripts/README.template.md'),
      '# Fixture\r\n{{VERSION}}\r\n## Contents\r\n{{TOC}}\r\n## Installation\r\n### Runtime support\r\n## API summary\r\n{{API_SUMMARY}}\r\n'
    );
    generate({ root });
    const text = fs.readFileSync(path.join(root, 'README.md'), 'utf8').replace(/\n/g, '\r\n');
    fs.writeFileSync(path.join(root, 'README.md'), text);
    generate({ root, check: true });
    assert.equal(fs.readFileSync(path.join(root, 'README.md'), 'utf8'), text);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
test('ignores tilde and nested fences and counts anchors at every heading level', () => {
  const output = render(
    '# Shared\n{{TOC}}\n~~~~js\n## Hidden\n```\n## Hidden too\n~~~~\n## Shared\n### Shared\n## Shared\n',
    pkg
  );
  assert.ok(!output.includes('[Hidden]'));
  assert.ok(!output.includes('[Hidden too]'));
  assert.ok(output.includes('[Shared](#shared-1)'));
  assert.ok(output.includes('[Shared](#shared-3)'));
});

test('reference drift is rejected without rewriting either document', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-api-drift-'));
  try {
    fs.mkdirSync(path.join(root, 'scripts'));
    prepare(root);
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify(pkg));
    fs.copyFileSync(path.join(repository, 'scripts/README.template.md'), path.join(root, 'scripts/README.template.md'));
    generate({ root });
    const before = fs.readFileSync(path.join(root, 'README.md'));
    fs.appendFileSync(path.join(root, 'docs/API.md'), '\nstale');
    const stale = fs.readFileSync(path.join(root, 'docs/API.md'));
    assert.throws(() => generate({ root, check: true }), /docs\/API.md is stale/);
    assert.deepEqual(fs.readFileSync(path.join(root, 'README.md')), before);
    assert.deepEqual(fs.readFileSync(path.join(root, 'docs/API.md')), stale);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('coverage counts unique operations and checks native methods', () => {
  const api = fs.readFileSync(path.join(repository, 'scripts/API.template.md'), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(referenceCoverage(api), '100');
  assert.throws(
    () => referenceCoverage(api.replace(/^\| \[`classnames\.apply[^\n]+\n/m, '')),
    /every unique public operation/
  );
  assert.throws(
    () => referenceCoverage(api.replace('### `classnames.merge.bind(thisArg, ...maps)`', '### Missing binding')),
    /exactly one complete reference entry/
  );
  const repeated = api.match(/^\| \[`classnames\([^\n]+/m)[0];
  assert.throws(
    () => referenceCoverage(api.replace(repeated, repeated + '\n' + repeated)),
    /every unique public operation/
  );

  assert.throws(() => referenceCoverage(api.replace('**Returns:**', '**Result omitted:**')), /missing \*\*Returns/);
});

test('navigation rejects missing cross-document targets and off-page Contents', () => {
  const documents = { 'README.md': '# Fixture\n## Contents\n- [API](docs/missing.md)\n' };
  assert.throws(() => validateLinks(repository, documents), /missing link target/);
  documents['README.md'] = '# Fixture\n## Contents\n- [Licence](LICENSE.md)\n';
  assert.throws(() => validateLinks(repository, documents), /Contents must stay on this page/);
  documents['README.md'] = '# Fixture\n## Contents\n- [Missing](#missing)\n';
  assert.throws(() => validateLinks(repository, documents), /missing anchor/);
});

test('API reference ownership examples support the declared Node 8 runtime floor', () => {
  const api = fs.readFileSync(path.join(repository, 'scripts/API.template.md'), 'utf8');
  // Object.hasOwn was introduced after the supported consumer minimum.
  assert.doesNotMatch(api, /\bObject\.hasOwn\s*\(/, 'Use Object.prototype.hasOwnProperty.call in public examples.');
  const merge = require('../src/mergeClassNames.cjs');
  const input = merge(JSON.parse('{"__proto__":"btn"}'));
  assert.equal(Object.prototype.hasOwnProperty.call(input, '__proto__'), true);
  assert.equal(Object.prototype.hasOwnProperty.call(input, 'toString'), false);
});

test('documentation generation requires exactly one canonical README API summary', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-summary-'));
  try {
    fs.mkdirSync(path.join(root, 'scripts'));
    prepare(root);
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify(pkg));
    const original = fs.readFileSync(path.join(repository, 'scripts/README.template.md'), 'utf8');
    fs.writeFileSync(path.join(root, 'scripts/README.template.md'), original.replace('{{API_SUMMARY}}', ''));
    assert.throws(() => generate({ root }), /API_SUMMARY.*exactly once/);
    fs.writeFileSync(
      path.join(root, 'scripts/README.template.md'),
      original.replace('{{API_SUMMARY}}', '{{API_SUMMARY}}\n{{API_SUMMARY}}')
    );
    assert.throws(() => generate({ root }), /API_SUMMARY.*exactly once/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('README summarises the library operations and links to the full reference', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-navigation-'));
  try {
    fs.mkdirSync(path.join(root, 'scripts'));
    prepare(root);
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify(pkg));
    fs.copyFileSync(path.join(repository, 'scripts/README.template.md'), path.join(root, 'scripts/README.template.md'));
    const readme = generate({ root });
    const summary = readme.split('\n## API summary\n')[1].split('\n## ')[0];
    const operations = Array.from(summary.matchAll(/^\| (\[`[^`]+`\]\([^)]+\)) \|/gm), ([, link]) => link);
    assert.deepEqual(operations, [
      '[`classnames(...values)`](docs/API.md#classnamesvalues)',
      '[`classnames.merge(...maps)`](docs/API.md#classnamesmergemaps)',
      '[`classnames.dedupe(...values)`](docs/API.md#classnamesdedupevalues)'
    ]);
    assert.doesNotMatch(summary, /named export \[`merge`\]/);
    assert.doesNotMatch(readme, /Calling and binding|(?:classnames|merge)\.(?:call|apply|bind)\(/);
    const api = fs.readFileSync(path.join(root, 'docs/API.md'), 'utf8');
    assert.doesNotMatch(readme + api, /\bresolveClassName\b/);
    assert.match(api, /\[Calling and binding\]\(#calling-and-binding\)/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
