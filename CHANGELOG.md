# Changelog

## 1.2.2

- Refreshed the browser bundle links and script-tag example for this version.

## 1.2.1

- Add npm search keywords for CSS class composition, merging and deduplication.

## 1.2.0

First public release of `go-classnames`.

- Resolve strings, truthy numbers, condition objects and recursive arrays into class-name strings. Normalize HTML ASCII separators while preserving token order and duplicates; reject array cycles.
- Merge class maps without mutating inputs, normalize each string contribution once and safely handle inherited-name collisions.
- Deduplicate exact class tokens on demand with `classnames.dedupe()`, preserving first occurrence.
- Provide the same callable through CommonJS and the ES module default export, with immutable `merge` and `dedupe` methods.
- Provide a TypeScript slot-map type for validating prepared CSS class strings before merging.
- Include TypeScript declarations with finite-key inference, nullable argument-list support and native call/apply/bind contracts. Support TypeScript 4.7.2 or later, or 5.0.2 for Bundler resolution.
- Ship readable and minified standalone browser bundles, embedded-source maps, licence notices and runnable script-tag examples.
- Run without runtime dependencies. Support CommonJS on Node.js 8.0.0+, and native ESM on Node.js 12.17.0+ within 12.x or 13.7.0+.
