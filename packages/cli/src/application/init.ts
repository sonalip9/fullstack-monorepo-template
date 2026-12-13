import type { Dependencies, Logger, Prompter, Shell } from '../ports.ts';
import { setup } from './setup.ts';

export interface InitDependencies {
  readonly shell: Shell;
  readonly prompter: Prompter;
  readonly logger: Logger;
  /** Dependencies bound to another folder, for running setup inside the new repository. */
  forRoot(root: string): Dependencies;
}

export interface InitOptions {
  /** Absolute path of the new repository. Must not exist, or be empty. */
  readonly dir: string;
  /** A git URL, or the path of a checkout or plain copy of the template. */
  readonly from: string;
  /** Tag or branch to clone. Only for a git URL. */
  readonly ref?: string | undefined;
  readonly scope?: string | undefined;
  readonly yes: boolean;
  readonly skipInstall: boolean;
  readonly nodeVersion: string;
  readonly dryRun?: boolean | undefined;
}

const REMOTE = /^(https?:\/\/|ssh:\/\/|git@|git\+)/;

const EMPTY_CHECK = 'if [ -e "$1" ] && [ -n "$(ls -A "$1")" ]; then exit 1; fi';
// A git checkout copies its committed files (no .git: the new repository starts with its own
// history). Any other folder, such as the template bundled in the npm package, is copied as it is.
const COPY_TEMPLATE = [
  'set -o pipefail',
  'top="$(git -C "$1" rev-parse --show-toplevel 2>/dev/null)"',
  'if [ -n "$top" ] && [ "$top" = "$(cd "$1" && pwd -P)" ]; then',
  '  git -C "$1" archive --format=tar HEAD | tar -x -C "$2"',
  'else',
  '  tar -C "$1" -cf - . | tar -x -C "$2"',
  // npm drops .gitignore from tarballs, so the bundled template ships it as _gitignore.
  '  find "$2" -name _gitignore -execdir mv _gitignore .gitignore \\;',
  'fi',
].join('\n');

/** Creates a new repository from the template, then runs `setup` inside it. */
export async function init(
  { shell, prompter, logger, forRoot }: InitDependencies,
  options: InitOptions,
): Promise<number> {
  const remote = REMOTE.test(options.from);
  if (options.dryRun) {
    logger.info(
      [
        'Dry run: nothing was written. It would:',
        `  1. ${remote ? `clone ${options.from}${options.ref ? ` at ${options.ref}` : ''}` : `copy the template from ${options.from}`} into ${options.dir}`,
        '  2. run `git init` and `setup` there',
        '  3. make an initial commit',
      ].join('\n'),
    );
    return 0;
  }

  let temporary: string | undefined;
  try {
    const empty = await shell.run('bash', ['-c', EMPTY_CHECK, 'bash', options.dir], {
      capture: true,
    });
    if (empty.code !== 0) {
      logger.error(`${options.dir} is not empty. Pick a new folder.`);
      return 1;
    }

    let source = options.from;
    if (remote) {
      temporary = (await shell.run('mktemp', ['-d'], { capture: true })).stdout.trim();
      const ref = options.ref ? ['--branch', options.ref] : [];
      await must(shell, 'git', ['clone', '--depth', '1', ...ref, options.from, temporary]);
      source = temporary;
    }
    await must(shell, 'mkdir', ['-p', options.dir]);
    await must(shell, 'bash', ['-c', COPY_TEMPLATE, 'bash', source, options.dir]);
  } catch (error) {
    logger.error((error as Error).message);
    return 1;
  } finally {
    if (temporary) await shell.run('rm', ['-rf', temporary]).catch(() => undefined);
  }

  try {
    await must(shell, 'git', ['-C', options.dir, 'init', '-b', 'main']);
    const created = forRoot(options.dir);
    const { version } = JSON.parse(await created.workspace.read('packages/cli/package.json')) as {
      version: string;
    };
    const code = await setup(created, {
      scope: options.scope,
      yes: options.yes,
      skipInstall: options.skipInstall,
      dryRun: false,
      nodeVersion: options.nodeVersion,
      templateVersion: version,
    });
    if (code !== 0) return code;

    if (options.yes || (await prompter.confirm('Make the initial commit?', true))) {
      const message = `chore: initial commit from template v${version}`;
      await must(shell, 'git', ['-C', options.dir, 'add', '-A']);
      // --no-verify: the hooks would lint every file of a repository nobody has edited yet.
      const commit = await shell.run('git', [
        '-C',
        options.dir,
        'commit',
        '--no-verify',
        '-m',
        message,
      ]);
      if (commit.code !== 0)
        logger.warn('Could not commit. Set your git name and email, then commit.');
    }
    logger.info(
      [
        `\nCreated ${options.dir}.`,
        `  cd ${options.dir}`,
        '  git remote add origin git@github.com:<you>/<repo>.git',
        '  pnpm template infra    # Doppler, Terraform, Neon, Render, GitHub',
      ].join('\n'),
    );
    return 0;
  } catch (error) {
    logger.error((error as Error).message);
    return 1;
  }
}

async function must(shell: Shell, command: string, args: readonly string[]): Promise<void> {
  const result = await shell.run(command, args);
  if (result.code !== 0)
    throw new Error(`\`${[command, ...args].join(' ')}\` exited with code ${result.code}.`);
}
