import globals from 'globals';
import tsParser from '@typescript-eslint/parser';
import tsPlugin from '@typescript-eslint/eslint-plugin';
import nextPlugin from '@next/eslint-plugin-next';
 
export default [
  // Ignore build artifacts
  {
    ignores: ['node_modules', '.next', 'out', 'dist'],
  },
 
  // Next.js recommended rules (Core Web Vitals)
  nextPlugin.configs['core-web-vitals'],
 
  // Your project rules (TypeScript + overrides)
  {
    files: ['**/*.{ts,tsx,js,jsx}'],
    languageOptions: {
      parser: tsParser,
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    plugins: {
      '@typescript-eslint': tsPlugin,
      next: nextPlugin,
    },
    rules: {
      // Your preferences
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      'prefer-const': 'off',
    },
  },
];
