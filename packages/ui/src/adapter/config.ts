import { createFont, createTamagui, createTokens, isWeb } from '@tamagui/core';

// A small neutral token set. Components use these through `$` values ($4, $color).
const tokens = createTokens({
  space: { 0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32 },
  size: { 0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32 },
  radius: { 0: 0, 1: 4, 2: 8, 3: 12 },
  zIndex: { 0: 0, 1: 100 },
  color: {
    white: '#ffffff',
    gray50: '#f7f7f8',
    gray200: '#e4e4e7',
    gray500: '#71717a',
    gray800: '#27272a',
    gray900: '#18181b',
    black: '#09090b',
    green500: '#16a34a',
    green400: '#4ade80',
    red600: '#dc2626',
    red400: '#f87171',
  },
});

// Light and dark themes share the same keys, so a component reads `$color`
// and gets the right value for the active scheme.
const themes = {
  light: {
    background: tokens.color.gray50,
    surface: tokens.color.white,
    border: tokens.color.gray200,
    color: tokens.color.gray900,
    muted: tokens.color.gray500,
    success: tokens.color.green500,
    danger: tokens.color.red600,
  },
  dark: {
    background: tokens.color.black,
    surface: tokens.color.gray900,
    border: tokens.color.gray800,
    color: tokens.color.gray50,
    muted: tokens.color.gray500,
    success: tokens.color.green400,
    danger: tokens.color.red400,
  },
};

// The platform's own UI font: the system stack on the web, San Francisco or
// Roboto on native.
const body = createFont({
  family: isWeb ? 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' : 'System',
  size: { 3: 15, 5: 20 },
  weight: { 4: '400', 6: '600', 7: '700' },
});

export const config = createTamagui({
  tokens,
  themes,
  fonts: { body },
  settings: {
    defaultFont: 'body',
    // On the web, emit @media (prefers-color-scheme) rules so the server-rendered
    // HTML already follows the system theme. No flash, no client script.
    shouldAddPrefersColorThemes: true,
  },
});

export type UIConfig = typeof config;

// Types `$` values against this config. Module augmentation needs an interface.
declare module '@tamagui/core' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface TamaguiCustomConfig extends UIConfig {}
}
