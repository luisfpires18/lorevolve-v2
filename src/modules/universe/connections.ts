import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../platform/db';
import { readUniverse } from './operations';
import { mcpConnections as connections } from './schema';

type Actor = { id: string };
const active = (actor: Actor, id: string) =>
  and(
    eq(connections.ownerId, actor.id),
    eq(connections.universeId, id),
    isNull(connections.revokedAt),
  );

async function digest(token: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

export async function listConnections(actor: Actor, id: string) {
  if (!(await readUniverse(actor, id))) throw new Error('Universe unavailable');
  return db
    .select({ id: connections.id, name: connections.name, createdAt: connections.createdAt })
    .from(connections)
    .where(active(actor, id));
}

export async function grantConnection(actor: Actor, id: string, input: unknown) {
  const name = z.string().trim().min(1).max(64).parse(input);
  if (!(await readUniverse(actor, id))) throw new Error('Universe unavailable');
  const token = crypto.randomUUID() + crypto.randomUUID();
  const connection = { id: crypto.randomUUID(), name, createdAt: Date.now() };
  await db
    .insert(connections)
    .values({ ...connection, ownerId: actor.id, universeId: id, tokenHash: await digest(token) });
  return { token, connection };
}

export async function revokeConnection(actor: Actor, id: string, connectionId: string) {
  const rows = await db
    .update(connections)
    .set({ revokedAt: Date.now() })
    .where(and(active(actor, id), eq(connections.id, z.uuid().parse(connectionId))))
    .returning({ id: connections.id });
  return rows.length === 1;
}

export async function authorize(request: Request, link: string) {
  const token = /^Bearer ([a-f0-9-]{72})$/i.exec(request.headers.get('authorization') ?? '')?.[1];
  const id = z.uuid().safeParse(link.slice(-36));
  if (!token || !id.success || !/^[a-z0-9-]+-$/.test(link.slice(0, -36))) return null;
  const connection = await db
    .select({
      ownerId: connections.ownerId,
      id: connections.id,
      universeId: connections.universeId,
    })
    .from(connections)
    .where(
      and(
        eq(connections.tokenHash, await digest(token)),
        eq(connections.universeId, id.data),
        isNull(connections.revokedAt),
      ),
    )
    .get();
  if (!connection) return null;
  const universe = await readUniverse({ id: connection.ownerId }, connection.universeId);
  return universe ? { connection, universe } : null;
}
