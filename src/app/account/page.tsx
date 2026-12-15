import type { Metadata } from 'next';
import { ThemeSwitch } from '../../ui/theme-switch.client';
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
      <h1>Account</h1>
      <p className="mt-3 wrap-anywhere text-muted">Signed in as {actor.email}</p>
      <section className="mt-10 max-w-sm">
        <h2>Profile</h2>
        <AvatarForm version={actor.avatar} initial={actor.name} />
        <RenameForm action={renameAction} name={actor.name} />
      </section>
      <section className="mt-12 max-w-sm">
        <h2>Password</h2>
        <PasswordForm />
      </section>
      <section className="mt-12">
        <h2>Appearance</h2>
        <p className="mt-2 text-muted">Saved with your account and used on every device.</p>
        <div className="mt-4 flex flex-col items-start gap-2">
          <ThemeSwitch save={saveThemeAction} />
        </div>
      </section>
    </>
  );
}
