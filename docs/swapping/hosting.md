# Swapping the API host or the database host

Current choice: Render for the API (stg and prd), Neon for Postgres, Render described by `render.yaml` and Neon created by the `infra/modules/environment` module. See [ADR-0009](../adr/0009-neon-and-render-per-environment.md). The API is a plain Node process that reads its settings from environment variables, so the host is a deployment detail.

## What to rewrite

- `render.yaml`: replace it with the new host's own config (or Terraform resources). For a new database, replace `neon_project` in `infra/modules/environment/main.tf`. Keep the outputs' names so the environment folders barely change.
- `infra/modules/environment/versions.tf`, the three `infra/envs/*/main.tf` provider blocks and the credentials table in `infra/README.md`.
- The module's tests: the assertions that name Render or Neon attributes.
- The release workflow in `.github/workflows`, which calls the host's deploy API.

## What stays untouched

- `apps/*` and `packages/*`. The start command is `pnpm --filter @template/api db:deploy && node apps/api/dist/main.js`, so migrations run before the API starts (a host with a pre-deploy step can run `db:deploy` there instead). Any host that can run a build command, a migration command and a start command works.
- The Doppler layout and the `ConfigModule` setup.

## Options

| Option           | Notes                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------ |
| Fly.io           | Provider exists. Container-based, so add a Dockerfile. Pricing and free allowances change, check them. |
| Railway          | Simple deploys from GitHub. No permanent free tier when this was written.                              |
| Google Cloud Run | Scales to zero. Needs a container image and a Google Cloud project.                                    |
| Supabase         | Replaces Neon: Postgres plus extras. The `DATABASE_URL` and `DIRECT_URL` pair works the same way.      |

## Rough size

A different API host: half a day for the module and the release workflow. A different Postgres host: an hour, plus moving the data.
