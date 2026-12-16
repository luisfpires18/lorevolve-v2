import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { requireActor } from '@/app/actor';
import { readLore, readUniverse } from '@/modules/universe/server';
import { save } from '../../_collection/actions';
import { Transfer } from './transfer.client';

export default async function TransferPage({ params }: { params: Promise<{ id: string }> }) {
  const host = (await headers()).get('host') ?? '';
  if (host !== 'lorevolve-dev.luisfrpires18.workers.dev' && !/^localhost:[0-9]+$/.test(host))
    notFound();
  const { id } = await params;
  const actor = await requireActor('/workspace/' + id + '/characters/transfer');
  const world = await readUniverse(actor, id);
  if (!world) notFound();
  const { state, version } = await readLore(actor, id, 'character');
  return (
    <section className="grid max-w-xl gap-5">
      <h1>Import characters</h1>
      <p>Destination · {world.name}</p>
      <Transfer id={id} state={state} version={version} save={save.bind(null, id, 'character')} />
    </section>
  );
}
