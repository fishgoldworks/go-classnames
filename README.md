# @fishgold/go-classnames

Resolve strings, shallow arrays, and truthy dictionary keys into a normalized class-name string:

```js
import classnames from '@fishgold/go-classnames';

classnames('button', ['active'], { disabled: false }); // "button active"
```

Merge maps of named class strings with the immutable `merge` helper:

```js
classnames.merge({ button: 'btn' }, { button: 'primary' });
// { button: 'btn primary' }
```

The explicit `resolveClassName` and `mergeClassNames` subpaths work in CommonJS and ESM. All entry points share the same runtime helper identities.

Build and validate independently with `yarn test`. Create a package archive with `yarn pack --out ./artifacts/fishgold-go-classnames-0.1.0.tgz`.

The tested development toolchain is Node.js 24.20.0 and Yarn 4.6.0. This is not a claimed consumer runtime minimum.
