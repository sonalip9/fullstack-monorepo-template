import { describe, expect, it } from 'vitest';
import { MemoryWorkspace } from '../testing/fakes.ts';
import { fixRenderBlueprintId } from './fix-render-blueprint-id.ts';
import { migrations } from './index.ts';

const DOMAIN = 'packages/cli/src/domain/infra.ts';
const STEPS = 'packages/cli/src/application/infra/steps.ts';

// The code as released in 0.8.2.
const before = {
  [DOMAIN]: `export function parseBlueprintId(json: string): string | undefined {
  try {
    const { id } = JSON.parse(json) as { id?: unknown };
    return typeof id === 'string' && id ? id : undefined;
  } catch {
`,
  [STEPS]: `          { capture: true },
        );
        const id =
          parseBlueprintId(created) ??
          (await c.prompter.ask('Blueprint ID (from the output above)', ''));
        if (!id) throw new Error('No Blueprint ID.');
`,
};

const run = (workspace: MemoryWorkspace) => fixRenderBlueprintId.run({ workspace, scope: '@acme' });

describe('fix-render-blueprint-id', () => {
  it('is listed', () => expect(migrations).toContain(fixRenderBlueprintId));

  it('reads the nested id and shows unreadable output', async () => {
    const workspace = new MemoryWorkspace(before);

    await run(workspace);

    expect(workspace.files.get(DOMAIN)).toContain('output?.data?.blueprint?.id ?? output?.id');
    expect(workspace.files.get(STEPS)).toContain('c.logger.info(created);');
    expect(workspace.files.get(STEPS)).toContain("if (!id) throw new Error('No Blueprint ID.');");
  });

  it('changes nothing on a second run', async () => {
    const workspace = new MemoryWorkspace(before);
    await run(workspace);
    const once = Object.fromEntries(workspace.files);
    await run(workspace);
    expect(Object.fromEntries(workspace.files)).toEqual(once);
  });

  it('leaves code you changed, and a repository without the files', async () => {
    const own = { [DOMAIN]: 'export const parseBlueprintId = () => "mine";\n' };
    const workspace = new MemoryWorkspace(own);
    await run(workspace);
    expect(Object.fromEntries(workspace.files)).toEqual(own);
  });
});
