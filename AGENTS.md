# AGENTS.md

TypeScript monorepo: pnpm workspaces, Turborepo, NestJS API with Prisma on Postgres, Next.js web app, Expo mobile app, Tamagui UI package. ESM everywhere.

## Commands

Run from the repository root.

- `pnpm install`: install. Uses a frozen lockfile in CI.
- `pnpm check`: lint, typecheck, test and build. Run it before you finish a change.
- `pnpm dev`: API on `PORT` (default 3000) and web app on 3001. `GET /health` returns `HealthResponse`.
- `pnpm dev:mobile`: Expo dev server. Interactive, so it runs outside Turborepo.
- `pnpm dev:secrets`: `pnpm dev` through `doppler run`. `pnpm secrets:setup` links the repo to the Doppler project in `doppler.yaml`.
- `pnpm turbo run <task> --filter=<package>`: run one task for one package.

## Layout

- `apps/api`: NestJS app (`@template/api`). CORS allows one origin, `CORS_ORIGIN` (default `http://localhost:3001`). `src/notes` holds the domain (service, controller, `NotesRepository` port, in-memory fake). `src/database/prisma` is the only folder that imports Prisma. Reads `DATABASE_URL` from `apps/api/.env`.
- `apps/web`: Next.js App Router app (`@template/web`). Reads `NEXT_PUBLIC_API_URL`.
- `apps/mobile`: Expo app with a plain `App.tsx` (`@template/mobile`). Reads `EXPO_PUBLIC_API_URL`.
- `packages/types`: API contracts, types only (`@template/types`). Built to `dist/`.
- `packages/ui`: shared components (`@template/ui`). Ships TypeScript source, no build. Tamagui lives in `src/adapter`.
- `packages/cli`: `pnpm template init|setup|infra|upgrade|status` (`@template/cli`). No runtime dependencies and no build: Node runs the `.ts` source, so relative imports end in `.ts` and syntax must be erasable. `src/domain` imports nothing; commands use the ports in `src/ports.ts`. Upgrade migrations live in `src/migrations` ([ADR-0011](docs/adr/0011-a-cli-sets-up-the-repository-and-runs-upgrade-migrations.md), [docs/upgrading.md](docs/upgrading.md)). `pnpm template infra` walks through the infra steps in `src/application/infra/steps.ts` ([ADR-0012](docs/adr/0012-an-interactive-walkthrough-sets-up-the-infrastructure.md)): when a step in `infra/README.md` changes, change it there too, and never pass a secret value through the CLI. `.template.json` at the root is its state file.
- `.release`: semantic-release config, version bump and npm package build ([ADR-0013](docs/adr/0013-semantic-release-publishes-one-lockstep-version.md)). Its own lockfile, not a workspace package, and marked `export-ignore` in `.gitattributes`, which `init` and `npm create` honor. GitHub's "Use this template" button does not, so the release workflows run only in `sonalip9/fullstack-monorepo-template` and `pnpm template setup` removes the copies (`packages/cli/src/application/template-only.ts`). A new template-only file goes in both `.gitattributes` and that module.
- `packages/config`: shared ESLint flat configs (`./eslint`, `./eslint/react`) and tsconfig presets (base, nest, react) (`@template/config`).
- `infra`: Terraform. `bootstrap` (local state, creates the R2 state bucket), `modules/environment` (tested with `terraform test`), `envs/{dev,stg,prd}` (one state key each). Not part of `pnpm check`; CI has its own `terraform` job.
- `docs/adr`: decisions. `docs/swapping`: how to replace a library or tool.

## Rules

- Add a shared dependency version to the `catalog:` in `pnpm-workspace.yaml`. Reference it as `catalog:`.
- Pin a version only from what `pnpm install` or `npm view` printed. Do not write versions from memory.
- Do not allow dependency install scripts in `allowBuilds` without a stated reason.
- Relative imports end in `.js` in NodeNext packages (`apps/api`, `packages/types`). Bundled packages (`apps/web`, `apps/mobile`, `packages/ui`) use `tsconfig.react.json` with bundler resolution and no suffix.
- Only `packages/ui/src/adapter` imports `tamagui` or `@tamagui/*`. Apps and components import `@template/ui`. ESLint enforces it. All `@tamagui/*` packages share one exact version.
- The API URL depends on where an app runs: `localhost` for the browser and the iOS Simulator, `10.0.2.2` for the Android emulator, the computer's LAN IP for a phone.
- A library that carries behavior goes behind a seam: a project-owned module, one adapter folder, a `no-restricted-imports` rule and a `docs/swapping/` note. See [ADR-0004](docs/adr/0004-third-party-libraries-sit-behind-a-seam.md). Do not wrap NestJS, Turborepo, pnpm or dev tooling.
- A change that alters files a repository made from the template owns needs a migration in `packages/cli/src/migrations`, with a test, written with `version: 'unreleased'` (see `docs/upgrading.md`).
- In the template repository, versions are set by the release job (semantic-release, [ADR-0013](docs/adr/0013-semantic-release-publishes-one-lockstep-version.md)): never edit a `version` by hand. Every package shares one. Pull request titles are Conventional Commits because they decide the next version. `chore(release): x.y.z` commits come from CI.
- Commits: `type(scope): subject`. One concern per commit. Lowercase subject, no trailing period, 72 characters at most. commitlint enforces it.
- Only `apps/api/src/database/prisma` and `apps/api/prisma.config.ts` import `@prisma/*`, `prisma` or the generated client. Services depend on a repository port. ESLint enforces it. New repository adapters must pass `test/*.contract.ts`.
- Change the schema with `pnpm --filter @template/api db:migrate` and commit the generated SQL in `apps/api/prisma/migrations`. The generated client is not committed.
- The API reads the environment only through Nest's `ConfigService`, and `ConfigModule` checks it at startup with the `EnvironmentVariables` class (`apps/api/src/config/environment.ts`, `class-validator` decorators). Add a variable there, with a test, and to `apps/api/.env.example`. A variable a Turborepo task needs must be in that task's `env` or `passThroughEnv`. Error messages name variables, never values.
- Terraform never handles secret values: Neon connection strings are ephemeral, and Doppler (not Terraform) writes secrets into Render. Do not add `doppler_secret` or any resource that puts a secret in state without a new ADR. Render services live in `render.yaml` (free plan), not in Terraform.
- Terraform: pin providers exactly, commit `.terraform.lock.hcl`, never commit `*.tfstate`, `*.tfplan` or `backend.hcl`. Credentials come from environment variables (Doppler). Run `terraform fmt -recursive infra` before committing. Shared resources go in `infra/modules/`, not in `infra/envs/*`.
- Deploys: Render deploys staging itself once every GitHub check passes (`autoDeployTrigger: checksPass`). Production has auto-deploy off and deploys only from `release-production.yml`, run by hand, through the Render CLI (pinned version and checksum in that file). A rollback is a release of the previous tag. Do not add a hand-written Render API client. Every migration must work with the previous release (see `docs/releasing.md`). The production gate looks for a check run named `check`.
- Do not commit secrets, real resource IDs or personal data.

## Tests

- API: Vitest with `unplugin-swc` (Nest needs decorator metadata). Unit tests: `src/**/*.spec.ts`. E2E: `test/**/*.e2e-spec.ts` (they swap in the in-memory repository). Contract tests: `test/**/*.contract.ts`; the Prisma half needs `DATABASE_URL` and a migrated database.
- UI: Vitest with jsdom and `react-native` aliased to `react-native-web`. Tests: `src/**/*.test.tsx`.
