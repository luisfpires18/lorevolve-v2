'use server';

import { headers } from 'next/headers';
import { getActor, setTheme } from '../modules/account/server';

/** Saves the appearance preference to the signed-in account. */
export async function saveThemeAction(theme: string): Promise<void> {
  const actor = await getActor(await headers());
  if (!actor) throw new Error('Unauthorized');
  await setTheme(actor, theme);
}
