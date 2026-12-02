// Execute README, full-reference and public JSDoc examples, including installed packages.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { root, require, runNode } from './lib/run.mjs';
import { parseExpectation } from './lib/readme-expectation.cjs';
const ts = require('typescript');
const args = process.argv.slice(2);
assert.ok(
  args.length === 0 || (args.length === 2 && args[0] === '--readme' && !args[1].startsWith('--')),
  'Usage: node scripts/test-examples.mjs [--readme <file>]'
);
const packageRoot = process.env.CLASSNAMES_PACKAGE_ROOT ? path.resolve(process.env.CLASSNAMES_PACKAGE_ROOT) : root;
const documents = args.length
  ? [path.resolve(args[1])]
  : ['README.md', 'docs/API.md'].map((name) => path.join(packageRoot, name));
let text = (await Promise.all(documents.map((file) => readFile(file, 'utf8')))).join('\n');
if (!args.length) {
  for (const name of ['resolveClassName.cjs', 'mergeClassNames.cjs']) {
    const source = await readFile(path.join(packageRoot, 'src', name), 'utf8');
    for (const comment of source.matchAll(/\/\*\*([\s\S]*?)\*\//g)) {
      const prose = comment[1]
        .split('\n')
        .map((line) => line.replace(/^\s*\* ?/, ''))
        .join('\n');
      for (const example of prose.matchAll(/@example[^\S\n]*\n([\s\S]*?)(?=\n@\w|$)/g)) {
        text += '\n```javascript\n' + example[1].trim() + '\n```\n';
      }
    }
  }
}
const blocks = [
  ...text.matchAll(/^```(js|javascript|jsx|ts|typescript)(?:[ \t]+(typecheck-only))?\r?\n([\s\S]*?)^```[ \t]*$/gm)
];
assert.ok(blocks.length > 0, 'No README JavaScript, JSX or TypeScript examples found.');
const temp = await mkdtemp(path.join(packageRoot, '.examples-'));
let failed = false;
let failure;
let executedBlocks = 0;
let jsxBlocks = 0;
let verifiedOutputs = 0;
const typeFiles = [];

function topLevelBindings(file) {
  const names = new Set();
  function binding(name) {
    if (ts.isIdentifier(name)) names.add(name.text);
    else for (const item of name.elements) if (ts.isBindingElement(item)) binding(item.name);
  }
  for (const statement of file.statements) {
    if (ts.isImportDeclaration(statement) && statement.importClause) {
      const clause = statement.importClause;
      if (clause.name) names.add(clause.name.text);
      if (clause.namedBindings) {
        if (ts.isNamespaceImport(clause.namedBindings)) names.add(clause.namedBindings.name.text);
        else for (const specifier of clause.namedBindings.elements) names.add(specifier.name.text);
      }
    } else if (ts.isImportEqualsDeclaration(statement)) names.add(statement.name.text);
    else if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) binding(declaration.name);
    } else if (statement.name && ts.isIdentifier(statement.name)) names.add(statement.name.text);
  }
  return names;
}

