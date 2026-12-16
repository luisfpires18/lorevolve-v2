import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { accentRule, effectiveAccent } from '../ui/accent';
import { Menu } from '../ui/menu.client';
import { THEME_SCRIPT } from '../ui/theme';
import { ThemeSwitch } from '../ui/theme-switch.client';
import { saveThemeAction } from './actions';
import { currentActor } from './actor';
import './globals.css';
import { SkipLink } from './skip-link.client';
import { SignOutButton } from './sign-out-button.client';

export const metadata: Metadata = {
  manifest: '/manifest.webmanifest',
  icons: { icon: '/favicon-32.png', apple: '/apple-touch-icon.png' },
  title: { default: 'LorEvolve', template: '%s · LorEvolve' },
};

const COLUMN = 'page-column mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-10';

// The header reads the session, so every page is rendered per request and none is cached for
// someone else.
export default async function RootLayout({ children }: { children: ReactNode }) {
  const actor = await currentActor();
  return (
    // The theme script sets data-theme before hydration, so the attribute differs from the server's.
    <html lang="en" data-account-theme={actor?.theme} suppressHydrationWarning>
      <head>
        <style id="account-accent">{accentRule(effectiveAccent(actor))}</style>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-dvh flex-col bg-background text-foreground antialiased">
        <SkipLink />
        <header
          className="app-header border-b border-border bg-surface"
          data-actor={actor?.id ?? ''}
        >
          <div className={COLUMN}>
            {/* Positioned, so the account menu's panel hangs from this row's right edge. */}
            <div className="header-row relative flex min-h-16 flex-wrap items-center justify-between gap-x-1 gap-y-1 py-2">
              <Link
                href="/"
                className="header-brand inline-flex min-h-11 items-center gap-2 font-serif text-lg font-semibold tracking-wide sm:text-xl text-foreground no-underline"
              >
                <Image src="/brand-mark.png" unoptimized width={36} height={36} alt="" preload />
                LorEvolve
              </Link>
              {actor ? (
                <Menu
                  label={
                    <>
                      <span className="sr-only">Account menu,</span>
                      <span className="account-initials hidden size-9 shrink-0 place-items-center rounded-full bg-highlight text-sm text-primary">
                        {actor.name
                          .trim()
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((part) => Array.from(part)[0])
                          .join('')
                          .toUpperCase()}
                      </span>
                      <span className="account-name max-w-16 truncate sm:max-w-40">
                        {actor.name}
                      </span>
                    </>
                  }
                >
                  <p className="text-sm wrap-anywhere">
                    {actor.name}
                    <span className="block text-muted">{actor.email}</span>
                  </p>
                  <nav aria-label="Account" className="flex flex-col">
                    <Link href="/workspace" className="link-row">
                      Workspace
                    </Link>
                    <Link href="/account" className="link-row">
                      Account
                    </Link>
                  </nav>
                  <ThemeSwitch save={saveThemeAction.bind(null, actor.id)} />
                  <SignOutButton />
                </Menu>
              ) : (
                <ThemeSwitch />
              )}
            </div>
          </div>
        </header>
        {/* A column that fills the screen under the header, so a page can take the whole height. */}
        <main id="main" className={`${COLUMN} flex flex-1 flex-col py-6 sm:py-10`}>
          {children}
        </main>
      </body>
    </html>
  );
}
