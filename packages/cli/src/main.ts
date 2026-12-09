#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { NodeShell } from './adapters/node-shell.ts';
import { NodeWorkspace } from './adapters/node-workspace.ts';
import { consoleLogger, terminalPrompter } from './adapters/terminal.ts';
import { setup } from './application/setup.ts';
import { status } from './application/status.ts';
import { upgrade } from './application/upgrade.ts';
import { migrations } from './migrations/index.ts';
import type { Dependencies } from './ports.ts';

const USAGE = `Usage: pnpm template <command> [options]

Commands:
  setup     Check tools, create .env files, optionally rename the package scope, install.
  upgrade   Apply the migrations between the recorded version and this template's version.
  status    Show the recorded version and pending migrations.

Options:
  --scope <@name>   setup: package scope to use (default: ask, or keep the current one)
  -y, --yes         setup: do not ask questions
  --skip-install    setup: do not run pnpm install
  --from <x.y.z>    upgrade: the version this repository was created from (no .template.json yet)
  --dry-run         setup, upgrade: show what would change and write nothing
  -h, --help        show this help
`;

async function main(argv: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      scope: { type: 'string' },
      yes: { type: 'boolean', short: 'y', default: false },
      'skip-install': { type: 'boolean', default: false },
      from: { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  const [command] = positionals;
  if (values.help || !command) {
    console.log(USAGE);
    return values.help ? 0 : 1;
  }

  const root = fileURLToPath(new URL('../../..', import.meta.url));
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

  switch (command) {
    case 'setup':
      return setup(dependencies, {
        scope: values.scope,
        yes: values.yes || !process.stdin.isTTY,
        skipInstall: values['skip-install'],
        dryRun: values['dry-run'],
        nodeVersion: process.versions.node,
        templateVersion,
      });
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

process.exitCode = await main(process.argv.slice(2));
