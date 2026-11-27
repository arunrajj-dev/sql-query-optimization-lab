import tseslint from 'typescript-eslint';

export default [
  {
    ignores: [
      'node_modules/**',
      '.local-pg/**',
      'benchmarks/**',
      '.npm-cache/**',
    ],
  },
  ...tseslint.configs.recommended,
];
