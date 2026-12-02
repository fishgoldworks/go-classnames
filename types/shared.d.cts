/**
 * Primitive resolver inputs. Truthy strings and numbers contribute; booleans and nullish values do not.
 * @see ../docs/API.md#exported-types
 */
export type ClassNamePrimitive = string | number | boolean | null | undefined;
/**
 * A readonly, recursively nested array of resolver values. Cyclic arrays are rejected at runtime.
 * @see ../docs/API.md#exported-types
 */
export type ClassNameArray<T extends object = Record<string, unknown>> = readonly ClassNameValue<T>[];
/**
 * A readonly property bag. The resolver includes own enumerable string keys whose values are truthy.
 * @see ../docs/API.md#exported-types
 */
export type ClassNameDictionary<T extends object = Record<string, unknown>> = Readonly<MapInput<T>>;
/**
 * A primitive, nested array or conditional property bag accepted by the resolver.
 * @see ../docs/API.md#exported-types
 */
export type ClassNameValue<T extends object = Record<string, unknown>> =
  ClassNamePrimitive | ClassNameArray<T> | ClassNameDictionary<T>;
/**
 * A readonly slot map with prepared class strings or empty sentinels.
 * Use this type to check slot values before merging. Only own enumerable string-keyed entries contribute.
 * @see ../docs/API.md#exported-types
 */
export type ClassNameMap<T extends object = Record<string, unknown>> = Readonly<MapInput<T>> & {
  readonly [Key in keyof T as Key extends string | number ? Key : never]: string | false | null | undefined;
};
/**
 * A merge-input property bag or the ignored sentinels `false`, `null` and `undefined`.
 * @see ../docs/API.md#exported-types
 */
export type ClassNameMapInput<T extends object = Record<string, unknown>> = ClassNameMap<T> | false | null | undefined;

/** Ordinary results can expose either own strings or inherited object members. */
type PrototypeKey =
  // eslint-disable-next-line @typescript-eslint/no-wrapper-object-types -- keyof Object names inherited members of ordinary result objects; keyof object is empty.
  keyof Object | '__proto__' | '__defineGetter__' | '__defineSetter__' | '__lookupGetter__' | '__lookupSetter__';
// Explicit members keep inherited-method lookups unknown on older compilers.
interface DynamicClassNames extends Partial<Record<PrototypeKey, unknown>> {
  [key: string]: unknown;
}

/**
 * A fresh ordinary class map with optional finite data keys.
 * Declared input properties may be absent, inherited, non-enumerable or non-string.
 * Dynamic and prototype-name lookups are `unknown` and need a string guard.
 * @see ../docs/API.md#exported-types
 */
export type MergedClassNames<Keys extends string | number = string> = string extends Keys
  ? DynamicClassNames
  : { [Key in Keys | PrototypeKey]?: Key extends PrototypeKey ? unknown : string };

type ResolverArgument = ClassNamePrimitive | object;
type MapArgument = object | false | null | undefined;

// TypeScript's broad Function interface has no declared call signature, but it is
// still a callable runtime value. Keep it outside both accepted object contracts.
// eslint-disable-next-line @typescript-eslint/no-unsafe-function-type -- Recognize legacy Function.
type BroadCallable = Function;

// Compare canonical decimal integers with the largest array index. Consume at
// most ten digits; shorter keys fit, longer keys are ignored, and equal-length
// keys use the first differing digit. No large numeric tuples are constructed.
type WithinArrayIndexLimit<
  Value extends string,
  Limit extends string = '4294967294',
  Order extends 'less' | 'equal' | 'greater' = 'equal'
> = Value extends `${infer Digit}${infer Rest}`
  ? Limit extends `${infer LimitDigit}${infer LimitRest}`
    ? WithinArrayIndexLimit<
        Rest,
        LimitRest,
        Order extends 'equal'
          ? Digit extends LimitDigit
            ? 'equal'
            : '0123456789' extends `${string}${Digit}${string}${LimitDigit}${string}`
              ? 'less'
              : 'greater'
          : Order
      >
    : false
  : Limit extends ''
    ? Order extends 'greater'
      ? false
      : true
    : true;

