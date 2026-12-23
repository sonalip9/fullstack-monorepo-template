# Releasing

How code gets to staging and production, and how to undo a release. Decisions: [ADR-0010](adr/0010-render-deploys-staging-after-checks-and-production-by-hand.md).

| Environment | Trigger                               | Gate                                             |
| ----------- | ------------------------------------- | ------------------------------------------------ |
| Staging     | Push to `main`                        | Render waits until every GitHub check passes     |
| Production  | Run **Release to production** by hand | Green `check` for that commit, optional reviewer |

Staging uses Render's own `autoDeployTrigger: checksPass` in `render.yaml`. Production uses the [Render CLI](https://render.com/docs/cli) from `release-production.yml`.

## One-time setup

1. Create the services from `render.yaml` (see [infra/README.md](../infra/README.md), step c) and find the production service ID, which starts with `srv-`: `render services --output json`. Staging needs nothing more.
2. **Dashboard step:** create a Render API key (Render, Account settings, API Keys). It is the `RENDER_API_KEY` secret. The release workflow stops with a message if it is empty or Render does not accept it.
3. Create the `production` GitHub environment with yourself as a required reviewer, then add the secret and the variable. `gh` prompts for the secret's value, so it stays out of your shell history:

```bash
REPO=<you>/<repo>
gh api -X PUT "repos/$REPO/environments/production" \
  -F 'reviewers[][type]=User' -F "reviewers[][id]=$(gh api user --jq .id)" --silent
gh secret set RENDER_API_KEY --env production --repo "$REPO"
gh variable set RENDER_SERVICE_ID --env production --repo "$REPO" --body <production service id>
```

Required reviewers need a public repository, or a paid plan for a private one. On a private repository on the Free plan, leave out the two `-F` flags.

## Release to production

1. Merge to `main`. CI runs, and Render deploys staging once every check is green. Check staging.
2. Tag the release on `main` and push the tag (`git tag v0.7.1 && git push origin v0.7.1`).
3. In the Actions tab, run **Release to production** with `ref` set to the tag, or from the terminal: `gh workflow run release-production.yml -f ref=v0.7.1`.
4. Approve the run if a reviewer is required. The workflow checks that CI passed for that commit, then runs `render deploys create <service-id> --commit <sha> --wait`, which exits non-zero if the deploy fails. The service runs the migrations when it starts, before the API takes traffic.

If the migration fails, the new version never goes live and the old version keeps serving.

## Roll back

The Render CLI has no rollback command. Two ways back:

- **Release the previous tag again:** run **Release to production** with the older tag. Render builds that commit again, so it takes as long as a normal release. `prisma migrate deploy` does not complain about migrations in the database that the older code does not have ([Prisma: development and production](https://www.prisma.io/docs/orm/prisma-migrate/workflows/development-and-production)).
- **Dashboard step, faster:** on the production service's Deploys page, click **Rollback** on an earlier deploy. Render reuses the old build, while it still has it ([Render: rollbacks](https://render.com/docs/rollbacks)).

Either way the code goes back, not the database. The schema stays at the newer version, so:

- Write every migration so the **previous** release still works with it: add a column before code uses it, and drop it one release after code stopped using it.
- If a migration itself was the problem, fix it forward with a new migration and a new release.

## Pull request checks

Every pull request runs `pnpm check` against a Postgres container, and the Terraform formatting, validation and module tests.
