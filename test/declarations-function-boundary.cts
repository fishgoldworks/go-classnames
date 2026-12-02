/* eslint-disable @typescript-eslint/no-unsafe-function-type -- Test broad Function values. */
import cn = require('go-classnames');

declare const legacyCallback: Function;
{
  const fn = cn;
  // @ts-expect-error Widening to Function must not make callbacks valid arguments.
  fn(legacyCallback);
  // @ts-expect-error Recursive arrays must exclude Function leaves.
  fn([legacyCallback]);
  // @ts-expect-error Apply preserves the input boundary.
  fn.apply(null, [legacyCallback]);
  fn({ onChange: legacyCallback });
}
{
  const fn = cn.merge;
  // @ts-expect-error Function is not a map.
  fn(legacyCallback);
  // @ts-expect-error Bind preserves the input boundary.
  fn.bind(null, legacyCallback);
  fn({ onChange: legacyCallback });
}
// @ts-expect-error The exported type should also exclude Function.
const invalid: cn.ClassNameMap<Function> = legacyCallback;
void invalid;
