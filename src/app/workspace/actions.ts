'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createUniverse } from '../../modules/universe/server';
import { requireActor } from '../actor';

export async function createAction(owner: string, _previous: string, data: FormData) {
  const actor = await requireActor('/workspace');
  if (actor.id !== owner) redirect('/workspace');
  const name = data.get('name');
  if (typeof name !== 'string' || !name.trim()) return 'Enter a universe name.';
  if (name.length > 100) return 'Use 100 characters or fewer.';
  let id: string;
  try {
    id = (await createUniverse(actor, { name })).id;
  } catch {
    return 'Could not confirm creation. Refresh the list before trying again.';
  }
  revalidatePath('/workspace');
  redirect('/workspace/' + id);
}
