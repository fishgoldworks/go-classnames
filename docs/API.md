# Go Classnames API

[← Back to README](../README.md)

Full API documentation for [go-classnames 1.2.2](../CHANGELOG.md).

[Runtime support](../README.md#runtime-support)

## Contents

- [API summary](#api-summary)
- [Resolving and merging](#resolving-and-merging)
- [Native function methods](#native-function-methods)
- [Behaviour](#behaviour)
- [TypeScript](#typescript)
- [Performance](#performance)

## API summary

[Resolvers and mergers](#resolvers-and-mergers) · [Calling and binding](#calling-and-binding)

### Resolvers and mergers

<!-- prettier-ignore -->
| API | Description | Returns |
| --- | --- | --- |
| [`classnames(...values)`](#classnamesvalues) | Combines class names into a single string. | **`string`**<br><br>The normalised class-name string, or `""` when no input contributes a class name. |
| [`classnames.merge(...maps)`](#classnamesmergemaps) | Appends prepared CSS class strings by slot name. | **[`MergedClassNames<Keys>`](#exported-types)**<br><br>A fresh ordinary object of normalised string entries. Contributions to the same key are appended in input order. |
| [`classnames.dedupe(...values)`](#classnamesdedupevalues) | Combines class names and keeps the first occurrence of each exact token. | **`string`**<br><br>The normalised class-name string with unique tokens, or `""` when nothing contributes. |

### Calling and binding

<!-- prettier-ignore -->
| API | Description | Returns |
| --- | --- | --- |
| [`classnames.call(thisArg, ...values)`](#classnamescallthisarg-values) | Combines class names into a single string. Accepts positional arguments. | **`string`**<br><br>The normalised class-name string, or `""` when no input contributes a class name. |
| [`classnames.apply(thisArg, values?)`](#classnamesapplythisarg-values) | Combines class names into a single string. Accepts an argument array. | **`string`**<br><br>The normalised class-name string, or `""` when no input contributes a class name. |
| [`classnames.bind(thisArg, ...values)`](#classnamesbindthisarg-values) | Creates a function with class values supplied in advance. | **`Function`** — `(...values) => string`<br><br>A callable that processes the bound arguments before any arguments supplied later. |
| [`classnames.merge.call(thisArg, ...maps)`](#classnamesmergecallthisarg-maps) | Combines named class maps into a new object. Accepts positional arguments. | **[`MergedClassNames<Keys>`](#exported-types)**<br><br>A fresh ordinary object of normalised string entries. |
| [`classnames.merge.apply(thisArg, maps?)`](#classnamesmergeapplythisarg-maps) | Combines named class maps into a new object. Accepts an argument array. | **[`MergedClassNames<Keys>`](#exported-types)**<br><br>A fresh ordinary object of normalised string entries. |
| [`classnames.merge.bind(thisArg, ...maps)`](#classnamesmergebindthisarg-maps) | Creates a function with class maps supplied in advance. | **`Function`** — `(...maps) => MergedClassNames<Keys>`<br><br>A callable that processes the bound arguments before any arguments supplied later. |

`Keys` describes the merged map keys; see [TypeScript](#typescript) for optional data entries and dynamic/prototype lookups. Unless a block imports another name, examples use [`classnames`](#classnamesvalues) from the package root.

<a id="functions-and-methods"></a>

## Resolving and merging

### `classnames(...values)`

Combines class names into a single string. Strings and truthy numbers supply text, arrays supply nested values, and objects supply conditional class names. Inputs are not mutated.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `...values` | Strings, numbers, booleans, `null`, `undefined`, objects and recursive arrays | Values to combine, in order. Truthy strings and numbers contribute text; object keys contribute when their own enumerable values are truthy. Boolean and nullish leaves are ignored. |

**Returns:** `string` — the normalised class-name string, or `""` when nothing contributes. HTML ASCII whitespace is collapsed and trimmed; duplicates and other characters are retained.

**Errors**

- `TypeError` for a cyclic array.
- Getter and proxy-trap exceptions propagate unchanged.
- Getters can change traversed arrays; termination is not guaranteed for inputs that keep extending themselves.

**Examples**

<!-- prettier-ignore -->
```javascript
classnames("button", ["rounded"], { active: true });   // => "button rounded active"
```

**Strings, numbers and empty values**

<!-- prettier-ignore -->
```javascript
classnames();                                              // => ""
classnames('button');                                      // => "button"
classnames('button', 'primary', 'large');                  // => "button primary large"
classnames('item', 2, -3, 1.5);                            // => "item 2 -3 1.5"
classnames(Infinity, -Infinity);                           // => "Infinity -Infinity"
classnames(0, -0, NaN, '', false, true, null, undefined);  // => ""
classnames(0, '0');                                        // => "0"
// the string is retained.
```

**Arrays and nested composition**

<!-- prettier-ignore -->
```javascript
classnames(['button', 'primary']);                         // => "button primary"
classnames('button', ['rounded', 2, false, null]);         // => "button rounded 2"
classnames(['button', 'primary'], ['large', 'rounded']);   // => "button primary large rounded"
classnames([], [0, false, null, undefined]);               // => ""
```

Arrays accept the same supported values as individual arguments:

<!-- prettier-ignore -->
```javascript
const fragments = ['button', ['primary'], { active: true }];

classnames(fragments);         // => "button primary active"
classnames(...fragments);      // => "button primary active"

const shared = ['rounded', { wide: true }];
classnames([shared, shared]);  // => "rounded wide rounded wide"
```

Traversal is iterative, so deeply nested finite arrays do not consume the JavaScript call stack. Only references on the current traversal path count as cycles. Dictionary values are tested for truthiness; they are not recursively traversed.

<!-- prettier-ignore -->
```javascript
const cyclic = ['button'];
cyclic.push(cyclic);

classnames(cyclic);            // => throws TypeError
```

There is no arbitrary nesting limit. Memory and output size still grow with the input. Getters and proxies can run caller code; this function cannot guarantee termination for inputs that keep changing themselves during traversal. Arrays use indexed element access, not custom iterators. Sparse slots normally contribute nothing, but an inherited indexed value is read just like ordinary array access. Array lengths are observed during traversal rather than snapshotted; avoid changing the traversed arrays from getters.

**Conditional classes**

Dictionary values use JavaScript truthiness, not a strict comparison with `true`.

<!-- prettier-ignore -->
```javascript
classnames({ active: true, disabled: false });               // => "active"
classnames({ active: 1, disabled: 0 });                      // => "active"
classnames({ active: [], visible: 'false', hidden: null });  // => "active visible"
classnames({ 'text-sm font-bold': true });                   // => "text-sm font-bold"
classnames({});                                              // => ""
```

Combine static classes, arrays and conditions:

<!-- prettier-ignore -->
```javascript
const isActive = true;
const isDisabled = false;
const size = 'large';

const className = classnames(
  'button',
  ['rounded', 'px-4'],
  `button-${size}`,
  {
    'button-active': isActive,
    'button-disabled': isDisabled
  }
);                             // => "button rounded px-4 button-large button-active"
```

Conditional expressions work as ordinary arguments too:

<!-- prettier-ignore -->
```javascript
const isLoading = true;
const isDisabled = false;

classnames('button', isLoading && 'loading', isDisabled && 'disabled');  // => "button loading"
```

**Whitespace and duplicates**

HTML class separators—TAB, LF, FF, CR and SPACE—are collapsed to one ordinary space and removed from the ends. Characters outside that set, including non-breaking spaces, are preserved.

<!-- prettier-ignore -->
```javascript
classnames('  button  ', '\tprimary\n', '\rlarge\f');  // => "button primary large"
classnames('button\tactive');                          // => "button active"
classnames(' \t\n\r\f ');                              // => ""
classnames('\u00a0button\u00a0');                      // => "\u00a0button\u00a0"
classnames('button\u00a0\u00a0active');                // => "button\u00a0\u00a0active"
classnames('button', 'button', { button: true });      // => "button button button"
```

This is deliberately not equivalent to applying JavaScript's broad `\s` matching or `.trim()`. See the [HTML ASCII whitespace definition](https://infra.spec.whatwg.org/#ascii-whitespace).

**Own properties and callback usage**

Only own enumerable string keys participate; inherited keys, symbols and non-enumerable properties are ignored. Null-prototype objects are supported. Keys follow ordinary JavaScript object enumeration order.

<!-- prettier-ignore -->
```javascript
const flags = Object.create({ inherited: true });
flags.active = true;

classnames(flags);             // => "active"

const isolatedFlags = Object.assign(Object.create(null), { selected: true });
classnames(isolatedFlags);     // => "selected"
```

When normalising an array of strings, wrap the call so the array callback's index and array arguments do not become additional resolver inputs:

<!-- prettier-ignore -->
```javascript
const values = ['  button  ', '\tlabel\n'];
const normalised = values.map(value => classnames(value));   // => ["button", "label"]
```

---

### `classnames.merge(...maps)`

Appends prepared CSS class strings by slot name. It returns a fresh object. Use a property
bag such as `{ root: 'button', label: 'caption' }`. A JavaScript `Map`'s entries are
not object properties, so they contribute nothing. Use [`classnames(...)`](#classnamesvalues) to prepare
conditional values before placing them in a slot. An empty string can introduce a slot but
leaves any earlier contribution intact. The CSS cascade determines which declarations win.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `...maps` | Non-array objects, `false`, `null` or `undefined` | Maps to combine, in order. Only own enumerable string-keyed entries with primitive string values contribute. The three sentinels are ignored. |

**Returns:** [`MergedClassNames<Keys>`](#exported-types) — a fresh mutable object inheriting from `Object.prototype`. Own entries contain normalised strings. Repeated keys append contributions in input order; an empty string can still create an own entry.

**Errors**

- `TypeError` for a whole-map argument other than a non-array object, `false`, `null` or `undefined`. The error identifies its argument position.
- Exceptions from own enumerable getters or proxy traps propagate unchanged.

**Examples**

<!-- prettier-ignore -->
```javascript
const base = { button: "btn", icon: "icon" };
const variant = { button: "primary" };
classnames.merge(base, variant);   // => { button: "btn primary", icon: "icon" }
```

**Basic merging**

<!-- prettier-ignore -->
```javascript
classnames.merge();                    // => {}
classnames.merge(null, undefined);     // => {}
classnames.merge({ button: 'btn' });   // => { button: "btn" }

classnames.merge(
  { button: 'btn', icon: 'icon' },
  { button: 'primary', label: 'label' }
);                                     // => { button: "btn primary", icon: "icon", label: "label" }

classnames.merge(
  { button: 'btn' },
  { button: 'primary' },
  { button: 'large' }
);                                     // => { button: "btn primary large" }
```

**Optional maps and filtered values**

<!-- prettier-ignore -->
```javascript
classnames.merge(
  null,
  { button: 'btn', count: 2, active: true, absent: undefined },
  undefined,
  { icon: 'icon', nested: { label: 'label' } }
);                                                                         // => { button: "btn", icon: "icon" }

classnames.merge({ button: 'btn' }, { button: null }, { button: false });  // => { button: "btn" }

classnames.merge({ button: '' });                                          // => { button: "" }
// an empty string is still a string value.
```

Conditional maps can use the same `condition && value` pattern as resolver arguments:

<!-- prettier-ignore -->
```javascript
const isActive = true;
const isDisabled = false;

classnames.merge(
  { button: 'btn' },
  isActive && { button: 'active' },
  isDisabled && { button: 'disabled' }
);                               // => { button: "btn active" }

classnames.merge(false, null, undefined);   // => {}
```

Invalid whole-map arguments throw instead of accidentally enumerating characters or array indices. The error identifies the argument position. This does not change filtering of non-string **property values**.

<!-- prettier-ignore -->
```javascript
classnames.merge('button');                                     // => throws TypeError
classnames.merge(['button']);                                   // => throws TypeError
classnames.merge({ button: 'btn' }, 0);                         // => throws TypeError
classnames.merge(true);                                         // => throws TypeError

classnames.merge({ button: ['btn'], icon: { active: true } });  // => {}
```

Non-array property bags, including class instances and null-prototype objects, are accepted. This is not a plain-object-only check. Only their own enumerable string-valued entries contribute; built-in containers such as `Map` are not unpacked.

**Normalisation and overlaps**

Every string contribution is normalised before combining it with earlier strings for that key. Empty contributions do not add separators, but an empty first entry is still retained as an own property.

<!-- prettier-ignore -->
```javascript
classnames.merge({ button: '  btn  ' });                             // => { button: "btn" }

classnames.merge({ button: '  btn  ' }, { button: '\tprimary\n' });  // => { button: "btn primary" }

classnames.merge({ button: '  btn  ' }, { button: '' });             // => { button: "btn" }

classnames.merge({ button: 'btn' }, { button: 'btn' });              // => { button: "btn btn" }
// duplicates are retained.

classnames.merge({ button: 'px-2' }, { button: 'px-4' });            // => { button: "px-2 px-4" }
// CSS conflicts are not resolved.
```

**Combining component styles without mutation**

<!-- prettier-ignore -->
```javascript
const base = Object.freeze({ button: 'btn', icon: 'icon' });
const variant = Object.freeze({ button: 'primary' });
const custom = { button: 'wide', label: 'caption' };

const styles = classnames.merge(base, variant, custom);  // => { button: "btn primary wide", icon: "icon", label: "caption" }

base.button;                                             // => "btn"
// the original map is unchanged.

const isDisabled = true;
classnames(styles.button, { disabled: isDisabled });     // => "btn primary wide disabled"
```

**Property safety**

Null-prototype inputs are accepted. Names such as `__proto__`, `constructor`, `toString`, and `hasOwnProperty` are preserved when supplied as own string-valued properties. The result still inherits from `Object.prototype`.

<!-- prettier-ignore -->
```javascript
const input = JSON.parse('{"__proto__":"base","button":"btn"}');
const result = classnames.merge(input, { ['__proto__']: 'extra' });

result['__proto__'];                                         // => "base extra"
Object.prototype.hasOwnProperty.call(result, '__proto__');   // => true
Object.getPrototypeOf(result) === Object.prototype;          // => true

const map = Object.assign(Object.create(null), { icon: 'icon' });
classnames.merge(map, { icon: 'small' });                    // => { icon: "icon small" }
```

Inherited getters are not read. Own enumerable getters are read once per visited property; exceptions propagate. Symbol keys and non-enumerable properties are ignored.

Because results are ordinary objects, use an ownership check when looking up dynamic or untrusted names:

<!-- prettier-ignore -->
```javascript
const result = classnames.merge({ button: 'btn' });
const key = 'toString';
const value = Object.prototype.hasOwnProperty.call(result, key) ? result[key] : undefined;   // => undefined
// inherited properties are not class-map entries.
```

### `classnames.dedupe(...values)`

Combines class names and keeps the first occurrence of each exact token.
Matching is case-sensitive and uses the same HTML ASCII separators as [`classnames()`](#classnamesvalues).
A false condition contributes nothing, so it leaves any earlier occurrence in place.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `...values` | Same as [`classnames()`](#classnamesvalues) | The class values to combine, in order. |

**Returns:** `string` — the normalised class-name string with unique tokens, or `""` when nothing contributes.

**Errors**

The same errors as [the resolver](#classnamesvalues) can occur, including `TypeError` for a cyclic array.

**Examples**

<!-- prettier-ignore -->
```javascript
classnames.dedupe('button active', ['button', { active: true, wide: true }]);   // => "button active wide"
classnames.dedupe('active', { active: false });                                 // => "active"
```

## Native function methods

These methods are inherited from `Function.prototype`; the following entries retain their argument-list, receiver and partial-binding contracts for both underlying functions.

### `classnames.call(thisArg, ...values)`

Combines class names into a single string. Accepts positional arguments. These are the ordinary function methods; `thisArg` does not affect class processing. The method requires a callable receiver, such as `classnames.call(...)` or [`classnames.merge.call(...)`](#classnamesmergecallthisarg-maps); extracting it and invoking it without a receiver throws `TypeError`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `thisArg` | `unknown` | Ignored by the resolver implementation. |
| `...values` | Supported resolver arguments | Arguments to process in order. |

**Returns:** `string`. The normalised class-name string, or `""` when no input contributes a class name.

**Errors**

- `TypeError` for a cyclic array.
- Getter and proxy-trap exceptions propagate unchanged.
- Getters can change traversed arrays; termination is not guaranteed for inputs that keep extending themselves.

**Examples**

<!-- prettier-ignore -->
```javascript
classnames.call(null, "button");   // => "button"
```

**Notes**

Bound functions process their bound arguments first.

---

### `classnames.apply(thisArg, values?)`

Combines class names into a single string. Accepts an argument array. These are the ordinary function methods; `thisArg` does not affect class processing. The method requires a callable receiver, such as [`classnames.call(...)`](#classnamescallthisarg-values) or [`classnames.merge.call(...)`](#classnamesmergecallthisarg-maps); extracting it and invoking it without a receiver throws `TypeError`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `thisArg` | `unknown` | — | Ignored by the resolver implementation. |
| `values?` | Array or array-like object of supported arguments, `null` or `undefined` | `undefined` | Supplies each indexed element as an argument; nullish means no additional arguments. |

**Returns:** `string`. The normalised class-name string, or `""` when no input contributes a class name.

**Errors**

- `TypeError` for a cyclic array.
- Getter and proxy-trap exceptions propagate unchanged.
- Getters can change traversed arrays; termination is not guaranteed for inputs that keep extending themselves.
- Native `apply` also rejects an unsupported argument-list value.

**Examples**

<!-- prettier-ignore -->
```javascript
classnames.apply(null, ["button"]);                  // => "button"
classnames.apply(null);                              // => ""
classnames.apply(null, { 0: "button", length: 1 });  // => "button"
```

**Notes**

JavaScript also accepts an array-like object with indexed entries and a `length`. The TypeScript overloads accept arrays or nullish arguments. Bound functions process their bound arguments first.

---

### `classnames.bind(thisArg, ...values)`

Creates a function with class values supplied in advance. These are the ordinary function methods; `thisArg` does not affect class processing. The method requires a callable receiver, such as [`classnames.call(...)`](#classnamescallthisarg-values) or [`classnames.merge.call(...)`](#classnamesmergecallthisarg-maps); extracting it and invoking it without a receiver throws `TypeError`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `thisArg` | `unknown` | Ignored by the resolver implementation. |
| `...values` | Supported resolver arguments | Arguments to supply before arguments passed to the returned function. |

**Returns:** `Function` — `(...values) => string`. A callable that processes the bound arguments before any arguments supplied later.

**Errors**

- Class inputs are not processed during binding.
- The returned call propagates the underlying resolver errors when invoked.

**Examples**

<!-- prettier-ignore -->
```javascript
const bound = classnames.bind(null, "button");
bound({ active: true });       // => "button active"
```

**Notes**

Bound arrays and maps are held by reference, so later mutations remain visible. Native binding does not copy the root helper properties. See [partial binding](#callbacks-argument-reflection-and-partial-binding).

---

### `classnames.merge.call(thisArg, ...maps)`

Combines named class maps into a new object. Accepts positional arguments. These are the ordinary function methods; `thisArg` does not affect class processing. The method requires a callable receiver, such as [`classnames.call(...)`](#classnamescallthisarg-values) or `classnames.merge.call(...)`; extracting it and invoking it without a receiver throws `TypeError`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `thisArg` | `unknown` | Ignored by the map implementation. |
| `...maps` | Supported map arguments | Arguments to process in order. |

**Returns:** [`MergedClassNames<Keys>`](#exported-types). A fresh ordinary object of normalised string entries.

**Errors**

- `TypeError` for a whole-map argument other than a non-array object, `false`, `null` or `undefined`. The error identifies its argument position.
- Exceptions from own enumerable getters or proxy traps propagate unchanged.

**Examples**

<!-- prettier-ignore -->
```javascript
classnames.merge.call(null, { button: "btn" });   // => { button: "btn" }
```

**Notes**

Bound functions process their bound arguments first.

---

### `classnames.merge.apply(thisArg, maps?)`

Combines named class maps into a new object. Accepts an argument array. These are the ordinary function methods; `thisArg` does not affect class processing. The method requires a callable receiver, such as [`classnames.call(...)`](#classnamescallthisarg-values) or [`classnames.merge.call(...)`](#classnamesmergecallthisarg-maps); extracting it and invoking it without a receiver throws `TypeError`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `thisArg` | `unknown` | — | Ignored by the map implementation. |
| `maps?` | Array or array-like object of supported arguments, `null` or `undefined` | `undefined` | Supplies each indexed element as an argument; nullish means no additional arguments. |

**Returns:** [`MergedClassNames<Keys>`](#exported-types). A fresh ordinary object of normalised string entries.

**Errors**

- `TypeError` for a whole-map argument other than a non-array object, `false`, `null` or `undefined`. The error identifies its argument position.
- Exceptions from own enumerable getters or proxy traps propagate unchanged.
- Native `apply` also rejects an unsupported argument-list value.

**Examples**

<!-- prettier-ignore -->
```javascript
classnames.merge.apply(null, [{ button: "btn" }]);                  // => { button: "btn" }
classnames.merge.apply(null);                                       // => {}
classnames.merge.apply(null, { 0: { button: "btn" }, length: 1 });  // => { button: "btn" }
```

**Notes**

JavaScript also accepts an array-like object with indexed entries and a `length`. The TypeScript overloads accept arrays or nullish arguments. Bound functions process their bound arguments first.

---

### `classnames.merge.bind(thisArg, ...maps)`

Creates a function with class maps supplied in advance. These are the ordinary function methods; `thisArg` does not affect class processing. The method requires a callable receiver, such as [`classnames.call(...)`](#classnamescallthisarg-values) or [`classnames.merge.call(...)`](#classnamesmergecallthisarg-maps); extracting it and invoking it without a receiver throws `TypeError`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `thisArg` | `unknown` | Ignored by the map implementation. |
| `...maps` | Supported map arguments | Arguments to supply before arguments passed to the returned function. |

**Returns:** `Function` — `(...maps) => MergedClassNames<Keys>`. A callable that processes the bound arguments before any arguments supplied later.

**Errors**

- Class inputs are not processed during binding.
- The returned call propagates the underlying map errors when invoked.

**Examples**

<!-- prettier-ignore -->
```javascript
const bound = classnames.merge.bind(null, { button: "btn" });
bound({ button: "primary" });  // => { button: "btn primary" }
```

**Notes**

Bound arrays and maps are held by reference, so later mutations remain visible. Native binding does not copy the root helper properties. See [partial binding](#callbacks-argument-reflection-and-partial-binding).

## Behaviour

The resolver and the merger treat objects differently:

<!-- prettier-ignore -->
| Input | [`classnames`](#classnamesvalues) | [`classnames.merge`](#classnamesmergemaps) |
| --- | --- | --- |
| String | Include its class names. | Rejected with `TypeError`. |
| Number | Include its string representation when truthy. | Rejected with `TypeError`. |
| Array | Recursively compose its values in order. | Rejected with `TypeError`. |
| Object / property bag | Include own enumerable string **keys** with truthy values. | Copy and combine own enumerable string **values**, keeping their keys. |
| `null` or `undefined` | Ignore. | Ignore. |
| Boolean | Ignore as a direct argument. | Ignore `false`; reject `true` with `TypeError`. |

<!-- prettier-ignore -->
```javascript
const values = { button: 'btn', active: true, hidden: false };

classnames(values);            // => "button active"
// includes qualifying keys.
classnames.merge(values);                 // => { button: "btn" }
// includes string values only.
```

Arrays can contain primitives, condition dictionaries, and further arrays. Cyclic arrays throw `TypeError`; repeated references that do not form a cycle remain valid. Bigints, symbols and functions are not supported resolver leaves; the runtime ignores them without coercing or executing them, and the declarations reject them when their types are known.

[`classnames()`](#classnamesvalues) and [`classnames.merge()`](#classnamesmergemaps) retain duplicates. [`classnames.dedupe()`](#classnamesdedupevalues) takes the same inputs as [`classnames()`](#classnamesvalues) and removes exact repeats after composition. Distinct tokens such as `p-2` and `p-4` both survive. The CSS cascade determines which declarations win.

### Function identity and public entry points

The ES module default import and CommonJS require share the same callable. Its
[`merge`](#classnamesmergemaps) and [`dedupe`](#classnamesdedupevalues) properties are enumerable, non-writable and non-configurable.

## TypeScript

Use TypeScript **4.7.2 or later** for CommonJS, ESM and Node16/NodeNext resolution; Bundler resolution requires **5.0.2 or later**. Older compilers lose useful narrowing for dynamic property lookups. These are consumer compiler requirements, separate from the development toolchain. Object literals, readonly inputs and interface-based property bags are accepted without requiring an index signature.

<!-- prettier-ignore -->
```typescript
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
const tokens = ['rounded', 'px-4'] as const;

classnames('button', tokens, flags);         // => "button rounded px-4 active"

const result = classnames.merge(classes, { button: 'primary' });
const button: string = result.button ?? '';  // => "btn primary"
```

### Exported types

<!-- prettier-ignore -->
| Type | Purpose |
| --- | --- |
| `ClassNamePrimitive` | `string`, `number`, `boolean`, `null`, or `undefined`. |
| `ClassNameArray<T>` | A readonly recursive array of supported resolver values. |
| `ClassNameDictionary<T>` | A readonly dictionary/property-bag input; `T` defaults to `Record<string, unknown>`. |
| `ClassNameValue<T>` | A primitive, recursive array, or dictionary resolver input. |
| `ClassNameMap<T>` | A readonly slot map for checking that values are strings, `false`, `null` or `undefined`. The merger still skips non-string entries in unannotated inputs. |
| `ClassNameMapInput<T>` | A merge input map, `false`, `null`, or `undefined`. |
| `MergedClassNames<Keys>` | Optional finite data keys; prototype members and dynamic lookups require narrowing. `Keys` defaults to `string`. |
| `MergeClassNames<BoundKeys>` | Callable merger, including typed `call`, `apply`, and `bind`. `BoundKeys` defaults to `never` and tracks partially bound keys. |
| `ResolveClassName` | Resolver call signatures for use as a plain callback. |
| `ClassNamesResolver` | The callable root resolver with readonly [`merge`](#classnamesmergemaps) and [`dedupe`](#classnamesdedupevalues) methods. |

Import types from the root package. Generic input types can describe a particular interface:

<!-- prettier-ignore -->
```typescript
import classnames, {
  type ClassNameArray,
  type ClassNameValue,
  type ClassNameMapInput,
  type MergedClassNames
} from 'go-classnames';

interface Flags {
  active: boolean;
}

interface Classes {
  button: string;
}

const tokens: ClassNameArray = ['button', false, 'rounded'];
const condition: ClassNameValue<Flags> = { active: true };
const optionalMap: ClassNameMapInput<Classes> = { button: 'btn' };

classnames(tokens, condition);               // => "button rounded active"
const result: MergedClassNames<'button'> = classnames.merge(optionalMap, { button: 'primary' });
const button: string = result.button ?? '';  // => "btn primary"
```

CommonJS TypeScript consumers can use equivalent namespace types:

<!-- prettier-ignore -->
```typescript
import classnames = require('go-classnames');

const value: classnames.ClassNameValue = ['button', 'rounded'];
const result: classnames.MergedClassNames<'button'> = classnames.merge({ button: 'btn' });

classnames(value);                           // => "button rounded"
const button: string = result.button ?? '';  // => "btn"
```

### Known keys, dynamic keys and prototype members

For finite input shapes, the merger retains the known string/number keys. Missing or filtered entries remain optional, even when an input interface declares a required string: a type cannot prove that a property is own and enumerable. Symbol keys are not included.

<!-- prettier-ignore -->
```typescript
import classnames from 'go-classnames';

const result = classnames.merge({ button: 'btn', filtered: 42 }, { icon: 'icon' });

const button: string = result.button ?? '';      // => "btn"
const icon: string = result.icon ?? '';          // => "icon"
const filtered: string = result.filtered ?? '';  // => ""

if (result.button !== undefined) {
  result.button.toUpperCase();                   // => "BTN"
}
```

The following block is typechecked but intentionally not executed:

```typescript typecheck-only
import classnames from 'go-classnames';

const result = classnames.merge({ button: 'btn' });

// @ts-expect-error: typo; no known "buton" key.
result.buton;

// @ts-expect-error: the property may not have contributed an own string.
const required: string = result.button;

// @ts-expect-error: map arguments are not arrays.
classnames.merge(['button']);
```

A genuinely dynamic dictionary cannot provide finite-key completion. Its arbitrary lookups are `unknown`, not always `string | undefined`: the ordinary output object can also expose inherited functions or objects. Prototype names such as `toString`, `constructor`, and `__proto__` likewise require narrowing, even for finite shapes. An ownership check distinguishes map entries; a string guard makes the value safe to consume.

<!-- prettier-ignore -->
```typescript
import classnames, { type MergedClassNames } from 'go-classnames';

const source: Record<string, string> = { button: 'btn' };
const result: MergedClassNames = classnames.merge(source);
const key: string = 'toString';
const candidate = Object.prototype.hasOwnProperty.call(result, key) ? result[key] : undefined;
const className = typeof candidate === 'string'
  ? candidate
  : '';                        // => ""

const special = classnames.merge({ toString: ' custom ' });
const ownClassName = typeof special.toString === 'string'
  ? special.toString
  : '';                        // => "custom"
```

Do not call instance methods such as `result.hasOwnProperty(...)` on class maps; an own class string can shadow them. Use `Object.prototype.hasOwnProperty.call(result, key)` and other static object operations; this form also works on the declared Node.js 8 runtime baseline. A nullish fallback alone is not a string check for arbitrary/prototype lookups.

Key inference describes the keys actually supplied; it cannot identify a typo in an input map without an application-specific schema. Constrain component slots where appropriate:

<!-- prettier-ignore -->
```typescript
import classnames from 'go-classnames';

type Slot = 'button' | 'icon';
const overrides: Partial<Record<Slot, string>> = {
  button: 'primary'
};

classnames.merge({ button: 'btn' }, overrides).button;  // => "btn primary"
```

### Callbacks, argument reflection and partial binding

Interface inputs work through direct calls, `call`, `apply`, and `Parameters`. Partial binding of a merger keeps both the already-bound keys and the keys supplied later. Binding a resolver returns a resolver callable; native function binding does not copy the root helper properties.

The resolver and merger can be called without a receiver. Their native `call`, `apply`, and `bind` methods still require a callable receiver: use [`classnames.merge.apply(...)`](#classnamesmergeapplythisarg-maps), for example. Extracting [`classnames.merge.apply`](#classnamesmergeapplythisarg-maps) and invoking it alone throws `TypeError`. This method receiver is separate from the ignored `thisArg` argument.

<!-- prettier-ignore -->
```typescript
import classnames, { type ResolveClassName } from 'go-classnames';

interface Flags { active: boolean }
interface Styles { button: string }
const flags: Flags = { active: true };
const styles: Styles = { button: 'btn' };
const resolver: ResolveClassName = classnames;

resolver.call(null, flags);                                  // => "active"
resolver.apply(null, ['button', flags]);                     // => "button active"
const argumentsForResolver: Parameters<typeof resolver> = [flags];
resolver(...argumentsForResolver);                           // => "active"

classnames.merge.call(null, styles, false).button;                      // => "btn"
classnames.merge.apply(null, [styles]).button;                          // => "btn"
const argumentsForMerge: Parameters<typeof classnames.merge> = [styles];
const reflected = classnames.merge(...argumentsForMerge);
Object.prototype.hasOwnProperty.call(reflected, 'button');   // => true

const mergeButton = classnames.merge.bind(null, styles);
const result = mergeButton({ icon: 'icon' });
result.button;                                               // => "btn"
result.icon;                                                 // => "icon"
```

Keep inference for the strongest checks. Broad annotations such as `object`, `any`, or reflected argument arrays lose information about concrete input kinds or keys; no structural declaration proves runtime ownership or enumerability. The merger still validates whole-map inputs at runtime.

An argument array can also be optional. Nullish argument lists supply no arguments, while a bound merger retains its bound keys:

<!-- prettier-ignore -->
```typescript
import classnames from 'go-classnames';

function optionalClasses(values?: readonly ['button', { active: boolean }] | null) {
  return classnames.apply(null, values);
}
function optionalStyles(maps?: readonly [{ icon: string }] | null) {
  return classnames.merge.bind(null, { button: 'btn' }).apply(null, maps);
}

optionalClasses(['button', { active: true }]);   // => "button active"
optionalClasses(null);                           // => ""
optionalStyles([{ icon: 'icon' }]).icon;         // => "icon"
optionalStyles(undefined).button;                // => "btn"
```

Unsupported leaves remain rejected when their types are known:

```typescript typecheck-only
import classnames from 'go-classnames';

// @ts-expect-error: functions are not resolver inputs.
classnames(() => 'button');

// @ts-expect-error: nested functions are not supported either.
classnames(['button', [() => 'primary']]);

// @ts-expect-error: apply retains input validation.
classnames.merge.apply(null, [['button']]);

// @ts-expect-error: true is not an optional-map sentinel.
classnames.merge(true);
```

## Performance

Zero-argument and single-primitive resolver calls bypass the generic token collector. Already-normalised strings return without replacement. Short dirty strings use an HTML-separator character scan; longer dirty strings retain native replacement, which performs better for large separator runs. When a short input only needs its boundaries trimmed and the remaining span is sizeable, a second native check returns that span without another JavaScript character scan. Tiny inputs avoid this extra check. The 128-code-unit minimum trimmed span and 256-code-unit short-input cutoff are tuning details, not API limits or universal performance optima.

The merger avoids a redundant result-ownership check while reading the first map. Input ownership is still checked before reading values, and inherited-name collisions still use explicit data properties. Every contribution is normalised once, then appended without rescanning accumulated strings.

Flat arrays avoid traversal containers; nested arrays retain iterative, path-aware cycle detection. No mutable-input cache, global result cache, changed validation, or weakened safety checks were introduced. Keep unchanged style combinations outside frequently repeated work:

<!-- prettier-ignore -->
```javascript
const base = { button: 'btn', icon: 'icon' };
const variant = { button: 'primary' };
const styles = classnames.merge(base, variant);

function getButtonClassName(isDisabled) {
  return classnames(styles.button, { disabled: isDisabled });
}

getButtonClassName(false);     // => "btn primary"
getButtonClassName(true);      // => "btn primary disabled"
```

Only reuse a merged result while its contributing styles remain unchanged. No cache is retained for mutable caller input.

```sh
npm run benchmark

npm run benchmark -- --baseline /path/to/baseline/src/index.cjs --output ./benchmark-results.json

# Measure full output consumption separately from output production.
npm run benchmark -- --mode consume --rounds 7

# Focus a local measurement without changing the correctness test suite.
npm run benchmark -- --filter "Merge" --scale 1
```

The benchmark covers 36 scenarios in two modes, including trim-only and separator-heavy inputs around both normalisation strategy boundaries. `produce` reads every result's string lengths; `consume` additionally reads every character, including every own map entry. Prebuilt changing input pools, warm-up, alternating implementation order, output-equivalence checks and all raw samples make comparisons easier to inspect. Reports include median absolute deviation and batch duration, not just a single speedup ratio. Input construction and application rendering are not timed. `--rounds` takes an odd integer from 3 to 51; `--scale` adjusts repetitions, not the input shape.

See the [historical benchmark results](https://github.com/fishgoldworks/go-classnames/blob/main/docs/BENCHMARKS.md) for measurements against an earlier internal draft, including unchanged and slower cases. Small differences are noise-sensitive. These are local microbenchmarks, not allocation measurements, portable guarantees, or whole-application speedups. Median absolute deviation describes sample spread; it is not a confidence interval. Short timed batches or unstable samples warrant longer runs (`--scale`) and fresh processes before drawing conclusions. No unstable timing threshold is used as a correctness gate.
