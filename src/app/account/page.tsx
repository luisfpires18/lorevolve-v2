// #9 validation surface for the authorized Server Action. #4 and #7 replace it with real screens.
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getActor } from '../../modules/account/server';
import { renameAction } from './actions';
import { RenameForm } from './rename-form.client';
import { SignOutButton } from './sign-out-button.client';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Account' };

export default async function AccountPage() {
  const actor = await getActor(await headers());
  if (!actor) redirect('/sign-in?next=/account');
  return (
    <>
      <h1>Account</h1>
      <p className="mt-3 wrap-anywhere text-muted">Signed in as {actor.email}</p>
      <RenameForm action={renameAction} name={actor.name} />
      <div className="mt-10">
        <SignOutButton />
      </div>
    </>
  );
}
