/* eslint-disable prefer-spread -- These fixtures preserve native method receiver contracts. */
import cn = require('go-classnames');
const { merge } = cn;
type ResolveClassName = cn.ResolveClassName;
type MergedClassNames<Keys extends string | number> = cn.MergedClassNames<Keys>;

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
type Assert<T extends true> = T;
type ResolverKeys = Assert<Equal<keyof ResolveClassName, 'call' | 'apply' | 'bind'>>;
type MergerKeys = Assert<Equal<keyof cn.MergeClassNames, 'call' | 'apply' | 'bind'>>;

for (const resolver of [cn, cn.bind(null, 'bound')]) {
  const { call, apply, bind } = resolver;
  // @ts-expect-error Native call needs the callable as its receiver.
  call(null, 'button');
  // @ts-expect-error Native apply needs the callable as its receiver.
  apply(null, ['button']);
  // @ts-expect-error Native bind needs the callable as its receiver.
  bind(null, 'button');
  const dictionary = { call, apply, bind };
  // @ts-expect-error A method-shaped dictionary is not a callable receiver.
  dictionary.call(null, 'button');
  // @ts-expect-error A method-shaped dictionary is not a callable receiver.
  dictionary.apply(null, ['button']);
  // @ts-expect-error A method-shaped dictionary is not a callable receiver.
  dictionary.bind(null, 'button');
  const called = resolver.call(null, 'button');
  const applied = resolver.apply(null, ['button'] as const);
  const bound = resolver.bind(null, 'button')('more');
  type Called = Assert<Equal<typeof called, string>>;
  type Applied = Assert<Equal<typeof applied, string>>;
  type Bound = Assert<Equal<typeof bound, string>>;
  const borrowed = resolver.call.bind(resolver);
  const borrowedResult = borrowed(null, 'button');
  type Borrowed = Assert<Equal<typeof borrowedResult, string>>;
}

{
  const merger = cn.merge;
  const { call, apply, bind } = merger;
  // @ts-expect-error Native call needs the callable as its receiver.
  call(null, { button: 'button' });
  // @ts-expect-error Native apply needs the callable as its receiver.
  apply(null, [{ button: 'button' }]);
  // @ts-expect-error Native bind needs the callable as its receiver.
  bind(null, { button: 'button' });
  const dictionary = { call, apply, bind };
  // @ts-expect-error A method-shaped dictionary is not a callable receiver.
  dictionary.call(null, { button: 'button' });
  // @ts-expect-error A method-shaped dictionary is not a callable receiver.
  dictionary.apply(null, [{ button: 'button' }]);
  // @ts-expect-error A method-shaped dictionary is not a callable receiver.
  dictionary.bind(null, { button: 'button' });
  const called = merger.call(null, { button: 'button' });
  const applied = merger.apply(null, [{ button: 'button' }] as const);
  const bound = merger.bind(null, { button: 'button' }).bind(null, { icon: 'icon' })();
  type Called = Assert<Equal<typeof called, MergedClassNames<'button'>>>;
  type Applied = Assert<Equal<typeof applied, MergedClassNames<'button'>>>;
  type Bound = Assert<Equal<typeof bound, MergedClassNames<'button' | 'icon'>>>;
}

// Valid user-authored wrappers and receiver-free callbacks retain assignability.
const custom: ResolveClassName = (...values: unknown[]) => String(values.length);
custom.call(null, 'button');
const receiverFree: (this: void, value: string) => string = cn;
receiverFree('button');
const callback: (this: void, value: { button: string }) => MergedClassNames<'button'> = merge;
callback({ button: 'button' });

// Bound public callables also remain usable without a receiver.
const boundReceiverFree: (this: void, value: string) => string = cn.bind(null, 'base');
boundReceiverFree('tail');
const boundCallback: (this: void, value: { icon: string }) => MergedClassNames<'button' | 'icon'> = merge.bind(null, {
  button: 'button'
});
boundCallback({ icon: 'icon' });

// Supplying the callable receiver explicitly restores native method use.
const explicitCall = cn.call.call(cn, null, 'button');
const explicitApply = cn.call.apply(cn, [null, 'button']);
type ExplicitCall = Assert<Equal<typeof explicitCall, string>>;
type ExplicitApply = Assert<Equal<typeof explicitApply, string>>;

interface ReadonlyTokens extends ReadonlyArray<string> {
  format?: () => string;
}
declare const tokens: ReadonlyTokens;
cn.call(null, tokens);
cn.apply(null, [tokens] as const);
cn.bind(null, tokens)();
