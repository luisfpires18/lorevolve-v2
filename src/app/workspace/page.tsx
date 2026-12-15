import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { listUniverses } from '../../modules/universe/server';
import { requireActor } from '../actor';
import { SessionCheck } from '../session-check.client';
import { createAction } from './actions';
import { CreateUniverse } from './create.client';
import { EmptyWorkspace } from './empty';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'My Universes' };

export default async function WorkspacePage() {
  const actor = await requireActor('/workspace');
  const universes = await listUniverses(actor);
  return (
    <>
      <SessionCheck actor={actor.id} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1>My Universes</h1>
        <Link href="/account" className="link-row">
          Manage your account
        </Link>
      </div>
      <div className="my-8 max-w-2xl">
        <CreateUniverse create={createAction.bind(null, actor.id)} />
      </div>
      {universes.length === 0 ? (
        <EmptyWorkspace />
      ) : (
        <ul className="divide-y divide-border border-y border-border">
          {universes.map(({ id, name, description, iconKey }) => (
            <li key={id}>
              <Link
                href={'/workspace/' + id}
                className="flex items-center justify-between gap-4 py-5 px-3 hover:bg-highlight no-underline"
              >
                {iconKey ? (
                  <Image
                    unoptimized
                    alt=""
                    width={48}
                    height={48}
                    src={'/api/universe/' + id + '/' + iconKey}
                    className="rounded-control"
                  />
                ) : null}
                <span className="min-w-0 flex-1">
                  <span className="block font-serif text-xl font-semibold underline wrap-anywhere">
                    {name}
                  </span>
                  {description ? (
                    <span className="mt-1 line-clamp-2 text-sm text-muted wrap-anywhere">
                      {description}
                    </span>
                  ) : null}
                </span>
                <span className="text-sm text-muted tabular-nums">#{id.slice(0, 8)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
