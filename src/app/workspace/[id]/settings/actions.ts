'use server';

import { requireActor } from '@/app/actor';
import { updateUniverse } from '@/modules/universe/server';

export async function saveSettings(id: string, version: number, patch: unknown) {
  const actor = await requireActor('/workspace');
  try {
    const saved = await updateUniverse(actor, id, version, patch);
    return saved
      ? ''
      : 'This universe changed or is no longer available. Reload before editing again.';
  } catch {
    return 'Could not save your settings. Check the fields and try again.';
  }
}
