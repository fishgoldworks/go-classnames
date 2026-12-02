import classnames = require('./index.cjs');

export default classnames;
// Re-export shared types without duplicating their definitions.
export type {
  ClassNamePrimitive,
  ClassNameArray,
  ClassNameDictionary,
  ClassNameValue,
  ClassNameMap,
  ClassNameMapInput,
  MergedClassNames,
  MergeClassNames,
  ResolveClassName
} from './shared.cjs';
export type ClassNamesResolver = classnames.ClassNamesResolver;
