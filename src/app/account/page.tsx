import type { Metadata } from 'next';
import { CollectionHeader } from '../../ui/collection';
import { ButtonLink } from '../../ui/button';
import { Icon } from '../../ui/icon';
import { AccountOption } from './account-options.client';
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
        <CollectionHeader title="My profile">
          <ButtonLink href="/workspace" variant="secondary">
            <span className="max-[23rem]:hidden">
              <Icon path="M20 12H4m7-7-7 7 7 7" />
            </span>
            My Universes
          </ButtonLink>
        </CollectionHeader>
        <div className="mt-5 grid min-w-0 gap-4">
          <div className="overflow-hidden rounded-control bg-surface">
            <div className="profile-landscape -mb-16 h-36 sm:h-48 xl:h-56" aria-hidden="true" />
            <AvatarForm initial={actor.name}>
              <div className="w-full min-w-0">
                <RenameForm action={renameAction} name={actor.name} />
                <p className="mt-1 text-muted wrap-anywhere">Signed in as {actor.email}</p>
              </div>
            </AvatarForm>
          </div>
          <div className="grid min-w-0 items-start gap-4 md:grid-cols-2">
            <AccountOption title="Password">
              <p className="mb-4 text-sm text-muted">
                Changing your password signs you out on other devices.
              </p>
              <PasswordForm />
            </AccountOption>
            <AccountOption title="Appearance">
              <ThemeSwitch save={saveThemeAction.bind(null, actor.id)} />
              <AccentSettings embedded />
            </AccountOption>
          </div>
        </div>
      </div>
    </>
  );
}
