import type { ReactNode } from 'react';

export function Results({ list, children }: { list: boolean; children: ReactNode }) {
  return (
    <ul
      className={
        list
          ? 'divide-y divide-border border-y border-border'
          : 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,15.5rem),1fr))] gap-3'
      }
    >
      {children}
    </ul>
  );
}
