import type { ReactNode } from 'react';

export function Results({
  list,
  children,
  wide = false,
}: {
  list: boolean;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <ul
      className={
        list
          ? 'divide-y divide-border'
          : wide
            ? 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-4'
            : 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-3'
      }
    >
      {children}
    </ul>
  );
}
