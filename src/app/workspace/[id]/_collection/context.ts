import { queryLocations, applyLocation, type LocationChange } from '@/modules/location';
import { createContext, useContext, useSyncExternalStore } from 'react';
import {
  apply,
  query,
  type Change,
  type Lore,
  type LoreType,
  type Entry,
  type Query,
} from '../../../../modules/lore';

import {
  applyCharacter,
  type CharacterChange,
  queryCharacters,
  type Profile,
} from '@/modules/character';

const collections = {
  lore: {
    catalogue: 'Lore',
    types: 'Lore types',
    trash: 'Trash',
    single: 'entry',
    label: 'Entry',
    plural: 'entries',
    landscape: false,
    picture: 'picture',
    examples: 'Rune or Profession',
    find: query,
  },
  location: {
    catalogue: 'Locations',
    types: 'Location types',
    trash: 'Location trash',
    single: 'location',
    label: 'Location',
    plural: 'locations',
    landscape: true,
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
    landscape: false,
    picture: 'portrait',
    examples: 'Protagonist or Supporting character',
    find: queryCharacters,
  },
} as const;
export type Domain = keyof typeof collections;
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
  targets: Entry[];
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

function hasProfile(change: Change): change is CharacterChange | LocationChange {
  return change.op !== 'entry' || 'profile' in change;
}
function isLocationChange(change: CharacterChange | LocationChange): change is LocationChange {
  return change.op !== 'entry' || 'parentId' in change.profile;
}
function applyDraft(domain: Domain, state: Lore, change: Change, targets: Entry[]) {
  if (domain === 'lore') return apply(state, change);
  if (!hasProfile(change)) throw new Error('Missing profile.');
  if (domain === 'character') return applyCharacter(state, change, targets);
  if (!isLocationChange(change)) throw new Error('Choose a parent or select No parent.');
  return applyLocation(state, change, targets);
}
export function preview({ domain, state, targets }: Workspace, changes: Change[]) {
  try {
    return {
      next: changes.reduce(
        (current, change) => applyDraft(domain, current, change, targets),
        state,
      ),
      error: '',
    };
  } catch (error) {
    return { next: null, error: error instanceof Error ? error.message : 'Check these changes.' };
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
