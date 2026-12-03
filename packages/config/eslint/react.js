import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import { base } from './index.js';

/**
 * Restricts Tamagui imports. App code imports `@template/ui` instead (ADR-0005).
 * `packages/ui` turns this off for its own `src/adapter/**` folder.
 */
export const tamaguiImportRule = [
  'error',
  {
    patterns: [
      {
        group: ['tamagui', 'tamagui/*', '@tamagui/*'],
        message: 'Import from @template/ui. Only packages/ui/src/adapter may import Tamagui.',
      },
    ],
  },
];

/**
 * ESLint flat config for React packages (Expo, Next.js, UI). Spread it into a
 * package's eslint.config.js: export default [...react, { ...package rules }];
 */
export const react = [
  ...base,
  { ignores: ['.next/**', '.expo/**', 'next-env.d.ts'] },
  reactHooks.configs.flat.recommended,
  {
    languageOptions: {
      globals: { ...globals.browser },
    },
    rules: {
      'no-restricted-imports': tamaguiImportRule,
    },
  },
];

export default react;
