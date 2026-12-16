import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Universe } from '../../../modules/universe';
import { readLore, readUniverse } from '../../../modules/universe/server';
import { ButtonLink } from '../../../ui/button';
import { Notice } from '../../../ui/notice';
import { requireActor } from '../../actor';
import { SessionCheck } from '../../session-check.client';
import { UniversePicture } from '../universe-picture.client';
import { Icon } from './icon';
import { LoreIndex } from './lore-index';

export const metadata = { title: 'Universe overview' };

function UniverseTitle({ universe }: { universe: Universe }) {
  const base = '/workspace/' + universe.id;
  const long = universe.description.length > 220;
  return (
    <>
      <div className="universe-title relative isolate overflow-hidden rounded-control">
        {universe.coverKey && (
          <div className="absolute inset-0 -z-10">
            <UniversePicture
              universe={{
                id: universe.id,
                name: universe.name,
                iconKey: null,
                coverKey: universe.coverKey,
              }}
              cover
            />
          </div>
        )}
        <div className="max-w-lg">
          <h1 className="wrap-anywhere sm:text-3xl">{universe.name}</h1>
          {universe.description && !long && (
            <p className="mt-4 whitespace-pre-wrap wrap-anywhere font-serif text-base leading-relaxed sm:text-lg">
              {universe.description}
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <ButtonLink href={base + '/lore'}>
              <Icon path="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14" /> Open Lore
            </ButtonLink>
            <Link
              href={base + '/settings'}
              className="link-row gap-2 rounded-control px-3 font-semibold text-inherit no-underline hover:underline"
            >
              <Icon path="m4 16 13-13a3 3 0 0 1 4 4L8 20l-5 1ZM15 5l4 4" />
              Edit universe
            </Link>
          </div>
        </div>
      </div>
      {long && (
        <p className="mt-6 max-w-prose whitespace-pre-wrap wrap-anywhere font-serif text-lg leading-relaxed">
          {universe.description}
        </p>
      )}
    </>
  );
}

export default async function Overview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requireActor('/workspace/' + encodeURIComponent(id));
  const universe = await readUniverse(actor, id);
  if (!universe) notFound();
  const lore = await readLore(actor, id).catch(() => null);
  return (
    <>
      <SessionCheck actor={actor.id} />
      <UniverseTitle universe={universe} />
      <div className="mt-6 sm:mt-8">
        {lore ? (
          <LoreIndex universeId={id} state={lore.state} />
        ) : (
          <Notice tone="error">Could not load Lore. Open Lore to try again.</Notice>
        )}
      </div>
    </>
  );
}
