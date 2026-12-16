import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Universe } from '../../../modules/universe';
import { readLore, readUniverse } from '../../../modules/universe/server';
import { ButtonLink } from '../../../ui/button';
import { Notice } from '../../../ui/notice';
import { requireActor } from '../../actor';
import { SessionCheck } from '../../session-check.client';
import { UniversePicture } from '../universe-picture.client';
import { destinations } from './destinations';
import { Icon } from '../../../ui/icon';
import { LoreIndex } from './lore-index';

export const metadata = { title: 'Universe overview' };

function UniverseTitle({ universe }: { universe: Universe }) {
  const base = '/workspace/' + universe.id;
  const long = universe.description.length > 220;
  return (
    <>
      <div className="universe-title relative isolate rounded-control has-[img]:overflow-hidden">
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
          <div className="mt-6 flex flex-col gap-3 min-[24rem]:flex-row min-[24rem]:flex-wrap">
            <ButtonLink href={base + '/lore'}>
              <Icon path="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14" /> Open Lore
            </ButtonLink>
            <ButtonLink href={base + '/settings'} variant="secondary">
              <Icon path="m4 16 13-13a3 3 0 0 1 4 4L8 20l-5 1ZM15 5l4 4" />
              Edit universe
            </ButtonLink>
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

function WorldBuilding({ universeId }: { universeId: string }) {
  return (
    <section className="mt-6 sm:mt-8">
      <h2 className="mb-4 flex items-center gap-4 text-base tracking-widest uppercase">
        World building
        <span className="h-px flex-1 bg-border" />
      </h2>
      <ul className="grid auto-rows-fr gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
        {destinations.map(([suffix, label, icon, description]) => {
          if (!suffix) return null;
          return (
            <li key={suffix} className="min-w-0">
              <Link
                href={'/workspace/' + universeId + suffix}
                className="group flex h-full items-center gap-3 rounded-control border border-border bg-surface p-4 text-foreground no-underline transition-control hover:border-primary hover:text-primary active:bg-highlight sm:relative sm:flex-col sm:items-start sm:gap-4 sm:p-5"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full border border-primary/30 bg-highlight text-primary sm:size-11">
                  <Icon path={icon} />
                </span>
                <span className="min-w-0 flex-1 wrap-anywhere sm:pr-10">
                  <span className="block font-serif text-lg font-semibold sm:text-xl">{label}</span>
                  <span className="mt-1 block max-w-sm text-sm text-muted sm:mt-2 sm:text-base">
                    {description}
                  </span>
                </span>
                <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border text-muted group-hover:border-primary group-hover:text-primary sm:absolute sm:right-5 sm:bottom-5">
                  <Icon path="M5 12h14m-6-6 6 6-6 6" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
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
      <WorldBuilding universeId={id} />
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
