import { TamaguiProvider } from '@tamagui/core';
import type { ReactNode } from 'react';
import { type ColorScheme, useSystemColorScheme } from './color-scheme';
import { config } from './config';

export interface UIProviderProps {
  children: ReactNode;
  /** Forces a theme. Without it, the provider follows the system theme. */
  colorScheme?: ColorScheme;
}

/** Wraps the app once at its root. Every `@template/ui` component needs it. */
export function UIProvider({ children, colorScheme }: UIProviderProps) {
  const systemScheme = useSystemColorScheme();
  return (
    <TamaguiProvider config={config} defaultTheme={colorScheme ?? systemScheme}>
      {children}
    </TamaguiProvider>
  );
}
