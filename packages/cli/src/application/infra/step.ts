import type { DopplerProjects } from '../../domain/infra.ts';
import type { Dependencies, ShellOptions } from '../../ports.ts';

export interface InfraContext extends Dependencies {
  readonly projects: DopplerProjects;
  /** "terraform", or "tofu" when that is what is installed. */
  readonly terraform: string;
  /** ["neonctl"], or ["pnpm", "dlx", "neonctl"] when it is not installed. */
  readonly neonctl: readonly string[];
}

export interface Step {
  /** Stable across runs, such as "tf-apply:stg". Stored in .template.json. */
  readonly id: string;
  readonly title: string;
  /** Why the step exists and what it changes. */
  readonly detail?: string;
  /** The commands it will run, shown before the person agrees. */
  readonly commands?: readonly string[];
  /** The person may skip it for good. */
  readonly optional?: boolean;
  /** Remember completion in .template.json. For steps with no way to check the result. */
  readonly persist?: boolean;
  /** Checks the real world. Steps without it rely on `persist`. */
  isDone?(context: InfraContext): Promise<boolean>;
  /** Throws when it fails. */
  run(context: InfraContext): Promise<void>;
}

/** Runs a command and throws unless it exits with 0. Returns captured output. */
export async function exec(
  { shell }: Pick<InfraContext, 'shell'>,
  command: string,
  args: readonly string[],
  options: ShellOptions = {},
): Promise<string> {
  const result = await shell.run(command, args, options);
  if (result.code !== 0) {
    throw new Error(`\`${[command, ...args].join(' ')}\` exited with code ${result.code}.`);
  }
  return result.stdout;
}

/** True when the command exits with 0. Never throws. */
export async function succeeds(
  { shell }: Pick<InfraContext, 'shell'>,
  command: string,
  args: readonly string[],
): Promise<boolean> {
  try {
    return (await shell.run(command, args, { capture: true })).code === 0;
  } catch {
    return false;
  }
}
