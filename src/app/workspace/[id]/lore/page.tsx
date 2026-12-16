import { notFound } from 'next/navigation';
import { requireActor } from '@/app/actor';
import { SessionCheck } from '@/app/session-check.client';
import { readUniverse, readLore } from '@/modules/universe/server';
import { LoreWorkspace } from './workspace.client';
import { save } from './actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Lore' };
export default async function LorePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requireActor('/workspace/' + id + '/lore');
  if (!(await readUniverse(actor, id))) notFound();
  const data = await readLore(actor, id);
  return (
    <>
      <SessionCheck actor={actor.id} />
      <LoreWorkspace key={id} universeId={id} {...data} save={save.bind(null, id)} />
    </>
  );
}
