import type { LinkTarget } from '@/modules/faction';
import { type MentionSource, type Domain, applyCollection, landscape } from '@/modules/universe';
import { queryFactions } from '@/modules/faction';
import { queryLocations } from '@/modules/location';
import { queryCharacters, type Profile } from '@/modules/character';
import { createContext, useContext, useSyncExternalStore } from 'react';
import {
  query,
  type Change,
  type Lore,
  type LoreType,
  type MentionTarget,
  type Query,
} from '@/modules/lore';

export type { Domain };
const collections = {
  lore: {
    catalogue: 'Lore',
    types: 'Lore types',
    trash: 'Trash',
    single: 'entry',
    label: 'Entry',
    plural: 'entries',
    landscape: landscape.lore,
    picture: 'picture',
    examples: 'Rune or Profession',
    find: query,
  },
  faction: {
    catalogue: 'Factions',
    types: 'Faction types',
    trash: 'Faction trash',
    single: 'faction',
    label: 'Faction',
    plural: 'factions',
    landscape: landscape.faction,
    picture: 'picture',
    examples: 'Kingdom or Council',
    find: queryFactions,
  },
  location: {
    catalogue: 'Locations',
    types: 'Location types',
    trash: 'Location trash',
    single: 'location',
    label: 'Location',
    plural: 'locations',
    landscape: landscape.location,
    picture: 'picture',
    examples: 'Region or Settlement',
    find: queryLocations,
  },
  character: {
    catalogue: 'Characters',
    types: 'Character types',
    trash: 'Character trash',
    single: 'character',
    label: 'Character',
    plural: 'characters',
    landscape: landscape.character,
    picture: 'portrait',
    examples: 'Protagonist or Supporting character',
    find: queryCharacters,
  },
} as const satisfies Record<Domain, unknown>;
export type Criteria = Query & {
  status?: Profile['status'];
  parentId?: string | null;
  ancestorId?: string;
};
export interface SearchProps {
  criteria: Criteria;
  update: (next: Criteria) => void;
}

export interface Snapshot {
  state: Lore;
  version: number;
  errors: string[];
}
export interface Workspace extends Snapshot {
  domain: Domain;
  incoming: MentionSource[];
  endpoints: LinkTarget[];
  targets: MentionTarget[];
  universeId: string;
  remember: (id: string) => void;
  save: (changes: Change[], destination: string) => void;
  onSaved: (snapshot: Snapshot) => void;
  busy: boolean;
}
export const Context = createContext<Workspace | null>(null);
export function useCollection() {
  const context = useContext(Context);
  if (!context) throw Error('Collection workspace not mounted.');
  return { ...context, labels: collections[context.domain] };
}

export function previewError({ domain, state, targets, endpoints }: Workspace, changes: Change[]) {
  try {
    let current = state;
    for (const change of changes)
      current = applyCollection(domain, current, change, targets, endpoints);
    return '';
  } catch (error) {
    return error instanceof Error ? error.message : 'Check these changes.';
  }
}

export function typePath(types: LoreType[], id: string) {
  const path = [];
  let current = types.find((type) => type.id === id);
  while (current && path.length <= types.length) {
    path.unshift(current.name);
    const parent = current.parentId;
    current = types.find((type) => type.id === parent);
  }
  return path.join(' / ');
}

function subscribe(ready: () => void) {
  window.addEventListener('hashchange', ready);
  return () => {
    window.removeEventListener('hashchange', ready);
  };
}
export function useLocation() {
  return useSyncExternalStore(
    subscribe,
    () => location.hash.slice(1) || 'catalogue',
    () => '',
  );
}