// Broad numeric index signatures carry the element contract; literal keys must
// be canonical integers from 0 through 4294967294. Other properties are ignored.
type ArrayIndexKey<K> = K extends string | number
  ? number extends K
    ? K
    : `${K}` extends `${bigint}`
      ? `${K}` extends '0' | `${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}${string}`
        ? WithinArrayIndexLimit<`${K}`> extends true
          ? K
          : never
        : never
      : never
  : never;

// Compare both directions: a narrower nested array still needs leaf validation.
type SeenArray<T, Seen> = Seen extends unknown
  ? [T] extends [Seen]
    ? [Seen] extends [T]
      ? true
      : false
    : false
  : false;
// Stop revisiting explicitly recursive array types, without widening known leaves.
type ResolverInput<T, Seen = never> = T extends ClassNamePrimitive
  ? T
  : T extends readonly unknown[]
    ? true extends SeenArray<T, Seen>
      ? T
      : { [K in keyof T]: K extends ArrayIndexKey<K> ? ResolverInput<T[K], Seen | T> : T[K] }
    : T extends BroadCallable
      ? never
      : T extends (...args: never[]) => unknown
        ? never
        : T extends abstract new (...args: never[]) => unknown
          ? never
          : T extends object
            ? T
            : never;

type MapInput<T> = T extends false | null | undefined
  ? T
  : T extends string | number | boolean | bigint | symbol | readonly unknown[]
    ? never
    : T extends BroadCallable
      ? never
      : T extends (...args: never[]) => unknown
        ? never
        : T extends abstract new (...args: never[]) => unknown
          ? never
          : T extends object
            ? T
            : never;

/**
 * Argument tuple checked recursively for supported resolver leaves. Known functions, symbols and bigints are rejected.
 * @see ../docs/API.md#exported-types
 */
export type ResolverInputs<T extends readonly unknown[]> = { [K in keyof T as ArrayIndexKey<K>]: ResolverInput<T[K]> };
/**
 * Argument tuple checked for non-array maps or the ignored sentinels. Known primitive maps and functions are rejected.
 * @see ../docs/API.md#exported-types
 */
export type MapInputs<T extends readonly unknown[]> = { [K in keyof T as ArrayIndexKey<K>]: MapInput<T[K]> };
type MapKeys<T> = T extends object ? Extract<keyof T, string | number> : never;

// Native methods require a callable receiver without inferring their arguments
// from it. Deferred indexing supports inference blocking before TypeScript 5.4.
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Defer the conditional for inference.
type Receiver<T> = [T][T extends any ? 0 : never];

/**
 * Combines class names into a single string.
 * Includes typed `call`, `apply` and `bind` methods.
 * The callable is receiver-free; its native methods require a callable receiver, separate from the ignored `thisArg`.
 * @see ../docs/API.md#classnamesvalues
 */
