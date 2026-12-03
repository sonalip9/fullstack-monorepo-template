import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // @template/ui ships TypeScript source, so Next.js compiles it.
  transpilePackages: ['@template/ui'],
  turbopack: {
    // Tamagui and @template/ui import react-native; on the web that is react-native-web.
    resolveAlias: { 'react-native': 'react-native-web' },
  },
};

export default nextConfig;
