import { and, eq, exists, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../platform/db';
import { eligibleForAutomaticReview } from './review-policy';
import { universes as u, proposals as p, mcpConnections as c } from './schema';
export type Actor = { id: string };
export type Connection = { id: string; ownerId: string; universeId: string };
export type Proposal = typeof p.$inferSelect;
export const owned = (actor: Actor, id: string) =>
  and(eq(u.id, z.uuid().parse(id)), eq(u.ownerId, actor.id));
export const live = (conn: Connection) =>
  and(
    eq(c.id, conn.id),
    eq(c.ownerId, conn.ownerId),
    eq(c.universeId, conn.universeId),
    isNull(c.revokedAt),
  );
const active = (conn: Connection) => exists(db.select({ id: c.id }).from(c).where(live(conn)));
export const scoped = (actor: Actor, id: string) =>
  and(
    eq(p.universeId, id),
    eq(p.actorId, actor.id),
    exists(db.select({ id: u.id }).from(u).where(owned(actor, id))),
  );

export const summary = ({ id, batchId, status }: Proposal) => ({ id, batchId, status });
export async function lookup(conn: Connection, filter: ReturnType<typeof eq>) {
  const [row] = await db
    .select()
    .from(p)
    .where(
      and(
        scoped({ id: conn.ownerId }, conn.universeId),
        eq(p.connectionId, conn.id),
        active(conn),
        filter,
      ),
    );
  return row;
}

export function recordDomain(kind: string) {
  if (kind.startsWith('location.')) return 'location';
  if (kind.startsWith('character.')) return 'character';
  if (kind.startsWith('lore.')) return 'lore';
}
export function verdict(conn: Connection, version: number, automatic: boolean, kind: string) {
  const current = db
    .select({ id: u.id })
    .from(u)
    .where(
      and(
        owned({ id: conn.ownerId }, conn.universeId),
        eq(recordDomain(kind) ? u.loreVersion : u.version, version),
      ),
    );
  const policy = db
    .select({ id: u.id })
    .from(u)
    .where(and(owned({ id: conn.ownerId }, conn.universeId), eq(u.autoApprove, true)));
  const result = automatic
    ? sql`case when ${eligibleForAutomaticReview(kind.replace(/^(lore|character|location)[.]/, '').replace(/^image$/, 'update')) ? 1 : 0} and ${exists(policy)} then 'automatic' else 'pending' end`
    : sql`'approved'`;
  return sql<string>`case when not ${active(conn)} then 'revoked' when not ${exists(current)} then 'stale' else ${result} end`;
}