export interface ResolveClassName {
  /**
   * Combines class names into a single string.
   * Strings and truthy numbers supply text; arrays and truthy conditional keys are combined in order.
   * Inputs are not mutated. HTML ASCII whitespace is normalised and duplicates are retained.
   * @param classNames Strings, numbers, conditional property bags and nested arrays. Boolean and nullish leaves are ignored.
   * @returns The normalised class-name string, or `""` when nothing contributes.
   * @throws {TypeError} If an array contains a cycle.
   * Getter and proxy-trap errors propagate unchanged. Traversed arrays are live and can be extended by getters.
   * @see ../docs/API.md#classnamesvalues
   */
  <T extends ResolverArgument[]>(...classNames: T & ResolverInputs<T>): string;
  /**
   * Combines class names into a single string.
   * Strings and truthy numbers supply text; arrays and truthy conditional keys are combined in order.
   * Inputs are not mutated. HTML ASCII whitespace is normalised and duplicates are retained.
   * @param thisArg Ignored by the underlying implementation.
   * @param classNames Strings, numbers, conditional property bags and nested arrays. Boolean and nullish leaves are ignored.
   * @returns The normalised class-name string, or `""` when nothing contributes.
   * @throws {TypeError} If an array contains a cycle.
   * Getter and proxy-trap errors propagate unchanged. Traversed arrays are live and can be extended by getters.
   * @see ../docs/API.md#classnamescallthisarg-values
   */
  call<T extends ResolverArgument[]>(
    this: (...values: Receiver<[...T]>) => string,
    thisArg: unknown,
    ...classNames: T & ResolverInputs<T>
  ): string;
  /**
   * Combines class names into a single string.
   * Strings and truthy numbers supply text; arrays and truthy conditional keys are combined in order.
   * Inputs are not mutated. HTML ASCII whitespace is normalised and duplicates are retained.
   * @param thisArg Ignored by the underlying implementation.
   * @param classNames An array of supported resolver arguments, or `null`/`undefined` for no additional arguments.
   * @returns The normalised class-name string, or `""` when nothing contributes.
   * @throws {TypeError} If an array contains a cycle.
   * Getter and proxy-trap errors propagate unchanged. Traversed arrays are live and can be extended by getters.
   * @see ../docs/API.md#classnamesapplythisarg-values
   */
  apply<T extends readonly ResolverArgument[]>(
    this: (...values: Receiver<[...T]>) => string,
    thisArg: unknown,
    classNames: (T & ResolverInputs<T>) | null | undefined
  ): string;
  /**
   * Combines class names into a single string.
   * Strings and truthy numbers supply text; arrays and truthy conditional keys are combined in order.
   * Inputs are not mutated. HTML ASCII whitespace is normalised and duplicates are retained.
   * @param thisArg Ignored by the underlying implementation.
   * @param [classNames] Omit or pass `null`/`undefined` for no additional arguments; already-bound arguments still apply.
   * @returns The normalised class-name string, or `""` when nothing contributes.
   * @throws {TypeError} If an array contains a cycle.
   * Getter and proxy-trap errors propagate unchanged. Traversed arrays are live and can be extended by getters.
   * @see ../docs/API.md#classnamesapplythisarg-values
   */
  apply(this: () => string, thisArg: unknown, classNames?: null): string;
  /**
   * Creates a function with class values supplied in advance.
   * Bound arguments are processed before later arguments, when the returned function is called.
   * Arrays and maps are retained by reference. Native binding does not copy root helper properties.
   * @param thisArg Ignored by the underlying implementation.
   * @param classNames Supported resolver arguments to bind without processing them yet.
   * @returns A callable that processes bound and later arguments using the same rules.
   * Input validation and getter/proxy errors occur when the returned function is called, not during binding.
   * @see ../docs/API.md#classnamesbindthisarg-values
   */
  bind<T extends ResolverArgument[]>(
    this: (...values: Receiver<[...T]>) => string,
    thisArg: unknown,
    ...classNames: T & ResolverInputs<T>
  ): ResolveClassName;
}

/**
 * Combines named class maps into a new object.
 * Includes typed `call`, `apply` and `bind` methods.
 * The callable is receiver-free; its native methods require a callable receiver, separate from the ignored `thisArg`.
 * @see ../docs/API.md#classnamesmergemaps
 */
