'use client';
import { useState, useRef, type ReactNode } from 'react';
import Link from 'next/link';
import type { Universe } from '../../modules/universe';
import {
  CollectionHeader,
  CollectionTools,
  NameOrder,
  SearchField,
  ViewSwitch,
} from '../../ui/collection';
import { Results } from '../../ui/results';
import { Button } from '../../ui/button';
import { Dialog } from '../../ui/dialog.client';
import { Icon } from '../../ui/icon';
import { useHydrated } from '../../ui/use-hydrated';
import { usePreference } from '../../ui/use-preference';
import { UniversePicture } from './universe-picture.client';
type World = Pick<Universe, 'name' | 'id' | 'description' | 'iconKey' | 'coverKey'>;
function Cover({ world }: { world: Omit<World, 'description'> }) {
  return (
    <span
      aria-hidden="true"
      className="relative block aspect-[2.4] overflow-hidden bg-linear-to-br from-highlight to-rail"
    >
      <svg
        viewBox="0 0 120 50"
        className="absolute inset-0 size-full fill-primary/20 font-serif text-3xl font-semibold"
      >
        <text x="112" y="46" textAnchor="end">
          {Array.from(world.name.trim())[0]?.toUpperCase()}
        </text>
      </svg>
      {world.coverKey && (
        <span className="absolute inset-0">
          <UniversePicture universe={world} cover />
        </span>
      )}
    </span>
  );
}
function WorldName({
  world: { id, name, description },
  list,
  repeated,
}: {
  world: Pick<World, 'name' | 'id' | 'description'>;
  list: boolean;
  repeated: boolean;
}) {
  return (
    <span className="min-w-0 flex-1 wrap-anywhere">
      <span className={'block font-serif font-semibold ' + (list ? 'text-base' : 'text-xl')}>
        {name}
      </span>
      {description && (
        <span
          className={list ? 'line-clamp-1 text-sm text-muted' : 'mt-1.5 line-clamp-3 text-muted'}
        >
          {description}
        </span>
      )}
      {repeated && (
        <span className="mt-2 block text-sm text-muted tabular-nums">#{id.slice(0, 8)}</span>
      )}
    </span>
  );
}
function UniverseList({ universes, list }: { universes: World[]; list: boolean }) {
  const illustrated = universes.some((world) => world.coverKey);
  const names = new Set<string>();
  const repeated = new Set<string>();
  for (const { name } of universes) {
    const key = name.toLowerCase();
    if (names.has(key)) repeated.add(key);
    names.add(key);
  }
  return (
    <Results list={list} wide>
      {universes.map(({ id, name, description, iconKey, coverKey }) => {
        const identity = { id, name, iconKey, coverKey };
        return (
          <li key={id} className="min-w-0">
            <Link
              href={'/workspace/' + id}
              className={
                'group flex h-full overflow-hidden rounded-control text-foreground no-underline transition-control hover:bg-highlight hover:text-primary ' +
                (list ? 'items-center' : 'flex-col bg-surface')
              }
            >
              {!list && illustrated && <Cover world={identity} />}
              <span
                className={
                  'flex min-w-0 flex-1 gap-3 ' + (list ? 'items-center p-2' : 'items-start p-4')
                }
              >
                {(list || iconKey || !illustrated) && (
                  <span className="size-11 shrink-0 overflow-hidden rounded-control">
                    <UniversePicture universe={identity} />
                  </span>
                )}
                <WorldName
                  world={{ id, name, description }}
                  list={list}
                  repeated={repeated.has(name.toLowerCase())}
                />
                <span className="self-center text-muted group-hover:text-primary">
                  <Icon path="M5 12h14m-6-6 6 6-6 6" />
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </Results>
  );
}

export function Chooser({ worlds, children }: { worlds: World[]; children: ReactNode }) {
  const hydrated = useHydrated();
  const dialog = useRef<HTMLDialogElement>(null);
  const [view, setView] = usePreference('universes:layout');
  const [search, setSearch] = useState('');
  const [order, setOrder] = useState<'asc' | 'desc'>('asc');
  const q = search.trim().toLowerCase();
  const visible = worlds
    .filter(({ name, description }) => (name + ' ' + description).toLowerCase().includes(q))
    .sort((a, b) => (order === 'asc' ? 1 : -1) * a.name.localeCompare(b.name));
  return (
    <>
      <CollectionHeader title="My Universes" count={worlds.length}>
        <Button
          disabled={!hydrated}
          aria-haspopup="dialog"
          aria-label="New universe"
          onClick={() => {
            dialog.current?.showModal();
            dialog.current?.querySelector<HTMLInputElement>('input[name="name"]')?.focus();
          }}
        >
          <Icon path="M12 5v14M5 12h14" />
          <span className="max-sm:sr-only">New universe</span>
        </Button>
      </CollectionHeader>
      <CollectionTools>
        <SearchField label="Search universes" value={search} update={setSearch} />
        <NameOrder value={order} update={setOrder} />
        <ViewSwitch
          list={view === 'list'}
          change={(list) => {
            setView(list ? 'list' : 'cards');
          }}
        />
      </CollectionTools>
      {visible.length ? (
        <UniverseList universes={visible} list={view === 'list'} />
      ) : (
        <p role="status" className="text-muted">
          No matching universes. Try another name or description.
        </p>
      )}
      <Dialog title="New universe" ref={dialog}>
        {children}
      </Dialog>
    </>
  );
}
