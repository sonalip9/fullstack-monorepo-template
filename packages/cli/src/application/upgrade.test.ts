import { describe, expect, it } from 'vitest';
import type { Migration } from '../domain/migration.ts';
import { fakeDependencies } from '../testing/fakes.ts';
import { upgrade } from './upgrade.ts';

const state = (version: string, applied: string[] = []) =>
  JSON.stringify({ version, scope: '@acme', applied });

const rewrite = (id: string, version: string, file: string): Migration => ({
  id,
  version,
  description: `touch ${file}`,
  run: async ({ workspace, scope }) => workspace.write(file, `${scope}:${id}`),
});

const saved = (files: Map<string, string>) => JSON.parse(files.get('.template.json') ?? '{}');

describe('upgrade', () => {
  it('runs pending migrations in order and records them', async () => {
    const { dependencies, workspace } = fakeDependencies({ '.template.json': state('0.7.0') });
    const migrations = [rewrite('b', '0.9.0', 'b.txt'), rewrite('a', '0.8.0', 'a.txt')];

    const code = await upgrade(dependencies, { target: '0.9.0', migrations, dryRun: false });

    expect(code).toBe(0);
    expect(workspace.files.get('a.txt')).toBe('@acme:a');
    expect(saved(workspace.files)).toEqual({
      version: '0.9.0',
      scope: '@acme',
      applied: ['a', 'b'],
    });
  });

  it('does not run an applied migration twice', async () => {
    const { dependencies, workspace } = fakeDependencies({
      '.template.json': state('0.7.0', ['a']),
    });
    await upgrade(dependencies, {
      target: '0.8.0',
      migrations: [rewrite('a', '0.8.0', 'a.txt')],
      dryRun: false,
    });
    expect(workspace.files.has('a.txt')).toBe(false);
  });

  it('records the new version even when no migration applies', async () => {
    const { dependencies, workspace } = fakeDependencies({ '.template.json': state('0.7.0') });
    await upgrade(dependencies, { target: '0.8.0', migrations: [], dryRun: false });
    expect(saved(workspace.files).version).toBe('0.8.0');
  });

  it('stops at a failing migration and keeps earlier progress', async () => {
    const { dependencies, workspace, logger } = fakeDependencies({
      '.template.json': state('0.7.0'),
    });
    const boom: Migration = {
      id: 'boom',
      version: '0.9.0',
      description: 'fails',
      run: () => Promise.reject(new Error('nope')),
    };
    const code = await upgrade(dependencies, {
      target: '0.9.0',
      migrations: [rewrite('a', '0.8.0', 'a.txt'), boom],
      dryRun: false,
    });
    expect(code).toBe(1);
    expect(logger.text).toContain('boom failed: nope');
    expect(saved(workspace.files)).toMatchObject({ version: '0.7.0', applied: ['a'] });
  });

  it('writes nothing in a dry run and lists the changes', async () => {
    const { dependencies, workspace, logger } = fakeDependencies({
      '.template.json': state('0.7.0'),
    });
    await upgrade(dependencies, {
      target: '0.8.0',
      migrations: [rewrite('a', '0.8.0', 'a.txt')],
      dryRun: true,
    });
    expect(workspace.files.has('a.txt')).toBe(false);
    expect(saved(workspace.files).version).toBe('0.7.0');
    expect(logger.text).toContain('a.txt');
  });

  it('needs --from when there is no state file', async () => {
    const { dependencies, logger } = fakeDependencies({});
    expect(await upgrade(dependencies, { target: '0.8.0', migrations: [], dryRun: false })).toBe(1);
    expect(logger.text).toContain('--from');
  });

  it('adopts a repository without a state file using --from', async () => {
    const { dependencies, workspace } = fakeDependencies({
      'packages/config/package.json': '{"name":"@acme/config"}',
    });
    const code = await upgrade(dependencies, {
      target: '0.8.0',
      from: '0.7.0',
      migrations: [rewrite('a', '0.8.0', 'a.txt')],
      dryRun: false,
    });
    expect(code).toBe(0);
    expect(saved(workspace.files)).toEqual({ version: '0.8.0', scope: '@acme', applied: ['a'] });
  });

  it('refuses a downgrade', async () => {
    const { dependencies, logger } = fakeDependencies({ '.template.json': state('0.9.0') });
    expect(await upgrade(dependencies, { target: '0.8.0', migrations: [], dryRun: false })).toBe(1);
    expect(logger.text).toContain('downgrade');
  });
});
