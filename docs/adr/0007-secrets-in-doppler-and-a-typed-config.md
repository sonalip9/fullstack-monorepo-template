# ADR-0007: Secrets live in Doppler; the API reads one typed config

**Status:** Accepted
**Date:** 2026-12-03

## Context

v0.3.0 put `DATABASE_URL` in a `.env` file. That works for one developer and one environment. Each later version adds a secret (Render, Neon and Cloudflare tokens) and each environment needs its own values. A `.env` file is easy to commit by accident, easy to leave out of sync and hard to hand to a deploy target.

## Decision

- **Doppler** holds secrets. One Doppler project, `template`, with a config per environment. A new Doppler project has three default environments (Development, Staging, Production) ([Doppler: default environments](https://docs.doppler.com/docs/default-environments)). This template uses the configs `dev`, `stg` and `prd`. Each developer works in a personal branch config of `dev`.
- **Local use:** `pnpm secrets:setup` runs `doppler setup --no-interactive`, which reads `doppler.yaml` at the repo root. `pnpm dev:secrets` runs `doppler run -- pnpm dev`, which starts the process with the secrets as environment variables ([Doppler CLI](https://docs.doppler.com/docs/cli)). Nothing is written to disk.
- **Deployed use:** a Doppler service token gives read-only access to one config ([Doppler: service tokens](https://docs.doppler.com/docs/service-tokens)). The template does not use one yet: Doppler writes secrets into Render through its Render integration (see [ADR-0009](0009-neon-and-render-per-environment.md)). A token is the way to give a script or another host read access later.
- **The seam is the process environment.** The API never imports a Doppler library. Doppler sets variables, and Nest's `ConfigModule` (`@nestjs/config`) is the only code that reads them. The rules are `class-validator` decorators on an `EnvironmentVariables` class (`apps/api/src/config/environment.ts`), which Nest's configuration docs show as the way to validate ([Nest: configuration](https://docs.nestjs.com/techniques/configuration)). `ConfigModule` checks everything at startup, and the message names every missing or invalid variable in one error, without printing any value. Code reads values with a typed `ConfigService`, for example `config.get('PORT', { infer: true })`. There is no adapter folder and no lint rule, because there is no library to confine.
- **`.env` stays as a fallback** for people without a Doppler account. `ConfigModule` loads it from the working directory, and real environment variables win over the file.
- **Public values are not secrets.** `NEXT_PUBLIC_API_URL` and `EXPO_PUBLIC_API_URL` end up in client bundles, so they stay in each app's `.env.example`, not in Doppler.
- Turborepo's strict env mode hides undeclared variables from tasks. `DATABASE_URL`, `DIRECT_URL`, `PORT` and `CORS_ORIGIN` are in `dev`'s `passThroughEnv` (set in v0.3.0), so `doppler run -- pnpm dev` reaches the API.

## Considered options

- **A hand-written config loader:** the first version of this release had one. It duplicated what `@nestjs/config` and `class-validator` already do, and the team would have owned its validation rules and tests. Replaced after review.
- **Infisical:** open source, can be self-hosted. Hosting it yourself is upkeep this template avoids. The hosted plan is a reasonable alternative.
- **1Password CLI:** `op run` works like `doppler run`. A good fit if you already pay for 1Password.
- **Plain `.env` plus GitHub secrets:** nothing to sign up for. There is no single place that serves local development, CI and the host, so values drift.
- **A secrets library in the app (AWS Secrets Manager SDK, Vault client):** couples the app to the vendor and needs credentials to get credentials.

## Consequences

- An empty value (`PORT=`) is an error that names the variable. The first version treated it as unset.
- `ConfigModule` checks the environment when `AppModule` is imported, so a test that imports it must set `DATABASE_URL` first. `test/test-app.ts` does that.
- Swapping the secrets manager changes the two scripts in the root `package.json` and `doppler.yaml`. The application code does not change. See [docs/swapping/secrets.md](../swapping/secrets.md).
- The Doppler Developer plan is free for 3 users, with 10 projects, 4 environments per project and 50 service tokens ([Doppler pricing](https://www.doppler.com/pricing), checked 2026-12-03, no date shown on the page). The template uses one project and three environments.
- A new contributor needs a Doppler account and access to the project, or a `.env` file of their own.
- The `doppler.yaml` project name `template` and the config slugs were not run against a real Doppler workspace when this version was built. Check them once in the dashboard.
