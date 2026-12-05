# ADR-0010: GitHub Actions starts every deploy; production is released by hand

**Status:** Accepted
**Date:** 2026-12-03

## Context

[ADR-0009](0009-neon-and-render-per-environment.md) created Render services, with staging deploying on every push to `main` and production never. Render's own auto-deploy does not wait for CI, so a commit that fails the checks would still reach staging. The series also needs a production release that is a decision, and a way back when it goes wrong.

## Decision

- **Render's auto-deploy is off in every environment** (`auto_deploy = false` in the Terraform module). This supersedes the staging behaviour in ADR-0009. The module has a test for it.
- **Staging deploys from CI.** A `deploy-staging` job in `ci.yml` runs only for a push to `main`, only after the `check` and `terraform` jobs pass, and calls the Render API to deploy that commit and wait until it is live. If the `staging` GitHub environment has no `RENDER_SERVICE_ID`, the job prints a notice and does nothing, so a fork without Render stays green.
- **Production is a manual workflow.** `release-production.yml` runs from the Actions tab (`workflow_dispatch`) with a tag or SHA. It checks out the ref, requires a successful `check` run for that exact commit, then deploys that commit and waits until it is live. It runs in the `production` GitHub environment, where you can require a reviewer.
- **Rollback is a second manual workflow.** `rollback-production.yml` calls Render's rollback endpoint with a deploy ID, or with the previous live deploy when none is given.
- **Migrations run before each deploy,** through the Render service's start command from ADR-0009 (`pnpm --filter @template/api db:deploy && node apps/api/dist/main.js`), because the free plan skips the pre-deploy command ([Render: deploys](https://render.com/docs/deploys#pre-deploy-command)). A failed migration exits before the API starts, so the new version never goes live and Render keeps the old one.
- **The Render calls are one small script,** `scripts/render-deploy.mjs`, with its own tests (`pnpm test:scripts`, run in CI). The workflows only call it. It uses the documented endpoints: `POST /v1/services/{id}/deploys` with `commitId` ([create deploy](https://api-docs.render.com/reference/create-deploy)), `GET /v1/services/{id}/deploys/{deployId}`, `GET /v1/services/{id}/deploys` and `POST /v1/services/{id}/rollback` with `deployId` ([rollback](https://api-docs.render.com/reference/rollback-deploy)). Auth is `Authorization: Bearer <key>` ([authentication](https://api-docs.render.com/reference/authentication)). The deploy statuses it knows are the eleven in Render's API schema.
- **Serialised deploys.** Each environment has a `concurrency` group with `cancel-in-progress: false`, so a running deploy is not cancelled. GitHub's docs say that, by default, only one run can be pending in a group and a newer pending run replaces an older one ([concurrency](https://docs.github.com/en/actions/concepts/workflows-and-actions/concurrency)). For staging that is what we want: the newest commit wins. For production a replaced run would be a surprise, but two releases at once is unlikely for one person.
- **Credentials:** `RENDER_API_KEY` is a secret and `RENDER_SERVICE_ID` a variable, in each GitHub environment. The service ID is the Terraform output `api_service_id`. Nothing else is needed, because the app's secrets are already in Render through Doppler.
- **Releases are tags that you create yourself.** The workflow accepts any tag or SHA. The template does not create tags or GitHub releases from CI.

## Considered options

- **Render auto-deploy with "after CI checks pass" (`autoDeployTrigger: checksPass`):** the Render API lists this trigger ([update service](https://api-docs.render.com/reference/update-service)). It needs Render to see the GitHub checks, and the Terraform provider's support for it was not confirmed. Deploying from CI with the API keeps one flow for all environments.
- **Deploy hooks (a URL that triggers a deploy):** simple, but a URL is a secret that can only deploy the branch head, and the API can deploy a specific commit.
- **A deploy on every GitHub release or tag:** nice for traceability, but then creating a tag deploys to production with no second look.
- **Blue-green or canary deploys:** more than a hobby service needs. Render's own zero-downtime deploys plus a health check cover it.
- **Rolling back by redeploying an old commit:** works, but runs the build again and runs the same migrations on start. Render's rollback reuses the old build artifact.

## Consequences

- **Rollback does not undo database migrations.** Render's rollback documentation does not mention the database. Treat the schema as staying at the newer version. The rule that follows is to make every migration compatible with the previous release (add before you remove, in two releases). See [docs/releasing.md](../releasing.md).
- Rollback only works while the old build artifact still exists. Render keeps "a fixed number of recent build artifacts" per plan ([Render: rollbacks](https://render.com/docs/rollbacks)).
- Render's docs say a rollback through the API does not disable auto-deploy. That is harmless here, because auto-deploy is off.
- **Required reviewers on the `production` environment may need a public repository.** GitHub's docs say required reviewers and wait timers are available for public repositories on the Free, Pro and Team plans, and environments for private repositories need a paid plan ([manage environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)). The template repository is public. If yours is private on the Free plan, the workflow still runs but nobody has to approve it.
- The check that gates production looks for a check run named `check`, the name of the CI job. Rename the job and the gate fails closed (it refuses to deploy).
- **Not verified:** the workflows were not run on GitHub, no Render account was used, and `actionlint` was not available. The script's logic and its request shapes are covered by 16 tests against a fake `fetch`, which checks the code against the documentation, not against Render. The response bodies of "create deploy" and "rollback" are not described in Render's reference, so the script assumes an `id` and a `status` field, as in the deploy objects it does document. Staging needs the first real run on `main`.
- Swapping the CI system or the host: see [docs/swapping/ci-cd.md](../swapping/ci-cd.md).
