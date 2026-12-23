import { meetsMinimum, minimumFromRange } from '../domain/requirements.ts';
import { isValidScope, replaceScope } from '../domain/scope.ts';
import type { TemplateState } from '../domain/state.ts';
import type { Dependencies, Workspace } from '../ports.ts';
import { OverlayWorkspace } from './overlay-workspace.ts';
import { detectScope, loadState, saveState } from './state-store.ts';
import {
  findTemplateOnlyFiles,
  isTemplateRepository,
  removeTemplateOnlyFiles,
} from './template-only.ts';

export const ENV_EXAMPLES = ['apps/api', 'apps/web', 'apps/mobile'] as const;

/** Never rewritten: the lockfile is refreshed by `pnpm install`, and the CLI's own source names the default scope. */
const RENAME_SKIP = (path: string) =>
  path === 'pnpm-lock.yaml' || path.startsWith('packages/cli/src/');

export interface SetupOptions {
  readonly scope?: string | undefined;
  /** Take defaults instead of asking. */
  readonly yes: boolean;
  readonly skipInstall: boolean;
  readonly dryRun: boolean;
  readonly nodeVersion: string;
  /** The template version this CLI ships with. */
  readonly templateVersion: string;
}

export async function setup(
  { workspace: real, shell, prompter, logger }: Dependencies,
  options: SetupOptions,
): Promise<number> {
  const workspace = options.dryRun ? new OverlayWorkspace(real) : real;
  try {
    if (!(await preflight({ workspace, shell, logger }, options.nodeVersion))) return 1;

    let state: TemplateState = (await loadState(workspace)) ?? {
      version: options.templateVersion,
      scope: await detectScope(workspace),
      applied: [],
    };

    const wanted =
      options.scope ??
      (options.yes
        ? state.scope
        : await prompter.ask(`Package scope (now ${state.scope})`, state.scope));
    if (!isValidScope(wanted)) {
      logger.error(
        `"${wanted}" is not a valid scope. Start with @ and use lowercase letters, digits, ".", "_" or "-".`,
      );
      return 1;
    }
    await removeReleaseTooling({ workspace, shell, logger });
    if (wanted !== state.scope) {
      const count = await renameScope(workspace, state.scope, wanted);
      logger.info(`Renamed ${state.scope}/ to ${wanted}/ in ${count} file(s).`);
      state = { ...state, scope: wanted };
    }

    await copyEnvExamples(workspace, logger);
    await saveState(workspace, state);

    if (options.skipInstall) {
      logger.info('Skipped pnpm install.');
    } else if (options.dryRun) {
      logger.info('Dry run: would run `pnpm install`.');
    } else {
      logger.info('Running pnpm install...');
      const install = await shell.run('pnpm', ['install']);
      if (install.code !== 0) {
        logger.error('pnpm install failed.');
        return 1;
      }
    }

    if (workspace instanceof OverlayWorkspace) {
      logger.info('Dry run: nothing was written. Files that would change:');
      for (const path of workspace.changedPaths) logger.info(`  ${path}`);
    }
    logger.info(
      [
        'Next:',
        '  1. Set DATABASE_URL in apps/api/.env (or run `pnpm secrets:setup` for Doppler).',
        '  2. pnpm --filter ' + `${state.scope}/api db:migrate`,
        '  3. pnpm dev',
      ].join('\n'),
    );
    return 0;
  } catch (error) {
    logger.error((error as Error).message);
    return 1;
  }
}

async function preflight(
  { workspace, shell, logger }: Pick<Dependencies, 'workspace' | 'shell' | 'logger'>,
  nodeVersion: string,
): Promise<boolean> {
  const { engines } = JSON.parse(await workspace.read('package.json')) as {
    engines?: { node?: string };
  };
  const minimum = engines?.node ? minimumFromRange(engines.node) : undefined;
  let ok = true;
  if (minimum && !meetsMinimum(nodeVersion, minimum)) {
    logger.error(
      `Node ${minimum} or newer is required. This is ${nodeVersion}. See .node-version.`,
    );
    ok = false;
  }
  const pnpm = await shell
    .run('pnpm', ['--version'], { capture: true })
    .catch(() => ({ code: 1, stdout: '' }));
  if (pnpm.code !== 0) {
    logger.error('pnpm was not found. Run `corepack enable`, then try again.');
    ok = false;
  }
  return ok;
}

/** GitHub's "Use this template" button copies the template's own release tooling. */
async function removeReleaseTooling({
  workspace,
  shell,
  logger,
}: Pick<Dependencies, 'workspace' | 'shell' | 'logger'>): Promise<void> {
  if ((await findTemplateOnlyFiles(workspace)).length === 0) return;
  if (await isTemplateRepository(shell)) return;
  for (const path of await removeTemplateOnlyFiles(workspace)) {
    logger.info(`Removed the template-only ${path}.`);
  }
}

async function renameScope(workspace: Workspace, from: string, to: string): Promise<number> {
  let changed = 0;
  for (const path of await workspace.listTextFiles()) {
    if (RENAME_SKIP(path)) continue;
    const text = await workspace.read(path);
    const next = replaceScope(text, from, to);
    if (next === text) continue;
    await workspace.write(path, next);
    changed += 1;
  }
  return changed;
}

async function copyEnvExamples(
  workspace: Workspace,
  logger: Dependencies['logger'],
): Promise<void> {
  for (const dir of ENV_EXAMPLES) {
    const example = `${dir}/.env.example`;
    const target = `${dir}/.env`;
    if (!(await workspace.exists(example))) continue;
    if (await workspace.exists(target)) {
      logger.info(`Kept existing ${target}.`);
      continue;
    }
    await workspace.write(target, await workspace.read(example));
    logger.info(`Created ${target} from ${example}.`);
  }
}
