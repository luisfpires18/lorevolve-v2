import { and, eq, sql, type SQL } from 'drizzle-orm';
import { db } from '../../platform/db';
import type { Lore } from '../lore';
import { guardedRows, mentionColumns, mentionSpans } from '../lore/server';
import { factions as c } from './schema';

const owned = (ownerId: string, universeId: string) =>
  and(eq(c.universeId, universeId), eq(c.ownerId, ownerId));

export function loadFactions(ownerId: string, universeId: string) {
  return db.select({ id: c.id, payload: c.payload }).from(c).where(owned(ownerId, universeId));
}

export function storeFactions(
  ownerId: string,
  universeId: string,
  state: Lore,
  ids: string[],
  guard: SQL,
) {
  return db
    .insert(c)
    .select(guardedRows(ownerId, universeId, state, ids, guard))
    .onConflictDoUpdate({
      target: [c.universeId, c.ownerId, c.id],
      set: { payload: sql`excluded.payload` },
    });
}

export async function factionUsesImage(
  ownerId: string,
  universeId: string,
  key: string,
  factionId?: string,
) {
  const row = await db
    .select({ id: c.id })
    .from(c)
    .where(
      and(
        owned(ownerId, universeId),
        factionId === undefined ? undefined : eq(c.id, factionId),
        sql`json_extract(${c.payload},'$.image')=${key}`,
      ),
    )
    .limit(1)
    .get();
  return Boolean(row);
}

export function factionMentions(ownerId: string, universeId: string, targetId?: string) {
  const columns = mentionColumns(c.payload);
  return db
    .selectDistinct({ id: c.id, ...columns })
    .from(c)
    .innerJoin(mentionSpans(c.payload), sql`${columns.target} is not null`)
    .where(and(owned(ownerId, universeId), targetId ? eq(columns.target, targetId) : undefined));
}
