# Tests and performance verification

The public API is exercised through package imports. Authored runtime files remain JavaScript; TypeScript files describe the public API or test consumer compilation.

## Validation ownership

The [development guide](../CONTRIBUTING.md) owns setup, current commands,
runtime requirements and release gates. Run `npm test` for ordinary development
and `npm run verify` for the complete non-browser gate. This guide owns test strategy,
regression obligations and documentation annotation conventions.

Coverage enforces 100% lines, branches and functions for the four CJS runtime
implementation files. It does not measure documentation, declarations, build
scripts, every module wrapper or every possible input. Runtime coverage uses
Node's built-in test runner; no coverage dependency is added.

`test:mutations` first requires the unmodified public tests to pass in a disposable package. It then introduces 16 selected, syntax-valid mistakes one at a time and requires public assertion failures. A timeout or failed baseline is an infrastructure failure, not a detected regression. The source and working distribution are never mutated. The disposable baseline copies the entire generated consumer package, including legacy CommonJS shims and future packaged public files; copying only `dist/` is not sufficient. Exact mutation targets fail loudly if they become stale after future refactoring.

The selected mistakes cover primitive truthiness, skipped normalisation, nested condition objects, active-path cleanup, hidden cycles, inherited conditions/maps, first-map normalisation, overwritten overlaps, false sentinels, empty contributions, broad Unicode whitespace matching, lost token characters and both medium-string fast-path safeguards. **This is a finite regression exercise, not an exhaustive mutation score.**

```sh
npm run test:mutations -- --output ./mutation-results.json
```

## Test boundaries

| Area             | What is checked                                                                                                                                                                                                           |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime          | Ordinary, frozen and null-prototype inputs; recursive arrays; cycles versus repeated references; live indexed access; getter order and exceptions; prototype-name safety; module identity and the immutable merge method. |
| Normalisation    | All UTF-16 code units, independent generated oracles, empty/dirty/canonical cases, both strategy boundaries and repeated calls across strategies.                                                                         |
| Types            | CJS/ESM, NodeNext/Bundler and strict indexed access; accepted/rejected inputs; finite/dynamic/prototype keys; call/apply/bind.                                                                                            |
| Documentation    | Example execution, annotated results/errors, compiler-positive/negative snippets and tests of the example checker itself.                                                                                                 |
| Tooling          | Build recovery, benchmark configuration/statistics, test discovery and separation of repository-only checks from installed-consumer checks.                                                                               |
| Packed consumers | Actual npm tarball installed without a source symlink; only public API tests and declaration fixtures are copied.                                                                                                         |
| Browser bundles  | Minified/tree-shaken imports and normalisation paths. The shipped UMD files and README example run in Chromium, Firefox and WebKit through `test:browser`; `verify:all` also retains consumer-bundler Chromium checks.    |

Repository-only tests belong under `test/tooling/`; build recovery tests stay in `test/build.test.cjs`. They must not be copied to an installed consumer where repository scripts and development dependencies intentionally do not exist. Both discovery paths are tested.

The TypeScript suite also compiles CJS/ESM consumer fixtures with an ES2017-only library and target and `skipLibCheck: false`. It checks that broad `Function` inputs are rejected while callable property values remain permitted. Compilation does not establish Node.js 8 runtime support. All JavaScript tests, including the original resolver and merger cases, run through Node's built-in test runner.

## Documentation annotation conventions

Use `javascript` or `typescript` fences for examples with executable assertions. Put `// => value` or `// => throws ErrorType` immediately after the expression or initialised identifier declaration. Keep explanatory prose in a separate comment. The checker also accepts the older language aliases and literal/`TypeError:` annotations for regression fixtures.

JSX recipes in `jsx` fences receive a syntax check. The browser suite executes the README script-tag example with both standalone bundles.

Align result comments within each related example group at the smallest even column of at least 32 that leaves two spaces after its longest code line. Wrapped calls may put the expectation on the closing line. An explicit annotation that cannot be instrumented is an error. These are executable trusted repository examples, not a sandbox for untrusted code.

Source and instrumented syntax diagnostics are checked before execution; transpiler recovery is not accepted as valid documentation.

Only TypeScript may use `typecheck-only`. Such blocks are still compiled; they are not executed. JavaScript with that marker fails rather than silently skipping verification. Compiler-negative snippets use `@ts-expect-error`.

```sh
node scripts/test-examples.mjs --readme ./README.md
```

By default the checker reads the [README](../README.md), the [API reference](API.md) and public source JSDoc examples. Package validation repeats it against the installed tarball using `CLASSNAMES_PACKAGE_ROOT`. The generator checks all local links and each distinct public operation’s detailed entry, retaining the native `call`, `apply` and `bind` forms. The README must include exactly one generated API summary. TypeScript documentation examples also compile with the ES2017 standard library to catch unsupported newer built-in APIs. JavaScript examples follow the same advertised host requirements. The docs badge reports public API reference coverage. Maintainer workflow details are in the [development guide](../CONTRIBUTING.md).

