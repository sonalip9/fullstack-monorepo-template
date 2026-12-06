# Swapping the CI system or the deploy target

Current choice: GitHub Actions calling Render's API through `scripts/render-deploy.mjs`. See [ADR-0010](../adr/0010-github-actions-deploys-and-manual-production-releases.md).

## Swapping the deploy target (Render to another host)

### What to rewrite

- `scripts/render-deploy.mjs` and its test: replace the client with calls to the new host's deploy and rollback API. Keep the commands (`deploy <sha>`, `rollback [id]`) so the workflows barely change.
- The service definition in `render.yaml` (see [hosting](hosting.md)).
- The secret and variable names in the GitHub environments.

### What stays untouched

- `ci.yml`'s `check` and `terraform` jobs, the production gate, the rollback and release workflows' structure, and the app.

## Swapping GitHub Actions for another CI

Port four things: the `check` job (install, lint, typecheck, test, build with a Postgres service), the Terraform job, the staging deploy step, and the two manual workflows. Manual approval and per-environment secrets exist in GitLab CI and CircleCI under other names. `scripts/render-deploy.mjs` and `docs/releasing.md` carry over.

## Options

| Option              | Notes                                                                                          |
| ------------------- | ---------------------------------------------------------------------------------------------- |
| Render deploy hooks | A secret URL that deploys the branch head. Simpler, but cannot deploy a specific commit.       |
| Render `checksPass` | Render waits for GitHub checks and deploys by itself. No script, less control over production. |
| GitLab CI, CircleCI | Same shape. Rewrite the YAML.                                                                  |

## Rough size

Another deploy target: half a day. Another CI system: a day, mostly the Postgres service and the environment approvals.
