import { db } from '../../platform/db';
import { characterMentions } from '../character/server';
import { factionMentions } from '../faction/server';
import { locationMentions } from '../location/server';

// Local Lore mentions use the working snapshot so unsaved and just-saved edits remain accurate.
export async function incomingMentions(actor: { id: string }, id: string, target?: string) {
  const [characters, locations, factions] = await db.batch([
    characterMentions(actor.id, id, target),
    locationMentions(actor.id, id, target),
    factionMentions(actor.id, id, target),
  ]);
  return [
    ...characters.map((row) => ({ ...row, domain: 'character' as const })),
    ...factions.map((row) => ({ ...row, domain: 'faction' as const })),
    ...locations.map((row) => ({ ...row, domain: 'location' as const })),
  ];
}
