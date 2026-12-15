'use server';
import { currentActor } from '../../../actor';
import { grantConnection, revokeConnection } from '../../../../modules/universe/server';

export async function changeConnection(owner: string, id: string, action: unknown, value: string) {
  const actor = await currentActor();
  if (!actor || actor.id !== owner) return false;
  try {
    if (action === 'grant') return await grantConnection(actor, id, value);
    return action === 'revoke' && (await revokeConnection(actor, id, value));
  } catch {
    return false;
  }
}
