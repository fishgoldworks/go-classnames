import classnames, { type ClassNamesResolver, type MergedClassNames } from 'go-classnames';

const resolver: ClassNamesResolver = classnames;
const value: string = resolver('button', { active: true });
const deduped: string = resolver.dedupe('button', ['button', { active: true }]);
const merged: MergedClassNames = classnames.merge({ button: 'base' }, { button: 'active' });

void value;
void deduped;
void merged;
