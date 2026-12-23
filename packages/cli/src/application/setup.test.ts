import { describe, expect, it } from 'vitest';
import { fakeDependencies } from '../testing/fakes.ts';
import { templateOnlyRepo } from '../testing/template-only-repo.ts';
import { setup, type SetupOptions } from './setup.ts';

const repo = () => ({
  'package.json': JSON.stringify({ engines: { node: '>=24.15.0' } }),
  'packages/config/package.json': '{"name":"@template/config"}',
  'apps/api/package.json':
    '{"name":"@template/api","dependencies":{"@template/types":"workspace:*"}}',
  'apps/api/.env.example': 'DATABASE_URL=x\n',
  'apps/web/.env.example': 'NEXT_PUBLIC_API_URL=y\n',
  'pnpm-lock.yaml': '@template/api',
  'packages/cli/src/x.ts': "'@template/api'",
});

const options = (overrides: Partial<SetupOptions> = {}): SetupOptions => ({
  yes: true,
  skipInstall: false,
  dryRun: false,
  nodeVersion: '24.15.0',
  templateVersion: '0.7.0',
  ...overrides,
});

describe('setup', () => {
  it('creates env files, writes the state file and installs', async () => {
    const { dependencies, workspace, shell } = fakeDependencies(repo());

    expect(await setup(dependencies, options())).toBe(0);

    expect(workspace.files.get('apps/api/.env')).toBe('DATABASE_URL=x\n');
    expect(workspace.files.get('apps/web/.env')).toBe('NEXT_PUBLIC_API_URL=y\n');
    expect(JSON.parse(workspace.files.get('.template.json') ?? '')).toEqual({
      version: '0.7.0',
      scope: '@template',
      applied: [],
    });
    expect(shell.calls).toEqual(['pnpm --version', 'pnpm install']);
  });

  it('never overwrites an existing .env', async () => {
    const { dependencies, workspace } = fakeDependencies({
      ...repo(),
      'apps/api/.env': 'MINE=1\n',
    });
    await setup(dependencies, options());
    expect(workspace.files.get('apps/api/.env')).toBe('MINE=1\n');
  });

  it('renames the scope, skipping the lockfile and the CLI source', async () => {
    const { dependencies, workspace } = fakeDependencies(repo());

    expect(await setup(dependencies, options({ scope: '@acme' }))).toBe(0);

    expect(workspace.files.get('apps/api/package.json')).toContain('"@acme/api"');
    expect(workspace.files.get('apps/api/package.json')).toContain('"@acme/types"');
    expect(workspace.files.get('pnpm-lock.yaml')).toBe('@template/api');
    expect(workspace.files.get('packages/cli/src/x.ts')).toBe("'@template/api'");
    expect(JSON.parse(workspace.files.get('.template.json') ?? '').scope).toBe('@acme');
  });

  it('asks for the scope when interactive and no flag is given', async () => {
    const { dependencies, workspace, prompter } = fakeDependencies(repo(), ['@asked']);
    await setup(dependencies, options({ yes: false }));
    expect(prompter.questions).toHaveLength(1);
    expect(workspace.files.get('apps/api/package.json')).toContain('@asked/api');
  });

  it('rejects an invalid scope before changing anything', async () => {
    const { dependencies, workspace, logger } = fakeDependencies(repo());
    expect(await setup(dependencies, options({ scope: 'acme' }))).toBe(1);
    expect(logger.text).toContain('not a valid scope');
    expect(workspace.files.has('.template.json')).toBe(false);
  });

  it('stops when Node is too old', async () => {
    const { dependencies, logger, shell } = fakeDependencies(repo());
    expect(await setup(dependencies, options({ nodeVersion: '22.0.0' }))).toBe(1);
    expect(logger.text).toContain('Node 24.15.0 or newer');
    expect(shell.calls).not.toContain('pnpm install');
  });

  it('stops when pnpm is missing', async () => {
    const { dependencies, logger, shell } = fakeDependencies(repo());
    shell.results.set('pnpm --version', { code: 127, stdout: '' });
    expect(await setup(dependencies, options())).toBe(1);
    expect(logger.text).toContain('corepack enable');
  });

  it('fails when pnpm install fails', async () => {
    const { dependencies, shell } = fakeDependencies(repo());
    shell.results.set('pnpm install', { code: 1, stdout: '' });
    expect(await setup(dependencies, options())).toBe(1);
  });

  it('skips the install on request', async () => {
    const { dependencies, shell } = fakeDependencies(repo());
    await setup(dependencies, options({ skipInstall: true }));
    expect(shell.calls).toEqual(['pnpm --version']);
  });

  it('writes nothing and runs no install in a dry run', async () => {
    const { dependencies, workspace, shell, logger } = fakeDependencies(repo());
    expect(await setup(dependencies, options({ dryRun: true, scope: '@acme' }))).toBe(0);
    expect(workspace.files.has('.template.json')).toBe(false);
    expect(workspace.files.has('apps/api/.env')).toBe(false);
    expect(workspace.files.get('apps/api/package.json')).toContain('@template/api');
    expect(shell.calls).toEqual(['pnpm --version']);
    expect(logger.text).toContain('.template.json');
  });

  it('keeps the recorded progress when run again', async () => {
    const state = JSON.stringify({ version: '0.8.0', scope: '@template', applied: ['m1'] });
    const { dependencies, workspace } = fakeDependencies({ ...repo(), '.template.json': state });
    await setup(dependencies, options());
    expect(JSON.parse(workspace.files.get('.template.json') ?? '')).toMatchObject({
      version: '0.8.0',
      applied: ['m1'],
    });
  });

  it('removes the template-only release tooling', async () => {
    const { dependencies, workspace, logger } = fakeDependencies({
      ...repo(),
      ...templateOnlyRepo(),
    });

    expect(await setup(dependencies, options())).toBe(0);

    for (const path of Object.keys(templateOnlyRepo())) {
      expect(workspace.files.has(path), path).toBe(false);
    }
    expect(logger.text).toContain('.github/workflows/release.yml');
  });

  it('keeps the release tooling in the template repository', async () => {
    const { dependencies, workspace, shell } = fakeDependencies({
      ...repo(),
      ...templateOnlyRepo(),
    });
    shell.results.set('git config --get remote.origin.url', {
      code: 0,
      stdout: 'git@github.com:sonalip9/fullstack-monorepo-template.git\n',
    });

    expect(await setup(dependencies, options())).toBe(0);

    expect(workspace.files.has('.release/package.json')).toBe(true);
    expect(workspace.files.has('.github/workflows/release.yml')).toBe(true);
  });

  it('removes nothing in a dry run, and says what it would remove', async () => {
    const { dependencies, workspace, logger } = fakeDependencies({
      ...repo(),
      ...templateOnlyRepo(),
    });

    expect(await setup(dependencies, options({ dryRun: true }))).toBe(0);

    expect(workspace.files.has('.release/package.json')).toBe(true);
    expect(logger.text).toContain('.release/package.json');
  });
});
