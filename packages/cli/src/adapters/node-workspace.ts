import { execFile } from 'node:child_process';
import { access, mkdir, readFile, rm, rmdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import type { Workspace } from '../ports.ts';

const run = promisify(execFile);

export class NodeWorkspace implements Workspace {
  private readonly root: string;

  constructor(root: string) {
    this.root = root;
  }

  async exists(path: string): Promise<boolean> {
    return access(join(this.root, path)).then(
      () => true,
      () => false,
    );
  }

  read(path: string): Promise<string> {
    return readFile(join(this.root, path), 'utf8');
  }

  async write(path: string, content: string): Promise<void> {
    const file = join(this.root, path);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, content);
  }

  async remove(path: string): Promise<void> {
    await rm(join(this.root, path), { force: true });
    // Git does not track folders, so drop the ones this left empty. `rmdir` fails on the others.
    for (let dir = dirname(path); dir !== '.'; dir = dirname(dir)) {
      const removed = await rmdir(join(this.root, dir)).then(
        () => true,
        () => false,
      );
      if (!removed) return;
    }
  }

  /** Tracked files plus new ones that are not ignored, so a repository that was just `git init`ed works. */
  async listTextFiles(): Promise<string[]> {
    const { stdout } = await run(
      'git',
      ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
      {
        cwd: this.root,
        maxBuffer: 64 * 1024 * 1024,
      },
    );
    const tracked = stdout.split('\0').filter(Boolean);
    const text: string[] = [];
    for (const path of tracked) {
      const buffer = await readFile(join(this.root, path)).catch(() => undefined);
      if (buffer && !buffer.includes(0)) text.push(path);
    }
    return text;
  }
}
