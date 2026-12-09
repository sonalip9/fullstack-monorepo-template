import { expect, it } from 'vitest';
import { fakeDependencies } from '../testing/fakes.ts';
import { status } from './status.ts';

it('lists pending migrations', async () => {
  const { dependencies, logger } = fakeDependencies({
    '.template.json': JSON.stringify({ version: '0.7.0', scope: '@t', applied: [] }),
  });
  const migrations = [
    { id: 'm', version: '0.8.0', description: 'does m', run: () => Promise.resolve() },
  ];
  expect(await status(dependencies, { target: '0.8.0', migrations })).toBe(0);
  expect(logger.text).toContain('m: does m');
});

it('says so when there is no state file', async () => {
  const { dependencies, logger } = fakeDependencies();
  expect(await status(dependencies, { target: '0.8.0', migrations: [] })).toBe(1);
  expect(logger.text).toContain('setup');
});
