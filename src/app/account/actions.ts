'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { getActor, renameAccount } from '../../modules/account/server';

export async function renameAction(data: FormData): Promise<void> {
  const actor = await getActor(await headers());
  if (!actor) throw new Error('Unauthorized');
  await renameAccount(actor, data.get('name'));
  revalidatePath('/account');
}
