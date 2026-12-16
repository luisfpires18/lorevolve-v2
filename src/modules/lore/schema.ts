import { primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// A null payload reserves an erased identifier, without retaining its contents.
export const records = sqliteTable(
  'lore_record',
  {
    universeId: text('universe_id').notNull(),
    ownerId: text('owner_id').notNull(),
    id: text('id').notNull(),
    payload: text('payload'),
  },
  (t) => [primaryKey({ columns: [t.universeId, t.ownerId, t.id] })],
);
