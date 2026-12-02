/* eslint-disable prefer-spread -- These fixtures exercise nullable apply argument lists. */
import cn = require('go-classnames');
const { merge } = cn;
type MergedClassNames<Keys extends string | number> = cn.MergedClassNames<Keys>;

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
type Assert<T extends true> = T;

interface Flags {
  readonly active: boolean;
}
interface Styles {
  readonly button: string;
  icon?: string;
}
declare const values: readonly [string, Flags?] | null | undefined;
declare const maps: readonly [Styles, { alternate: string }?] | null | undefined;
declare const badValues: readonly [symbol] | null | undefined;
declare const badMaps: readonly [readonly string[]] | null | undefined;

{
  const resolver = cn;
  const result = resolver.apply(null, values);
  type Result = Assert<Equal<typeof result, string>>;
  resolver.bind(null, 'bound').apply(null, values);
  resolver.apply(null, ['button']);
  resolver.apply(null, null);
  resolver.apply(null, undefined);
  resolver.apply(null);
  resolver.apply<readonly [string, Flags?]>(null, values);
  // @ts-expect-error Nullish alternatives do not make known symbol arguments valid.
  resolver.apply(null, badValues);
}

{
  const merger = cn.merge;
  const result = merger.apply(null, maps);
  type Result = Assert<Equal<typeof result, MergedClassNames<'button' | 'icon' | 'alternate'>>>;
  const boundResult = merger.bind(null, { bound: 'bound' }).apply(null, maps);
  type BoundResult = Assert<Equal<typeof boundResult, MergedClassNames<'bound' | 'button' | 'icon' | 'alternate'>>>;
  const emptyBound = merger.bind(null, { bound: 'bound' }).apply(null, null);
  type EmptyBound = Assert<Equal<typeof emptyBound, MergedClassNames<'bound'>>>;
  merger.apply(null, [{ button: 'button' }]);
  merger.apply(null, null);
  merger.apply(null, undefined);
  merger.apply(null);
  const explicit = merger.apply<readonly [Styles, { alternate: string }?]>(null, maps);
  type Explicit = Assert<Equal<typeof explicit, MergedClassNames<'button' | 'icon' | 'alternate'>>>;
  // @ts-expect-error Nullish alternatives do not make array maps valid.
  merger.apply(null, badMaps);
  // @ts-expect-error Nullable lists preserve finite-key typo checking.
  result.buton;
  // @ts-expect-error A nullable input cannot guarantee an own string result.
  const required: string = result.button;
}
