// Static analysis (run with `npm run lint`; no dependency is installed in the repo).
// The eslint:recommended rule set, listed explicitly so no package has to be installed.
const recommended = Object.fromEntries(
  (
    'constructor-super for-direction getter-return no-async-promise-executor no-case-declarations ' +
    'no-class-assign no-compare-neg-zero no-cond-assign no-const-assign no-constant-binary-expression ' +
    'no-constant-condition no-control-regex no-debugger no-delete-var no-dupe-args no-dupe-class-members ' +
    'no-dupe-else-if no-dupe-keys no-duplicate-case no-empty no-empty-character-class no-empty-pattern ' +
    'no-empty-static-block no-ex-assign no-extra-boolean-cast no-fallthrough no-func-assign no-global-assign ' +
    'no-import-assign no-invalid-regexp no-irregular-whitespace no-loss-of-precision no-misleading-character-class ' +
    'no-new-native-nonconstructor no-nonoctal-decimal-escape no-obj-calls no-octal no-prototype-builtins ' +
    'no-redeclare no-regex-spaces no-self-assign no-setter-return no-shadow-restricted-names no-sparse-arrays ' +
    'no-this-before-super no-undef no-unexpected-multiline no-unreachable no-unsafe-finally no-unsafe-negation ' +
    'no-unsafe-optional-chaining no-unused-labels no-unused-private-class-members no-unused-vars ' +
    'no-useless-backreference no-useless-catch no-useless-escape no-with require-yield use-isnan valid-typeof'
  )
    .split(' ')
    .map(r => [r, 'error'])
);
const browser = Object.fromEntries(
  [
    'window',
    'document',
    'location',
    'history',
    'localStorage',
    'navigator',
    'performance',
    'self',
    'Worker',
    'URL',
    'URLSearchParams',
    'Blob',
    'FileReader',
    'TextDecoder',
    'TextEncoder',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    'setTimeout',
    'clearTimeout',
    'setInterval',
    'clearInterval',
    'matchMedia',
    'fetch',
    'devicePixelRatio',
    'getComputedStyle',
    'ResizeObserver',
    'Event',
    'ErrorEvent',
    'AbortController',
    'console',
    'structuredClone',
    'print',
    'addEventListener',
    'innerWidth',
    'innerHeight',
    'scrollTo',
    'alert'
  ].map(k => [k, 'readonly'])
);
const node = Object.fromEntries(
  ['process', 'console', 'Buffer', 'WebSocket'].map(k => [k, 'readonly'])
);
export default [
  { ignores: ['dist/**', 'node_modules/**', '.claude/**'] },
  { rules: recommended },
  {
    files: ['public/**/*.js'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: browser },
    rules: {
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
      eqeqeq: ['error', 'smart']
    }
  },
  {
    files: ['tests/**/*.js', 'scripts/**/*.mjs', 'e2e/**/*.mjs', 'eslint.config.js'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { ...browser, ...node } },
    rules: { 'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }] }
  }
];
