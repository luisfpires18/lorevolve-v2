import { collectionPaths } from '../destinations';
import './entries.css';
import { notFound } from 'next/navigation';
import { requireActor } from '@/app/actor';
import { SessionCheck } from '@/app/session-check.client';
import { readUniverse, readLore, incomingMentions } from '@/modules/universe/server';
import type { Domain } from './context';
import { CollectionWorkspace } from './workspace.client';
import { save } from './actions';

export async function CollectionPage({ id, domain }: { id: string; domain: Domain }) {
  const section = collectionPaths[domain];
  const actor = await requireActor('/workspace/' + id + section);
  if (!(await readUniverse(actor, id))) notFound();
  const [data, incoming] = await Promise.all([
    readLore(actor, id, domain),
    domain === 'lore' ? incomingMentions(actor, id) : [],
  ]);
  return (
    <>
      <SessionCheck actor={actor.id} />
      <CollectionWorkspace
        key={id + domain}
        domain={domain}
        universeId={id}
        incoming={incoming}
        {...data}
        save={save.bind(null, id, domain)}
      />
    </>
  );
}
