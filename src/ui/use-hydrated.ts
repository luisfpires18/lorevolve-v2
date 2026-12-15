import { useSyncExternalStore } from 'react';
const subscribe = () => () => undefined;

// Browser-only controls cannot handle input until their handlers are attached.
export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
