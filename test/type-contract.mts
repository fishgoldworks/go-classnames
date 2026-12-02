// Public declaration regression matrix; every rejection is compiler-checked.
import classnames, {
  type ClassNameValue,
  type ClassNameDictionary,
  type ClassNameMap,
  type ClassNameMapInput,
  type ClassNameArray,
  type ClassNamePrimitive,
  type MergeClassNames,
  type ClassNamesResolver,
  type MergedClassNames
} from 'go-classnames';
const { merge } = classnames;

// @ts-expect-error use the attached merge method
import { mergeClassNames } from 'go-classnames';
// @ts-expect-error there is no standalone named merger
import { merge as retiredNamedMerge } from 'go-classnames';
// @ts-expect-error there is no standalone merge subpath
import retiredMergeSubpath from 'go-classnames/merge';
// @ts-expect-error use the attached merge method
import retiredMerge from 'go-classnames/mergeClassNames';
// @ts-expect-error use the attached merge method
void classnames.mergeClassNames;
// @ts-expect-error the default callable is the resolver
import { resolveClassName } from 'go-classnames';
// @ts-expect-error the resolver has no public subpath
import retiredResolver from 'go-classnames/resolveClassName';
// @ts-expect-error there is no attached resolver alias
void classnames.resolveClassName;
void [mergeClassNames, retiredNamedMerge, retiredMergeSubpath, retiredMerge, resolveClassName, retiredResolver];

interface Flags {
  active: boolean;
  disabled?: boolean;
  readonly length: number;
}
interface Styles {
  button: string;
  icon?: string;
  readonly length: string;
}
const flags: Flags = { active: true, length: 2 };
const styles: Styles = { button: 'btn', length: 'wide' };
const readonlyFlags: Readonly<Flags> = flags;
const readonlyStyles: Readonly<Styles> = styles;
const maybeFlags: Flags | undefined = Math.random() ? flags : undefined;
const list: readonly ClassNamePrimitive[] = ['btn', 1, false, null];
const tuple = ['base', false, 2] as const;
const args: ClassNameValue[] = ['btn', { active: true }];
const typedDictionary: ClassNameDictionary<Flags> = flags;
const typedMap: ClassNameMap<Styles> = styles;
const optionalSlots: ClassNameMap = { button: 'btn', label: false, icon: undefined };
// @ts-expect-error typed slot maps require pre-resolved string values or empty sentinels
const unresolvedSlot: ClassNameMap = { button: ['btn', { active: true }] };
// @ts-expect-error a Map's entries are not enumerable slot properties
const collectionMap: ClassNameMap<Map<string, string>> = new Map([['button', 'btn']]);
void [optionalSlots, unresolvedSlot, collectionMap];
const typedInput: ClassNameMapInput<Styles> = styles;
const optionalInput: ClassNameMapInput<Styles> = Math.random() ? styles : null;
const typedValue: ClassNameValue<Flags> = flags;
const arrayType: ClassNameArray = list;
{
  const fn = classnames;
  const result: string = fn('base', flags, readonlyFlags, maybeFlags, list, tuple, typedValue);
  fn(...args);
  fn();
  fn({ toString: true, hasOwnProperty: true, __proto__: null });
  fn({ 1: true, [Symbol()]: true });
  fn([['nested']]);
  fn([{ active: true }]);
  // @ts-expect-error bigint is not a class-name input
  fn(1n);
  // @ts-expect-error symbol is not a class-name input
  fn(Symbol());
  // @ts-expect-error callable arguments are not executed or coerced
  fn(() => 'value');
  // @ts-expect-error constructor arguments are not dictionaries
  fn(class Thing {});
  const badUnion = Math.random() ? 'text' : Symbol();
  // @ts-expect-error every union member must be supported
  fn(badUnion);
  const unknownInput: unknown = 'x';
  // @ts-expect-error callers must narrow unknown values
  fn(unknownInput);
  const badArray: readonly (string | readonly string[])[] = ['x', ['nested']];
  fn(badArray);
  void result;
}
{
  const fn = merge;
  const output = fn(styles, readonlyStyles, typedMap, typedInput, optionalInput, null, undefined);
  fn();
  fn({ button: true, label: 1, arbitrary: {}, fn: () => 'ignored' });
  const maps: ClassNameMapInput[] = [{ a: 'x' }, null, undefined];
  fn(...maps);
  const safe: string | undefined = output.button;
  const broad: MergedClassNames = output;
  const fallback: string = typeof broad.missing === 'string' ? broad.missing : '';
  if (output.button !== undefined) output.button.toUpperCase();
  // @ts-expect-error even declared string properties may not be own/enumerable at runtime
  const guaranteed: string = output.button;
  // @ts-expect-error direct string operations require guarding absent keys
  output.missing.toUpperCase();
  // @ts-expect-error maps are not positional arrays
  fn(['button']);
  // @ts-expect-error functions are not supported map arguments
  fn(() => ({ button: 'x' }));
  // @ts-expect-error primitives are not map arguments
  fn('button');
  // @ts-expect-error primitives are not map arguments
  fn(0);
  fn(false);
  // @ts-expect-error true is not an optional-map sentinel
  fn(true);
  void safe;
  void fallback;
  void guaranteed;
}
const boundResolver: ClassNamesResolver = classnames;
const boundMerge: MergeClassNames = classnames.merge;
const resolverCallback: (value: Flags) => string = classnames;
const mergeCallback: (value: Styles) => MergedClassNames = classnames.merge;
[flags].map((value) => classnames(value));
// @ts-expect-error root merge is readonly
classnames.merge = classnames.merge;
void boundResolver;
void boundMerge;
void resolverCallback;
void mergeCallback;
void typedDictionary;
void arrayType;
// Preserve conventional introspection and invocation helpers from the old callable API.
const reflectedResolverArgs: Parameters<typeof classnames> = ['btn', { active: true }];
const reflectedMergeArgs: Parameters<typeof merge> = [{ button: 'btn' }, null];
const appliedResolver: string = classnames.apply(null, ['btn', false]);
const appliedMerge: MergedClassNames = merge.apply(null, [{ button: 'btn' }]);
void reflectedResolverArgs;
void reflectedMergeArgs;
void appliedResolver;
void appliedMerge;

// @ts-expect-error explicit dictionary aliases must not admit nested arrays
const invalidDictionary: ClassNameDictionary<string[][]> = [['nested']];
// @ts-expect-error explicit map aliases must not admit functions
const invalidMap: ClassNameMap<() => string> = () => 'ignored';
void invalidDictionary;
void invalidMap;
