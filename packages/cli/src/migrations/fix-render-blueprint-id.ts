import type { Migration } from '../domain/migration.ts';

/**
 * The walkthrough looked for a top-level `id` in the output of
 * `render ea blueprints create`, but Render nests it under `data.blueprint`.
 * Each edit applies only to the released code, so a file you changed is left alone.
 */
const EDITS = [
  {
    path: 'packages/cli/src/domain/infra.ts',
    from: `    const { id } = JSON.parse(json) as { id?: unknown };
`,
    to: `    const output = JSON.parse(json) as {
      id?: unknown;
      data?: { blueprint?: { id?: unknown } };
    } | null;
    const id = output?.data?.blueprint?.id ?? output?.id;
`,
  },
  {
    path: 'packages/cli/src/application/infra/steps.ts',
    from: `        const id =
          parseBlueprintId(created) ??
          (await c.prompter.ask('Blueprint ID (from the output above)', ''));
`,
    to: `        let id = parseBlueprintId(created);
        if (!id) {
          // The output was captured, so show it before asking for the ID in it.
          c.logger.info(created);
          id = await c.prompter.ask('Blueprint ID (from the output above)', '');
        }
`,
  },
] as const;

export const fixRenderBlueprintId: Migration = {
  id: 'fix-render-blueprint-id',
  version: 'unreleased',
  description: 'Read the Render Blueprint ID in the infrastructure walkthrough',
  async run({ workspace }) {
    for (const { path, from, to } of EDITS) {
      if (!(await workspace.exists(path))) continue;
      const text = await workspace.read(path);
      if (text.includes(from))
        await workspace.write(
          path,
          text.replace(from, () => to),
        );
    }
  },
};
