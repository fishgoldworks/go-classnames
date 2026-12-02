'use strict';
// Prebuild input pools before the harness starts measuring.
function cases() {
  const pool = (make) => Array.from({ length: 32 }, (_, i) => make(i));
  const map = (count, offset = 0) =>
    Object.fromEntries(Array.from({ length: count }, (_, i) => [`slot${i + offset}`, `class${i}`]));
  let deep = 'leaf';
  for (let i = 0; i < 250; i++) deep = [deep];
  return [
    { name: 'Resolve empty', inputs: [[]], iterations: 300000 },
    { name: 'Resolve single token', inputs: pool((i) => [`button-${i}`]), iterations: 200000 },
    { name: 'Resolve single number', inputs: pool((i) => [i - 16]), iterations: 200000 },
    {
      name: 'Resolve canonical ten-token list',
      inputs: pool((i) => [
        `button-${i} active flex items-center justify-between text-sm font-medium rounded-md px-4 py-2`
      ]),
      iterations: 100000
    },
    {
      name: 'Resolve three strings',
      inputs: pool((i) => ['button', i % 2 ? 'active' : 'disabled', `size-${i}`]),
      iterations: 100000
    },
    { name: 'Resolve flat array', inputs: pool((i) => [['button', 'rounded', i, false, 'flex']]), iterations: 80000 },
    {
      name: 'Resolve heterogeneous arguments',
      inputs: pool((i) => [
        'button',
        ['flex', 'items-center'],
        { active: i % 2 === 0, disabled: i % 3 === 0 },
        `item-${i}`
      ]),
      iterations: 60000
    },
    {
      name: 'Resolve nested arrays',
      inputs: pool((i) => [['button', [{ active: i % 2 === 0 }, ['flex', 'items-center']], `item-${i}`]]),
      iterations: 40000
    },
    { name: 'Resolve 250-level nesting', inputs: [[deep]], iterations: 1200 },
    {
      name: 'Resolve 64 nested groups',
      inputs: [[Array.from({ length: 64 }, (_, i) => [['item' + i], { active: i % 2 === 0 }])]],
      iterations: 2000
    },
    {
      name: 'Resolve short dirty string',
      inputs: pool((i) => [` button-${i}\t\tactive \nflex  items-center `]),
      iterations: 80000
    },
    ...[129, 130, 131, 255, 256, 257].flatMap((length) => [
      {
        name: `Resolve ${length}-unit trim-only`,
        iterations: 20000,
        inputs: pool((i) => [' ' + String.fromCharCode(65 + i) + 'x'.repeat(length - 3) + ' '])
      },
      {
        name: `Resolve ${length}-unit separator-heavy`,
        iterations: 20000,
        inputs: pool((i) => [' ' + (String.fromCharCode(65 + i) + '\t').repeat(length).slice(0, length - 2) + ' '])
      }
    ]),
    { name: 'Resolve long canonical string', inputs: [['token '.repeat(499) + 'token']], iterations: 1500 },
    { name: 'Resolve long dirty string', inputs: [[' token\t\t'.repeat(500)]], iterations: 1500 },
    { name: 'Resolve 4000 whitespace characters', inputs: [[' \t\n\f\r'.repeat(800)]], iterations: 1500 },
    {
      name: 'Resolve 1000 string fragments',
      inputs: [[Array.from({ length: 1000 }, (_, i) => `c${i}`)]],
      iterations: 1000
    },
    { name: 'Merge one clean key', merge: true, inputs: pool((i) => [{ button: `btn-${i}` }]), iterations: 100000 },
    {
      name: 'Merge one dirty key',
      merge: true,
      inputs: pool((i) => [{ button: ` \tbtn-${i}\n primary ` }]),
      iterations: 80000
    },
    { name: 'Merge twelve clean keys', merge: true, inputs: [[map(12)]], iterations: 25000 },
    { name: 'Merge two disjoint maps', merge: true, inputs: [[map(6), map(6, 6)]], iterations: 20000 },
    {
      name: 'Merge four overlaps',
      merge: true,
      inputs: [[map(4), { slot0: 'primary', slot1: 'large', slot2: 'strong', slot3: 'open' }]],
      iterations: 40000
    },
    {
      name: 'Merge twenty overlaps',
      merge: true,
      inputs: [Array.from({ length: 20 }, (_, i) => ({ button: `c${i}` }))],
      iterations: 12000
    },
    {
      name: 'Merge four dirty contributions',
      merge: true,
      inputs: [
        [
          { a: ' one\t ', b: ' two\n' },
          { a: ' primary ', b: ' active ' }
        ]
      ],
      iterations: 40000
    },
    { name: 'Merge 128 keys', merge: true, inputs: [[map(128)]], iterations: 2000 },
    {
      name: 'Merge prototype-named keys',
      merge: true,
      inputs: [
        [Object.fromEntries(['__proto__', 'toString', 'constructor'].map((key) => [key, ' one '])), { toString: 'two' }]
      ],
      iterations: 10000
    }
  ];
}

module.exports = { cases };
