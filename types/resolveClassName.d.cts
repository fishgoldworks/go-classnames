type ClassNamePrimitive = string | number | boolean | null | undefined;
type ClassNameArray = readonly ClassNamePrimitive[];
type ClassNameDictionary = Readonly<Record<string, unknown>>;
type ClassNameValue = ClassNamePrimitive | ClassNameArray | ClassNameDictionary;

declare function resolveClassName(...classNames: ClassNameValue[]): string;
export = resolveClassName;
