import { cache } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getActor } from '../modules/account/server';

/** The signed-in user of this request. Looked up once, however many components ask. */
export const currentActor = cache(async () => getActor(await headers()));

/** For a private page: its actor, or a redirect to sign-in that comes back to `path`. */
export async function requireActor(path: string) {
  const actor = await currentActor();
  if (!actor) redirect(`/sign-in?next=${path}`);
  return actor;
}
