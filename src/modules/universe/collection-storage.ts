import { loadLocations, storeLocations, locationUsesImage } from '../location/server';
import { loadCharacters, storeCharacters, characterUsesImage } from '../character/server';
import { loadRecords, storeRecords, entryUsesImage } from '../lore/server';
import { domains, type Domain } from './collections';

export const storage = {
  lore: { load: loadRecords, store: storeRecords, usesImage: entryUsesImage },
  character: { load: loadCharacters, store: storeCharacters, usesImage: characterUsesImage },
  location: { load: loadLocations, store: storeLocations, usesImage: locationUsesImage },
} satisfies Record<Domain, unknown>;

export const imageKinds = domains.map((domain) => domain + '.image');
