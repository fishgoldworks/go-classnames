'use strict';
// Templates own prose; the reference owns the shared summary.
const fs = require('node:fs');
const path = require('node:path');
const {
  headings,
  summary,
  summaryNavigation,
  referenceCoverage,
  validateExports,
  validateLinks
} = require('./documentation-contract.cjs');

function render(template, pkg, additions = {}) {
  const text = template.replace(/\r\n/g, '\n');
  const toc = headings(text)
    .filter((item) => item.level === 2 && item.title !== 'Contents')
    .map((item) => `- [${item.title}](#${item.anchor})`)
    .join('\n');
  const values = { VERSION: pkg.version, LICENSE: pkg.license, NAME: pkg.name, TOC: toc, ...additions };
  return text.replace(/\{\{([A-Z_]+)\}\}/g, (token, key) => {
    if (!Object.hasOwn(values, key) || typeof values[key] !== 'string')
      throw Error('Unknown documentation token: ' + token);
    return values[key];
  });
}

function assertSummaryPlaceholder(template) {
  const matches = template.match(/\{\{API_SUMMARY\}\}/g) || [];
  if (matches.length !== 1) throw Error('README template must contain {{API_SUMMARY}} exactly once.');
}

function generate({ root = path.resolve(__dirname, '..'), check = false } = {}) {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const apiTemplate = fs.readFileSync(path.join(root, 'scripts/API.template.md'), 'utf8').replace(/\r\n/g, '\n');
  const api = render(apiTemplate, pkg, { API_GROUP_LINKS: summaryNavigation(apiTemplate) });
  validateExports(root);
  const readmeTemplate = fs.readFileSync(path.join(root, 'scripts/README.template.md'), 'utf8');
  assertSummaryPlaceholder(readmeTemplate);
  const referenceSummary = summary(api);
  const groups = headings(referenceSummary).filter((heading) => heading.level === 3);
  const operations = groups.findIndex((heading) => heading.anchor === 'resolvers-and-mergers');
  if (operations === -1) throw Error('API summary must include a Resolvers and mergers group.');
  const start = referenceSummary.indexOf('\n', groups[operations].offset) + 1;
  const readmeTable = referenceSummary.slice(start, groups[operations + 1]?.offset).trim();
  const readme = render(readmeTemplate, pkg, {
    API_SUMMARY: readmeTable.replaceAll('](#', '](docs/API.md#'),
    DOCS_PERCENT: referenceCoverage(api)
  });
  const documents = { 'README.md': readme, 'docs/API.md': api };
  validateLinks(root, documents);
  // Validate every output before writing either file.
  if (check) {
    for (const [name, text] of Object.entries(documents)) {
      const target = path.join(root, name);
      if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8').replace(/\r\n/g, '\n') !== text) {
        throw Error(name + ' is stale. Run the docs command and commit the generated result.');
      }
    }
  } else {
    for (const [name, text] of Object.entries(documents)) {
      const target = path.join(root, name);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, text);
    }
  }
  return readme;
}
module.exports = { render, generate };
if (require.main === module) {
  if (process.argv.slice(2).some((arg) => arg !== '--check') || process.argv.length > 3)
    throw Error('Usage: node scripts/docs.cjs [--check]');
  generate({ check: process.argv.includes('--check') });
  console.log(
    process.argv.includes('--check') ? 'README and API reference are current.' : 'Generated README.md and docs/API.md.'
  );
}
