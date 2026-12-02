'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');

const contributor = require('../../package.json');
const consumer = require('../../package/package.json');

test('the consumer manifest carries the npm search keywords', () => {
  assert.ok(
    Array.isArray(contributor.keywords) && contributor.keywords.includes('classnames'),
    'The package must advertise the classnames keyword'
  );
  assert.deepEqual(consumer.keywords, contributor.keywords);
});

// Public metadata belongs to the generated package. Development imports resolve
// that same package through the build-created link in node_modules.
test('the generated consumer is the sole owner of the finite public export map', () => {
  const publicPaths = ['.'];
  assert.equal(contributor.private, true);
  assert.equal(contributor.exports, undefined);
  const browserPaths = ['go-classnames.js', 'go-classnames.js.map', 'go-classnames.min.js', 'go-classnames.min.js.map'];
  assert.deepEqual(
    Object.keys(consumer.exports).sort(),
    [...publicPaths, ...browserPaths.map((file) => './dist/' + file)].sort()
  );
  for (const file of browserPaths) assert.equal(consumer.exports['./dist/' + file], './dist/' + file);

  for (const key of publicPaths) {
    const published = consumer.exports[key][0];
    const name = key === '.' ? 'index' : key.slice(2);
    assert.deepEqual(Object.keys(published), ['types', 'import', 'require', 'default']);
    for (const condition of ['import', 'require', 'default']) {
      assert.equal(published[condition], `./dist/${name}.${condition === 'import' ? 'mjs' : 'cjs'}`);
      assert.equal(published.types[condition], `./dist/${name}.d.${condition === 'import' ? 'mts' : 'cts'}`);
    }
    assert.equal(consumer.exports[key][1], `./dist/${name}.cjs`);
  }
});
