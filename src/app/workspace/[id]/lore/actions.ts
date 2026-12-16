'use server';
import { currentActor } from '@/app/actor';
import { saveLore } from '@/modules/universe/server';
export async function save(id: string, version: number, changes: unknown) {
  const actor = await currentActor();
  if (!actor) throw new Error('Unauthorized');
  return saveLore(actor, id, version, changes);
}
