# Upgrading to a newer template release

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

Merging a release tag also brings the template's own release tooling (`.release/`, the release workflows and so on). The workflows do not run outside the template repository. The `remove-template-release-tooling` migration deletes the files once; after a later merge, resolve any "deleted by us" conflict with `git rm`, or run `pnpm template setup` again to delete them.

If a migration fails, the ones before it stay recorded. Fix the cause and run `pnpm template upgrade` again. It resumes at the failed migration.

A repository without `.template.json` (made before the CLI existed) needs the version it was created from, once: `pnpm template upgrade --from 0.7.0`.

## Write a migration

Add a file to `packages/cli/src/migrations` and list it in `index.ts`:

```ts
import type { Migration } from '../domain/migration.ts';

export const renameFooConfig: Migration = {
  id: 'rename-foo-config', // unique, never reused
  version: 'unreleased', // the release job replaces this with the version being released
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
- **Leave the version to the release job.** Write `version: 'unreleased'` exactly like that. When the release is made, the job replaces it with the new version and every package moves to it ([ADR-0013](adr/0013-semantic-release-publishes-one-lockstep-version.md)). Until then the migration is never run. Use a `feat` or `fix` commit so a release happens.
- **Do not assert `'unreleased'` in the migration's test.** The release job rewrites the migration but not its test, so the test would fail from the release commit on.
- Use `scope` for package names: the repository's scope is not `@template/` after `setup --scope`.
