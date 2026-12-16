import { createContext, useContext, useState, useSyncExternalStore } from 'react';
import { apply, type Change, type Lore, type LoreType } from '../../../../modules/lore';

export interface Snapshot {
  state: Lore;
  version: number;
  errors: string[];
}
export interface Workspace extends Snapshot {
  universeId: string;
  remember: (id: string) => void;
  save: (changes: Change[], destination: string) => void;
  onSaved: (snapshot: Snapshot) => void;
  busy: boolean;
}
export const Context = createContext<Workspace | null>(null);
export function useLore() {
  const context = useContext(Context);
  if (!context) throw Error('Lore workspace not mounted.');
  return context;
}

export function preview(state: Lore, changes: Change[]) {
  try {
    return { next: changes.reduce(apply, state), error: '' };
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

export function usePreference(key: string) {
  const [temporary, setTemporary] = useState<string>();
  const initial = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem(key) ?? '';
      } catch {
        return '';
      }
    },
    () => '',
  );
  function store(value: string) {
    setTemporary(value);
    try {
      localStorage.setItem(key, value);
    } catch {
      // Storage may be disabled.
    }
  }
  return [temporary ?? initial, store] as const;
}
