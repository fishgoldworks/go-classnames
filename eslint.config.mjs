import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
export default [
  {
    ignores: ['package/**', 'artifacts/**', '.build-*/**', '**/.tmp/**', '**/temp/**', 'coverage/**', 'node_modules/**']
  },
  {
    ...js.configs.recommended,
    files: ['**/*.{js,cjs,mjs}'],
    languageOptions: { globals: globals.node, sourceType: 'commonjs' }
  },
  { files: ['**/*.mjs'], languageOptions: { sourceType: 'module' } },
  ...tseslint.configs.recommended.map((config) => ({ ...config, files: ['**/*.{ts,cts,mts}'] })),
  {
    files: ['**/*.{js,cjs,mjs}'],
    rules: { 'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }] }
  },
  // Import-equals and declaration namespaces preserve the callable CommonJS contract.
  {
    files: ['types/**/*', 'test/**/*.cts'],
    rules: { '@typescript-eslint/no-require-imports': ['error', { allowAsImport: true }] }
  },
  // Compile-only bindings assert inference and rejection without runtime consumption.
  {
    files: ['test/*.{cts,mts}'],
    rules: { '@typescript-eslint/no-unused-vars': 'off', '@typescript-eslint/no-unused-expressions': 'off' }
  },
  // These fixtures specifically exercise apply, so replacing it with spread would remove the regression.
  { files: ['test/api-evolution.cts', 'test/api-evolution.mts'], rules: { 'prefer-spread': 'off' } }
];
