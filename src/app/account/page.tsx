import type { Metadata } from 'next';
import { AccountTabs } from './account-tabs.client';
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

export default async function AccountPage() {
  const actor = await requireActor('/account');
  return (
    <>
      <SessionCheck actor={actor.id} />
      <div className="min-w-0">
        <h1>Account</h1>
        <p className="mb-5 mt-2 text-muted wrap-anywhere">Signed in as {actor.email}</p>
        <AccountTabs
          panels={{
            Profile: (
              <>
                <h2 className="mb-4 font-sans text-base font-semibold">Profile details</h2>
                <AvatarForm version={actor.avatar} initial={actor.name} />
                <RenameForm action={renameAction} name={actor.name} />
              </>
            ),
            Password: (
              <>
                <h2 className="font-sans text-base font-semibold">Change password</h2>
                <p className="mt-1 mb-5 text-sm text-muted">
                  Changing your password signs you out on other devices.
                </p>
                <PasswordForm />
              </>
            ),
            Appearance: (
              <>
                <h2 className="font-sans text-base font-semibold">Appearance</h2>
                <p className="mt-1 mb-5 text-sm text-muted">
                  Saved with your account and used on every device.
                </p>
                <div className="flex flex-col items-start gap-2">
                  <ThemeSwitch save={saveThemeAction.bind(null, actor.id)} />
                </div>
                <AccentSettings
                  initial={actor.accent}
                  follow={actor.useUniverseAccent}
                  save={saveAccentAction.bind(null, actor.id)}
                />
              </>
            ),
          }}
        />
      </div>
    </>
  );
}
