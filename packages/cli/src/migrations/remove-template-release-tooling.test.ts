import { describe, expect, it } from 'vitest';
import { MemoryWorkspace } from '../testing/fakes.ts';
import { templateOnlyRepo } from '../testing/template-only-repo.ts';
import { migrations } from './index.ts';
import { removeTemplateReleaseTooling } from './remove-template-release-tooling.ts';

const run = (workspace: MemoryWorkspace) =>
  removeTemplateReleaseTooling.run({ workspace, scope: '@acme' });

describe('remove-template-release-tooling', () => {
  it('is listed and waits for the release that ships it', () => {
    expect(migrations).toContain(removeTemplateReleaseTooling);
    expect(removeTemplateReleaseTooling.version).toBe('unreleased');
  });

  it('removes the copied tooling and leaves the rest', async () => {
    const workspace = new MemoryWorkspace({ ...templateOnlyRepo(), 'README.md': 'mine' });
    await run(workspace);
    expect([...workspace.files.keys()]).toEqual(['README.md']);
  });

  it('does nothing on a repository without it, and on a second run', async () => {
    const workspace = new MemoryWorkspace({ 'README.md': 'mine' });
    await run(workspace);
    await run(workspace);
    expect([...workspace.files]).toEqual([['README.md', 'mine']]);
  });
});
