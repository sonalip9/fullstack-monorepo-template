# ADR-0009: A Neon project and a Render service per environment

**Status:** Accepted
**Date:** 2026-12-03

## Context

[ADR-0008](0008-terraform-with-state-in-cloudflare-r2.md) added Terraform with an `environment` module that only names things. This version gives the module real resources: the database from [ADR-0006](0006-database-neon-and-prisma-behind-a-repository-port.md) and a place to run the API. The series plan said "provision Neon, Render and Doppler per environment". Three findings, made while building this version, changed that plan. Each is listed under Decision.

## Decision

- **The official Neon provider, `neondatabase/neon`, pinned to `0.19.0-beta.4`.** It is in beta, and Neon's blog said v1 was 1 to 2 weeks away on 2026-11-19 ([announcement](https://neon.com/blog/official-neon-terraform-provider), [reference](https://neon.com/docs/reference/terraform)). It replaces the community provider `kislerdm/neon`, whose repository was archived on 2026-09-11 ([migration guide](https://neon.com/docs/reference/terraform-migrate)). **Check the registry for a newer or stable version before applying.**
- **One Neon project per environment**, with a default branch called `main`. This refines ADR-0006, which spoke of one branch per environment. Separate projects give each environment its own state, quota and API surface, and the Free plan allows 100 projects ([Neon: plans](https://neon.com/docs/introduction/plans)). Developers can still create branches off `template-dev`.
- **Connection strings never pass through Terraform.** The provider returns them only through an ephemeral `neon_connection_uri` resource, and says it does not store passwords or connection strings in state. Terraform cannot pass an ephemeral value on to a normal resource argument, so the module exposes only the pooled host name as an output, and you copy the two URLs from the Neon console into Doppler by hand, once per environment.
- **Render: `render_web_service`, free plan by default.** The provider's documentation lists `starter` and larger plans, but a free service can be created with `plan = "free"` (the way the author's other project runs). Two limits come with it. First, provider 1.9.1 sends a `maintenance_mode` field on every create and update, and Render rejects that field for free services, so an _update_ to a free service fails until [upstream PR #105](https://github.com/render-oss/terraform-provider-render/pull/105) is released (v1.9.1 is the latest release). `infra/scripts/build-render-provider.sh` builds the provider from that PR's pinned commit and points Terraform at it with `dev_overrides`, on your machine only ([Render: free](https://render.com/docs/free)). Second, Render skips the pre-deploy command on the free plan, so migrations run in the start command instead (`pnpm --filter @template/api db:deploy && node apps/api/dist/main.js`). Free services also spin down after 15 minutes without traffic and take about a minute to start. `dev` still gets no service (`deploy_api = false`; the API runs locally against the dev Neon project).
- **A cost guardrail in the module:** `render_plan` defaults to `free` and is validated against `free`, `starter` and `standard`. A bigger plan needs a one-line change that shows up in review. A test checks the default and that a plan above `standard` is rejected.
- **Production deploys on request.** `auto_deploy` is on for `stg` and off for `prd`. The CI/CD part adds the manual release.
- **Doppler is not managed by Terraform in this version.** The Doppler provider's docs say secret values end up in the Terraform state, and writing secrets needs a personal token ([Doppler: Terraform](https://docs.doppler.com/docs/terraform)). Putting secrets in state would undo the point of ADR-0007. The environments (Development, Staging, Production) already exist in a new Doppler project. Doppler writes the secrets into the Render service through its Render integration, configured once in the Doppler dashboard, so Terraform sets only non-secret variables and ignores the service's `env_vars` afterwards. **This changes the series plan**, which had Terraform provisioning Doppler too. A later version can add `doppler_service_token` or `doppler_secret` if you accept secrets in state.
- **The build runs in Render, not in CI.** The build command is `corepack enable && pnpm install --frozen-lockfile && pnpm turbo run build --filter=@template/api`. The start command is `node apps/api/dist/main.js`. Migrations run in the start command, ahead of the API (see the Render decision above). `NODE_VERSION` is set to `24.15.0` explicitly.
- Tests for the module use `mock_provider` blocks, so they run without credentials. They need the providers to be downloaded by `terraform init`.

## Considered options

- **Neon branches inside one project:** cheaper on paper (the Free plan allows 10 branches per project). Environments would share a project's quota and API key scope, and the module would need a shared layer for the project.
- **A `render.yaml` blueprint or dashboard-created services:** would keep Render free without the provider's update bug, but they break "everything as code" or add a second source of truth next to Terraform.
- **Paid `starter` plans with `pre_deploy_command`:** migrations run before the new version starts and the start command stays short. Raise `render_plan` and move the command back if you pay for the instance.
- **Fly.io, Railway or Cloud Run:** see the options table in [`SERIES.md`](https://github.com/sonalip9/tech-blog-posts/blob/main/SERIES.md). Render has a Terraform provider with a pre-deploy command and a simple Node runtime, which is why it is the default.
- **Terraform writing secrets to Doppler and Render:** removes the two manual steps. Costs: secrets in state, and for Neon it is not possible at all because of ephemeral values.
- **Doppler CLI in the Render start command:** no sync step, but Render's Node runtime has no Doppler CLI and installing it at build time did not look reliable.

## Consequences

- Two manual steps remain per environment: copy the Neon URLs into Doppler, and add the Render integration in Doppler. Both are listed in `infra/README.md`.
- **Cost:** none by default. The free plan has cold starts, and the update bug above means a change to a free service needs the patched provider (`infra/scripts/build-render-provider.sh`, see the README), on every machine that applies. Every start, including a restart, re-runs `db:deploy`. It is idempotent and takes a Postgres advisory lock, so that is safe, but a restart waits for it.
- The Neon provider is beta, and its resource shapes may change before 1.0.
- **Not verified:** none of this was run. The Terraform CLI could not be used in this build, no Neon, Render or Cloudflare account was used, and the attribute names come from the providers' documentation. In particular unconfirmed: the `neon_project` attribute `primary_compute.host_pooler`, whether `neon_project` needs `org_id` on your account, whether the Free plan allows creating projects through the API, how Render handles variables Doppler adds, and that `ignore_changes = [env_vars]` is enough to prevent drift. CI plans the module against mocks, which is a check of the module, not of the providers.
- Swapping the host: see [docs/swapping/hosting.md](../swapping/hosting.md).
