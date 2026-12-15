import Image from 'next/image';
import { notFound } from 'next/navigation';
import { readUniverse } from '../../../modules/universe/server';
import { ButtonLink } from '../../../ui/button';
import { requireActor } from '../../actor';
import { SessionCheck } from '../../session-check.client';

export const metadata = { title: 'Universe overview' };

export default async function Overview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requireActor('/workspace/' + encodeURIComponent(id));
  const universe = await readUniverse(actor, id);
  if (!universe) notFound();
  const base = '/api/universe/' + id + '/';
  return (
    <>
      <SessionCheck actor={actor.id} />
      <div className="relative isolate overflow-hidden rounded-control">
        {universe.coverKey ? (
          <Image
            unoptimized
            alt=""
            width={1440}
            height={480}
            src={base + universe.coverKey}
            className="absolute inset-0 -z-10 h-full w-full object-cover"
          />
        ) : null}
        <div
          className={
            universe.coverKey ? 'universe-cover flex min-h-72 flex-col justify-end pt-24' : ''
          }
        >
          <div className={universe.coverKey ? 'px-5 py-7 sm:px-8' : ''}>
            <div className="flex items-center gap-4">
              {universe.iconKey ? (
                <Image
                  unoptimized
                  alt=""
                  width={64}
                  height={64}
                  src={base + universe.iconKey}
                  className="rounded-control"
                />
              ) : null}
              <h1 className="min-w-0 wrap-anywhere sm:text-3xl">{universe.name}</h1>
            </div>
            {universe.description ? (
              <p className="mt-4 max-w-prose whitespace-pre-wrap wrap-anywhere font-serif text-lg">
                {universe.description}
              </p>
            ) : null}
          </div>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap gap-3 border-t border-border pt-6">
        <ButtonLink href={'/workspace/' + id + '/settings'}>Edit universe</ButtonLink>
        <ButtonLink variant="secondary" href={'/workspace/' + id + '/connections'}>
          Connect an AI client
        </ButtonLink>
      </div>
    </>
  );
}
