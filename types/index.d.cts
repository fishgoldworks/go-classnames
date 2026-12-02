import type * as Shared from './shared.cjs';

// Reuse the complete callable contract and its immutable helpers.
/**
 * Combines class names into a single string.
 * Combines supported values and conditional keys without mutating inputs.
 * @see ../docs/API.md#classnamesvalues
 */
declare const classnames: Shared.ClassNamesResolver;

declare namespace classnames {
  type ClassNamePrimitive = Shared.ClassNamePrimitive;
  type ClassNameArray<T extends object = Record<string, unknown>> = Shared.ClassNameArray<T>;
  type ClassNameDictionary<T extends object = Record<string, unknown>> = Shared.ClassNameDictionary<T>;
  type ClassNameValue<T extends object = Record<string, unknown>> = Shared.ClassNameValue<T>;
  type ClassNameMap<T extends object = Record<string, unknown>> = Shared.ClassNameMap<T>;
  type ClassNameMapInput<T extends object = Record<string, unknown>> = Shared.ClassNameMapInput<T>;
  type MergedClassNames<Keys extends string | number = string> = Shared.MergedClassNames<Keys>;
  type MergeClassNames<BoundKeys extends string | number = never> = Shared.MergeClassNames<BoundKeys>;
  type ResolveClassName = Shared.ResolveClassName;
  type ClassNamesResolver = typeof classnames;
}

export = classnames;
