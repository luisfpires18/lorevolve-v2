import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { accentRule, effectiveAccent } from '../ui/accent';
import { AccountMenu } from './account/account-menu.client';
import { AccountProvider } from './account/accent-settings.client';
import { THEME_SCRIPT } from '../ui/theme';
import { ThemeSwitch } from '../ui/theme-switch.client';
import { saveThemeAction, saveAccentAction } from './actions';
import { currentActor } from './actor';
import './globals.css';
import { SkipLink } from './skip-link.client';

export const metadata: Metadata = {
  manifest: '/manifest.webmanifest',
  icons: { icon: '/favicon-32.png', apple: '/apple-touch-icon.png' },
  title: { default: 'LorEvolve', template: '%s · LorEvolve' },
};

const COLUMN = 'page-column mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-10';

function AccountPreferences({
  actor,
  children,
}: {
  actor: Awaited<ReturnType<typeof currentActor>>;
  children: ReactNode;
}) {
  return (
    <AccountProvider
      account={
        actor
          ? {
              id: actor.id,
              avatar: actor.avatar,
              accent: actor.accent,
              useUniverseAccent: actor.useUniverseAccent,
            }
          : null
      }
      save={actor ? saveAccentAction.bind(null, actor.id) : null}
    >
      {children}
    </AccountProvider>
  );
}

// The header reads the session, so every page is rendered per request and none is cached for
// someone else.
export default async function RootLayout({ children }: { children: ReactNode }) {
  const actor = await currentActor();
  const column = actor ? COLUMN : 'w-full px-4 sm:px-8 lg:px-14';
  return (
    // The theme script sets data-theme before hydration, so the attribute differs from the server's.
    <html lang="en" data-account-theme={actor?.theme} suppressHydrationWarning>
      <head>
        <style id="account-accent">{accentRule(effectiveAccent(actor))}</style>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-dvh flex-col bg-background text-foreground antialiased">
        <AccountPreferences actor={actor}>
          <SkipLink />
          <header
            className={actor ? 'app-header border-b border-border bg-surface' : 'sm:pt-3'}
            data-actor={actor?.id ?? ''}
          >
            <div className={column}>
              {/* Positioned, so the account menu's panel hangs from this row's right edge. */}
              <div className="header-row relative flex min-h-16 flex-wrap items-center justify-between gap-x-1 gap-y-1 py-2">
                <Link
                  href="/"
                  className="header-brand inline-flex min-h-11 items-center gap-2 font-serif text-lg font-semibold tracking-wide sm:text-xl text-foreground no-underline"
                >
                  {actor && (
                    <Image
                      src="/brand-mark.png"
                      unoptimized
                      width={36}
                      height={36}
                      alt=""
                      preload
                    />
                  )}
                  LorEvolve
                </Link>
                {actor && (
                  <AccountMenu
                    name={actor.name}
                    email={actor.email}
                    theme={<ThemeSwitch save={saveThemeAction.bind(null, actor.id)} />}
                  />
                )}
              </div>
            </div>
          </header>
          {/* A column that fills the screen under the header, so a page can take the whole height. */}
          <main id="main" className={`${column} flex flex-1 flex-col py-6 sm:py-10`}>
            {children}
          </main>
        </AccountPreferences>
      </body>
    </html>
  );
}
