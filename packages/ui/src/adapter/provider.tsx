import { TamaguiProvider } from '@tamagui/core';
import type { ReactNode } from 'react';
import { config } from './config';

export type ColorScheme = 'light' | 'dark';

export interface UIProviderProps {
  children: ReactNode;
  /** Theme to start with. On the web, CSS follows the system theme even before hydration. */
  colorScheme?: ColorScheme;
}

/** Wraps the app once at its root. Every `@template/ui` component needs it. */
export function UIProvider({ children, colorScheme = 'light' }: UIProviderProps) {
  return (
    <TamaguiProvider config={config} defaultTheme={colorScheme}>
      {children}
    </TamaguiProvider>
  );
}
