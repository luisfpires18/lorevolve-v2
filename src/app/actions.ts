'use server';

import { headers } from 'next/headers';
import { getActor, setAccent, setTheme } from '../modules/account/server';

/** Saves the appearance preference to the signed-in account. */
export async function saveThemeAction(expected: string, theme: string): Promise<void> {
  const actor = await getActor(await headers());
  if (!actor || actor.id !== expected) throw new Error('Unauthorized');
  await setTheme(actor, theme);
}

export async function saveAccentAction(
  expected: string,
  accent: string,
  useUniverseAccent: boolean,
) {
  const actor = await getActor(await headers());
  if (!actor || actor.id !== expected) throw new Error('Unauthorized');
  return setAccent(actor, { accent, useUniverseAccent });
}
