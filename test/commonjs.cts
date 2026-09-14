import classnames = require('@fishgold/go-classnames');
import resolveClassName = require('@fishgold/go-classnames/resolveClassName');
import mergeClassNames = require('@fishgold/go-classnames/mergeClassNames');

const value: string = classnames('button', { active: true });
const resolved: string = resolveClassName(['button', 2]);
const merged: Record<string, string> = mergeClassNames({ button: 'base' }, { button: 'active' });

void value;
void resolved;
void merged;

// @ts-expect-error merge is intentionally readonly
classnames.merge = mergeClassNames;
