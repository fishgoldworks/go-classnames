# Repository guidance

- Keep authored runtime and tests in JavaScript. TypeScript is limited to declarations and consumer type fixtures.
- Preserve null-prototype and shadowed `hasOwnProperty` support.
- Preserve the callable default export and its immutable, enumerable `merge` property.
- Keep CommonJS, ESM, root, and helper subpath exports on the same runtime function identities.
- Keep the runtime dependency-free and run `yarn test` plus a packed consumer smoke check before release work.
