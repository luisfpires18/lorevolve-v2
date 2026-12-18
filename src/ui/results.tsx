import type { ReactNode, RefObject } from 'react';

export function Results({
  list,
  catalogue,
  children,
  wide = false,
}: {
  catalogue?: RefObject<HTMLUListElement | null>;
  list: boolean;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <ul
      ref={catalogue}
      className={
        catalogue
          ? list
            ? 'grid grid-cols-1 auto-rows-[4.25rem] divide-y divide-border'
            : 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] auto-rows-[9rem] gap-3'
          : list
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
