import { react } from '@template/config/eslint/react';

export default [
  ...react,
  // The adapter is the one place allowed to import Tamagui (ADR-0005).
  { files: ['src/adapter/**'], rules: { 'no-restricted-imports': 'off' } },
];
