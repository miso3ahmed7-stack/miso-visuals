import js from '@eslint/js';
import globals from 'globals';
import ts from 'typescript-eslint';

/** One-way rule from the design document: shared packages never import an app, and apps never import each other. */
const noApps = { patterns: [{ group: ['@fahim/api', '@fahim/web', '@fahim/api/*', '@fahim/web/*', '**/apps/*'], message: 'Shared code must not depend on an app.' }] };

export default ts.config(
  { ignores: ['**/dist/**', '**/node_modules/**', 'data/**'] },
  js.configs.recommended,
  ...ts.configs.strict,
  { files: ['scripts/**', 'apps/api/**', '*.js', '*.ts'], languageOptions: { globals: globals.node } },
  { files: ['apps/web/**'], languageOptions: { globals: globals.browser } },
  { files: ['packages/**', 'apps/**'], rules: { 'no-restricted-imports': ['error', noApps] } },
);
