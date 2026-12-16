'use client';
import Image from 'next/image';
import { useState } from 'react';
import { usePicture } from './accent-settings.client';

export function AccountPicture({ name, compact }: { name: string; compact?: boolean }) {
  const [version] = usePicture();
  const [broken, setBroken] = useState<string | null>(null);
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join('')
    .toUpperCase();
  const size = compact ? 32 : 128;
  const picture = version && broken !== version;
  return (
    <>
      <span
        aria-hidden={compact || !picture}
        className={
          (compact ? 'account-initials size-8 text-sm' : 'size-32 text-3xl ring-4 ring-surface') +
          ' grid shrink-0 place-items-center overflow-hidden rounded-full bg-action font-semibold text-action-foreground'
        }
      >
        {picture ? (
          <Image
            key={version}
            width={size}
            height={size}
            unoptimized
            src={'/api/account/avatar?v=' + version}
            alt={compact ? '' : 'Your picture'}
            className="size-full object-cover"
            onError={() => {
              setBroken(version);
            }}
          />
        ) : (
          initials
        )}
      </span>
      {!compact && version && !picture && (
        <p className="mx-auto mt-3 max-w-xs text-sm text-muted">
          Your picture could not be loaded. Reload the page, or upload it again.
        </p>
      )}
    </>
  );
}
