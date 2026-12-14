// Unstyled #9 validation surface for the authorized Server Action. #4 replaces it with real screens.
import { headers } from 'next/headers';
import { getActor } from '../../modules/account/server';
import { renameAction } from './actions';

export const dynamic = 'force-dynamic';

export default async function AccountPage() {
  const actor = await getActor(await headers());
  if (!actor) return <p>Not signed in.</p>;
  return (
    <main>
      <h1>Account</h1>
      <p>
        Signed in as {actor.email}. Name: <span data-testid="name">{actor.name}</span>
      </p>
      <form action={renameAction}>
        <label htmlFor="name">Name</label>
        <input id="name" name="name" defaultValue={actor.name} required maxLength={80} />
        <button type="submit">Save name</button>
      </form>
    </main>
  );
}
