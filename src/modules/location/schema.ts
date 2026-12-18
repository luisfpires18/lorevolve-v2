import { primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// A separate key space for location types, profiles and erased ID reservations.
export const locations = sqliteTable(
  'location_record',
  {
    universeId: text('universe_id').notNull(),
    ownerId: text('owner_id').notNull(),
    id: text('id').notNull(),
    payload: text('payload'),
  },
  (t) => [primaryKey({ columns: [t.universeId, t.ownerId, t.id] })],
);
