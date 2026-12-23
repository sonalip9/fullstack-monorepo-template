# ADR-0011: A CLI sets up the repository and runs upgrade migrations

**Status:** Accepted
**Date:** 2026-12-09

## Context

Setting up a repository made from the template took manual steps: copy three `.env.example` files, rename the package scope with a script, run `pnpm install`, check the Node and pnpm versions. A repository made from a template also falls behind it. GitHub's "Use this template" copies the files once and leaves no link to later releases, so a change that touches files you own (a renamed config key, a moved folder) has no automatic path to your repository.

## Decision

1. **One in-repo package, `packages/cli` (`@template/cli`), run as `pnpm template <command>`.** Commands: `init`, `setup`, `upgrade`, `status` (and `infra`, [ADR-0012](0012-an-interactive-walkthrough-sets-up-the-infrastructure.md)). `init <dir>` creates a new repository from a checkout of the template (committed files only, via `git archive`) or from a git URL, with fresh history, then runs `setup` in it. It is not a published `create-*` package: that is a later, separate decision. It replaces `scripts/rename-scope.mjs`.
2. **No runtime dependencies, no build.** It uses `node:util` `parseArgs` and `node:readline`, and Node 24 runs the TypeScript source directly (type stripping). `setup` therefore works before `pnpm install`. The price: relative imports end in `.ts` (not `.js` as in the NodeNext packages) and `erasableSyntaxOnly` bans enums and constructor parameter properties. TypeScript enforces both.
3. **Domain apart from I/O.** `src/domain` (versions, migration planning, state file, scope rules) imports nothing. Commands in `src/application` take `Workspace`, `Shell`, `Prompter` and `Logger` ports (`src/ports.ts`). `src/adapters` implements them on Node. Tests use in-memory fakes of the ports, never mocks of the domain.
4. **Upgrades are ordered, idempotent migrations.** `.template.json` at the root records the repository's `version`, its `scope` and the `applied` migration ids. The CLI's own `package.json` version is the template version it upgrades to. `upgrade` runs every migration newer than the recorded version, up to that target, that is not in `applied`, and saves state after each one, so a failed run resumes where it stopped. `--dry-run` runs them against an in-memory overlay and lists the files that would change.
5. **Getting a newer CLI is a git operation.** You apply the difference between two template releases as a patch, because a copy shares no history with the template (`packages/cli` comes with it), then run `pnpm template upgrade`. The CLI does not download anything.

## Consequences

- Each release that changes files a repository owns adds a migration to `src/migrations` ([how](../upgrading.md)). Releases that change nothing of the kind add none.
- A repository created before this CLI has no `.template.json`: run `pnpm template upgrade --from <version>` once.
- Migrations rewrite files in place. They are reviewed as a normal diff and committed by you.
- The CLI is not a published package. Replacing it with a published one later changes the entry point, not the migrations.
