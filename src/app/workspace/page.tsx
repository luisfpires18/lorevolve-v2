import type { Metadata } from 'next';
import Link from 'next/link';
import type { Universe } from '../../modules/universe';
import { listUniverses } from '../../modules/universe/server';
import { Button } from '../../ui/button';
import { Notice } from '../../ui/notice';
import { requireActor } from '../actor';
import { SessionCheck } from '../session-check.client';
import { createAction } from './actions';
import { CreateUniverse } from './create.client';
import { EmptyWorkspace } from './empty';
import { UniversePicture } from './universe-picture.client';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'My Universes' };

function UniverseList({ universes }: { universes: Universe[] }) {
  const illustrated = universes.some((world) => world.coverKey);
  const names = new Set<string>();
  const repeated = new Set<string>();
  for (const { name } of universes) {
    const key = name.toLowerCase();
    if (names.has(key)) repeated.add(key);
    names.add(key);
  }
  return (
    <ul className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-5">
      {universes.map(({ id, name, description, iconKey, coverKey }) => {
        const identity = { id, name, iconKey, coverKey };
        return (
          <li key={id} className="min-w-0">
            <Link
              href={'/workspace/' + id}
              className="flex h-full flex-col overflow-hidden rounded-control bg-surface text-foreground no-underline transition-control hover:bg-highlight hover:text-primary"
            >
              {illustrated && (
                <span
                  aria-hidden="true"
                  className="relative block aspect-[2.4] overflow-hidden bg-linear-to-br from-highlight to-rail"
                >
                  <svg
                    viewBox="0 0 120 50"
                    className="absolute inset-0 size-full fill-primary/20 font-serif text-3xl font-semibold"
                  >
                    <text x="112" y="46" textAnchor="end">
                      {Array.from(name.trim())[0]?.toUpperCase()}
                    </text>
                  </svg>
                  {coverKey && (
                    <span className="absolute inset-0">
                      <UniversePicture universe={identity} cover />
                    </span>
                  )}
                </span>
              )}
              <span className="flex items-start gap-3 p-5">
                {(iconKey || !illustrated) && (
                  <span className="size-11 shrink-0 overflow-hidden rounded-control">
                    <UniversePicture universe={identity} />
                  </span>
                )}
                <span className="min-w-0 flex-1 wrap-anywhere">
                  <span className="block font-serif text-xl font-semibold">{name}</span>
                  {description && (
                    <span className="mt-1.5 line-clamp-3 text-muted">{description}</span>
                  )}
                  {repeated.has(name.toLowerCase()) && (
                    <span className="mt-2 block text-sm text-muted tabular-nums">
                      #{id.slice(0, 8)}
                    </span>
                  )}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default async function WorkspacePage() {
  const actor = await requireActor('/workspace');
  const universes = await listUniverses(actor).catch(() => null);
  const create = <CreateUniverse create={createAction.bind(null, actor.id)} />;
  return (
    <>
      <SessionCheck actor={actor.id} />
      <div className="universe-chooser flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="sm:text-3xl">My Universes</h1>
          <Link href="/account" className="link-row">
            Manage your account
          </Link>
        </div>
        {!!universes?.length && <div className="mb-1 w-full max-w-lg md:flex-1">{create}</div>}
      </div>
      {!universes ? (
        <div className="mt-6 max-w-xl">
          <Notice tone="error">
            Could not load your universes. Check your connection and reload the page.
          </Notice>
          <form action="/workspace" method="get" className="mt-4">
            <Button type="submit">Reload universes</Button>
          </form>
        </div>
      ) : universes.length ? (
        <UniverseList universes={universes} />
      ) : (
        <EmptyWorkspace>{create}</EmptyWorkspace>
      )}
    </>
  );
}
