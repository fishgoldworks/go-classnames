# Repository instructions

## Read first

- Read the [development guide](CONTRIBUTING.md) for current commands and release procedures.
- Read [test strategy and regression requirements](docs/project-testing.md) and the [full API reference](docs/API.md) before changing their contracts.

## Shared workflow

In the shared Projects workspace, use `Instructions/library-review.md` for library reviews and `Instructions/library-release.md` for release preparation. Follow the applicable engineering and agent task execution standards in `Libs/engineering-playbook`.

Start each commit subject with a capitalised imperative verb, such as `Update API examples`.

## Local constraints

- Keep authored runtime and tests in JavaScript. TypeScript is limited to declarations and consumer type fixtures.
- Preserve the MIT licence and copyright notice. Keep temporary review reports and logs outside the library.
- Preserve null-prototype and shadowed `hasOwnProperty` support, the callable default export and its immutable, enumerable `merge` property.
- Keep the CommonJS and ESM root exports on the same callable identity, and keep the runtime dependency-free.
- Preserve user experiments in `temp/` and `.tmp/` at any depth; exclude them from source review, build/package inputs and recursive validation discovery. Ignore `.build-*`, dependency directories and generated package archives during source review.

## Validation

- Follow every [regression and release requirement](docs/project-testing.md#regression-and-release-requirements), including the TypeScript 4.7.2/5.0.2/5.8.3/6.0.3 matrix, executable examples and hot-path checks.
- Run `npm test`, a packed-consumer smoke check and `npm run verify` before release work. A skipped bundle check is not release validation; `verify:all` adds real-browser validation.

## Completion requirements

- Keep generated documentation fresh and report checks actually executed, their limitations and any unverified environments.
- Preserve the benchmark reporting and process-isolation requirements in [performance evidence](docs/project-testing.md#performance-evidence).
