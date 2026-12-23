# fullstack-monorepo-template

A TypeScript monorepo you can build a fullstack app on: pnpm workspaces, Turborepo, a NestJS API, a Next.js web app, an Expo mobile app, a shared Tamagui UI package, shared config and shared types, git hooks and CI. Click **Use this template** and you start with a working `GET /health`, shown in the browser and on a phone by the same `HealthCard`.

It accompanies the blog series **Full-Stack Monorepo with TypeScript** on Hashnode. Each post adds one layer and gets one git tag, so you can check out the exact state a post describes.

| Tag      | Adds                                                     |
| -------- | -------------------------------------------------------- |
| `v0.1.0` | Monorepo foundation and NestJS API                       |
| `v0.2.0` | Next.js and Expo apps with a shared Tamagui UI           |
| `v0.3.0` | Neon Postgres and Prisma behind a repository port        |
| `v0.4.0` | Secrets in Doppler and a typed API config (this version) |

## Why a monorepo

The API and its clients share types, lint rules and TypeScript settings. In one repository a change to a contract fails the build of every consumer in the same pull request.

## Requirements

- Node.js 24.15.0 or newer (see `.node-version`)
- pnpm 12.14.0 (`packageManager` in `package.json`). Run `corepack enable` and the right version is used.
- A Postgres database for the API. Either a free [Neon](https://neon.com) project or any local Postgres.
- For the mobile app, one of: a phone with [Expo Go](https://expo.dev/go), the iOS Simulator (Xcode, macOS only), an Android emulator (Android Studio), or a browser (Expo's web target).

## Quick start

```bash
node packages/cli/src/main.ts setup   # checks Node and pnpm, creates the .env files, runs pnpm install
# set DATABASE_URL in apps/api/.env
pnpm --filter @template/api db:migrate   # create the tables
pnpm dev
```

`setup` works before the first `pnpm install`, asks for a package scope (Enter keeps `@template`) and never overwrites an existing `.env`. Afterwards it is `pnpm template setup`. Add `--dry-run` to see what it would change, `--yes` to skip questions, `--skip-install` to leave the install to you. To do it by hand: `pnpm install` and `cp apps/api/.env.example apps/api/.env`.

`pnpm dev` starts the API on port 3000 and the web app on port 3001. Open http://localhost:3001 to see the `HealthCard` filled from the API, or call the API directly:

```bash
curl localhost:3000/health
# {"status":"ok","timestamp":"2026-10-19T16:48:03.366Z"}
```

Set `PORT` to use another port for the API.

The API also stores notes. `POST /notes` with `{"title": "..."}` creates one, `GET /notes` lists them, newest first:

```bash
curl -X POST localhost:3000/notes -H 'content-type: application/json' -d '{"title":"hello"}'
curl localhost:3000/notes
```

## Secrets

Secrets live in [Doppler](https://www.doppler.com) (free for 3 users). Local development reads them without a file. One-time setup, with the Neon project from the database step (`NEON_PROJECT_ID` is its ID, from `neonctl projects create`):

```bash
doppler login
doppler projects create template --description "Template app"
doppler secrets set --silent --project template --config dev \
  "DATABASE_URL=$(neonctl connection-string --project-id $NEON_PROJECT_ID --pooled)" \
  "DIRECT_URL=$(neonctl connection-string --project-id $NEON_PROJECT_ID)"
```

Then, every day:

```bash
pnpm secrets:setup   # reads doppler.yaml (project "template", config "dev")
pnpm dev:secrets     # doppler run -- pnpm dev
```

A new Doppler project comes with `dev`, `stg` and `prd` configs. Rename the project in `doppler.yaml` to yours if it is not `template`. Delete `apps/api/.env` once the secrets are in Doppler, so you know the values come from there. Without Doppler, copy `apps/api/.env.example` to `apps/api/.env`: real environment variables win over the file.

The API checks its environment at startup and names every missing or invalid variable in one error. It never prints a value.

## Infrastructure

`pnpm template infra` walks through all of this, one confirmed step at a time: Doppler login, projects and credentials, the state bucket, each environment's database, the Render services and the GitHub release environment. It skips what is already done, so you can stop and run it again. `pnpm template setup` offers it at the end. Pick environments with `--env dev,stg`. It never sees a secret: Doppler, `gh` and `render` ask you for those. The manual steps are below.

Terraform lives in `infra/`: a bootstrap layer that creates a Cloudflare R2 bucket for state, a tested `environment` module that creates a Neon project, and one folder per environment (`dev`, `stg`, `prd`). The CI job checks formatting, validates every folder and runs the module's tests without any credentials. The API's free Render services are described in `render.yaml`. Setup steps are in [infra/README.md](infra/README.md).

## Releasing

Render deploys staging after every push to `main` once all GitHub checks pass. Production is released by hand with a tag or SHA, through the Render CLI in a GitHub Actions workflow, and you roll back by releasing the previous tag. Migrations run before each deploy goes live. The steps, and what a rollback does not undo, are in [docs/releasing.md](docs/releasing.md).

## Database

`DATABASE_URL` is the connection string the API uses. On Neon, copy the pooled string (the host ends in `-pooler`). Neon recommends a direct connection for migrations, so also set `DIRECT_URL` to the direct string. The Prisma CLI reads `DIRECT_URL` first and falls back to `DATABASE_URL`. Use a separate Neon branch for development.

| Script                                    | What it does                                             |
| ----------------------------------------- | -------------------------------------------------------- |
| `pnpm --filter @template/api db:migrate`  | Create and apply a migration from `schema.prisma`        |
| `pnpm --filter @template/api db:deploy`   | Apply committed migrations (CI and deploys)              |
| `pnpm --filter @template/api db:generate` | Regenerate the Prisma client (Turborepo runs it for you) |

Tests need no database, except the Prisma half of the repository contract test, which runs when `DATABASE_URL` is set. Point it at a throwaway database, because it inserts rows.

Start the mobile app in another terminal. Expo's dev server is interactive: scan the QR code with Expo Go, or press `i` (iOS Simulator), `a` (Android emulator) or `w` (web).

```bash
pnpm dev:mobile
```

## Running the apps against the API

Each app reads the API address from an environment variable. Copy its `.env.example` to `.env` to change it.

| App           | Variable              | Default                 |
| ------------- | --------------------- | ----------------------- |
| `apps/web`    | `NEXT_PUBLIC_API_URL` | `http://localhost:3000` |
| `apps/mobile` | `EXPO_PUBLIC_API_URL` | `http://localhost:3000` |

`localhost` means the device the app runs on. That is your computer for the browser and the iOS Simulator, but not for a phone or the Android emulator:

| Where the mobile app runs | `EXPO_PUBLIC_API_URL`                                       |
| ------------------------- | ----------------------------------------------------------- |
| iOS Simulator             | `http://localhost:3000`                                     |
| Android emulator          | `http://10.0.2.2:3000` (the emulator's alias for your host) |
| Phone on the same Wi-Fi   | `http://<your computer's LAN IP>:3000`                      |
| Web target (`w`)          | `http://localhost:3000`                                     |

Restart `pnpm dev:mobile` after changing `.env`.

The browser enforces CORS, so the API allows one origin, set by `CORS_ORIGIN` (default `http://localhost:3001`, the web app). Native apps are not subject to CORS. To try the Expo web target, start the API with `CORS_ORIGIN=http://localhost:8081 pnpm dev`.

Before you push, run everything CI runs:

```bash
pnpm check
```

## Repo layout

```mermaid
flowchart TD
  root["fullstack-monorepo-template"]
  root --> apps
  root --> packages
  root --> infra["infra<br/>Terraform"]
  root --> docs
  root --> ci[".github/workflows/ci.yml"]
  apps --> api["apps/api<br/>NestJS, /health, /notes"]
  apps --> web["apps/web<br/>Next.js, port 3001"]
  apps --> mobile["apps/mobile<br/>Expo"]
  packages --> types["packages/types<br/>@template/types"]
  packages --> ui["packages/ui<br/>@template/ui, Tamagui adapter"]
  packages --> config["packages/config<br/>@template/config"]
  docs --> adr["docs/adr"]
  docs --> swapping["docs/swapping"]
  packages --> cli["packages/cli<br/>setup and upgrade CLI"]
  api -->|imports HealthResponse, Note| types
  api -->|Prisma adapter| db[("Postgres, Neon")]
  web -->|HealthCard| ui
  mobile -->|HealthCard| ui
  web -->|GET /health| api
  mobile -->|GET /health| api
  ui -->|imports HealthResponse| types
  api -->|extends lint and tsconfig| config
  ui -->|extends React lint and tsconfig| config
```

`apps/web` and `apps/mobile` extend the same React presets as `packages/ui`.

## Scripts

Run from the repository root. Turborepo runs each one in every package that defines it, in dependency order, and caches the result.

| Script             | What it does                                                  |
| ------------------ | ------------------------------------------------------------- |
| `pnpm dev`         | Start the API (port 3000) and the web app (port 3001)         |
| `pnpm dev:mobile`  | Start the Expo dev server (interactive)                       |
| `pnpm dev:secrets` | `pnpm dev` with secrets injected by Doppler                   |
| `pnpm build`       | Compile the API and types to `dist/`, the web app to `.next/` |
| `pnpm lint`        | ESLint in every package                                       |
| `pnpm typecheck`   | `tsc --noEmit` in every package                               |
| `pnpm test`        | Vitest (API unit, e2e and contract tests, UI component tests) |
| `pnpm check`       | `lint`, `typecheck`, `test` and `build` in one run            |
| `pnpm format`      | Prettier over the whole repo                                  |
| `pnpm template`    | CLI: `init`, `setup`, `infra`, `upgrade`, `status`            |

Limit a run to one package and what it depends on:

```bash
pnpm turbo run build --filter=@template/api
```

## Guardrails

- **Pre-commit** (husky + lint-staged): ESLint and Prettier on staged files, then `pnpm typecheck`. The typecheck covers the whole repo, so commits take a few seconds longer. For a work-in-progress commit, skip the hooks with `git commit --no-verify`.
- **Commit message** (commitlint): [Conventional Commits](https://www.conventionalcommits.org), lowercase subject, no trailing period, 72 characters at most.
- **Tamagui imports are restricted** (ESLint `no-restricted-imports`): apps import `@template/ui`, and only `packages/ui/src/adapter` imports Tamagui.
- **Prisma imports are restricted** the same way: services depend on a repository port, and only `apps/api/src/database/prisma` imports Prisma.
- **Install scripts are denied** in `pnpm-workspace.yaml` (`allowBuilds`). Allow one only after checking that the package needs it.

## Use it as your own

With npm, no clone needed:

```bash
npm create @sonalip9/fullstack-monorepo my-app
```

Each version of that package contains exactly the template of the same version ([ADR-0013](docs/adr/0013-semantic-release-publishes-one-lockstep-version.md)).

Or from a checkout of this repository:

```bash
node packages/cli/src/main.ts init ../my-app --scope @acme
```

It copies the committed files into `../my-app`, runs `git init`, renames the scope, creates the `.env` files, runs `pnpm install`, makes the first commit and offers the [infrastructure walkthrough](#infrastructure). Add `--dry-run` to see the plan first. To start from a release without cloning it yourself, point it at the template: `--template https://github.com/<owner>/<repo>.git --ref v0.7.0` (the CLI that runs is still the one in your checkout).

Prefer GitHub's **Use this template** button? Clone your new repository and run `node packages/cli/src/main.ts setup --scope @acme` inside it. Then run `pnpm check`, and commit the result, including `.template.json`.

The two ways differ in one thing: the template's own release tooling (`.release/`, the two release workflows, `docs/publishing.md`, `CHANGELOG.md` and the `.gitattributes` lines that mark them).

- **`npm create` and `init`** never copy it: `.gitattributes` marks it `export-ignore`.
- **Use this template** copies it, because GitHub ignores `export-ignore`. The release workflows do not run in your repository (their jobs check the repository name), and `setup` removes the files. It keeps a file of the same name that you wrote, and removes nothing when `origin` is a repository named `fullstack-monorepo-template`, which covers the template itself and forks of it.

To take a later template release, see [docs/upgrading.md](docs/upgrading.md): `pnpm template upgrade` applies the migrations between your version and the release.

## Docs

- [Upgrading to a newer template release](docs/upgrading.md)
- [Architecture decisions](docs/adr)
- [How to swap a library or tool](docs/swapping): [monorepo tooling](docs/swapping/monorepo-tooling.md), [API framework](docs/swapping/api-framework.md), [UI toolkit](docs/swapping/ui-toolkit.md), [database](docs/swapping/database.md), [secrets](docs/swapping/secrets.md), [infrastructure as code](docs/swapping/infrastructure-as-code.md), [hosting](docs/swapping/hosting.md), [CI/CD](docs/swapping/ci-cd.md)

## License

[MIT](LICENSE)
