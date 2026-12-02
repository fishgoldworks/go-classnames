/* eslint-disable @typescript-eslint/no-unsafe-function-type -- Test broad Function values. */
import cn, {
  type ClassNameDictionary,
  type ClassNameMap,
  type ClassNameValue,
  type ClassNameMapInput
} from 'go-classnames';

declare const legacyCallback: Function;

{
  const resolver = cn;
  // @ts-expect-error A callable is not a supported resolver value, even if widened to Function.
  resolver(legacyCallback);
  // @ts-expect-error Callable values are not valid array leaves.
  resolver(['button', legacyCallback]);
  // @ts-expect-error The call overload must reject broad Function.
  resolver.call(undefined, legacyCallback);
  // @ts-expect-error The apply overload must reject broad Function.
  resolver.apply(undefined, [legacyCallback]);
  // @ts-expect-error The bind overload must reject broad Function.
  resolver.bind(undefined, legacyCallback);
  resolver({ callback: legacyCallback }); // Function-valued *properties* are valid truthy flags.
}

{
  const merger = cn.merge;
  // @ts-expect-error A callable is not a supported whole-map argument.
  merger(legacyCallback);
  // @ts-expect-error Reject invalid whole-map arguments via call.
  merger.call(undefined, legacyCallback);
  // @ts-expect-error Reject invalid whole-map arguments via apply.
  merger.apply(undefined, [legacyCallback]);
  // @ts-expect-error Reject invalid whole-map arguments via bind.
  merger.bind(undefined, legacyCallback);
  merger({ callback: legacyCallback }); // Non-string *property values* are filtered.
}

// Public helper types must enforce the same function boundary as callable exports.
// @ts-expect-error A function is not a dictionary argument.
const invalidDictionary: ClassNameDictionary<Function> = legacyCallback;
// @ts-expect-error A function is not a class map.
const invalidMap: ClassNameMap<Function> = legacyCallback;
// @ts-expect-error A function is not a resolver value.
const invalidValue: ClassNameValue<Function> = legacyCallback;
// @ts-expect-error A function is not a merge-input map.
const invalidMapInput: ClassNameMapInput<Function> = legacyCallback;
void invalidDictionary;
void invalidMap;
void invalidValue;
void invalidMapInput;
