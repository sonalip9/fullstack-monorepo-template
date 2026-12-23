import type { Migration } from '../domain/migration.ts';

const PATH = 'apps/web/turbo.json';

const CONTENT = `{
  "$schema": "https://turborepo.dev/schema.json",
  "extends": ["//"],
  "tasks": {
    // next build and next typegen both write .next/types, so they must not run together.
    "typecheck": {
      "dependsOn": ["^build", "db:generate", "build"]
    }
  }
}
`;

/** `next build` and `next typegen` write the same folder, which failed `pnpm check` at times. */
export const orderWebTypecheck: Migration = {
  id: 'order-web-typecheck',
  version: 'unreleased',
  description: 'Run the web typecheck after the web build',
  async run({ workspace }) {
    // A turbo.json you already have is yours to edit.
    if (!(await workspace.exists('apps/web/package.json')) || (await workspace.exists(PATH)))
      return;
    await workspace.write(PATH, CONTENT);
  },
};
