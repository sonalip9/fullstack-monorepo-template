// Tamagui components use React context, so they are client components. This
// directive lets Next.js server components import @template/ui. Metro ignores it.
'use client';

export { UIProvider, type ColorScheme, type UIProviderProps } from './adapter';
export { HealthCard, type HealthCardProps } from './components/HealthCard';
export { Screen, type ScreenProps } from './components/Screen';
