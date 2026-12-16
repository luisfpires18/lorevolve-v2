'use client';
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { Button } from '../../ui/button';
import { Icon } from '../../ui/icon';
import { useHydrated } from '../../ui/use-hydrated';

function subscribe(update: () => void) {
  window.addEventListener('hashchange', update);
  return () => {
    window.removeEventListener('hashchange', update);
  };
}

const options = {
  Password: {
    path: 'M6 10V7a6 6 0 0 1 12 0v3M5 10h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2ZM12 15v2',
    hint: 'Change your password',
  },
  Appearance: {
    path: 'M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 2-3c-1-2 0-3 2-3h1a4 4 0 0 0 4-4c0-4-4-8-10-8ZM7 11h.5M10 7.5h.5M15 8h.5M18 11h.5',
    hint: 'Theme and accent colour',
  },
};

export function AccountOption({
  title,
  children,
}: {
  title: keyof typeof options;
  children: ReactNode;
}) {
  const hydrated = useHydrated();
  const id = title.toLowerCase();
  const hash = useSyncExternalStore(
    subscribe,
    () => location.hash,
    () => '',
  );
  const open = hash === '#' + id;
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (open) panel.current?.scrollIntoView({ block: 'nearest' });
  }, [open]);
  return (
    <section ref={panel} className="min-w-0 rounded-control bg-surface">
      <h2>
        <Button
          variant="disclosure"
          disabled={!hydrated}
          aria-expanded={open}
          aria-controls={'options-' + id}
          onClick={() => {
            location.hash = open ? 'profile' : id;
          }}
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-highlight text-primary">
            <Icon path={options[title].path} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-serif text-lg">{title}</span>
            <span className="block font-sans text-sm font-normal text-muted">
              {options[title].hint}
            </span>
          </span>
          <Icon path={open ? 'm6 15 6-6 6 6' : 'm6 9 6 6 6-6'} />
        </Button>
      </h2>
      <div className="px-5 pb-5" id={'options-' + id} hidden={!open}>
        {children}
      </div>
    </section>
  );
}
