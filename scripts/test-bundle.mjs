// Build real minified browser bundles from an installed package, then execute them without Node globals.
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import { root, require } from './lib/run.mjs';
const { build } = require('esbuild');
const args = process.argv.slice(2);
const browserRequired = args[0] === '--browser';
if (browserRequired) args.shift();
if (args.length > 1 || (args[0] && args[0].startsWith('--')))
  throw Error('Usage: node scripts/test-bundle.mjs [--browser] [consumer-directory]');
if (browserRequired && !process.env.CLASSNAMES_BROWSER)
  throw Error('test:browser requires CLASSNAMES_BROWSER to point to a Chromium/Chrome executable.');
const consumer = path.resolve(args[0] ?? root);
const temp = await mkdtemp(path.join(consumer, '.bundle-check-'));
let failed = false;
let failure;
try {
  const variants = {
    all: `import cn from 'go-classnames';
      if (cn('one\\ttwo', { active: true }) !== 'one two active') throw Error('Resolver mismatch');
      if (cn('\\u00a0one\\u00a0') !== '\\u00a0one\\u00a0') throw Error('Unicode mismatch');
      if (cn(['one', [{ active: true }, ['two']]]) !== 'one active two') throw Error('Nested input mismatch');
      if (cn.merge({ a: ' one ' }, false).a !== 'one') throw Error('Normalization mismatch');
      if (cn.dedupe('one two', ['one', 'three']) !== 'one two three') throw Error('Dedupe mismatch');
      for (const length of [127, 128, 129, 254, 255, 256, 257, 1024]) {
        const token = 'x'.repeat(length);
        const unicodeToken = '\\u00a0' + token + '\\u00a0';
        if (cn(' \\t' + token + '\\n ') !== token) throw Error('Trim span mismatch');
        if (cn('\\t' + unicodeToken + '\\r ') !== unicodeToken) throw Error('Trim Unicode mismatch');
        if (cn(' ' + token + '\\t' + token + ' ') !== token + ' ' + token) throw Error('Interior separator mismatch');
      }
      const cyclic = []; cyclic.push(cyclic);
      let rejected = false; try { cn(cyclic); } catch (error) { rejected = error instanceof TypeError; }
      if (!rejected) throw Error('Cycle accepted');
      const output = cn.merge(JSON.parse('{"__proto__":"one"}'), JSON.parse('{"__proto__":"two"}'));
      if (Object.getOwnPropertyDescriptor(output, '__proto__').value !== 'one two') throw Error('Merge mismatch');`,
    'resolver-only': `import classnames from 'go-classnames';
      if (classnames(['one', [{ two: true }]]) !== 'one two') throw Error('Resolver mismatch');`
  };
  for (const [name, source] of Object.entries(variants)) {
    const result = await build({
      stdin: { contents: `${source}\nglobalThis.__classnamesPassed = true;`, resolveDir: consumer, loader: 'js' },
      bundle: true,
      write: false,
      platform: 'browser',
      format: 'iife',
      target: 'es2017',
      minify: true,
      treeShaking: true,
      logLevel: 'silent'
    });
    const context = vm.createContext({});
    vm.runInContext(result.outputFiles[0].text, context, { timeout: 5000 });
    assert.equal(context.__classnamesPassed, true);
    if (process.env.CLASSNAMES_BROWSER) {
      const html = path.join(temp, `${name}.html`);
      await writeFile(
        html,
        `<html><body><script>${result.outputFiles[0].text}</script><script>document.body.dataset.result=globalThis.__classnamesPassed?'passed':'failed';</script></body></html>`
      );
      const browser = spawnSync(
        process.env.CLASSNAMES_BROWSER,
        [
          '--headless',
          '--no-sandbox',
          '--disable-gpu',
          '--no-first-run',
          '--disable-dev-shm-usage',
          `--user-data-dir=${path.join(temp, `profile-${name}`)}`,
          '--dump-dom',
          pathToFileURL(html).href
        ],
        { encoding: 'utf8', timeout: 30000 }
      );
      if (browser.error) throw browser.error;
      assert.equal(browser.status, 0, browser.stderr);
      assert.match(browser.stdout, /data-result="passed"/);
      console.log(`Chromium smoke check passed: ${name}`);
    }
    console.log(`Minified browser bundle passed: ${name} (${result.outputFiles[0].contents.byteLength} bytes)`);
  }
} catch (error) {
  failed = true;
  failure = error;
}
try {
  await rm(temp, { recursive: true, force: true });
} catch (cleanupError) {
  if (failed)
    throw new AggregateError([failure, cleanupError], 'Bundle validation and cleanup both failed at ' + temp, {
      cause: cleanupError
    });
  throw cleanupError;
}
if (failed) throw failure;
