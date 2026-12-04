'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const vm = require('node:vm');
const cn = require('go-classnames');
const merge = cn.merge;

test('root imports share the callable and its merge method', async () => {
  const root = await import('go-classnames');
  assert.equal(root.default, cn);
  assert.equal(root.default.merge, merge);
});
test('resolver composes mixed nested arrays in depth-first input order', () => {
  const values = ['base', { active: true, hidden: false }, ['rounded', [2, false, { open: 1 }]]];
  assert.equal(cn(values), 'base active rounded 2 open');
  assert.equal(cn(...values), cn(values));
});
test('resolver preserves repeated non-cyclic array references and duplicate tokens', () => {
  const shared = ['one', { two: true }];
  assert.equal(cn(shared, [shared, shared]), 'one two one two one two');
});
test('resolver rejects direct array cycles instead of hiding them', () => {
  const values = ['one'];
  values.push(values);
  assert.throws(() => cn(values), { name: 'TypeError', message: /cycl/i });
});
test('resolver rejects indirect array cycles', () => {
  const a = ['a'],
    b = ['b', a];
  a.push(b);
  assert.throws(() => cn(a), { name: 'TypeError', message: /cycl/i });
});
test('resolver does not confuse truthy dictionary values with traversed arrays', () => {
  const values = [];
  const flags = { active: values };
  values.push(flags);
  assert.equal(cn(values), 'active');
});
test('resolver handles 20000 levels without recursive call-stack overflow', () => {
  let value = 'deep';
  for (let i = 0; i < 20000; i++) value = [value];
  assert.equal(cn(value), 'deep');
});
test('resolver reads nested getters once and propagates getter failures', () => {
  let reads = 0;
  const array = [];
  Object.defineProperty(array, 0, {
    get() {
      reads++;
      return ['one', { two: true }];
    }
  });
  assert.equal(cn(array), 'one two');
  assert.equal(reads, 1);
  const error = new Error('getter');
  assert.throws(
    () =>
      cn([
        [
          {
            get one() {
              throw error;
            }
          }
        ]
      ]),
    (e) => e === error
  );
});
test('resolver supports cross-realm arrays and sparse nested arrays', () => {
  assert.equal(cn(vm.runInNewContext('["one", [{ two: true }]]')), 'one two');
  const sparse = new Array(5);
  sparse[3] = [{ last: true }];
  assert.equal(cn(sparse), 'last');
});
test('resolver leaves frozen nested inputs unchanged', () => {
  const inner = Object.freeze(['one', Object.freeze({ two: true })]);
  const outer = Object.freeze([inner, inner]);
  assert.equal(cn(outer), 'one two one two');
  assert.equal(outer[0], inner);
});
test('resolver still ignores unsupported leaves instead of coercing or executing them', () => {
  let calls = 0;
  assert.equal(
    cn([
      'one',
      [
        () => {
          calls++;
        },
        Symbol(),
        1n
      ]
    ]),
    'one'
  );
  assert.equal(calls, 0);
});
test('merge accepts false, null and undefined as no-op maps', () => {
  assert.deepEqual(merge(false, null, undefined), {});
  assert.deepEqual(merge({ a: 'one' }, false, { a: 'two' }), { a: 'one two' });
});
for (const [name, value] of [
  ['string', 'btn'],
  ['empty string', ''],
  ['zero', 0],
  ['number', 2],
  ['NaN', NaN],
  ['true', true],
  ['bigint', 0n],
  ['symbol', Symbol()],
  ['array', ['btn']],
  ['empty array', []],
  ['function', () => ({ a: 'one' })],
  ['constructor', class Thing {}]
]) {
  test(`merge rejects an invalid top-level ${name}`, () => {
    assert.throws(() => merge({ a: 'base' }, value), { name: 'TypeError', message: /argument 2/i });
  });
}
test('merge rejects foreign-realm arrays too', () => {
  assert.throws(() => merge(vm.runInNewContext('["one"]')), TypeError);
});
test('merge normalizes every string, including first-seen and empty entries', () => {
  assert.deepEqual(merge({ a: '  one\t ', b: '\t\n', c: '' }), { a: 'one', b: '', c: '' });
  assert.deepEqual(merge({ a: '  one\t ' }, { a: '' }), { a: 'one' });
});
test('merge composes canonical contributions without trimming token characters', () => {
  assert.deepEqual(merge({ a: '\u00a0one\u00a0' }, { a: '\t two \n' }, { a: '' }), { a: '\u00a0one\u00a0 two' });
});
test('merge retains empty own keys and normalizes prototype-name entries safely', () => {
  const output = merge(JSON.parse('{"__proto__":"  ","toString":"  one "}'));
  assert.equal(Object.getPrototypeOf(output), Object.prototype);
  assert.equal(Object.hasOwn(output, '__proto__'), true);
  assert.equal(output.__proto__, '');
  assert.equal(output.toString, 'one');
});
test('merge continues to filter property values rather than interpreting them as class values', () => {
  assert.deepEqual(merge({ a: ['one'], b: { active: true }, c: true, d: 1, e: undefined }), {});
});
test('merge does not impose a plain-object-only policy on valid property bags', () => {
  class Styles {
    constructor() {
      this.a = ' one ';
    }
  }
  assert.deepEqual(merge(new Styles()), { a: 'one' });
  assert.deepEqual(merge(Object.assign(Object.create(null), { a: ' one ' })), { a: 'one' });
});
test('merge normalization agrees between grouped and ungrouped finite maps', () => {
  const a = { a: ' one ', b: '\t' },
    b = { a: '\ttwo', b: ' beta ' },
    c = { a: '', c: ' c ' };
  assert.deepEqual(merge(a, b, c), merge(merge(a, b), c));
  assert.deepEqual(merge(a, b, c), merge(a, merge(b, c)));
});

test('resolver restores ancestry state between root arguments after nested traversal', () => {
  const leaf = ['leaf'];
  const nested = [['one'], leaf];
  assert.equal(cn(nested, leaf, [nested], 'tail'), 'one leaf leaf one leaf tail');
  const cycle = [];
  cycle.push(cycle);
  assert.throws(() => cn(nested, cycle), /cyclic/);
});
test('native call, apply and bind retain the new runtime contracts', () => {
  assert.equal(cn.call(null, ['one', { two: true }]), 'one two');
  assert.equal(cn.apply(null, [['one'], { two: true }]), 'one two');
  assert.equal(cn.bind(null, ['one'])({ two: true }), 'one two');
  assert.deepEqual(merge.bind(null, { a: ' one ' })(false, { a: 'two' }), { a: 'one two' });
  assert.throws(() => merge.apply(null, [['one']]), TypeError);
});

test('detached native call, apply and bind require a callable receiver', () => {
  for (const callable of [cn, merge]) {
    for (const name of ['call', 'apply', 'bind']) {
      const detached = callable[name];
      assert.throws(() => detached(null), TypeError, name);
    }
  }
});
