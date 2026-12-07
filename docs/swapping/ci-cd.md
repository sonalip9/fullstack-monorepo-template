# Swapping the CI system or the deploy target

Current choice: Render deploys staging after the GitHub checks pass (`autoDeployTrigger: checksPass`), and GitHub Actions releases production with the Render CLI. See [ADR-0010](../adr/0010-render-deploys-staging-after-checks-and-production-by-hand.md).

## Swapping the deploy target (Render to another host)

### What to rewrite

- The service definition in `render.yaml` (see [hosting](hosting.md)).
- The install and deploy steps of `release-production.yml`: use the new host's CLI. Most can deploy a given commit or image and wait for the result.
- Staging: if the new host cannot wait for GitHub checks, add a deploy job to `ci.yml` with `needs: [check, terraform]`.
- The secret and variable names in the `production` GitHub environment.

### What stays untouched

- `ci.yml`'s `check` and `terraform` jobs, the production gate, the migration-on-start rule, and the app.

## Swapping GitHub Actions for another CI

Port the `check` job (install, lint, typecheck, test, build with a Postgres service), the Terraform job and the release workflow. Render's `checksPass` reads the checks your Git provider reports; check [Render: deploys](https://render.com/docs/deploys) for yours. Manual approval and per-environment secrets exist in GitLab CI and CircleCI under other names. `docs/releasing.md` carries over.

## Options

| Option                       | Notes                                                                                  |
| ---------------------------- | -------------------------------------------------------------------------------------- |
| Render deploy hooks          | A secret URL that deploys the branch head. Simpler, but cannot deploy a chosen commit. |
| Render auto-deploy on commit | No wait for CI: a failing commit reaches staging.                                      |
| GitLab CI, CircleCI          | Same shape. Rewrite the YAML.                                                          |

## Rough size

Another deploy target: a few hours. Another CI system: a day, mostly the Postgres service and the environment approvals.
