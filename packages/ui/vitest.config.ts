import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // Render React Native primitives through react-native-web in the DOM.
    alias: { 'react-native': 'react-native-web' },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.tsx'],
  },
});
