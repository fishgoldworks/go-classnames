import cn = require('go-classnames');
const { merge } = cn;
type MergedClassNames<Keys extends string | number> = cn.MergedClassNames<Keys>;
const source: Record<number, string> = { 1: 'one' };
const result = merge(source);
// eslint-disable-next-line prefer-const -- Retain the mutable numeric-key inference fixture.
let index: number = 1;
const value: string | undefined = result[index];
const literal: string | undefined = result[1];
const stringLiteral: string | undefined = result['1'];
// @ts-expect-error a numeric map does not promise arbitrary string keys
result.button;
void value;
void literal;
void stringLiteral;

const annotated: MergedClassNames<number> = result;
const bound = merge.bind(null, source);
const boundResult = bound({ button: 'btn' });
const boundNumber: string | undefined = boundResult[index];
const boundString: string | undefined = boundResult.button;
void annotated;
void boundNumber;
void boundString;