try {
  const harnessFile = path.join(temp, 'harness.cjs');
  await writeFile(
    harnessFile,
    `
    const assert = require('node:assert/strict');
    const passed = new Set();
    module.exports = {
      passed,
      __expect(actual, expected, label) {
        assert.deepStrictEqual(actual, expected, label);
        passed.add(label);
      },
      __throws(callback, name, label) {
        assert.throws(callback, error => error?.name === name, label);
        passed.add(label);
      }
    };
  `
  );
  const harness = require(harnessFile);
  for (let i = 0; i < blocks.length; i++) {
    const [, spelling, mode, source] = blocks[i];
    const language = spelling === 'javascript' ? 'js' : spelling === 'typescript' ? 'ts' : spelling;
    assert.ok(
      mode !== 'typecheck-only' || language === 'ts',
      `README block ${i + 1}: typecheck-only is only valid for TypeScript examples.`
    );
    const extension = language === 'jsx' ? 'jsx' : 'ts';
    const file = ts.createSourceFile(`example-${i + 1}.${extension}`, source, ts.ScriptTarget.Latest, true);
    assert.equal(
      file.parseDiagnostics.length,
      0,
      `README block ${i + 1}: syntax error: ${file.parseDiagnostics
        .map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'))
        .join('; ')}`
    );
    if (language === 'jsx') {
      jsxBlocks++;
      continue;
    }
    const bindings = topLevelBindings(file);
    const imports = bindings.has('classnames') ? '' : "import classnames from 'go-classnames';";
    if (language === 'ts') {
      const extension = file.statements.some(ts.isImportEqualsDeclaration) ? 'cts' : 'mts';
      const filename = path.join(temp, `example-${i + 1}.${extension}`);
      await writeFile(filename, `${imports}\n${source}\nexport {};\n`);
      typeFiles.push(filename);
    }
    if (mode === 'typecheck-only') continue;

    const edits = [];
    const required = new Set();
    function visit(node) {
      if (ts.isExpressionStatement(node) || ts.isVariableStatement(node)) {
        const match = /^\s*\/\/\s*([^\r\n]*)/.exec(source.slice(node.end));
        if (match) {
          const expectation = parseExpectation(match[1]);
          const label = `README block ${i + 1}, line ${file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1}`;
          let replacement;
          if (expectation?.kind === 'throws' && ts.isExpressionStatement(node)) {
            const name = expectation.name;
            replacement = `__throws(() => (${node.expression.getText(file)}), ${JSON.stringify(name)}, ${JSON.stringify(label)});`;
            edits.push({ start: node.getStart(file), end: node.end, text: replacement });
          } else if (expectation?.kind === 'value') {
            const expected = expectation.expression;
            if (ts.isExpressionStatement(node)) {
              replacement = `__expect((${node.expression.getText(file)}), (${expected}), ${JSON.stringify(label)});`;
              edits.push({ start: node.getStart(file), end: node.end, text: replacement });
            } else {
              const declaration = node.declarationList.declarations.at(-1);
              if (declaration.initializer && ts.isIdentifier(declaration.name)) {
                replacement = `\n__expect(${declaration.name.text}, (${expected}), ${JSON.stringify(label)});`;
                edits.push({ start: node.end, end: node.end, text: replacement });
              }
            }
          }
          if (expectation && !replacement) {
            throw new Error(
              `${label}: expected-output annotation must follow a supported expression or initialized identifier.`
            );
          }
          if (replacement) required.add(label);
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(file);
    let instrumented = source;
    for (const edit of edits.sort((a, b) => b.start - a.start)) {
      instrumented = instrumented.slice(0, edit.start) + edit.text + instrumented.slice(edit.end);
    }
    const commonjs = file.statements.some(ts.isImportEqualsDeclaration);
    const compiled = ts.transpileModule(instrumented, {
      reportDiagnostics: true,
      compilerOptions: {
        module: commonjs ? ts.ModuleKind.CommonJS : ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true
      },
      fileName: `readme-${i + 1}.ts`
    });
    const syntaxErrors = (compiled.diagnostics ?? []).filter(
      (diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error
    );
    assert.equal(
      syntaxErrors.length,
      0,
      `README block ${i + 1}: syntax error in the instrumented example: ${syntaxErrors
        .map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'))
        .join('; ')}`
    );
    const prefix = commonjs
      ? `const { __expect, __throws } = require('./harness.cjs');\n` +
        (bindings.has('classnames') ? '' : "const classnames = require('go-classnames');")
      : `import harness from './harness.cjs';\nconst { __expect, __throws } = harness;\n` +
        `import { createRequire as __createRequire } from 'node:module';\nconst require = __createRequire(import.meta.url);\n` +
        imports;
    const filename = path.join(temp, `runtime-${i + 1}.${commonjs ? 'cjs' : 'mjs'}`);
    await writeFile(filename, `${prefix}\n${compiled.outputText}`);
    harness.passed.clear();
    await import(pathToFileURL(filename).href);
    assert.deepEqual(harness.passed, required, `README block ${i + 1}: an expected result was never evaluated.`);
    executedBlocks++;
    verifiedOutputs += harness.passed.size;
  }
  assert.ok(verifiedOutputs > 0, 'No documented outputs were checked.');
  assert.ok(typeFiles.length > 0, 'No TypeScript examples were compiled.');
  const compiler = process.env.CLASSNAMES_TSC
    ? path.resolve(process.env.CLASSNAMES_TSC)
    : require.resolve('typescript/bin/tsc');
  const compilerVersion = runNode([compiler, '--version'], { stdio: 'pipe', encoding: 'utf8' }).stdout;
  const supportsBundler = Number(/Version (\d+)/.exec(compilerVersion)[1]) >= 5;
  // Package examples use standard libraries only; do not load contributor @types packages.
  const compilerOptions = {
    strict: true,
    exactOptionalPropertyTypes: true,
    target: 'ES2022',
    noEmit: true,
    skipLibCheck: false,
    types: []
  };
  const project = path.join(temp, 'tsconfig.json');
  await writeFile(
    project,
    JSON.stringify({
      compilerOptions: { ...compilerOptions, module: 'NodeNext', moduleResolution: 'NodeNext' },
      files: typeFiles
    })
  );
  runNode([compiler, '-p', project], { cwd: temp });
  await writeFile(
    project,
    JSON.stringify({
      compilerOptions: {
        ...compilerOptions,
        target: 'ES2017',
        lib: ['ES2017'],
        module: 'NodeNext',
        moduleResolution: 'NodeNext'
      },
      files: typeFiles
    })
  );
  runNode([compiler, '-p', project], { cwd: temp });
  if (supportsBundler) {
    await writeFile(
      project,
      JSON.stringify({
        compilerOptions: {
          ...compilerOptions,
          noUncheckedIndexedAccess: true,
          module: 'ESNext',
          moduleResolution: 'Bundler'
        },
        files: typeFiles.filter((file) => file.endsWith('.mts'))
      })
    );
    runNode([compiler, '-p', project], { cwd: temp });
  }
  console.log(
    `Documentation: ${executedBlocks} examples executed; ${verifiedOutputs} outputs/errors checked; ${typeFiles.length} TypeScript examples compiled (NodeNext/ES2017${supportsBundler ? '/Bundler' : ''}).`
  );
  if (jsxBlocks) console.log(`Documentation: ${jsxBlocks} JSX recipes syntax-checked.`);
} catch (error) {
  failed = true;
  failure = error;
}
try {
  await rm(temp, { recursive: true, force: true });
} catch (cleanupError) {
  if (failed)
    throw new AggregateError([failure, cleanupError], 'Example validation and cleanup both failed at ' + temp, {
      cause: cleanupError
    });
  throw cleanupError;
}
if (failed) throw failure;
