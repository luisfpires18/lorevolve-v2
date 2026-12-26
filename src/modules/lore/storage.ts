import { and, eq, sql, type SQL } from 'drizzle-orm';
import { db } from '../../platform/db';
import type { Lore, Entry, LoreType } from './model';
import { records } from './schema';

export function loadRecords(ownerId: string, universeId: string) {
  return db
    .select({ id: records.id, payload: records.payload })
    .from(records)
    .where(and(eq(records.universeId, universeId), eq(records.ownerId, ownerId)));
}

export function loadMentionTargets(ownerId: string, universeId: string) {
  return db
    .select({ id: records.id, name: sql<string>`json_extract(${records.payload}, '$.name')` })
    .from(records)
    .where(
      and(
        eq(records.universeId, universeId),
        eq(records.ownerId, ownerId),
        sql`json_type(${records.payload}, '$.typeId') = 'text'`,
        sql`json_extract(${records.payload}, '$.trashed') = 0`,
      ),
    );
}

export function assembleLore(rows: { id: string; payload: string | null }[]) {
  const state: Lore = { entries: [], types: [] };
  const erased = new Set<string>();
  for (const { id, payload } of rows) {
    if (payload === null) {
      erased.add(id);
      continue;
    }
    const item = JSON.parse(payload) as Entry | LoreType;
    if ('parentId' in item) state.types.push(item);
    else state.entries.push(item);
  }
  return { state, erased };
}

// Only the operation that advanced this universe's revision can write in this D1 batch.
export function guardedRows(
  ownerId: string,
  universeId: string,
  state: Lore,
  ids: string[],
  guard: SQL,
) {
  const items = new Map([...state.types, ...state.entries].map((item) => [item.id, item]));
  const changes = ids.map((id) => ({ id, payload: items.get(id) ?? null }));
  return sql`select ${universeId},${ownerId},json_extract(value,'$.id'),
 json_extract(value,'$.payload') from json_each(${JSON.stringify(changes)}) where ${guard}`;
}

export function storeRecords(
  ownerId: string,
  universeId: string,
  state: Lore,
  ids: string[],
  guard: SQL,
) {
  return db
    .insert(records)
    .select(guardedRows(ownerId, universeId, state, ids, guard))
    .onConflictDoUpdate({
      target: [records.universeId, records.ownerId, records.id],
      set: { payload: sql`excluded.payload` },
    });
}
