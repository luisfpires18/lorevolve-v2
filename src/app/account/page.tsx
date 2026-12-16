import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { ThemeSwitch } from '../../ui/theme-switch.client';
import { AccentSettings } from './accent-settings.client';
import { saveAccentAction, saveThemeAction } from '../actions';
import { requireActor } from '../actor';
import { SessionCheck } from '../session-check.client';
import { renameAction } from './actions';
import { AvatarForm } from './avatar-form.client';
import { PasswordForm } from './password-form.client';
import { RenameForm } from './rename-form.client';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Account' };

function AccountSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-5 border-t border-border py-8 md:grid-cols-3 md:gap-8">
      <div>
        <h2>{title}</h2>
        <p className="mt-2 min-h-10 max-w-sm text-sm wrap-anywhere text-muted">{description}</p>
      </div>
      <div className="min-w-0 md:col-span-2">{children}</div>
    </section>
  );
}

export default async function AccountPage() {
  const actor = await requireActor('/account');
  return (
    <>
      <SessionCheck actor={actor.id} />
      <div className="mx-auto w-full max-w-4xl">
        <h1 className="mb-6">Account</h1>
        <AccountSection title="Profile" description={`Signed in as ${actor.email}`}>
          <AvatarForm version={actor.avatar} initial={actor.name} />
          <RenameForm action={renameAction} name={actor.name} />
        </AccountSection>
        <AccountSection
          title="Password"
          description="Changing your password signs you out on other devices."
        >
          <PasswordForm />
        </AccountSection>
        <AccountSection
          title="Appearance"
          description="Saved with your account and used on every device."
        >
          <div className="flex flex-col items-start gap-2">
            <ThemeSwitch save={saveThemeAction.bind(null, actor.id)} />
          </div>
          <AccentSettings
            initial={actor.accent}
            follow={actor.useUniverseAccent}
            save={saveAccentAction.bind(null, actor.id)}
          />
        </AccountSection>
      </div>
    </>
  );
}
