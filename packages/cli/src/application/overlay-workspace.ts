import type { Workspace } from '../ports.ts';

/** Reads through to another workspace, keeps writes in memory and reports them. For --dry-run. */
export class OverlayWorkspace implements Workspace {
  private readonly changes = new Map<string, string>();

  private readonly inner: Workspace;

  constructor(inner: Workspace) {
    this.inner = inner;
  }

  get changedPaths(): string[] {
    return [...this.changes.keys()].sort();
  }

  async exists(path: string): Promise<boolean> {
    return this.changes.has(path) || (await this.inner.exists(path));
  }

  async read(path: string): Promise<string> {
    return this.changes.get(path) ?? (await this.inner.read(path));
  }

  write(path: string, content: string): Promise<void> {
    this.changes.set(path, content);
    return Promise.resolve();
  }

  async listTextFiles(): Promise<string[]> {
    const files = new Set(await this.inner.listTextFiles());
    for (const path of this.changes.keys()) files.add(path);
    return [...files].sort();
  }
}
