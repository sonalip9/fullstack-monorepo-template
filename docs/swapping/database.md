# Swapping the ORM or the database host

Current choice: Prisma 7 on Neon Postgres, behind the `NotesRepository` port. See [ADR-0006](../adr/0006-database-neon-and-prisma-behind-a-repository-port.md). Only `apps/api/src/database/prisma` imports Prisma, and a lint rule keeps it that way.

## Swapping the host (Neon to anything Postgres)

Change `DATABASE_URL` (and `DIRECT_URL` if the host has a pooler). No code changes. Supabase, Railway, RDS and a local container all speak Postgres.

## Swapping the ORM

### What to rewrite

- `apps/api/src/database/prisma/`: replace `PrismaNotesRepository` with an adapter for the new library. It must satisfy `test/notes.repository.contract.ts`.
- `apps/api/src/database/database.module.ts`: build the new adapter in the factory.
- `apps/api/prisma/` and `apps/api/prisma.config.ts`: replace with the new tool's schema and migration files, or delete them.
- `apps/api/package.json`: dependencies and the `db:*` scripts. The `db:generate` task in `turbo.json` can go if the new library has no generator.
- The lint rule in `apps/api/eslint.config.js`: point the restricted pattern and the allowed folder at the new library.
- The Postgres step in `.github/workflows/ci.yml` if migrations run differently.

### What stays untouched

- `NotesRepository`, `NotesService`, `NotesController` and their tests.
- `InMemoryNotesRepository` and the e2e tests, which replace the adapter with the fake.
- `packages/types` and every frontend.

## Options

| Option  | Notes                                                                     |
| ------- | ------------------------------------------------------------------------- |
| Drizzle | Schema in TypeScript, SQL-like queries. Migrations through `drizzle-kit`. |
| TypeORM | Decorator entities. Fits Nest examples. Weaker query typing.              |
| Kysely  | Typed query builder. Bring your own migrations.                           |

## Rough size

One entity today, so one repository class of about 30 lines, a module factory and a new schema file. Budget an hour or two for the swap and the rest for migrating existing data if any. Each added entity costs one port, one adapter class and one contract test.

## Check the result

```bash
DATABASE_URL=postgresql://... pnpm --filter @template/api db:deploy
DATABASE_URL=postgresql://... pnpm check
```
