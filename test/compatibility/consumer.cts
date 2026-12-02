import cn = require('go-classnames');
declare const console: { log(value: string): void };
declare const process: { version: string };
const value: string = cn(['one', [{ active: true }]]);
if (value !== 'one active') throw Error('Typed resolver failed');
const merged = cn.merge({ a: ' one ' }, { a: 'two' });
if (merged.a !== 'one two') throw Error('Typed merger failed');
console.log(process.version + ': compiled TypeScript CommonJS consumer contracts passed');
