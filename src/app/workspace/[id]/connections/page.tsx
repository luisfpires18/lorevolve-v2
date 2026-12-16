import { notFound } from 'next/navigation';
import { requireActor } from '../../../actor';
import { SessionCheck } from '../../../session-check.client';
import { readUniverse, listConnections } from '../../../../modules/universe/server';
import { mcpUrl } from '../../../../modules/universe';
import { changeConnection } from './actions';
import { Connections } from './connections.client';

export const metadata = { title: 'MCP connections' };
export default async function ConnectionsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requireActor('/workspace/' + id + '/connections');
  const universe = await readUniverse(actor, id);
  if (!universe) notFound();
  return (
    <>
      <SessionCheck actor={actor.id} />
      <h1>MCP connections</h1>
      <Connections
        initial={await listConnections(actor, id)}
        name={universe.name}
        automatic={universe.autoApprove}
        path={mcpUrl(universe.name, id)}
        change={changeConnection.bind(null, actor.id, id)}
      />
    </>
  );
}
