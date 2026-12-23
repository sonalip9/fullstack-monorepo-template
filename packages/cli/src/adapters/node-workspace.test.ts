import { execFileSync } from 'node:child_process';
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { NodeWorkspace } from './node-workspace.ts';

let root: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'cli-ws-'));
  await mkdir(join(root, 'sub'));
  await writeFile(join(root, 'a.txt'), 'text');
  await writeFile(join(root, 'sub/b.txt'), 'more');
  await writeFile(join(root, 'img.bin'), Buffer.from([1, 0, 2]));
  await writeFile(join(root, 'untracked.txt'), 'x');
  await writeFile(join(root, 'secret.env'), 'x');
  await writeFile(join(root, '.gitignore'), '*.env\n');
  execFileSync('git', ['init', '-q'], { cwd: root });
  execFileSync('git', ['add', 'a.txt', 'sub/b.txt', 'img.bin'], { cwd: root });
});

afterEach(() => rm(root, { recursive: true, force: true }));

it('lists tracked and new unignored text files, not binary or ignored ones', async () => {
  const files = await new NodeWorkspace(root).listTextFiles();
  expect(files.sort()).toEqual(['.gitignore', 'a.txt', 'sub/b.txt', 'untracked.txt']);
});

it('reads, writes (creating folders) and checks existence', async () => {
  const workspace = new NodeWorkspace(root);
  expect(await workspace.exists('deep/new.txt')).toBe(false);
  await workspace.write('deep/new.txt', 'hi');
  expect(await workspace.exists('deep/new.txt')).toBe(true);
  expect(await workspace.read('deep/new.txt')).toBe('hi');
  expect(await readFile(join(root, 'deep/new.txt'), 'utf8')).toBe('hi');
});

it('removes a file and the folders it leaves empty, and ignores a missing one', async () => {
  const workspace = new NodeWorkspace(root);
  await workspace.write('x/y/z.txt', 'hi');
  await workspace.write('sub/keep.txt', 'hi');

  await workspace.remove('x/y/z.txt');
  await workspace.remove('sub/b.txt');
  await workspace.remove('nope.txt');

  await expect(access(join(root, 'x'))).rejects.toThrow();
  expect(await workspace.exists('sub/keep.txt')).toBe(true);
  expect(await workspace.listTextFiles()).not.toContain('sub/b.txt');
});
