// #9 validation surface for the authorized Server Action. #7 replaces it with account settings.
import type { Metadata } from 'next';
import { requireActor } from '../actor';
import { SessionCheck } from '../session-check.client';
import { renameAction } from './actions';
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
      <RenameForm action={renameAction} name={actor.name} />
    </>
  );
}
