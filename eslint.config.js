import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'playwright-report', 'test-results'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    ...reactHooks.configs.flat.recommended,
  },
  { files: ['**/*.{js,mjs}'], languageOptions: { globals: globals.node } },
  {
    // Everything that calculates odds or makes decisions may only ever see public information.
    files: ['src/probability/**', 'src/ai/**', 'src/analysis/**', 'src/experiment/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: 'engine/(game|state)$',
              importNames: ['GameState', 'applyMove', 'createGame'],
              message: 'GameState contains the hidden deck order. Use engine/publicView instead.',
            },
          ],
        },
      ],
    },
  },
  prettier,
);
