// Gate config. Changes here need owner approval (see AGENTS.md "Protected files").
import js from '@eslint/js';
import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import tseslint from 'typescript-eslint';
import gates from './tooling/eslint-rules/function-size.mjs';

const SIZE = { skipBlankLines: true, skipComments: true };
// Client components are named *.client.tsx so dependency rules can keep them off server code.
const USE_CLIENT = {
  selector: "ExpressionStatement[directive='use client']",
  message: "Name client components *.client.tsx; 'use client' is only allowed there.",
};
// Every export of a 'use server' file is a public endpoint, so those files live in one place.
const USE_SERVER = {
  selector: "Program > ExpressionStatement[directive='use server']",
  message: "File-level 'use server' is only allowed in src/app/**/actions.ts.",
};

export default tseslint.config(
  {
    ignores: [
      '.next/**',
      'node_modules/**',
      'coverage/**',
      'next-env.d.ts',
      'drizzle/**',
      'tooling/fixtures/**',
      '.cloudflare/**',
      'dist/**',
      '.vinext/**',
    ],
  },
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },
  js.configs.recommended,
  ...nextVitals,
  ...nextTs,
  ...tseslint.configs.strictTypeChecked,
  comments.recommended,
  {
    plugins: { gates },
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      // Every suppression is a narrow, explained exception.
      '@eslint-community/eslint-comments/require-description': ['error', { ignore: [] }],
      '@eslint-community/eslint-comments/no-unlimited-disable': 'error',
      '@eslint-community/eslint-comments/disable-enable-pair': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      'max-lines': ['error', { max: 300, ...SIZE }],
      // 50 lines per function, 150 only for React components (see tooling/eslint-rules).
      'gates/function-size': 'error',
      complexity: ['error', 30],
      'max-depth': ['error', 4],
      'no-restricted-syntax': ['error', USE_CLIENT, USE_SERVER],
    },
  },
  {
    files: ['**/*.client.tsx', '**/*.client.ts'],
    rules: { 'no-restricted-syntax': ['error', USE_SERVER] },
  },
  {
    files: ['src/app/**/actions.ts'],
    rules: { 'no-restricted-syntax': ['error', USE_CLIENT] },
  },
  {
    // Application code only: root build configs legitimately load Cloudflare tooling.
    files: ['src/**'],
    ignores: ['src/platform/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(cloudflare:|@cloudflare/|drizzle-orm/d1)',
              message: 'Cloudflare bindings and raw D1 access live in src/platform only.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.test.ts', '**/*.test.tsx', 'tooling/**'],
    rules: {
      'max-lines': ['error', { max: 400, ...SIZE }],
      'gates/function-size': 'off',
    },
  },
  {
    files: ['**/*.{js,mjs,cjs}'],
    extends: [tseslint.configs.disableTypeChecked],
  },
  {
    files: ['**/*.cjs'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { module: 'writable', require: 'readonly' },
    },
  },
);
