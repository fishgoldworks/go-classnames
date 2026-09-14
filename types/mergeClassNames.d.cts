type ClassNameMap = Readonly<Record<string, unknown>>;
type ClassNameMapInput = ClassNameMap | null | undefined;
type MergedClassNames = Record<string, string>;

declare function mergeClassNames(...objects: ClassNameMapInput[]): MergedClassNames;
export = mergeClassNames;
