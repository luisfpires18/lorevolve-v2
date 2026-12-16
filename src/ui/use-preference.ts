import { useState, useSyncExternalStore } from 'react';
function subscribe(ready: () => void) {
  window.addEventListener('storage', ready);
  return () => {
    window.removeEventListener('storage', ready);
  };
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
