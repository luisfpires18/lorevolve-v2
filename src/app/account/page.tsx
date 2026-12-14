// #9 validation surface for the authorized Server Action. #4 and #7 replace it with real screens.
import { headers } from 'next/headers';
import { getActor } from '../../modules/account/server';
import { Field } from '../../ui/field';
import { SubmitButton } from '../../ui/submit-button.client';
import { renameAction } from './actions';

export const dynamic = 'force-dynamic';

export default async function AccountPage() {
  const actor = await getActor(await headers());
  if (!actor) {
    return (
      <>
        <h1>Account</h1>
        <p className="mt-3 text-muted">You are not signed in.</p>
      </>
    );
  }
  return (
    <>
      <h1>Account</h1>
      <p className="mt-3 text-muted">
        Signed in as {actor.email}. Name: <span data-testid="name">{actor.name}</span>
      </p>
      <form action={renameAction} className="mt-8 flex max-w-sm flex-col items-start gap-4">
        <div className="w-full">
          <Field name="name" label="Name" defaultValue={actor.name} required maxLength={80} />
        </div>
        <SubmitButton pending="Saving name">Save name</SubmitButton>
      </form>
    </>
  );
}
