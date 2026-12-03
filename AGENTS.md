# AGENTS.md

TypeScript monorepo: pnpm workspaces, Turborepo, NestJS API, Next.js web app, Expo mobile app, Tamagui UI package. ESM everywhere.

## Commands

Run from the repository root.

- `pnpm install`: install. Uses a frozen lockfile in CI.
- `pnpm check`: lint, typecheck, test and build. Run it before you finish a change.
- `pnpm dev`: API on `PORT` (default 3000) and web app on 3001. `GET /health` returns `HealthResponse`.
- `pnpm dev:mobile`: Expo dev server. Interactive, so it runs outside Turborepo.
- `pnpm turbo run <task> --filter=<package>`: run one task for one package.

## Layout

- `apps/api`: NestJS app (`@template/api`). CORS allows one origin, `CORS_ORIGIN` (default `http://localhost:3001`).
- `apps/web`: Next.js App Router app (`@template/web`). Reads `NEXT_PUBLIC_API_URL`.
- `apps/mobile`: Expo app with a plain `App.tsx` (`@template/mobile`). Reads `EXPO_PUBLIC_API_URL`.
- `packages/types`: API contracts, types only (`@template/types`). Built to `dist/`.
- `packages/ui`: shared components (`@template/ui`). Ships TypeScript source, no build. Tamagui lives in `src/adapter`.
- `packages/config`: shared ESLint flat configs (`./eslint`, `./eslint/react`) and tsconfig presets (base, nest, react) (`@template/config`).
- `docs/adr`: decisions. `docs/swapping`: how to replace a library or tool.

## Rules

- Add a shared dependency version to the `catalog:` in `pnpm-workspace.yaml`. Reference it as `catalog:`.
- Pin a version only from what `pnpm install` or `npm view` printed. Do not write versions from memory.
- Do not allow dependency install scripts in `allowBuilds` without a stated reason.
- Relative imports end in `.js` in NodeNext packages (`apps/api`, `packages/types`). Bundled packages (`apps/web`, `apps/mobile`, `packages/ui`) use `tsconfig.react.json` with bundler resolution and no suffix.
- Only `packages/ui/src/adapter` imports `tamagui` or `@tamagui/*`. Apps and components import `@template/ui`. ESLint enforces it. All `@tamagui/*` packages share one exact version.
- The API URL depends on where an app runs: `localhost` for the browser and the iOS Simulator, `10.0.2.2` for the Android emulator, the computer's LAN IP for a phone.
- A library that carries behavior goes behind a seam: a project-owned module, one adapter folder, a `no-restricted-imports` rule and a `docs/swapping/` note. See [ADR-0004](docs/adr/0004-third-party-libraries-sit-behind-a-seam.md). Do not wrap NestJS, Turborepo, pnpm or dev tooling.
- Commits: `type(scope): subject`. One concern per commit. Lowercase subject, no trailing period, 72 characters at most. commitlint enforces it.
- Do not commit secrets, real resource IDs or personal data.

## Tests

- API: Vitest with `unplugin-swc` (Nest needs decorator metadata). Unit tests: `src/**/*.spec.ts`. E2E: `test/**/*.e2e-spec.ts`.
- UI: Vitest with jsdom and `react-native` aliased to `react-native-web`. Tests: `src/**/*.test.tsx`.
