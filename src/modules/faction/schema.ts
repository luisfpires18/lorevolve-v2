import { primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// A separate key space for faction types, profiles and erased ID reservations.
export const factions = sqliteTable(
  'faction_record',
  {
    universeId: text('universe_id').notNull(),
    ownerId: text('owner_id').notNull(),
    id: text('id').notNull(),
    payload: text('payload'),
  },
  (t) => [primaryKey({ columns: [t.universeId, t.ownerId, t.id] })],
);
