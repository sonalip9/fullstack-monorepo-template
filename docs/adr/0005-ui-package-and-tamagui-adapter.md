# ADR-0005: UI package ships source; Tamagui sits behind an adapter

**Status:** Accepted
**Date:** 2026-12-03

## Context

v0.2.0 adds an Expo app and a Next.js app. Both show the same `HealthCard`, so the component lives in one shared package. It needs a styling library that renders on iOS, Android and the web, and it is the first library the template wraps behind a seam ([ADR-0004](0004-third-party-libraries-sit-behind-a-seam.md)).

## Decision

- **Tamagui 3** (`@tamagui/core` only, not the full `tamagui` kit). It styles React Native primitives and outputs CSS on the web. All `@tamagui/*` packages share one exact version in the catalog.
- **`@template/ui` ships TypeScript source.** `exports` points at `src/index.ts` and there is no `build` script. Metro and Next.js compile workspace packages (`transpilePackages` in Next.js), so a build step adds nothing. This is an exception to [ADR-0002](0002-shared-packages.md), where `@template/types` ships `dist/`.
- **`src/adapter/` is the only folder that imports Tamagui.** It holds the config (tokens, a light and a dark theme, the system font), `UIProvider` and the base primitives under project names. `src/index.ts` exports `UIProvider`, `HealthCard` and `Screen`, whose props are project-owned types.
- The React lint preset blocks `tamagui` and `@tamagui/*` imports. `packages/ui` lifts the block for `src/adapter/**` only.
- `UIProvider` follows the system color scheme. The Tamagui compiler stays off; the runtime is enough at this size.
- The package entry carries `'use client'`, so Next.js server components can import it.

## Considered options

- **Ship `dist/`:** consistent with `@template/types`, but adds a build and a watch step for no gain, because both bundlers compile TypeScript anyway.
- **Point each app at source with its own bundler config:** no package, but the component and theme would be copied or reached through relative paths.
- **NativeWind:** Tailwind classes on React Native. Familiar to web developers. Needs a Babel and Metro setup in each app and a Tailwind config.
- **Gluestack UI:** copy-in components built on NativeWind. More components out of the box, more files to own.
- **React Native Paper:** Material Design components. Fast to start, but the look is Material and web support is secondary.
- **Tamagui 2.x:** better known, with more answers online. Version 3 was chosen as the latest stable release; its Next.js setup needs no plugin with Turbopack.

## Consequences

- Tamagui 3 is new (3.0.0 shipped in October 2026). Most examples online are for v2 and break on v3: theme keys, the default config and the `true` token key all changed.
- Apps import `@template/ui`, never Tamagui. Swapping the toolkit rewrites `packages/ui` only. See [docs/swapping/ui-toolkit.md](../swapping/ui-toolkit.md).
- Turborepo's `^build` has nothing to run for `@template/ui`. Its lint, typecheck and test tasks still run.
- `react` and `react-dom` must resolve to one copy. Two copies of React would give Tamagui two contexts, and themes would not resolve.
- On the web, the server renders the light theme. A visitor whose system is dark sees the card switch to dark once the page hydrates.
