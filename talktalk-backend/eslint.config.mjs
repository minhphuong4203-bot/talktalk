import globals from 'globals'
import pluginJs from '@eslint/js'
import tseslint from 'typescript-eslint'
import eslintPluginPrettier from 'eslint-plugin-prettier'

/** @type {import('eslint').Linter.Config[]} */
export default [
  { files: ['**/*.{js,mjs,cjs,ts}'] },
  { languageOptions: { globals: globals.node } },
  pluginJs.configs.recommended,
  ...tseslint.configs.recommended,
  {
    plugins: {
      prettier: eslintPluginPrettier,
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': 'warn',
      'prettier/prettier': [
        'warn',
        {
          arrowParens: 'avoid',
          semi: false,
          trailingComma: 'es5',
          tabWidth: 2,
          endOfLine: 'auto',
          useTabs: false,
          printWidth: 100,
          singleQuote: true,
          jsxSingleQuote: true,
          bracketSpacing: true,
        },
      ],
    },
    ignores: ['**/node_modules/', '**/dist/'],
  },
]
