# Releasing

How code gets to staging and production, and how to undo a release. Decisions: [ADR-0010](adr/0010-github-actions-deploys-and-manual-production-releases.md).

| Environment | Trigger                               | Gate                                           |
| ----------- | ------------------------------------- | ---------------------------------------------- |
| Staging     | Push to `main`                        | `check` and `terraform` jobs pass              |
| Production  | Run **Release to production** by hand | Green `check` for that commit, optional review |

## One-time setup (per environment)

1. Create the services from `render.yaml` (see [infra/README.md](../infra/README.md), step 3) and list their IDs, which start with `srv-`: `render services --output json`.
2. **Dashboard step:** create a Render API key (Render, Account settings, API Keys). It is the `RENDER_API_KEY` secret.
3. Create the GitHub environments and add the secret and the variable to each. `gh` prompts for the secret's value:

```bash
REPO=<you>/<repo>
for env in staging production; do
  gh api -X PUT "repos/$REPO/environments/$env" --silent
  gh secret set RENDER_API_KEY --env "$env" --repo "$REPO"
done
gh variable set RENDER_SERVICE_ID --env staging --repo "$REPO" --body <staging service id>
gh variable set RENDER_SERVICE_ID --env production --repo "$REPO" --body <production service id>
```

4. On `production`, require yourself as a reviewer if your plan allows it. Restrict its deployment branches and tags in Settings, Environments if you like.

```bash
UID_=$(gh api user --jq .id)
gh api -X PUT "repos/$REPO/environments/production" --input - <<JSON
{"reviewers":[{"type":"User","id":$UID_}]}
JSON
```

## Release to production

1. Merge to `main` and let CI and the staging deploy finish. Check staging.
2. Tag the release on `main` and push the tag (`git tag v0.7.1 && git push origin v0.7.1`).
3. In the Actions tab, run **Release to production** with `ref` set to the tag.
4. Approve the run if a reviewer is required. The workflow checks that CI passed for that commit, deploys it, waits until the deploy is live. The service runs the migrations when it starts, before the API takes traffic.

If the migration fails, the new version never goes live and the old version keeps serving.

## Roll back

Run **Roll back production**. Leave `deploy_id` empty to go back to the previous live deploy, or paste a deploy ID from the Render dashboard.

A rollback returns the code, not the database. The schema stays at the newer version, so:

- Write every migration so the **previous** release still works with it: add a column before code uses it, and drop it one release after code stopped using it.
- If a migration itself was the problem, fix it forward with a new migration and a new release.
- Rollback needs the old build artifact. Render keeps a limited number of them, so an old deploy may not be available.

## Pull request checks

Every pull request runs `pnpm check` against a Postgres container, `pnpm test:scripts`, and the Terraform formatting, validation and module tests.
