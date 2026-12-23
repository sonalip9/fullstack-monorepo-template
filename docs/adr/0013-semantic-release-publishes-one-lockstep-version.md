# ADR-0013: semantic-release publishes one lockstep version to npm

**Status:** Accepted
**Date:** 2026-12-13

## Context

[ADR-0011](0011-a-cli-sets-up-the-repository-and-runs-upgrade-migrations.md) gave the template a CLI and said publishing it was a later decision. Anyone who wants a new repository should be able to run one command, without cloning first. Versions were bumped by hand across nine `package.json` files, and a migration had to name the release that ships it before that release existed.

## Decision

1. **One version.** Every `package.json` in the repository has the same version, and the npm package `@sonalip9/create-fullstack-monorepo` has it too. Version X of the package contains exactly template X and every migration up to X. `npm create @sonalip9/fullstack-monorepo my-app` therefore scaffolds a known template, and the CLI inside a repository made from it reports the same number.
2. **The template is bundled in the package**, as a snapshot of the release commit (`git archive`), not fetched from GitHub at run time. It works offline and cannot drift from the version. `.gitattributes` `export-ignore` keeps the release tooling, the changelog and the release workflows out of it. GitHub's "Use this template" button ignores `export-ignore` and copies them (seen 2026-12-23), so each release workflow also checks the repository name, and `pnpm template setup` and a migration remove the copies. npm drops `.gitignore` from tarballs, so the snapshot ships it as `_gitignore` and `init` restores the name.
3. **semantic-release decides the version** from Conventional Commits since the last tag: `feat` is a minor, `fix` and `perf` a patch, a `!` or `BREAKING CHANGE:` a major. After CI passes on `main`, one workflow bumps every package, runs `pnpm check` on the rewritten tree (CI only saw it before the rewrite), updates `CHANGELOG.md`, commits `chore(release): x.y.z` **straight to `main`**, tags `vx.y.z`, publishes to npm with provenance and creates the GitHub release. Nobody edits a `version` by hand. `.release/check-versions.ts` fails the build if the packages disagree.
4. **A migration is written with `version: 'unreleased'`.** The release step replaces it with the version being released and commits that change. `planUpgrade` never plans an unreleased migration.
5. **The tooling lives in `.release/`**, its own folder with its own lockfile, outside the pnpm workspace. The template and the repositories made from it install no release dependencies. The package is built from `packages/cli` as compiled JavaScript, because Node refuses to strip types from files inside `node_modules`.
6. **CI runs on each tag.** A commit pushed with `GITHUB_TOKEN` does not start workflows, and `release-production.yml` needs a green `check` run on the commit it deploys, so the release job dispatches CI on the new tag.

## Alternatives

- **release-please** puts the bump in a release pull request. It cannot commit to `main` directly, which was the requirement.
- **changesets** needs a file per pull request that repeats what the commit already says.
- **Two independent versions** (CLI and template) would need a compatibility table. The CLI is a thin tool over the template, so they change together.
- **Fetching the template from the GitHub tag** needs the network and a public repository at run time.

## Consequences

- A `feat!` from 0.x releases 1.0.0: semantic-release has no special rule for 0.x. Use `fix` or `feat` without `!` while that is not wanted.
- A change to the CLI alone bumps the template version too.
- The release commit is made by the workflow. If `main` gets branch protection, `github-actions[bot]` must be allowed to push to it.
- Publishing needs the `NPM_TOKEN` secret. Trusted publishing (no token) can replace it once the package exists: see [docs/publishing.md](../publishing.md).
- Commit types that never release (`docs`, `build`, `ci`, `chore`, `test`, `refactor`, `style`) do not produce a version, so a merge of only those publishes nothing.
