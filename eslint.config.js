import globals from 'globals';

/* Flat config (ESLint 9). Deliberately narrow: this project has no framework and
   no test suite, so the rules that earn their place are the ones that catch real
   mistakes in browser code — an unused binding left behind by a refactor, an
   undeclared global, a `case` that falls through. Stylistic concerns are left to
   Prettier, which owns formatting outright. */
export default [
  {
    ignores: ['dist/**', 'node_modules/**', 'public/**'],
  },
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        ...globals.browser,
        // Vite injects import.meta.env; referenced by the dev-only i18n warning.
        ...globals.es2022,
      },
    },
    linterOptions: {
      reportUnusedDisableDirectives: true,
    },
    rules: {
      'no-unused-vars': [
        'error',
        {
          // Intentionally-ignored positional parameters are named with a leading
          // underscore (e.g. the GSAP ticker's `_time`, whose second argument is
          // the one being used).
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
      'no-undef': 'error',
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'no-var': 'error',
      'prefer-const': 'error',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-implicit-coercion': 'warn',
      'no-fallthrough': 'error',
      'no-constant-condition': ['error', { checkLoops: false }],
      'no-unused-expressions': ['error', { allowShortCircuit: true, allowTernary: true }],
    },
  },
  {
    // Config files run in Node, not the browser.
    files: ['vite.config.js', 'eslint.config.js'],
    languageOptions: {
      globals: { ...globals.node },
    },
  },
];
