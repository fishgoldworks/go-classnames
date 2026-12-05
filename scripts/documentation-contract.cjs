'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function headings(text) {
  const result = [];
  const seen = new Map();
  let fence;
  let offset = 0;
  for (const line of text.replace(/\r\n/g, '\n').split('\n')) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (marker) {
      if (!fence) fence = { char: marker[1][0], length: marker[1].length };
      else if (marker[1][0] === fence.char && marker[1].length >= fence.length && !marker[2].trim()) fence = undefined;
    } else {
      const match = !fence && /^ {0,3}(#{1,6})\s+(.+?)(?:\s+#+)?\s*$/.exec(line);
      if (match) {
        const title = match[2];
        const slug = title
          .toLowerCase()
          .replace(/[^\p{L}\p{N}\s_-]/gu, '')
          .replace(/\s/g, '-');
        const count = seen.get(slug) || 0;
        seen.set(slug, count + 1);
        result.push({ title, level: match[1].length, anchor: slug + (count ? '-' + count : ''), offset });
      }
    }
    offset += line.length + 1;
  }
  return result;
}

function summary(api) {
  const start = api.indexOf('## API summary\n');
  const end = api.indexOf('\n`Keys`', start);
  assert.ok(start >= 0 && end > start, 'Full reference must own the API summary.');
  return api.slice(start + '## API summary\n'.length, end).trim();
}

// Count each public operation once, including the explicitly typed native calling forms.
const forms = [
  'classnames(...values)',
  'classnames.merge(...maps)',
  'classnames.dedupe(...values)',
  'classnames.call(thisArg, ...values)',
  'classnames.apply(thisArg, values?)',
  'classnames.bind(thisArg, ...values)',
  'classnames.merge.call(thisArg, ...maps)',
  'classnames.merge.apply(thisArg, maps?)',
  'classnames.merge.bind(thisArg, ...maps)'
];

function summaryNavigation(api) {
  const groups = headings(summary(api)).filter((item) => item.level === 3);
  assert.ok(groups.length > 1, 'API summary must group its operations.');
  return groups.map((group) => '[' + group.title + '](#' + group.anchor + ')').join(' · ');
}

function referenceCoverage(api) {
  const rows = [...summary(api).matchAll(/^\| \[`([^`]+)`\]\(#([^)]+)\) \| (.+) \| (.+) \|$/gm)];
  assert.deepEqual(
    rows.map((row) => row[1]),
    forms,
    'API summary must cover every unique public operation exactly once.'
  );
  const sections = headings(api);
  assert.deepEqual(
    sections
      .filter((entry) => entry.level === 3 && /^`[^`]+`$/.test(entry.title))
      .map((entry) => entry.title.slice(1, -1)),
    forms,
    'Each unique operation needs exactly one complete reference entry.'
  );
  for (const row of rows) {
    const entry = sections.find((item) => item.anchor === row[2]);
    assert.ok(entry && entry.level === 3 && /^`[^`]+`$/.test(entry.title), 'Missing detailed API entry: ' + row[1]);
    const next = sections.find((item) => item.offset > entry.offset && item.level <= entry.level);
    const body = api.slice(entry.offset, next ? next.offset : api.length);
    for (const marker of ['**Parameters**', '| Parameter | Type |', '**Returns:**', '**Errors**', '**Examples**']) {
      assert.ok(body.includes(marker), row[1] + ' is missing ' + marker);
    }
    assert.match(body, /```javascript\n[\s\S]+?```/, row[1] + ' needs an example.');
    assert.ok(
      body.includes(row[3].split('<br>')[0].split('. ')[0].replace(/\.$/, '') + '.'),
      row[1] + ' has a different purpose in the summary and reference.'
    );
    assert.match(
      row[4],
      /^\*\*(?:`[^`]+`|\[`[^`]+`\]\(#[^)]+\))\*\*(?: — `[^`]+`)?<br><br>\S.+/,
      row[1] + ' needs a return type and explanation.'
    );
  }
  return String(Math.round((rows.length / forms.length) * 100));
}

function validateExports(root) {
  const entry = require(path.join(root, 'src/index.cjs'));
  assert.equal(typeof entry, 'function');
  assert.deepEqual(Object.keys(entry), ['merge', 'dedupe']);
  assert.equal(entry, require(path.join(root, 'src/resolveClassName.cjs')));
  assert.equal(entry.merge, require(path.join(root, 'src/mergeClassNames.cjs')));
  assert.equal(typeof entry.dedupe, 'function');
  for (const name of ['call', 'apply', 'bind']) {
    assert.equal(typeof entry[name], 'function');
    assert.equal(typeof entry.merge[name], 'function');
  }
  const esm = fs.readFileSync(path.join(root, 'src/index.mjs'), 'utf8');
  assert.match(esm, /^export default classnames;$/m);
  assert.doesNotMatch(esm, /^export (?!default )/m);
}

function validateLinks(root, documents) {
  for (const [name, text] of Object.entries(documents)) {
    const clean = text.replace(/^```[^\n]*\n[\s\S]*?^```\s*$/gm, '');
    for (const link of clean.matchAll(/\[[^\n]*?\]\(([^\s)]+)\)/g)) {
      if (/^(?:https?:|mailto:)/.test(link[1])) continue;
      const [file, anchor] = link[1].split('#');
      const target = path.resolve(root, path.dirname(name), decodeURIComponent(file || path.basename(name)));
      assert.ok(target.startsWith(path.resolve(root) + path.sep), 'Link escapes package: ' + link[1]);
      const relative = path.relative(root, target).replace(/\\/g, '/');
      const content = documents[relative] ?? (fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : undefined);
      assert.notEqual(content, undefined, name + ': missing link target ' + link[1]);
      if (anchor)
        assert.ok(
          headings(content).some((item) => item.anchor === decodeURIComponent(anchor)) ||
            [...content.matchAll(/<a\s+id="([^"]+)"\s*><\/a>/g)].some((item) => item[1] === decodeURIComponent(anchor)),
          name + ': missing anchor ' + link[1]
        );
    }
    const contents = /## Contents\n([\s\S]*?)(?=\n## |$)/.exec(text);
    assert.ok(contents, name + ': missing Contents.');
    for (const link of contents[1].matchAll(/\]\(([^)]+)\)/g))
      assert.ok(link[1].startsWith('#'), name + ': Contents must stay on this page.');
  }
}

module.exports = { headings, summary, summaryNavigation, referenceCoverage, validateExports, validateLinks, forms };
