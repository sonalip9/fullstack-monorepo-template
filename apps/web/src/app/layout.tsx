import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Providers } from './providers';
import './globals.css';

export const metadata: Metadata = {
  title: 'Template',
  description: 'Fullstack monorepo template: Next.js web app',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // Tamagui puts the theme class on <html> in the browser.
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
