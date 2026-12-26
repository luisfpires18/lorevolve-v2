'use server';
import { currentActor } from '@/app/actor';
import { saveLore } from '@/modules/universe/server';
import { domainSchema } from '@/modules/universe';
import type { Domain } from './context';
export async function save(id: string, domain: Domain, version: number, changes: unknown) {
  const actor = await currentActor();
  if (!actor) throw new Error('Unauthorized');
  return saveLore(actor, id, version, changes, domainSchema.parse(domain));
}
