import {
  dopplerProjects,
  hasRenderService,
  parseDopplerEntries,
  type EnvironmentName,
} from '../../domain/infra.ts';
import type { TemplateState } from '../../domain/state.ts';
import type { Dependencies } from '../../ports.ts';
import { detectScope, loadState, saveState } from '../state-store.ts';
import { succeeds, type InfraContext, type Step } from './step.ts';
import { buildSteps } from './steps.ts';

export interface InfraOptions {
  readonly envs: readonly EnvironmentName[];
  readonly templateVersion: string;
  /** False when there is no terminal to ask in. */
  readonly interactive: boolean;
}

async function firstInstalled(
  deps: Dependencies,
  names: readonly string[],
): Promise<string | undefined> {
  for (const name of names) if (await succeeds(deps, name, ['--version'])) return name;
  return undefined;
}

/** Walks through the infrastructure setup, one confirmed step at a time. Safe to run again. */
export async function infra(deps: Dependencies, options: InfraOptions): Promise<number> {
  const { workspace, logger } = deps;
  if (!options.interactive) {
    logger.error('`pnpm template infra` asks questions and needs a terminal.');
    return 1;
  }
  try {
    const context = await prepare(deps, options);
    if (!context) return 1;

    let state: TemplateState = (await loadState(workspace)) ?? {
      version: options.templateVersion,
      scope: await detectScope(workspace),
      applied: [],
    };
    const remember = async (id: string) => {
      state = { ...state, infraDone: [...new Set([...(state.infraDone ?? []), id])] };
      await saveState(workspace, state);
    };

    const steps = buildSteps(context, options.envs);
    for (const [index, step] of steps.entries()) {
      const label = `[${index + 1}/${steps.length}] ${step.title}`;
      const remembered = (state.infraDone ?? []).includes(step.id);
      if (remembered || (step.isDone && (await step.isDone(context)))) {
        logger.info(`done  ${label}`);
        continue;
      }
      if (!(await confirmStep(deps, step, label))) {
        if (step.optional) {
          await remember(step.id);
          continue;
        }
        logger.info('Stopped. Run `pnpm template infra` again to continue where you left off.');
        return 0;
      }
      await step.run(context);
      if (step.persist || step.optional) await remember(step.id);
    }

    logger.info(closingNotes(options.envs));
    return 0;
  } catch (error) {
    logger.error((error as Error).message);
    logger.info('Fix the cause and run `pnpm template infra` again. Finished steps are skipped.');
    return 1;
  }
}

async function prepare(
  deps: Dependencies,
  options: InfraOptions,
): Promise<InfraContext | undefined> {
  const { workspace, logger } = deps;
  const needs = ['doppler', ...(options.envs.some(hasRenderService) ? ['render', 'gh'] : [])];
  const missing: string[] = [];
  for (const tool of needs) if (!(await succeeds(deps, tool, ['--version']))) missing.push(tool);
  const terraform = await firstInstalled(deps, ['terraform', 'tofu']);
  if (!terraform) missing.push('terraform (or tofu)');
  if (!terraform || missing.length > 0) {
    logger.error(`Install first: ${missing.join(', ')}. Links are in infra/README.md.`);
    return undefined;
  }
  const neonctl = (await succeeds(deps, 'neonctl', ['--version']))
    ? ['neonctl']
    : ['pnpm', 'dlx', 'neonctl'];
  const projects = dopplerProjects(parseDopplerEntries(await workspace.read('doppler.yaml')));
  return { ...deps, projects, terraform, neonctl };
}

async function confirmStep(
  { prompter, logger }: Dependencies,
  step: Step,
  label: string,
): Promise<boolean> {
  logger.info(`\n${label}`);
  if (step.detail) logger.info(step.detail);
  for (const command of step.commands ?? []) logger.info(`  $ ${command}`);
  return step.optional
    ? prompter.confirm('Do this now? (n skips it for good)', true)
    : prompter.confirm('Run this step?', true);
}

function closingNotes(envs: readonly EnvironmentName[]): string {
  const lines = ['\nInfrastructure is ready.'];
  if (envs.some(hasRenderService)) {
    lines.push(
      'Deploy each Render service once: `render services --output json`, then `render deploys create <service-id> --wait`.',
      'After that, staging deploys itself when CI passes, and production is released by hand (docs/releasing.md).',
    );
  }
  lines.push('Day to day: `pnpm dev:secrets`.');
  return lines.join('\n');
}
