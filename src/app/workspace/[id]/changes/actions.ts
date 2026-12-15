'use server';

import { revalidatePath } from 'next/cache';
import { currentActor } from '@/app/actor';
import { decideChanges, setAutoApprove } from '@/modules/universe/server';

async function ownerSession() {
  const actor = await currentActor();
  if (!actor) throw new Error('Unauthorized');
  return actor;
}

export async function decide(id: string, ids: string[], decision: 'approve' | 'reject') {
  const result = await decideChanges(await ownerSession(), id, ids, decision);
  revalidatePath('/workspace', 'layout');
  return result;
}

export async function savePolicy(id: string, enabled: boolean) {
  await setAutoApprove(await ownerSession(), id, enabled);
  revalidatePath(`/workspace/${id}/changes`);
}
