# ADR-0010: Render deploys staging after the checks pass; production is released by hand

**Status:** Accepted
**Date:** 2026-12-07

## Context

[ADR-0009](0009-neon-and-render-per-environment.md) describes the Render services in `render.yaml`. Render's default auto-deploy (`commit`) deploys every push to `main` without waiting for CI, so a commit that fails the checks would still reach staging. The series also needs a production release that is a decision, and a way back when it goes wrong. A rule of the series is to use each tool's own features instead of hand-written code.

## Decision

- **Staging: Render's "after CI checks pass" auto-deploy.** The staging service sets `autoDeployTrigger: checksPass` ([Blueprint spec](https://render.com/docs/blueprint-spec)). Render deploys a push to `main` only after all of the commit's GitHub checks pass. It counts `success`, `neutral` and `skipped` as passing, and does not deploy if a check fails or if it sees no checks ([Render: deploys](https://render.com/docs/deploys)). There is no deploy job in `ci.yml` and no Render credential in GitHub for staging. This replaces ADR-0009's "both services set `autoDeployTrigger: "off"`" for staging.
- **Production: a manual workflow with the Render CLI.** `release-production.yml` runs from the Actions tab (`workflow_dispatch`) with a tag or SHA. It checks out the ref, requires a successful `check` run for that exact commit, installs a pinned [Render CLI](https://render.com/docs/cli) release (the zip's SHA-256 is checked), and runs `render deploys create <service-id> --commit <sha> --wait --confirm --output json`. `--wait` blocks until the deploy finishes and exits non-zero if it fails. The CLI reads `RENDER_API_KEY` from the environment. The production service keeps `autoDeployTrigger: "off"`, which Render recommends when you deploy specific commits. The job runs in the `production` GitHub environment, where you can require a reviewer.
- **Rollback: release the previous tag, or Render's Rollback button.** The Render CLI has no rollback command. Running the release workflow with the older tag needs no extra code and leaves a record in Actions. Render's dashboard rollback is faster because it reuses the old build, and is a dashboard step ([Render: rollbacks](https://render.com/docs/rollbacks)).
- **Migrations run before each deploy goes live,** through the start command from ADR-0009 (`pnpm --filter @template/api db:deploy && node apps/api/dist/main.js`), because the free plan skips the pre-deploy command ([Render: deploys](https://render.com/docs/deploys#pre-deploy-command)). A failed migration exits before the API starts, so the new version never goes live and Render keeps the old one.
- **Serialised production deploys.** The release workflow has a `concurrency` group with `cancel-in-progress: false`, so a running deploy is not cancelled.
- **Credentials:** `RENDER_API_KEY` (secret) and `RENDER_SERVICE_ID` (variable) in the `production` GitHub environment only. The app's own secrets are already in Render through Doppler.
- **Releases are tags that you create yourself.** The workflow accepts any tag or SHA. The template does not create tags or GitHub releases from CI.

## Considered options

- **A deploy job in `ci.yml` calling the Render API through a tested script** (the first draft of this ADR): it worked the same for both environments, but it was a hand-written API client with its own tests, assumed response fields Render does not document, and duplicated what `checksPass` and the CLI already do.
- **Deploy hooks (a URL that triggers a deploy):** simple, but the URL is a secret and it deploys the branch head, not a chosen commit.
- **A deploy on every GitHub release or tag:** creating a tag would then deploy to production with no second look.
- **Blue-green or canary deploys:** more than a hobby service needs. Render's zero-downtime deploys plus a health check cover it.

## Consequences

- **A rollback does not undo database migrations.** Render's rollback documentation does not mention databases. Treat the schema as staying at the newer version, and make every migration work with the previous release (add before you remove, in two releases). `prisma migrate deploy` does not warn about applied migrations missing from the older code ([Prisma](https://www.prisma.io/docs/orm/prisma-migrate/workflows/development-and-production)), so releasing an older tag starts. See [docs/releasing.md](../releasing.md).
- Render's rollback only works while the old build artifact still exists; Render keeps a fixed number per plan.
- `ci.yml` cancels an older run on `main` when a newer push arrives. The cancelled run's checks are not green, so Render skips that commit and deploys the newer one.
- Render reads the checks through its GitHub app. If Render cannot see the checks, staging does not deploy, which fails safe.
- **Required reviewers on `production` need a public repository** on the Free, Pro and Team plans, and environments on a private repository need a paid plan ([manage environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)). The template repository is public.
- The production gate looks for a check run named `check`, the name of the CI job. Rename the job and the gate fails closed.
- The CLI version and checksum are pinned in `release-production.yml`. Update both together.
- Swapping the CI system or the host: see [docs/swapping/ci-cd.md](../swapping/ci-cd.md).
