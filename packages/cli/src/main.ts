#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { NodeShell } from './adapters/node-shell.ts';
import { NodeWorkspace } from './adapters/node-workspace.ts';
import { consoleLogger, terminalPrompter } from './adapters/terminal.ts';
import { infra } from './application/infra/run.ts';
import { init } from './application/init.ts';
import { setup } from './application/setup.ts';
import { status } from './application/status.ts';
import { upgrade } from './application/upgrade.ts';
import { migrations } from './migrations/index.ts';
import { resolveCommand } from './domain/command.ts';
import { ENVIRONMENTS, parseEnvironments } from './domain/infra.ts';
import type { Dependencies } from './ports.ts';

const USAGE = `Usage: pnpm template <command> [options]\n       npm create @sonalip9/fullstack-monorepo <dir> [options]

Commands:
  init <dir>  Create a new repository from the template in <dir>, then run setup in it.
  setup     Check tools, create .env files, optionally rename the package scope, install.
  infra     Walk through Doppler, Terraform, Neon, Render and GitHub setup. Asks before each step.
  upgrade   Apply the migrations between the recorded version and this template's version.
  status    Show the recorded version and pending migrations.

Options:
  --template <src>  init: git URL or path of the template (default: this checkout)
  --ref <tag>       init: tag or branch to clone, with a git URL
  --scope <@name>   setup: package scope to use (default: ask, or keep the current one)
  -y, --yes         setup: do not ask questions
  --skip-install    setup: do not run pnpm install
  --skip-infra      setup: do not offer the infrastructure walkthrough
  --env <list>      infra: environments to set up, such as dev,stg (default: ask)
  --from <x.y.z>    upgrade: the version this repository was created from (no .template.json yet)
  --dry-run         init, setup, upgrade: show what would change and write nothing
  -h, --help        show this help
`;

const INFRA_QUESTION = 'Set up the infrastructure now (Doppler, Terraform, Neon, Render)?';

async function main(argv: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      template: { type: 'string' },
      ref: { type: 'string' },
      scope: { type: 'string' },
      yes: { type: 'boolean', short: 'y', default: false },
      'skip-install': { type: 'boolean', default: false },
      'skip-infra': { type: 'boolean', default: false },
      env: { type: 'string' },
      from: { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  // The published package ships the template next to dist/. A repository checkout does not.
  const bundledTemplate = fileURLToPath(new URL('../template', import.meta.url));
  const published = existsSync(bundledTemplate);
  const { command, target } = resolveCommand(positionals, published);
  if (values.help || !command) {
    console.log(USAGE);
    return values.help ? 0 : 1;
  }

  // Published: act on the repository the person is standing in. In a checkout: on that checkout.
  const root = published ? process.cwd() : fileURLToPath(new URL('../../..', import.meta.url));
  const templateVersion = (
    JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
      version: string;
    }
  ).version;
  const dependencies: Dependencies = {
    workspace: new NodeWorkspace(root),
    shell: new NodeShell(root),
    prompter: terminalPrompter,
    logger: consoleLogger,
  };

  const forRoot = (path: string): Dependencies => ({
    workspace: new NodeWorkspace(path),
    shell: new NodeShell(path),
    prompter: terminalPrompter,
    logger: consoleLogger,
  });

  switch (command) {
    case 'init': {
      if (!target) {
        console.error(`init needs a folder.\n\n${USAGE}`);
        return 1;
      }
      const dir = resolve(process.cwd(), target);
      const interactive = !values.yes && Boolean(process.stdin.isTTY);
      const code = await init(
        { ...dependencies, forRoot },
        {
          dir,
          from: values.template ?? (published ? bundledTemplate : root),
          ref: values.ref,
          scope: values.scope,
          yes: !interactive,
          skipInstall: values['skip-install'],
          nodeVersion: process.versions.node,
          dryRun: values['dry-run'],
        },
      );
      const offer = code === 0 && interactive && !values['dry-run'] && !values['skip-infra'];
      if (offer && (await terminalPrompter.confirm(INFRA_QUESTION, false))) {
        const created = forRoot(dir);
        const version = (
          JSON.parse(await created.workspace.read('packages/cli/package.json')) as {
            version: string;
          }
        ).version;
        return runInfra(created, values.env, version);
      }
      return code;
    }
    case 'setup': {
      const interactive = !values.yes && Boolean(process.stdin.isTTY);
      const code = await setup(dependencies, {
        scope: values.scope,
        yes: !interactive,
        skipInstall: values['skip-install'],
        dryRun: values['dry-run'],
        nodeVersion: process.versions.node,
        templateVersion,
      });
      const offer = code === 0 && interactive && !values['dry-run'] && !values['skip-infra'];
      if (offer && (await terminalPrompter.confirm(INFRA_QUESTION, false))) {
        return runInfra(dependencies, values.env, templateVersion);
      }
      return code;
    }
    case 'infra':
      return runInfra(dependencies, values.env, templateVersion);
    case 'upgrade':
      return upgrade(dependencies, {
        target: templateVersion,
        migrations,
        dryRun: values['dry-run'],
        from: values.from,
      });
    case 'status':
      return status(dependencies, { target: templateVersion, migrations });
    default:
      console.error(`Unknown command "${command}".\n\n${USAGE}`);
      return 1;
  }
}

async function runInfra(
  dependencies: Dependencies,
  env: string | undefined,
  templateVersion: string,
): Promise<number> {
  const interactive = Boolean(process.stdin.isTTY);
  try {
    const answer =
      env ??
      (interactive
        ? await terminalPrompter.ask('Environments to set up', ENVIRONMENTS.join(','))
        : '');
    return infra(dependencies, {
      envs: parseEnvironments(answer || ENVIRONMENTS.join(',')),
      templateVersion,
      interactive,
    });
  } catch (error) {
    consoleLogger.error((error as Error).message);
    return 1;
  }
}

process.exitCode = await main(process.argv.slice(2));
