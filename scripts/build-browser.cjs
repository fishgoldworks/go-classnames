'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { buildSync } = require('esbuild');
const filenames = ['go-classnames.js', 'go-classnames.min.js'];
function generateBrowserBundles(directory = path.resolve(__dirname, '..')) {
  const metadata = JSON.parse(fs.readFileSync(path.join(directory, 'package.json'), 'utf8'));
  const license = fs.readFileSync(path.join(directory, 'LICENSE.md'), 'utf8').replace(/\r\n/g, '\n').trim();
  const notice = '/*! ' + metadata.name + ' v' + metadata.version + '\n\n' + license + '\n*/';
  const wrapper =
    '(function (root, factory) {\n' +
    "  if (typeof module === 'object' && module !== null && module.exports) module.exports = factory();\n" +
    "  else if (typeof define === 'function' && define.amd) define([], factory);\n" +
    '  else root.goClassnames = factory();\n' +
    "})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this, function () {\n" +
    '  var module = { exports: {} };\n  var exports = module.exports;';
  const outputs = new Map();
  for (const filename of filenames) {
    const result = buildSync({
      absWorkingDir: directory,
      entryPoints: ['src/index.cjs'],
      outfile: path.join(directory, 'dist', filename),
      bundle: true,
      write: false,
      format: 'cjs',
      platform: 'browser',
      target: 'es2017',
      keepNames: true,
      // Avoid syntax folding that can change HTMLDDA or observable property access.
      minifyIdentifiers: filename.endsWith('.min.js'),
      minifyWhitespace: filename.endsWith('.min.js'),
      minifySyntax: false,
      sourcemap: true,
      sourcesContent: true,
      legalComments: 'inline',
      banner: { js: notice + '\n' + wrapper },
      footer: { js: 'return module.exports;\n});' }
    });
    for (const output of result.outputFiles) outputs.set('dist/' + path.basename(output.path), output.text);
    const context = vm.createContext({});
    vm.runInContext(outputs.get('dist/' + filename), context, { timeout: 10000 });
  }
  return outputs;
}
module.exports = { filenames, generateBrowserBundles };
