import { base } from '@template/config/eslint';

export default [
  ...base,
  { ignores: ['src/database/prisma/generated/**'] },
  {
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(@prisma/.*|prisma|prisma/.*|pg)$|/generated/',
              message:
                'Depend on a repository port instead. Only src/database/prisma may import Prisma (ADR-0006).',
            },
          ],
        },
      ],
    },
  },
  // The adapter folder (and the Prisma CLI config) are the only places allowed to import Prisma.
  {
    files: ['src/database/prisma/**', 'prisma.config.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },
];
