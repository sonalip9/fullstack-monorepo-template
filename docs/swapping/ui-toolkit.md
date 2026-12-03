# Swapping the UI toolkit

Current choice: Tamagui 3 (`@tamagui/core`) behind an adapter. See [ADR-0005](../adr/0005-ui-package-and-tamagui-adapter.md). Only `packages/ui/src/adapter` imports Tamagui, and a lint rule keeps it that way.

## What to rewrite

- `packages/ui/src/adapter/`: the config (tokens, themes, font), `UIProvider` and the primitives (`Box`, `Text`, `createStyled`). `color-scheme.ts` uses React Native only and can stay.
- The styled definitions in each component: `Card`, `Title`, `Line` and `Status` in `HealthCard.tsx`, `Frame` in `Screen.tsx`. The JSX and the props stay.
- `packages/ui/package.json`: swap `@tamagui/core` for the new library, and update the catalog.
- The lint rule in `packages/config/eslint/react.js`: point the restricted import pattern at the new library.
- Per-app setup the new library needs, for example a Babel preset and Metro config in `apps/mobile` or a CSS import in `apps/web`.

## What stays untouched

- Pages and screens in `apps/web` and `apps/mobile`. They import `UIProvider`, `Screen` and `HealthCard` from `@template/ui`, whose props are project-owned types.
- `packages/types` and `apps/api`.
- The `HealthCard` test. It finds text and roles, not class names, so it should pass unchanged against the new adapter.

## Options

| Option             | Notes                                                                                                                 |
| ------------------ | --------------------------------------------------------------------------------------------------------------------- |
| NativeWind         | Tailwind classes on React Native primitives. Needs a Babel preset, a Metro wrapper and a Tailwind config in each app. |
| Gluestack UI       | Copy-in components on top of NativeWind. More components ready, and more files to own.                                |
| React Native Paper | Material Design components with theming. Quick to start; the look is Material and the web is a secondary target.      |
| shadcn/ui          | Web only (Radix and Tailwind). Fits `apps/web` alone, not a package shared with Expo.                                 |

## Rough size

Walking through `HealthCard` with NativeWind: the adapter becomes a Tailwind theme with the same color names and a provider that sets `dark` from the system (about 40 lines). The four styled definitions become `className` strings on `View` and `Text`; the `tone` variant becomes a small lookup object. Then each app needs its NativeWind setup: `babel.config.js`, `metro.config.js` and `global.css` in Expo, and Tailwind with the `react-native-web` alias in Next.js.

Budget half a day for the template, most of it on that per-app setup and on getting dark mode and the server-rendered first paint right in Next.js. Each added component costs minutes, because its JSX does not change.

The Tamagui compiler is off. Turning it on (`@tamagui/cli`, `tamagui build`) is a later optimization and makes a swap a little larger, because the build scripts change too.

## Check the result

```bash
pnpm check && pnpm dev   # then open http://localhost:3001
pnpm dev:mobile          # then open the app in a simulator or on a phone
```
