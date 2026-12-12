import { describe, expect, it } from 'vitest';
import type { Dependencies } from '../ports.ts';
import {
  CollectingLogger,
  fakeDependencies,
  MemoryWorkspace,
  RecordingShell,
} from '../testing/fakes.ts';
import { init, type InitOptions } from './init.ts';

const NEW_REPO = {
  'package.json': JSON.stringify({ engines: { node: '>=24.15.0' } }),
  'packages/config/package.json': '{"name":"@template/config"}',
  'packages/cli/package.json': '{"name":"@template/cli","version":"0.7.0"}',
  'apps/api/package.json': '{"name":"@template/api"}',
};

const options = (overrides: Partial<InitOptions> = {}): InitOptions => ({
  dir: '/work/my-app',
  from: '/templates/checkout',
  yes: true,
  skipInstall: true,
  nodeVersion: '24.15.0',
  ...overrides,
});

function setupInit() {
  const fakes = fakeDependencies();
  const created = new MemoryWorkspace(NEW_REPO);
  const createdShell = new RecordingShell();
  const roots: string[] = [];
  const forRoot = (root: string): Dependencies => {
    roots.push(root);
    return {
      workspace: created,
      shell: createdShell,
      prompter: fakes.prompter,
      logger: fakes.logger,
    };
  };
  return { ...fakes, created, createdShell, roots, forRoot };
}

describe('init', () => {
  it('copies the committed files of a local checkout into the new folder, then sets up there', async () => {
    const t = setupInit();
    const code = await init({ ...t.dependencies, forRoot: t.forRoot }, options({ scope: '@acme' }));

    expect(code).toBe(0);
    expect(t.shell.calls).toEqual([
      expect.stringMatching(/^bash -c .*\[ -e "\$1" \].* bash \/work\/my-app$/s),
      'mkdir -p /work/my-app',
      expect.stringMatching(
        /^bash -c set -o pipefail\n.*git -C "\$1" archive .* bash \/templates\/checkout \/work\/my-app$/s,
      ),
      'git -C /work/my-app init -b main',
      'git -C /work/my-app add -A',
      'git -C /work/my-app commit --no-verify -m chore: initial commit from template v0.7.0',
    ]);
    expect(t.roots).toEqual(['/work/my-app']);
    expect(t.created.files.get('apps/api/package.json')).toContain('@acme/api');
    expect(t.logger.text).toContain('Created /work/my-app');
  });

  it('clones a remote template into a temporary folder and removes it', async () => {
    const t = setupInit();
    t.shell.results.set('mktemp -d', { code: 0, stdout: '/tmp/tpl-1\n' });

    await init(
      { ...t.dependencies, forRoot: t.forRoot },
      options({ from: 'https://github.com/me/tpl.git', ref: 'v0.7.0' }),
    );

    expect(t.shell.calls).toEqual(
      expect.arrayContaining([
        'git clone --depth 1 --branch v0.7.0 https://github.com/me/tpl.git /tmp/tpl-1',
        'rm -rf /tmp/tpl-1',
      ]),
    );
    const archive = t.shell.calls.find((c) => c.includes('archive'));
    expect(archive).toMatch(/bash \/tmp\/tpl-1 \/work\/my-app$/);
  });

  it('refuses a folder that already has files, and touches nothing', async () => {
    const t = setupInit();
    t.shell.patterns.push([/^bash -c .*\[ -e/s, { code: 1, stdout: '' }]);

    expect(await init({ ...t.dependencies, forRoot: t.forRoot }, options())).toBe(1);

    expect(t.logger.text).toContain('/work/my-app is not empty');
    expect(t.shell.calls).toHaveLength(1);
  });

  it('removes the temporary clone even when copying fails', async () => {
    const t = setupInit();
    t.shell.results.set('mktemp -d', { code: 0, stdout: '/tmp/tpl-2\n' });
    t.shell.patterns.push([/archive/, { code: 1, stdout: '' }]);

    expect(
      await init(
        { ...t.dependencies, forRoot: t.forRoot },
        options({ from: 'git@github.com:me/tpl.git' }),
      ),
    ).toBe(1);
    expect(t.shell.calls).toContain('rm -rf /tmp/tpl-2');
  });

  it('skips the initial commit when the person declines it', async () => {
    const t = setupInit();
    const asked = fakeDependencies({}, [], [false]);
    const deps = { ...t.dependencies, prompter: asked.prompter, forRoot: t.forRoot };

    await init(deps, options({ yes: false }));

    expect(t.shell.calls.some((c) => c.includes('commit'))).toBe(false);
    expect(asked.prompter.questions.some((q) => q.includes('initial commit'))).toBe(true);
  });

  it('stops with the setup exit code when setup fails', async () => {
    const t = setupInit();
    t.createdShell.results.set('pnpm --version', { code: 127, stdout: '' });
    expect(await init({ ...t.dependencies, forRoot: t.forRoot }, options())).toBe(1);
    expect(t.shell.calls.some((c) => c.includes('commit'))).toBe(false);
  });

  it('only describes the plan on a dry run', async () => {
    const t = setupInit();
    expect(await init({ ...t.dependencies, forRoot: t.forRoot }, options({ dryRun: true }))).toBe(
      0,
    );
    expect(t.shell.calls).toEqual([]);
    expect(t.logger.text).toContain('Dry run');
    expect(t.logger).toBeInstanceOf(CollectingLogger);
  });
});
