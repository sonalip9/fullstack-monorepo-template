# ADR-0006: Neon Postgres and Prisma behind a repository port

**Status:** Accepted
**Date:** 2026-12-03

## Context

v0.3.0 gives the API something to store. The template needs a database host that costs nothing for a hobby project and needs no upkeep, an ORM with migrations, and a place to put both so that the rest of the API does not depend on them. This is the second library behind a seam ([ADR-0004](0004-third-party-libraries-sit-behind-a-seam.md)).

## Decision

- **Neon** hosts Postgres. The Free plan lists 100 projects, 10 branches per project, 100 CU-hours per project per month and 1 GB of storage per project, and compute scales to zero after 5 minutes of inactivity ([Neon: Free plan limits](https://neon.com/faqs/free-plan-limits-and-quotas), checked 2026-12-03). Plain Postgres means the host can change without touching code.
- **Prisma 7** is the ORM and migration tool, with the `prisma-client` generator and the `pg` driver adapter (`@prisma/adapter-pg`). Prisma 7 needs an explicit adapter and keeps the connection URL for the CLI in `prisma.config.ts`.
- **The port is `NotesRepository`**, an abstract class in `apps/api/src/notes`. `NotesService` depends on it and holds the domain rules (trimmed, non-empty title, at most 120 characters). Types come from `@template/types`.
- **Adapters:** `InMemoryNotesRepository` (the fake, used by unit and e2e tests) and `PrismaNotesRepository` in `apps/api/src/database/prisma`. That folder is the only code that imports `@prisma/*` or the generated client. An ESLint `no-restricted-imports` rule enforces it. `prisma.config.ts` is the one other file allowed.
- **A shared contract test** (`test/notes.repository.contract.ts`) runs the same expectations against both adapters. The Prisma half runs when `DATABASE_URL` is set. CI sets it against a Postgres service container.
- **Two connection strings.** `DATABASE_URL` is what the app uses. On Neon that is the pooled string (host ends in `-pooler`). Neon says to use a direct connection for schema migrations ([Neon: connection pooling](https://neon.com/docs/connect/connection-pooling)), so `prisma.config.ts` reads `DIRECT_URL` first and falls back to `DATABASE_URL`.
- **One database per environment, one Neon branch per environment.** Local work uses a `dev` branch (or any local Postgres). A branch is a copy-on-write clone of its parent ([Neon: branching](https://neon.com/docs/introduction/branching)), so schema changes are tried on the dev branch before they reach production.
- The generated client is not committed. A Turborepo `db:generate` task runs before `build`, `lint`, `typecheck`, `test` and `dev`.
- Migrations are SQL files in `apps/api/prisma/migrations`, committed. `db:migrate` creates them locally and `db:deploy` applies them.
- Prisma's install scripts stay denied in `allowBuilds`. The CLI downloads the schema engine on first use, which `prisma migrate dev` did in testing.

## Version pin

Prisma is pinned to **7.10.1** (`prisma`, `@prisma/client`, `@prisma/adapter-pg`). On 2026-12-03 the npm `latest` tag of the `prisma` CLI pointed at a release candidate (8.0.0-rc.39), while `@prisma/client` and the adapters were still on 7.10.1. A template should not pin a release candidate, and the three packages must match, so all three stay on 7.10.1 until 8.0 is stable.

## Considered options

- **Drizzle:** TypeScript-native schema and SQL-like queries, light runtime. A good fit if you prefer to write schema in code. Prisma's migration workflow and generated types won for a template that readers fork.
- **TypeORM:** decorator-based, matches Nest examples. Heavier and with weaker type inference on queries.
- **Kysely:** a typed query builder, not an ORM. Needs a separate migration tool.
- **Supabase:** Postgres plus auth, storage and an API. More than this template needs, and more to keep up.
- **Railway or AWS RDS:** Railway has no permanent free tier. RDS costs money while idle and needs networking setup.
- **Local Docker Postgres only:** free and fast, but gives no hosted environment to deploy against later in the series.
- **Calling Prisma from the service directly:** less code, but every service then depends on Prisma types and the generated client.

## Consequences

- Swapping the ORM rewrites `apps/api/src/database/prisma`, `database.module.ts` and the Prisma config. See [docs/swapping/database.md](../swapping/database.md).
- Swapping the host changes only connection strings.
- The Free plan scales compute to zero after 5 minutes, so the first request after a pause is slower.
- Turborepo's strict env mode hides undeclared variables from tasks. `DATABASE_URL` is declared in the `test` task's `env` (so it is also part of the cache key) and in `dev`'s `passThroughEnv`. Without it the Prisma half of the contract test was skipped silently under `pnpm test`. On CI (`CI` set) a missing `DATABASE_URL` now fails the run instead of skipping.
- CI needs a Postgres service container and runs `db:deploy` before the tests.
- Neon-specific steps (creating the project and the dev branch, the pooled string) were not run against a real Neon project when this version was built. The code was verified against a local Postgres 16.
