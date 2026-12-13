import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NodeShell } from '../adapters/node-shell.ts';
import { fakeDependencies, MemoryWorkspace } from '../testing/fakes.ts';
import type { Dependencies } from '../ports.ts';
import { init } from './init.ts';

const GIT_IDENTITY = {
  GIT_AUTHOR_NAME: 't',
  GIT_AUTHOR_EMAIL: 't@example.com',
  GIT_COMMITTER_NAME: 't',
  GIT_COMMITTER_EMAIL: 't@example.com',
};

let base: string;

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'cli-init-'));
  Object.assign(process.env, GIT_IDENTITY);
});

afterEach(() => rm(base, { recursive: true, force: true }));

/** Real copying and git, with setup replaced by a fake: only the copy is under test. */
function run(from: string, dir: string) {
  const fakes = fakeDependencies();
  const created = new MemoryWorkspace({
    'package.json': '{"engines":{"node":">=1.0.0"}}',
    'packages/config/package.json': '{"name":"@template/config"}',
    'packages/cli/package.json': '{"version":"1.2.3"}',
  });
  const forRoot = (): Dependencies => ({
    workspace: created,
    shell: fakes.shell,
    prompter: fakes.prompter,
    logger: fakes.logger,
  });
  return init(
    { shell: new NodeShell(base), prompter: fakes.prompter, logger: fakes.logger, forRoot },
    { dir, from, yes: true, skipInstall: true, nodeVersion: '99.0.0' },
  );
}

describe('init copying', () => {
  it('copies a plain folder as it is, dotfiles included, and starts a fresh repository', async () => {
    const source = join(base, 'bundled');
    await mkdir(join(source, 'sub'), { recursive: true });
    await writeFile(join(source, 'a.txt'), 'a');
    await writeFile(join(source, '.hidden'), 'h');
    await writeFile(join(source, 'sub/b.txt'), 'b');
    // npm leaves .gitignore out of a tarball, so the bundled template ships it as _gitignore.
    await writeFile(join(source, '_gitignore'), 'node_modules\n');
    await writeFile(join(source, 'sub/_gitignore'), 'dist\n');
    const dir = join(base, 'out');

    expect(await run(source, dir)).toBe(0);

    expect(readFileSync(join(dir, '.hidden'), 'utf8')).toBe('h');
    expect(readFileSync(join(dir, 'sub/b.txt'), 'utf8')).toBe('b');
    expect(readFileSync(join(dir, '.gitignore'), 'utf8')).toBe('node_modules\n');
    expect(readFileSync(join(dir, 'sub/.gitignore'), 'utf8')).toBe('dist\n');
    expect(existsSync(join(dir, '_gitignore'))).toBe(false);
    expect(execFileSync('git', ['-C', dir, 'log', '--format=%s'], { encoding: 'utf8' })).toContain(
      'chore: initial commit from template v1.2.3',
    );
  });

  it('copies only committed files of a git checkout and leaves its history behind', async () => {
    const source = join(base, 'checkout');
    await mkdir(source);
    execFileSync('git', ['init', '-q'], { cwd: source });
    await writeFile(join(source, 'kept.txt'), 'k');
    await writeFile(join(source, 'ignored-by-archive.txt'), 'x');
    await writeFile(join(source, '.gitattributes'), 'ignored-by-archive.txt export-ignore\n');
    execFileSync('git', ['add', '.'], { cwd: source });
    execFileSync('git', ['commit', '-q', '-m', 'first'], { cwd: source });
    await writeFile(join(source, 'uncommitted.txt'), 'u');
    const dir = join(base, 'out2');

    expect(await run(source, dir)).toBe(0);

    expect(existsSync(join(dir, 'kept.txt'))).toBe(true);
    expect(existsSync(join(dir, 'uncommitted.txt'))).toBe(false);
    expect(existsSync(join(dir, 'ignored-by-archive.txt'))).toBe(false);
    expect(
      execFileSync('git', ['-C', dir, 'rev-list', '--count', 'HEAD'], { encoding: 'utf8' }).trim(),
    ).toBe('1');
  });
});
