'use strict';
const assert = require('assert');
const path = require('path');
const fs = require('fs');
const globals = Object.getOwnPropertyNames(global);
const cn = require('go-classnames');
assert.deepStrictEqual(Object.getOwnPropertyNames(global), globals);
assert.ok(
  fs
    .realpathSync(require.resolve('go-classnames'))
    .indexOf(fs.realpathSync(path.resolve(__dirname, '../node_modules')) + path.sep) === 0
);
assert.deepStrictEqual(Object.keys(cn), ['merge', 'dedupe']);
require('./behavior')(cn);
console.log(process.version + ': CommonJS callable and merge consumer contracts passed');
