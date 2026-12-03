import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';

export type ColorScheme = 'light' | 'dark';

function subscribe(onChange: () => void) {
  const subscription = Appearance.addChangeListener(onChange);
  return () => subscription.remove();
}

function getSnapshot(): ColorScheme {
  return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
}

// The server cannot know the visitor's system theme, so server rendering and
// hydration use light. React then re-renders with the real value.
function getServerSnapshot(): ColorScheme {
  return 'light';
}

/** The system color scheme on iOS, Android and the web (prefers-color-scheme). */
export function useSystemColorScheme(): ColorScheme {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