The checker tests include deliberately wrong values, negative infinity, quoted dashes, explicit expressions, language aliases and invalid skip markers. Ordinary unannotated prose remains prose; the checker is not a general-purpose Markdown verifier. All example blocks must remain syntactically valid.

## Performance evidence

The benchmark is separate from correctness tests. Run it after tests/compilers have stopped, using the same public behaviour on both implementations. Inputs are prebuilt; some scenarios vary across pools of 32 inputs. The time includes loop/call/result-consumption overhead, not input construction or application rendering.

Reports keep all samples, medians, minimum/maximum, median absolute deviation and batch durations. MAD is descriptive spread, not a confidence interval. Very short batches, noisy runs and changing engines require longer or repeated experiments. No timing threshold gates correctness or a release. See the [historical benchmark results](BENCHMARKS.md) for the recorded measurements and trade-offs.

`npm run benchmark` refuses to measure generated `package/dist` JavaScript when its CJS/ESM modules differ from authored `src` or are missing. Run `npm run build` first. JSON reports include a SHA-256 fingerprint of all current runtime modules, a fingerprint of the selected baseline entrypoint (not its dependency graph), and an explicit `outputComparison` status. Without `--baseline`, the benchmark does not independently check output equality; run the correctness tests separately. Benchmarks do not measure heap allocation or establish resource limits.

## Release limitations

Use `npm run verify` for the complete build/test/installed-consumer/browser-bundle gate, and `npm run verify:all` to include standalone real browsers before exporting the candidate. Validation failure must not replace an existing release artefact. Cleanup failure after successful export fails the command but leaves the newly verified artefact in place. `npm run pack:package` alone creates an unverified candidate. `node scripts/test-package.mjs --skip-bundle` is only a diagnostic. It does not approve a release and cannot export a verified publication artefact.

Use the [development guide](../CONTRIBUTING.md#release-validation) for current release commands. Record executed checks and unverified environments in the external release evidence. The CI configuration is not proof that remote jobs have run.

`npm run test:runtime -- --node /path/to/node --tarball /path/to/package.tgz` installs an exact supplied tarball and runs JavaScript and compiled TypeScript consumers using the selected runtime. Add `--esm` to check native imports. The runner prints the SHA-256, fails missing tarballs, and requires completion markers from all consumers. CI shares one verified tarball between runtime jobs.

## Regression and release requirements

- Run `npm run verify`; it tests a real installed tarball and minified browser bundles. A skipped bundle check is not release validation.
- Add Node regression files as `test/**/*.test.cjs`; the runner discovers them.
- Keep shared declarations in `types/shared.d.cts`. Check CJS/ESM interfaces, recursive array acceptance and invalid nested leaves, broad `Function` inputs, and absent results with TypeScript 4.7.2, 5.0.2, 5.8.3 and 6.0.3. Run the additional ES2017-lib compiler fixture without treating compilation as Node.js 8 execution.
- Normalise every merge string contribution exactly once; concatenate normalised overlaps without rescanning accumulated text. Non-string property values do not clear existing strings. Reject invalid whole-map values; accept `false`/`null`/`undefined` sentinels.
- Preserve ordinary result prototypes; explicit data-property creation protects inherited-name collisions. Check ownership before reading input values.
- Benchmark both canonical and noncanonical input after changing hot paths. Do not enforce unstable microbenchmark thresholds in CI.

- Keep finite output key inference, prototype/dynamic lookup narrowing, nullable argument-list inference, and call/apply/bind compiler regressions intact. Native function methods require a callable receiver; detaching a method and invoking it without one must fail type checking and throw at runtime.
- Edit `scripts/README.template.md` and `scripts/API.template.md`, then regenerate both documents with `npm run docs`. Keep README, full-reference and public JSDoc examples executable via `npm run test:docs`; mark deliberate compiler-error examples as `typescript typecheck-only`. Include the full API document in the installed package checks.

- Run `npm run coverage` and `npm run test:mutations` when changing runtime fast paths. Coverage and targeted mutations do not prove exhaustive correctness.
- Keep tooling tests under `test/tooling/`; installed consumers run only public API regressions.
- Use `// => value` and `// => throws ErrorType` for documentation results. Align related examples at the smallest even column of at least 32 that leaves two spaces after the longest code line. Only TypeScript may use `typecheck-only`. Follow the [documentation annotation conventions](#documentation-annotation-conventions).
- Benchmark in a separate idle process after verification, not concurrently with test/compiler jobs. Retain dispersion and slower cases in reports.
