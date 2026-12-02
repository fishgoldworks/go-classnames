import cn = require('go-classnames');
const { merge } = cn;
type ResolveClassName = cn.ResolveClassName;
type ClassNameValue<T extends object> = cn.ClassNameValue<T>;
type ClassNameMapInput<T extends object> = cn.ClassNameMapInput<T>;
type MergedClassNames<Keys extends string = string> = cn.MergedClassNames<Keys>;

interface Flags {
  active: boolean;
  disabled?: boolean;
}
interface Styles {
  button: string;
  icon?: string;
}
const flags: Flags = { active: true };
const styles: Styles = { button: 'btn' };
const resolver: ResolveClassName = cn;
const value: ClassNameValue<Flags> = ['base', [flags, ['nested']]];
const conditional = Math.random() > 0.5;
const optional: ClassNameMapInput<Styles> = conditional && styles;
for (const fn of [cn, resolver]) {
  fn(value, flags);
  fn.call(null, flags);
  fn.apply(null, [flags]);
  fn.apply(null);
  fn.apply(null, null);
  const args: Parameters<typeof fn> = [flags, ['nested', flags]];
  fn(...args);
  fn.bind(null)(flags);
  fn.bind(null, flags)('tail');
  // @ts-expect-error functions are unsupported leaves
  fn(() => 'button');
  // @ts-expect-error nested functions are unsupported leaves
  fn([['button', () => 'button']]);
  // @ts-expect-error call validates functions as well
  fn.call(null, () => 'button');
  // @ts-expect-error apply validates nested symbols as well
  fn.apply(null, [['button', Symbol()]]);
  // @ts-expect-error partial bind must not swallow invalid inputs
  fn.bind(null, Symbol());
}
{
  const fn = cn.merge;
  const result = fn(styles, conditional && { active: 'active' }, { label: 'label', filtered: 42 });
  const button: string | undefined = result.button;
  const icon: string | undefined = result.icon;
  const active: string | undefined = result.active;
  const filtered: string | undefined = result.filtered;
  // @ts-expect-error finite output keys reject misspellings
  result.buton;
  // @ts-expect-error finite shapes do not expose arbitrary string indexing
  result['missing'];
  // @ts-expect-error own/enumerable string output is not guaranteed
  const guaranteed: string = result.button;
  fn.call(null, styles, optional);
  fn.apply(null, [styles, optional]);
  fn.apply(null);
  fn.apply(null, null);
  const args: Parameters<typeof fn> = [styles, optional];
  fn(...args);
  const bound = fn.bind(null, styles);
  const boundResult = bound({ label: 'label' });
  const boundKey: string | undefined = boundResult.button;
  // @ts-expect-error keys remain constrained after partial application
  boundResult.buton;
  // @ts-expect-error invalid maps are rejected
  fn(['button']);
  // @ts-expect-error invalid maps remain rejected via call
  fn.call(null, ['button']);
  // @ts-expect-error invalid maps remain rejected via apply
  fn.apply(null, ['button']);
  // @ts-expect-error true is not a no-op sentinel
  fn(true);
  const output = fn({ toString: 'x', hasOwnProperty: 'y', constructor: 'z', ['__proto__']: 'p' });
  // @ts-expect-error prototype-named data must not be typed as a callable method
  output.toString();
  // @ts-expect-error likewise for own hasOwnProperty strings
  output.hasOwnProperty('x');
  if (typeof output.toString === 'string') output.toString.toUpperCase();
  const dynamicInput: Record<string, string> = { button: 'btn' };
  const dynamic = fn(dynamicInput);
  const dynamicKey: string = 'toString';
  // @ts-expect-error arbitrary lookup can return inherited non-string values
  const unsafe: string = dynamic[dynamicKey] ?? '';
  if (typeof dynamic[dynamicKey] === 'string') dynamic[dynamicKey].toUpperCase();
  void button;
  void icon;
  void active;
  void filtered;
  void guaranteed;
  void boundKey;
  void unsafe;
}
const numeric = merge({ 1: 'one' });
const numberKey: string | undefined = numeric[1];
const textKey: string | undefined = numeric['1'];
const missing = merge();
// @ts-expect-error no known own keys exist
missing.button;
const ordinary: MergedClassNames<'button'> = merge({ button: 'btn' });
void numberKey;
void textKey;
void ordinary;

// Public callable/result aliases must also be useful to consumers writing wrappers.
const customResolver: ResolveClassName = (...values: unknown[]) => String(values.length);
const annotatedFinite: MergedClassNames<'button'> = { button: 'btn' };
const annotatedDynamic: MergedClassNames = {};
const optionalOutput = merge({ button: 'btn' });
optionalOutput.button = 'changed';
delete optionalOutput.button;
const readonlyArgs = [flags, ['one']] as const;
cn.apply(null, readonlyArgs);
type InvalidRecursive = readonly (string | (() => string) | InvalidRecursive)[];
declare const badRecursive: InvalidRecursive;
// @ts-expect-error an invalid leaf union is still invalid inside recursive array types
cn(badRecursive);
void customResolver;
void annotatedFinite;
void annotatedDynamic;
