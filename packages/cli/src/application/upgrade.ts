import { planUpgrade, type Migration } from '../domain/migration.ts';
import { compareVersions, parseVersion } from '../domain/version.ts';
import type { Dependencies } from '../ports.ts';
import { OverlayWorkspace } from './overlay-workspace.ts';
import { detectScope, loadState, saveState } from './state-store.ts';

export interface UpgradeOptions {
  /** The template version this CLI ships with. */
  readonly target: string;
  readonly migrations: readonly Migration[];
  readonly dryRun: boolean;
  /** For a repository without a state file: the version it was created from. */
  readonly from?: string | undefined;
}

export async function upgrade(
  { workspace: real, logger }: Dependencies,
  options: UpgradeOptions,
): Promise<number> {
  const workspace = options.dryRun ? new OverlayWorkspace(real) : real;
  try {
    const saved = await loadState(workspace);
    let state = saved;
    if (!state) {
      if (!options.from) {
        logger.error(
          'No .template.json found. Pass --from <version> with the version this repository was created from.',
        );
        return 1;
      }
      parseVersion(options.from);
      state = { version: options.from, scope: await detectScope(workspace), applied: [] };
    }

    const plan = planUpgrade(options.migrations, {
      current: state.version,
      target: options.target,
      applied: state.applied,
    });
    logger.info(`${state.version} -> ${options.target}: ${plan.length} migration(s) to run.`);

    for (const migration of plan) {
      logger.info(`  ${migration.id}: ${migration.description}`);
      try {
        await migration.run({ workspace, scope: state.scope });
      } catch (error) {
        // Earlier migrations stay recorded, so a rerun resumes here.
        logger.error(`Migration ${migration.id} failed: ${(error as Error).message}`);
        return 1;
      }
      state = { ...state, applied: [...state.applied, migration.id] };
      await saveState(workspace, state);
    }

    if (!saved || compareVersions(state.version, options.target) !== 0) {
      state = { ...state, version: options.target };
      await saveState(workspace, state);
    }

    if (workspace instanceof OverlayWorkspace) {
      logger.info('Dry run: nothing was written. Files that would change:');
      for (const path of workspace.changedPaths) logger.info(`  ${path}`);
    } else if (plan.length > 0) {
      logger.info('Done. Run `pnpm install` and `pnpm check`, then commit the result.');
    }
    return 0;
  } catch (error) {
    logger.error((error as Error).message);
    return 1;
  }
}
