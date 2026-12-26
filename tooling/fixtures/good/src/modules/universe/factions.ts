import type { Faction } from '../faction/index';
import { readFaction } from '../faction/server';

export const faction: Faction = readFaction();
