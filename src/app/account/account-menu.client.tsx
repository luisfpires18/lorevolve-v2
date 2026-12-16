'use client';
import Image from 'next/image';
import { useRef, useState, type ReactNode } from 'react';
import { Button, ButtonLink } from '../../ui/button';
import { Menu } from '../../ui/menu.client';
import { Dialog } from '../../ui/dialog.client';
import { Icon } from '../../ui/icon';
import { SignOutButton } from '../sign-out-button.client';
import { AccentSettings, usePicture } from './accent-settings.client';

function Identity({ name }: { name: string }) {
  const [version] = usePicture();
  const [broken, setBroken] = useState<string | null>(null);
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join('')
    .toUpperCase();
  return (
    <>
      <span className="sr-only">Account menu,</span>
      <span
        aria-hidden="true"
        className="account-initials grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-action text-sm font-semibold text-action-foreground"
      >
        {version && broken !== version ? (
          <Image
            width={32}
            height={32}
            unoptimized
            src={'/api/account/avatar?v=' + version}
            alt=""
            className="size-full object-cover"
            onError={() => {
              setBroken(version);
            }}
          />
        ) : (
          initials
        )}
      </span>
      <span className="account-name max-w-24 truncate max-sm:sr-only sm:max-w-40">{name}</span>
    </>
  );
}

export function AccountMenu({
  name,
  email,
  theme,
}: {
  name: string;
  email: string;
  theme: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState(false);
  return (
    <>
      <Menu trigger={trigger} label={<Identity name={name} />}>
        <div className="mx-1 mb-1 border-b border-border px-2 py-3 text-sm wrap-anywhere">
          <p className="font-semibold">{name}</p>
          <p className="text-muted">{email}</p>
        </div>
        <nav aria-label="Account" className="flex flex-col">
          <ButtonLink variant="menu" href="/account">
            <Icon path="M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2" />
            Account profile
          </ButtonLink>
          <Button
            variant="menu"
            aria-haspopup="dialog"
            onClick={() => {
              trigger.current?.focus();
              setEditing(true);
              dialog.current?.showModal();
            }}
          >
            <Icon path="M10 3h4l.7 2.4 2 .9L19 5l2 3.5-1.8 1.8v3.4l1.8 1.8-2 3.5-2.3-1.3-2 .9L14 21h-4l-.7-2.4-2-.9L5 19l-2-3.5 1.8-1.8v-3.4L3 8.5 5 5l2.3 1.3 2-.9ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0" />
            Settings
          </Button>
        </nav>
        <div className="mt-1 border-t border-border pt-1">
          <SignOutButton />
        </div>
      </Menu>
      <Dialog
        ref={dialog}
        title="Settings"
        onClose={() => {
          setEditing(false);
        }}
      >
        {editing && (
          <>
            <h3 className="mb-3 font-semibold">Theme</h3>
            {theme}
            <AccentSettings />
          </>
        )}
      </Dialog>
    </>
  );
}
