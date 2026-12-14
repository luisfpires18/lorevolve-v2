import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { THEME_SCRIPT } from '../ui/theme';
import { ThemeSwitch } from '../ui/theme-switch.client';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'LorEvolve', template: '%s · LorEvolve' },
};

const COLUMN = 'mx-auto w-full max-w-3xl px-4 sm:px-6';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The theme script sets data-theme before hydration, so the attribute differs from the server's.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-dvh bg-background text-foreground antialiased">
        <a
          href="#main"
          className="sr-only focus-visible:not-sr-only focus-visible:absolute focus-visible:top-2 focus-visible:left-2 focus-visible:z-10 focus-visible:rounded-control focus-visible:bg-background focus-visible:px-4 focus-visible:py-2.5"
        >
          Skip to content
        </a>
        <header className="border-b border-border">
          <div
            className={`${COLUMN} flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2`}
          >
            <Link
              href="/"
              className="inline-flex min-h-11 items-center text-lg font-semibold text-foreground no-underline"
            >
              LorEvolve
            </Link>
            <ThemeSwitch />
          </div>
        </header>
        <main id="main" className={`${COLUMN} py-10`}>
          {children}
        </main>
      </body>
    </html>
  );
}
