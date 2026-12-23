import type { Workspace } from '../ports.ts';

/** Reads through to another workspace, keeps writes in memory and reports them. For --dry-run. */
export class OverlayWorkspace implements Workspace {
  /** New content by path, or `undefined` for a removed file. */
  private readonly changes = new Map<string, string | undefined>();

  private readonly inner: Workspace;

  constructor(inner: Workspace) {
    this.inner = inner;
  }

  get changedPaths(): string[] {
    return [...this.changes.keys()].sort();
  }

  async exists(path: string): Promise<boolean> {
    if (this.changes.has(path)) return this.changes.get(path) !== undefined;
    return this.inner.exists(path);
  }

  async read(path: string): Promise<string> {
    if (!this.changes.has(path)) return this.inner.read(path);
    const content = this.changes.get(path);
    if (content === undefined) throw new Error(`ENOENT: ${path}`);
    return content;
  }

  write(path: string, content: string): Promise<void> {
    this.changes.set(path, content);
    return Promise.resolve();
  }

  remove(path: string): Promise<void> {
    this.changes.set(path, undefined);
    return Promise.resolve();
  }

  async listTextFiles(): Promise<string[]> {
    const files = new Set(await this.inner.listTextFiles());
    for (const [path, content] of this.changes) {
      if (content === undefined) files.delete(path);
      else files.add(path);
    }
    return [...files].sort();
  }
}
