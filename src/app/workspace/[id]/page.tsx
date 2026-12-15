import { notFound } from 'next/navigation';
import { readUniverse } from '../../../modules/universe/server';
import { requireActor } from '../../actor';
import { SessionCheck } from '../../session-check.client';

export const metadata = { title: 'Universe overview' };

export default async function Overview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requireActor('/workspace/' + encodeURIComponent(id));
  const universe = await readUniverse(actor, id);
  if (!universe) notFound();
  return (
    <>
      <SessionCheck actor={actor.id} />
      <h1 className="wrap-anywhere">{universe.name}</h1>
      {universe.description && (
        <p className="mt-4 whitespace-pre-wrap wrap-anywhere">{universe.description}</p>
      )}
    </>
  );
}