export interface MergeClassNames<BoundKeys extends string | number = never> {
  /**
   * Combines named class maps into a new object.
   * Only own enumerable primitive string entries contribute. Shared keys append strings in input order.
   * Inputs are not mutated. HTML ASCII whitespace is normalised and duplicates are retained.
   * @param objects Non-array objects or `false`, `null` and `undefined`. Non-string property values are ignored.
   * @returns A fresh mutable object of normalised string entries, inheriting from `Object.prototype`. Dynamic/prototype lookups need narrowing.
   * @throws {TypeError} If a whole-map argument has an unsupported type.
   * Getter and proxy-trap errors propagate unchanged.
   * @see ../docs/API.md#classnamesmergemaps
   */
  <T extends MapArgument[]>(...objects: T & MapInputs<T>): MergedClassNames<BoundKeys | MapKeys<T[number]>>;
  /**
   * Combines named class maps into a new object.
   * Only own enumerable primitive string entries contribute. Shared keys append strings in input order.
   * Inputs are not mutated. HTML ASCII whitespace is normalised and duplicates are retained.
   * @param thisArg Ignored by the underlying implementation.
   * @param objects Non-array objects or `false`, `null` and `undefined`. Non-string property values are ignored.
   * @returns A fresh mutable object of normalised string entries, inheriting from `Object.prototype`. Dynamic/prototype lookups need narrowing.
   * @throws {TypeError} If a whole-map argument has an unsupported type.
   * Getter and proxy-trap errors propagate unchanged.
   * @see ../docs/API.md#classnamesmergecallthisarg-maps
   */
  call<T extends MapArgument[]>(
    this: (...values: Receiver<[...T]>) => MergedClassNames<BoundKeys | MapKeys<T[number]>>,
    thisArg: unknown,
    ...objects: T & MapInputs<T>
  ): MergedClassNames<BoundKeys | MapKeys<T[number]>>;
  /**
   * Combines named class maps into a new object.
   * Only own enumerable primitive string entries contribute. Shared keys append strings in input order.
   * Inputs are not mutated. HTML ASCII whitespace is normalised and duplicates are retained.
   * @param thisArg Ignored by the underlying implementation.
   * @param objects An array of supported map arguments, or `null`/`undefined` for no additional arguments.
   * @returns A fresh mutable object of normalised string entries, inheriting from `Object.prototype`. Dynamic/prototype lookups need narrowing.
   * @throws {TypeError} If a whole-map argument has an unsupported type.
   * Getter and proxy-trap errors propagate unchanged.
   * @see ../docs/API.md#classnamesmergeapplythisarg-maps
   */
  apply<T extends readonly MapArgument[]>(
    this: (...values: Receiver<[...T]>) => MergedClassNames<BoundKeys | MapKeys<T[number]>>,
    thisArg: unknown,
    objects: (T & MapInputs<T>) | null | undefined
  ): MergedClassNames<BoundKeys | MapKeys<T[number]>>;
  /**
   * Combines named class maps into a new object.
   * Only own enumerable primitive string entries contribute. Shared keys append strings in input order.
   * Inputs are not mutated. HTML ASCII whitespace is normalised and duplicates are retained.
   * @param thisArg Ignored by the underlying implementation.
   * @param [objects] Omit or pass `null`/`undefined` for no additional arguments; already-bound arguments still apply.
   * @returns A fresh mutable object of normalised string entries, inheriting from `Object.prototype`. Dynamic/prototype lookups need narrowing.
   * @throws {TypeError} If a whole-map argument has an unsupported type.
   * Getter and proxy-trap errors propagate unchanged.
   * @see ../docs/API.md#classnamesmergeapplythisarg-maps
   */
  apply(this: () => MergedClassNames<BoundKeys>, thisArg: unknown, objects?: null): MergedClassNames<BoundKeys>;
  /**
   * Creates a function with class maps supplied in advance.
   * Bound arguments are processed before later arguments, when the returned function is called.
   * Arrays and maps are retained by reference. Native binding does not copy root helper properties.
   * @param thisArg Ignored by the underlying implementation.
   * @param objects Supported map arguments to bind without processing them yet.
   * @returns A callable that processes bound and later arguments using the same rules.
   * Input validation and getter/proxy errors occur when the returned function is called, not during binding.
   * @see ../docs/API.md#classnamesmergebindthisarg-maps
   */
  bind<T extends MapArgument[]>(
    this: (...values: Receiver<[...T]>) => MergedClassNames<BoundKeys | MapKeys<T[number]>>,
    thisArg: unknown,
    ...objects: T & MapInputs<T>
  ): MergeClassNames<BoundKeys | MapKeys<T[number]>>;
}

/**
 * Combines class names into a single string.
 * The root callable also exposes immutable, enumerable merge and dedupe methods.
 * @see ../docs/API.md#function-identity-and-public-entry-points
 */
export type ClassNamesResolver = ResolveClassName & {
  /**
   * Combines named class maps into a new object.
   * Read-only, enumerable merge method.
   * @see ../docs/API.md#classnamesmergemaps
   */
  readonly merge: MergeClassNames;
  /**
   * Combines class names and keeps the first occurrence of each exact token.
   * @see ../docs/API.md#classnamesdedupevalues
   */
  readonly dedupe: ResolveClassName;
};
