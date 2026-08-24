import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'coverage'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    files: ['scripts/**/*.mjs', '*.config.js', 'tests/**/*.ts'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    // Constitution Principles III and IV: the transformation core stays pure and library-free.
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['**/adapters/**', '**/ui/**'], message: 'core/ must not depend on adapters/ or ui/.' },
            {
              group: ['papaparse', 'write-excel-file*', 'easy-template-x', 'pdf-lib', '@pdf-lib/*', 'fflate', 'react*'],
              message: 'core/ must stay free of document and UI libraries; use an adapter.',
            },
          ],
        },
      ],
    },
  },
);
