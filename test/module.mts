import classnames, {
  merge,
  type ClassNamesResolver,
  type MergedClassNames
} from '@fishgold/go-classnames';
import resolveClassName, { resolveClassName as namedResolve } from '@fishgold/go-classnames/resolveClassName';
import mergeClassNames from '@fishgold/go-classnames/mergeClassNames';

const resolver: ClassNamesResolver = classnames;
const value: string = resolver('button', { active: true });
const resolved: string = resolveClassName('button');
const sameResolved: typeof resolveClassName = namedResolve;
const merged: MergedClassNames = merge({ button: 'base' }, { button: 'active' });
const sameMerge: typeof merge = mergeClassNames;

void value;
void resolved;
void sameResolved;
void merged;
void sameMerge;
