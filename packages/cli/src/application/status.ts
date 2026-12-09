import { planUpgrade, type Migration } from '../domain/migration.ts';
import type { Dependencies } from '../ports.ts';
import { loadState } from './state-store.ts';

export async function status(
  { workspace, logger }: Dependencies,
  options: { target: string; migrations: readonly Migration[] },
): Promise<number> {
  try {
    const state = await loadState(workspace);
    if (!state) {
      logger.error(
        'No .template.json found. Run `pnpm template setup`, or `upgrade --from <version>`.',
      );
      return 1;
    }
    const pending = planUpgrade(options.migrations, {
      current: state.version,
      target: options.target,
      applied: state.applied,
    });
    logger.info(`Repository: ${state.version} (scope ${state.scope})`);
    logger.info(`Template:   ${options.target}`);
    logger.info(pending.length === 0 ? 'Up to date.' : `${pending.length} pending migration(s):`);
    for (const migration of pending) logger.info(`  ${migration.id}: ${migration.description}`);
    return 0;
  } catch (error) {
    logger.error((error as Error).message);
    return 1;
  }
}
