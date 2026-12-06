# ADR-0009: A Neon project and a Render service per environment

**Status:** Accepted
**Date:** 2026-12-03

## Context

[ADR-0008](0008-terraform-with-state-in-cloudflare-r2.md) added Terraform with an `environment` module that only names things. This version gives the module a real resource, the database from [ADR-0006](0006-database-neon-and-prisma-behind-a-repository-port.md), and adds a Render Blueprint as the place to run the API. The series plan said "provision Neon, Render and Doppler per environment". Findings made while building this version changed that plan: Doppler is not provisioned, and Render is described by a Blueprint instead of Terraform. Each is listed under Decision.

## Decision

- **The official Neon provider, `neondatabase/neon`, pinned to `0.19.0-beta.4`.** It is in beta, and Neon's blog said v1 was 1 to 2 weeks away on 2026-11-19 ([announcement](https://neon.com/blog/official-neon-terraform-provider), [reference](https://neon.com/docs/reference/terraform)). It replaces the community provider `kislerdm/neon`, whose repository was archived on 2026-09-11 ([migration guide](https://neon.com/docs/reference/terraform-migrate)). **Check the registry for a newer or stable version before applying.**
- **One Neon project per environment**, with a default branch called `main`. This refines ADR-0006, which spoke of one branch per environment. Separate projects give each environment its own state, quota and API surface, and the Free plan allows 100 projects ([Neon: plans](https://neon.com/docs/introduction/plans)). Developers can still create branches off `template-dev`.
- **Connection strings never pass through Terraform.** The provider returns them only through an ephemeral `neon_connection_uri` resource, and says it does not store passwords or connection strings in state. Terraform cannot pass an ephemeral value on to a normal resource argument, so the module exposes only the pooled host name as an output, and you copy the two URLs from the Neon console into Doppler by hand, once per environment.
- **Render: a Blueprint (`render.yaml`), not Terraform, on the free plan.** The Render Terraform provider (1.9.1) sends a `maintenance_mode` field on every create and update of a web service, and Render rejects that field for free services, so changing a free service fails until [upstream PR #105](https://github.com/render-oss/terraform-provider-render/pull/105) is released (v1.9.1 is the latest release). Working around that with a locally built provider was rejected: it would be a manual step on every machine. A [Blueprint](https://render.com/docs/infrastructure-as-code) keeps the services as code in the repository, supports `plan: free`, and Render applies it on its side. Two limits come with the free plan. Render skips the pre-deploy command, so migrations run in the start command (`pnpm --filter @template/api db:deploy && node apps/api/dist/main.js`). And a free service spins down after 15 minutes without traffic and takes about a minute to start ([Render: free](https://render.com/docs/free)). `dev` gets no service: the API runs locally against the dev Neon project.
- **Deploys come from CI, not from Render.** Both services set `autoDeployTrigger: "off"`. The CI/CD part deploys staging after each push to `main` and production on request, through the Render API.
- **Doppler is not managed by Terraform in this version.** The Doppler provider's docs say secret values end up in the Terraform state, and writing secrets needs a personal token ([Doppler: Terraform](https://docs.doppler.com/docs/terraform)). Putting secrets in state would undo the point of ADR-0007. The environments (Development, Staging, Production) already exist in a new Doppler project. Doppler writes the secrets into each Render service through its Render integration, configured once in the Doppler dashboard. Terraform and the Blueprint set only non-secret variables, and Render keeps variables a Blueprint does not list. **This changes the series plan**, which had Terraform provisioning Doppler too. A later version can add `doppler_service_token` or `doppler_secret` if you accept secrets in state.
- **The build runs in Render, not in CI.** The build command is `corepack enable && pnpm install --frozen-lockfile && pnpm turbo run build --filter=@template/api`. The start command is `node apps/api/dist/main.js`. Migrations run in the start command, ahead of the API (see the Render decision above). `NODE_VERSION` is set to `24.15.0` explicitly.
- Tests for the module use `mock_provider` blocks, so they run without credentials. They need the providers to be downloaded by `terraform init`.

## Considered options

- **Neon branches inside one project:** cheaper on paper (the Free plan allows 10 branches per project). Environments would share a project's quota and API key scope, and the module would need a shared layer for the project.
- **The `render_web_service` Terraform resource:** one tool for everything, but it needs the patched provider for free services (see the Render decision). Revisit when a provider release includes the fix.
- **Paid `starter` plans with `preDeployCommand`:** migrations run before the new version starts and the start command stays short. Set `plan: starter` in `render.yaml` and move the command if you pay for the instance.
- **Fly.io, Railway or Cloud Run:** see the options table in [`SERIES.md`](https://github.com/sonalip9/tech-blog-posts/blob/main/SERIES.md). Render has a free Node runtime, a Blueprint format and an API for deploys, which is why it is the default.
- **Terraform writing secrets to Doppler and Render:** removes the two manual steps. Costs: secrets in state, and for Neon it is not possible at all because of ephemeral values.
- **Doppler CLI in the Render start command:** no sync step, but Render's Node runtime has no Doppler CLI and installing it at build time did not look reliable.

## Consequences

- Three steps remain per environment and are listed in `infra/README.md`: put the Neon URLs into Doppler (one `neonctl` command per URL, fed from `terraform output neon_project_id`), create the Render services from the Blueprint (once), and add the Doppler integration for Render (once, in the dashboard).
- **Cost:** none. The free plan has cold starts. Every start, including a restart, re-runs `db:deploy`. It is idempotent and takes a Postgres advisory lock, so that is safe, but a restart waits for it.
- The Neon provider is beta, and its resource shapes may change before 1.0.
- **Not verified:** none of this was run against Render. Terraform's format, validate and test checks pass in CI, and `infra/` was applied for the state bucket, but the Blueprint, the Doppler integration for Render and the `neonctl` commands were not run. Also unconfirmed: the `neon_project` attribute `primary_compute.host_pooler` and whether the Neon Free plan allows creating projects through the API. CI plans the module against mocks, which is a check of the module, not of the providers.
- Swapping the host: see [docs/swapping/hosting.md](../swapping/hosting.md).
