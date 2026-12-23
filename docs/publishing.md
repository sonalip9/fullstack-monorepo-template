# Publishing

How the template is versioned and published as `@sonalip9/create-fullstack-monorepo`. Decisions: [ADR-0013](adr/0013-semantic-release-publishes-one-lockstep-version.md). For deploying the API, see [releasing.md](releasing.md).

## What happens on a merge to `main`

1. CI runs. When it passes, the **Release** workflow runs.
2. semantic-release reads the commits since the last tag. If none calls for a release, it stops.
3. Otherwise it sets every `package.json` to the new version, stamps migrations written as `'unreleased'` and runs `pnpm check` on the result. If that passes, it updates `CHANGELOG.md` and commits `chore(release): x.y.z` to `main`.
4. It snapshots the template from that commit into the package, publishes to npm, tags `vx.y.z` and creates the GitHub release.
5. The workflow runs CI on the tag, so [release-production.yml](../.github/workflows/release-production.yml) can find a green `check` run for it.

| Commit                                                      | Release                |
| ----------------------------------------------------------- | ---------------------- |
| `fix`, `perf`                                               | patch (0.8.0 to 0.8.1) |
| `feat`                                                      | minor (0.8.0 to 0.9.0) |
| `feat!`, or `BREAKING CHANGE:` in body                      | major (0.8.0 to 1.0.0) |
| `docs`, `build`, `ci`, `chore`, `test`, `refactor`, `style` | none                   |

Squash-merge pull requests with a Conventional Commit title: the title is what semantic-release reads.

## One-time setup (dashboard steps)

1. **npm:** the `@sonalip9` scope must be your npm user or organization. Create a granular access token that can publish packages in that scope (npmjs.com, Access Tokens). A token cannot be scoped to a package that does not exist yet, so scope it to the whole `@sonalip9` scope for the first release.
2. **GitHub:** add the token as the repository secret `NPM_TOKEN` (Settings, Secrets and variables, Actions).
3. Merge. The first release is computed from the last tag.

After the first publish you can move to npm trusted publishing: on npmjs.com open the package, Settings, Trusted Publisher, GitHub Actions, workflow `release.yml`, then delete `NPM_TOKEN` and the secret. The workflow already has `id-token: write`.

## Check it without publishing

The release tooling needs Node 26.13 or newer (semantic-release 26), which is why the release workflows do not use `.node-version`.

```bash
pnpm install                          # the repository, for the cli's compiler and the shared tsconfig
pnpm --dir .release install
pnpm --dir .release test              # unit tests
pnpm --dir .release typecheck
pnpm --dir .release check-versions    # every package at one version
node .release/build-package.ts        # compile the cli into .release/package
node .release/bundle-template.ts      # snapshot the template into it (needs the files committed)
npm pack ./.release/package --dry-run # what would be published
```

The **Release tooling** workflow runs the same on pull requests that touch the tooling.

## Try the package locally

```bash
npm pack ./.release/package --pack-destination /tmp
cd /tmp && npm exec --package=/tmp/sonalip9-create-fullstack-monorepo-<version>.tgz -- create-fullstack-monorepo my-app --skip-install --yes
```

## Writing a migration

Set `version: 'unreleased'`. See [upgrading.md](upgrading.md). Do not guess the next version number. The release replaces that string before it runs the checks, so a test must not expect `'unreleased'` or a particular number.

## If a release fails

semantic-release runs all its preparation before any publishing. If `pnpm check` fails on the rewritten tree, nothing is committed, tagged, pushed or published: fix it with a pull request, and its merge releases. A later failure before `publish` leaves nothing behind except possibly the release commit on `main`, and the next run continues from the last tag. If npm publishing failed after the tag was pushed, publish the same version by hand from a checkout of the tag (`node .release/build-package.ts`, `node .release/bundle-template.ts`, `npm publish ./.release/package --access public`).
