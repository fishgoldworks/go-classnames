/* eslint-disable prefer-spread -- These fixtures preserve apply argument-array contracts. */
import cn, { type MergedClassNames } from 'go-classnames';

interface Tokens extends Array<string> {
  format?: () => string;
}
interface ReadonlyTokens extends ReadonlyArray<string> {
  label?: string;
}
interface RecursiveTokens extends Array<string | RecursiveTokens> {
  format?: () => string;
}
class TokenArray extends Array<string> {
  format() {
    return this.join(' ');
  }
}

const tokens: Tokens = ['button', 'primary'];
const readonlyTokens: ReadonlyTokens = ['button', 'primary'];
const recursiveTokens: RecursiveTokens = ['button', ['primary']];
const subclass = new TokenArray('button', 'primary');
const tupleWithMetadata = Object.assign(['button', ['primary']] as const, { format: () => 'ignored' });
const namedMetadata = Object.assign(['button'], {
  '-1': () => 'ignored',
  '1.5': () => 'ignored',
  '01': () => 'ignored',
  '0x10': () => 'ignored',
  '0b10': () => 'ignored',
  '0o10': () => 'ignored',
  '4294967295': () => 'ignored',
  '9999999999': () => 'ignored',
  '10000000000': () => 'ignored',
  '1e2': () => 'ignored'
});
const numericMetadata = Object.assign(['button'], {
  [-2]: () => 'ignored',
  [2.5]: () => 'ignored',
  [4294967295]: () => 'ignored',
  [9999999999]: () => 'ignored',
  [10000000000]: () => 'ignored'
});

{
  const resolver = cn;
  resolver(tokens);
  resolver(readonlyTokens);
  resolver(recursiveTokens);
  resolver(subclass);
  resolver(tupleWithMetadata);
  resolver(namedMetadata);
  resolver(numericMetadata);
  resolver(['outer', tokens, readonlyTokens, recursiveTokens, subclass]);
  resolver.call(null, tokens);
  resolver.apply(null, [readonlyTokens, subclass]);
  resolver.apply(null, tokens);
  resolver.apply(null, readonlyTokens);
  resolver.apply(null, recursiveTokens);
  resolver.apply(null, subclass);
  resolver.apply(null, tupleWithMetadata);
  resolver.apply(null, namedMetadata);
  resolver.apply(null, numericMetadata);
  resolver.bind(null, recursiveTokens)(tokens);
  resolver(['button', ['primary']] as const);
}

interface FunctionTokens extends Array<() => string> {
  label?: string;
}
interface BigintTokens extends Array<bigint> {
  label?: string;
}

declare const functions: FunctionTokens;
const indexedFunction = Object.assign(['button'], { '0': () => 'unsupported' });
const indexedSymbol = Object.assign(['button'], { '1': Symbol('unsupported') });
declare const lastIndexedFunction: string[] & { '4294967294': () => string };
declare const lastNumericIndexedFunction: string[] & { 4294967294: () => string };
declare const shorterIndexedFunction: string[] & { '999999999': () => string };
declare const bigints: BigintTokens;

// @ts-expect-error Callable indexed elements are unsupported even on array subtypes.
cn(functions);
// @ts-expect-error Numeric string keys describe indexed elements, not ignored metadata.
cn(indexedFunction);
// @ts-expect-error The last valid array index still describes an indexed element.
cn(lastIndexedFunction);
// @ts-expect-error Numeric literal keys share the same maximum valid array index.
cn(lastNumericIndexedFunction);
// @ts-expect-error A shorter integer key is valid even with a larger first digit.
cn(shorterIndexedFunction);
// @ts-expect-error Readonly array subtypes must still reject known symbol elements.
cn(indexedSymbol);
// @ts-expect-error Array subtype validation must retain bigint rejection.
cn(bigints);
// @ts-expect-error Nested array subtypes must retain indexed-leaf validation.
cn(['button', indexedFunction]);
// @ts-expect-error The call overload must still validate indexed subtype elements.
cn.call(null, functions);
// @ts-expect-error The apply overload must still validate indexed subtype elements.
cn.apply(null, [indexedSymbol]);
// @ts-expect-error The bind overload must still validate indexed subtype elements.
cn.bind(null, bigints);
// @ts-expect-error Ordinary readonly tuples retain unsupported-leaf rejection.
cn(['button', [() => 'primary']] as const);

// Argument-list metadata is ignored; only indexed values reach the callable.
interface Maps extends Array<{ button: string }> {
  format?: () => string;
}
const maps: Maps = [{ button: 'btn' }];
const mapTupleWithMetadata = Object.assign([{ button: 'btn' }, { icon: 'icon' }] as const, {
  format: () => 'ignored'
});
const arrayMapsWithMetadata = Object.assign([['unsupported']], { format: () => 'ignored' });
const callableMapsWithMetadata = Object.assign([() => 'unsupported'], { format: () => 'ignored' });
const indexedCallableMap = Object.assign([{ button: 'btn' }], { '0': () => 'unsupported' });

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
type Assert<T extends true> = T;

{
  const merger = cn.merge;
  const applied = merger.apply(null, maps);
  const appliedTuple = merger.apply(null, mapTupleWithMetadata);
  const bound = merger.bind(null, { base: 'base' }).apply(null, mapTupleWithMetadata);
  type Applied = Assert<Equal<typeof applied, MergedClassNames<'button'>>>;
  type AppliedTuple = Assert<Equal<typeof appliedTuple, MergedClassNames<'button' | 'icon'>>>;
  type Bound = Assert<Equal<typeof bound, MergedClassNames<'base' | 'button' | 'icon'>>>;
  // @ts-expect-error Metadata does not make an indexed whole-map array valid.
  merger.apply(null, arrayMapsWithMetadata);
  // @ts-expect-error Metadata does not make an indexed callable map valid.
  merger.apply(null, callableMapsWithMetadata);
  // @ts-expect-error An explicit indexed property must still be a valid map.
  merger.apply(null, indexedCallableMap);
}

// @ts-expect-error Callable argument-array elements remain unsupported.
cn.apply(null, functions);
// @ts-expect-error Explicit array indexes must still reject callable leaves.
cn.apply(null, indexedFunction);
// @ts-expect-error Explicit array indexes must still reject symbol leaves.
cn.apply(null, indexedSymbol);
// @ts-expect-error Metadata does not make nested symbol leaves valid.
cn.apply(null, Object.assign([[Symbol('unsupported')]], { format: () => 'ignored' }));
