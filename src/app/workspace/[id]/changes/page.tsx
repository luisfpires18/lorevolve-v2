import { notFound } from 'next/navigation';
import { requireActor } from '@/app/actor';
import { SessionCheck } from '@/app/session-check.client';
import { listChanges, readUniverse } from '@/modules/universe/server';
import { decide, savePolicy } from './actions';
import { Changes } from './changes.client';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'AI Changes' };

export default async function ChangesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ history?: string | string[] }>;
}) {
  const { id } = await params;
  const actor = await requireActor(`/workspace/${id}/changes`);
  const universe = await readUniverse(actor, id);
  if (!universe) notFound();
  const changes = await listChanges(actor, id, (await searchParams).history);
  return (
    <>
      <SessionCheck actor={actor.id} />
      <h1>AI Changes</h1>
      <Changes
        key={id}
        universe={id}
        changes={changes}
        automatic={universe.autoApprove}
        decide={decide.bind(null, id)}
        save={savePolicy.bind(null, id)}
      />
    </>
  );
}
