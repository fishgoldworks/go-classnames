import classnames = require('go-classnames');

const value: string = classnames('button', { active: true });
const resolved: string = classnames(['button', 2]);
const deduped: string = classnames.dedupe('button', { active: true }, ['button', 2]);
// A merge can omit keys or filter their values.
const merged: classnames.MergedClassNames<'button'> = classnames.merge({ button: 'base' }, { button: 'active' });

void value;
void resolved;
void deduped;
void merged;

// @ts-expect-error merge is intentionally readonly
classnames.merge = classnames.merge;

// @ts-expect-error dedupe is intentionally readonly
classnames.dedupe = classnames.dedupe;
