# Upgrading from a newer template release

Decisions: [ADR-0011](adr/0011-a-cli-sets-up-the-repository-and-runs-upgrade-migrations.md).

A repository made from the template keeps `.template.json` at its root: the template version it has been migrated to, its package scope and the ids of the migrations already run. Commit it.

## Apply a release

1. Bring the template's changes into your repository (add the template as a remote, then merge or cherry-pick a release tag). `packages/cli` comes along, and its `version` is the version you are moving to.
2. Preview, then apply:

   ```bash
   pnpm template status              # recorded version, template version, pending migrations
   pnpm template upgrade --dry-run   # lists the files that would change, writes nothing
   pnpm template upgrade
   ```

3. Run `pnpm install` and `pnpm check`, then commit.

If a migration fails, the ones before it stay recorded. Fix the cause and run `pnpm template upgrade` again. It resumes at the failed migration.

A repository without `.template.json` (made before the CLI existed) needs the version it was created from, once: `pnpm template upgrade --from 0.7.0`.

## Write a migration

Add a file to `packages/cli/src/migrations` and list it in `index.ts`:

```ts
import type { Migration } from '../domain/migration.ts';

export const renameFooConfig: Migration = {
  id: '0.8.0-rename-foo-config', // unique, never reused
  version: '0.8.0', // the release that introduces it
  description: 'Rename foo.config.js to foo.config.mjs',
  async run({ workspace, scope }) {
    if (!(await workspace.exists('foo.config.js'))) return; // already done: do nothing
    await workspace.write('foo.config.mjs', await workspace.read('foo.config.js'));
  },
};
```

Rules:

- **Idempotent.** Running it on a repository that already has the change must do nothing.
- **Files only through `workspace`.** That is what makes `--dry-run` safe, and what lets tests run against an in-memory workspace.
- **Test it** with `MemoryWorkspace` from `src/testing/fakes.ts`: a repository before the change, one after, and a second run.
- **Bump the version.** Set the `version` of every package to the release (the CLI's `package.json` is the target the CLI upgrades to), and tag it.
- Use `scope` for package names: the repository's scope is not `@template/` after `setup --scope`.
