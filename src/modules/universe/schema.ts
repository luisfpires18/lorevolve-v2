import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// Account IDs come from authenticated actors. The account schema stays private.
export const universes = sqliteTable(
  'universe',
  {
    id: text('id').primaryKey(),
    ownerId: text('owner_id').notNull(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    version: integer('version').notNull().default(1),
  },
  (t) => [index('universe_owner_idx').on(t.ownerId, t.name)],
);
