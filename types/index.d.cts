declare function classnames(...classNames: classnames.ClassNameValue[]): string;

declare namespace classnames {
  type ClassNamePrimitive = string | number | boolean | null | undefined;
  type ClassNameArray = readonly ClassNamePrimitive[];
  type ClassNameDictionary = Readonly<Record<string, unknown>>;
  type ClassNameValue = ClassNamePrimitive | ClassNameArray | ClassNameDictionary;
  type ClassNameMap = Readonly<Record<string, unknown>>;
  type ClassNameMapInput = ClassNameMap | null | undefined;
  type MergedClassNames = Record<string, string>;
  type MergeClassNames = (...objects: ClassNameMapInput[]) => MergedClassNames;
  type ClassNamesResolver = typeof classnames & { readonly merge: MergeClassNames };
  const merge: MergeClassNames;
}

export = classnames;
