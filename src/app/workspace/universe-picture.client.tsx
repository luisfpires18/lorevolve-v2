'use client';

import Image from 'next/image';
import { useState } from 'react';
import type { Universe } from '../../modules/universe';

export type Identity = Pick<Universe, 'id' | 'name' | 'coverKey' | 'iconKey'>;

// Private images can disappear while another tab is open. The next revision has a new key.
export function UniversePicture({
  universe,
  cover = false,
}: {
  universe: Identity;
  cover?: boolean;
}) {
  const [missing, setMissing] = useState<string[]>([]);
  const key = (cover ? [universe.coverKey] : [universe.iconKey, universe.coverKey]).find(
    (item) => item && !missing.includes(item),
  );
  if (!key) {
    return cover ? null : (
      <span
        className="before:content-[attr(data-initial)] grid size-full place-items-center bg-highlight font-serif text-lg text-primary"
        aria-hidden="true"
        data-initial={Array.from(universe.name.trim())[0]?.toUpperCase()}
      ></span>
    );
  }
  return (
    <Image
      unoptimized
      src={'/api/universe/' + universe.id + '/' + key}
      alt=""
      width={cover ? 1440 : 64}
      height={cover ? 810 : 64}
      className="size-full object-cover"
      onError={() => {
        setMissing((old) => [...old, key]);
      }}
    />
  );
}
