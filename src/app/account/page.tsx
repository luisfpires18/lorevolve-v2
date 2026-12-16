import type { Metadata } from 'next';
import { CollectionHeader } from '../../ui/collection';
import { ButtonLink } from '../../ui/button';
import { Icon } from '../../ui/icon';
import { SettingsLayout } from '../../ui/settings-layout';
import { AccountTabs } from './account-tabs.client';
import { ThemeSwitch } from '../../ui/theme-switch.client';
import { AccentSettings } from './accent-settings.client';
import { saveThemeAction } from '../actions';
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
      <div className="workspace-page min-w-0">
        <CollectionHeader title="Account">
          <ButtonLink href="/workspace" variant="secondary">
            <Icon path="M20 12H4m7-7-7 7 7 7" />
            My Universes
          </ButtonLink>
        </CollectionHeader>
        <p className="mb-5 mt-1 text-muted wrap-anywhere">Signed in as {actor.email}</p>
        <AccountTabs
          panels={{
            Profile: (
              <div className="max-w-5xl">
                <SettingsLayout
                  title="Profile picture"
                  artwork={<AvatarForm initial={actor.name} />}
                >
                  <div className="min-w-0">
                    <h2 className="mb-4 text-lg">Profile details</h2>
                    <RenameForm action={renameAction} name={actor.name} />
                  </div>
                </SettingsLayout>
              </div>
            ),
            Password: (
              <>
                <h2 className="text-lg">Change password</h2>
                <p className="mt-1 mb-5 text-sm text-muted">
                  Changing your password signs you out on other devices.
                </p>
                <PasswordForm />
              </>
            ),
            Appearance: (
              <>
                <h2 className="text-lg">Appearance</h2>
                <p className="mt-1 mb-5 text-sm text-muted">
                  Saved with your account and used on every device.
                </p>
                <div className="flex flex-col items-start gap-2">
                  <ThemeSwitch save={saveThemeAction.bind(null, actor.id)} />
                </div>
                <AccentSettings />
              </>
            ),
          }}
        />
      </div>
    </>
  );
}
