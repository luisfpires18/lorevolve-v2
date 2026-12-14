'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { getActor, renameAccount } from '../../modules/account/server';
import type { RenameState } from './rename-state';

export async function renameAction(_previous: RenameState, data: FormData): Promise<RenameState> {
  const actor = await getActor(await headers());
  if (!actor) throw new Error('Unauthorized');
  const value = data.get('name');
  const name = typeof value === 'string' ? value : '';
  if (!name.trim()) return { error: 'Enter a name.', name };
  if (name.trim().length > 80) return { error: 'Use 80 characters or fewer.', name };
  await renameAccount(actor, name);
  // The header shows the name too.
  revalidatePath('/', 'layout');
  return { saved: true };
}
