# Contributing to Go Classnames

`npm run build` produces a complete distribution before replacing prior output. A failed preparation leaves the previous distribution available; replacement failures attempt rollback and retain/report recovery files if rollback fails.

The private development manifest has no public export map. The build creates an ignored link from `node_modules/go-classnames` to `package/`, so development tests and examples use the generated consumer manifest's exports. Repeated builds reuse that link; an existing installation or a link to another checkout is reported and left untouched. Installed-package verification still installs the actual tarball in an isolated directory.

Edit `scripts/README.template.md` and `scripts/API.template.md`. `npm run build` regenerates both documents before assembling the consumer package; use `npm run docs` for documentation-only updates. The README takes its resolver and merger rows from the API reference. The reference also documents the specialised TypeScript signatures for native `call`, `apply` and `bind`. `npm run test:docs` checks both generated documents, shared README structure, navigation, public API reference coverage and executable Markdown/JSDoc examples. Installed-package checks repeat the README, link, reference and example checks on the shipped documents.

`npm run verify` checks documentation freshness, runs the runtime coverage and type suites, and validates the distribution and installed package. By default it exports the tested tarball and its SHA-512 sidecar to `artifacts/` after validation passes. The [release validation](#release-validation) steps cover archive selection, browser checks, checksums and recovery.

The project pins its development dependencies and uses npm with the checked-in `package-lock.json`. Install dependencies on the operating system where you will run them; do not copy `node_modules` between platforms.

```sh
npm ci
npm test
npm run verify
```

Use `npm ci` to reproduce the locked dependency tree. Pass script arguments after `--`, for example `npm run verify -- --artifact-dir ./artifacts`.

| Command                     | Purpose                                                                                                                                                                                       |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run build`             | Syntax-check and load staged CJS/ESM modules, then rebuild `package/` from source and declarations.                                                                                           |
| `npm run test:types`        | Check NodeNext, stricter indexed access and Bundler resolution. Build first.                                                                                                                  |
| `npm run test:docs`         | Check both generated documents, links and reference coverage; execute Markdown/JSDoc examples, check outputs and compile TypeScript examples. Build first.                                    |
| `npm test`                  | Build, then run every runtime/tooling test through Node's built-in runner, including the original resolver and merger cases.                                                                  |
| `npm run coverage`          | Build and enforce 100% line, branch and function coverage of the four CJS runtime files.                                                                                                      |
| `npm run test:mutations`    | Build and check that public tests detect 16 selected intentional runtime regressions in disposable copies.                                                                                    |
| `npm run test:package`      | Install an explicit `--tarball` (or pack the current built package) into a temporary consumer, then check exports, runtime behaviour, declarations and minified browser bundles. Build first. |
| `npm run test:tree-shaking` | Create and execute browser bundles without Node globals. Build first.                                                                                                                         |
| `npm run verify`            | Run the full build, docs, coverage, type, artefact, mutation and packed-consumer gate.                                                                                                        |
| `npm run test:browser`      | Run shipped readable/minified UMD files and the README example in Chromium, Firefox and WebKit.                                                                                               |
| `npm run verify:all`        | Run `verify` and the required real-browser check.                                                                                                                                             |
| `npm run benchmark`         | Compare runtime performance; refuse stale JavaScript; record module fingerprints, raw samples and output comparisons. Build first.                                                            |

Runtime coverage includes deterministic generated inputs checked against independent oracles, property-name edge cases, frozen inputs, and module load orders. Consumer fixtures cover accepted and rejected TypeScript inputs. Tooling tests also verify that wrong README outputs fail, supported language aliases are checked, and repository-only checks are not copied into consumer packages. Coverage percentages measure exercised code; the selected mutation checks measure detection of those particular regressions. Neither proves correctness for every JavaScript object or host environment. See the repository's `TESTING.md` for test scope and example-annotation conventions.

`test:types` also checks a minimal ES2017 library/target configuration with library checking enabled. Declaration compilation and emitted-consumer execution remain separate checks; the former does not establish historical Node.js or browser runtime support.

The unbundled build copies the ES2017 modules without transforming them, preserving runtime identities and source line numbers. The standalone UMD browser files have embedded-source maps; the copied module entries retain their original line numbers. Syntax, declaration-copy or staged module-load failures leave the previous `package/` intact. The build loads both root entry points before promotion and checks that they return the same callable. Replacement failures restore the previous package; failed rollback retains and reports the backup. Cleanup failures preserve the primary error. Cleanup can fail after successful replacement: the command then fails while the new package remains installed. Read the reported cleanup paths before retrying.

Standalone browser files are built with esbuild, preserving the callable API and its merge method. Install the pinned engines with `npx playwright install chromium firefox webkit`; `npm run test:browser -- --tarball /path/to/package.tgz` tests both files and the README example. Consumer-bundler tests additionally use esbuild with minification and tree-shaking. Set `CLASSNAMES_BROWSER` to a Chrome/Chromium executable to additionally run them in that browser. CI targets Node.js 22 and 24 on Linux and Windows, with declaration checks using TypeScript 4.7.2, 5.0.2, 5.8.3 and 6.0.3. These targets do not constitute a cross-browser compatibility guarantee.

## Shared README validation

The README links to this guide in the repository. The guide and `AGENTS.md` stay in the source checkout.

Refresh `scripts/lib/check-library-readme.cjs` from `Instructions/check-library-readme.cjs` in the shared workspace without modifying its bytes. `test:docs` runs the checker in `--repository` mode, and the installed-package gate uses `--package`. The library also checks navigation, API-reference coverage and executable examples.

With no configured Git remote, remote ownership remains unverified. These checks cover local metadata and documentation.

## Release validation

Export the exact tarball that passed consumer and real-browser checks:

```sh
npm run verify:all -- --artifact-dir ./artifacts
```

This writes the tested `.tgz` and its SHA-512 integrity string after all required checks pass. Validation failures preserve the previous verified pair. Export failures trigger rollback, with recovery paths reported if restoration fails. Cleanup can fail after promotion, in which case the command fails and leaves the newly verified pair in place.

Use the existing archive path to rerun the full gate in place.

```sh
npm run verify:all -- --tarball ./artifacts/go-classnames-1.2.1.tgz
```

Keep the archive outside `package/`, which the build replaces. If a companion `.integrity.txt` exists, verification checks it before running the gates. The installed package must match the current build byte for byte. CI checks the producer's digest before reusing its archive across the Windows, Linux, runtime and TypeScript jobs. Publish the exact verified archive and record its digest, checks and environment limitations in the release evidence and shared tracker.

`npm run pack:package` writes an unverified archive under `artifacts/unverified/`. For another destination, pass `--artifact-dir` and choose a directory without an archive or integrity sidecar for that version. The private source checkout rejects direct packing and publication.

When native bundler tooling is unavailable, an explicit partial diagnostic is available:

```sh
node scripts/test-package.mjs --skip-bundle
```

**This skips browser bundling and is not release validation.** The `verify` command refuses the skip option.

## Supported environments

CommonJS consumers require Node.js 8.0.0 or later. Unflagged native ESM supports Node.js 12.17.0+ within 12.x, or 13.7.0+. Consumer declarations require TypeScript 4.7.2 or later; Bundler resolution requires TypeScript 5.0.2 or later. Contributor commands require Node.js 22.16.0 or later.

## Executable formatting and lint

`npm run lint` runs the recommended ESLint and TypeScript correctness rules with zero warnings. `npm run format:check` checks maintained code, nested JSON/YAML, Markdown and configuration; `npm run format` applies the shared Prettier style. Both checks are required by `verify` and CI. Generated consumer files are excluded from direct formatting; canonical Markdown generation retains the aligned executable examples. Local `prettier-ignore` comments before example fences preserve result-comment alignment, including JavaScript inside the Browser HTML fence. Preserve user experimentation directories named `temp` or `.tmp` at any depth, including `src/temp/`; exclude them from build/package inputs and recursive lint, formatting, test and coverage discovery.

Scoped exceptions preserve compiler-only inferred-type bindings/member access, explicit call/apply regression fixtures, mutable numeric-key inference and `keyof Object` prototype-member modelling. These tests would lose their intended contract if mechanically rewritten to satisfy style rules. CommonJS import-equals remains supported. Review exceptions when their owning contracts change.

Select an external compiler with `CLASSNAMES_TSC=/path/to/typescript/lib/tsc.js npm run test:types`. Declaration checks, executable documentation examples and compiled installed-consumer compatibility checks honour the same override. The runner checks the same inference and rejection fixtures against an isolated package, preserves exact optional properties both ways, and runs emitted CommonJS and ESM consumers. The package check repeats these fixtures against the installed tarball. Run the full TypeScript 4.7.2/5.0.2/5.8.3/6.0.3 matrix before release.
