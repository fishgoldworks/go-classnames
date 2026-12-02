import classnames from 'go-classnames';
interface Flags {
  active: boolean;
  disabled?: boolean;
}
interface Classes {
  button: string;
  label?: string;
}
const flags: Flags = { active: true };
const classes: Classes = { button: 'btn' };
classnames(flags);
classnames.merge(classes);
const output = classnames.merge({ present: 'btn', filtered: 42 });
// @ts-expect-error missing keys may be undefined even without noUncheckedIndexedAccess
output.missing.toUpperCase();
// @ts-expect-error filtered values may be undefined
output.filtered.toUpperCase();
classnames([['nested']]);
classnames([{ active: true }]);
