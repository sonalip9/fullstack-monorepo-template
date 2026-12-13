export const COMMANDS = ['init', 'setup', 'infra', 'upgrade', 'status'] as const;

export interface ResolvedCommand {
  readonly command: string | undefined;
  readonly target: string | undefined;
}

/**
 * `npm create <pkg> my-app` runs the published CLI with just "my-app", so a word
 * that is not a command means `init my-app` there. Inside a repository it stays
 * an unknown command, so a typo is reported instead of creating a folder.
 */
export function resolveCommand(
  positionals: readonly string[],
  published: boolean,
): ResolvedCommand {
  const [first, second] = positionals;
  if (first === undefined) return { command: undefined, target: undefined };
  if ((COMMANDS as readonly string[]).includes(first) || !published) {
    return { command: first, target: second };
  }
  return { command: 'init', target: first };
}
