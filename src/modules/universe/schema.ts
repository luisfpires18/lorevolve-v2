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
export const mcpConnections = sqliteTable(
  'mcp_connection',
  {
    id: text('id').primaryKey(),
    ownerId: text('owner_id').notNull(),
    universeId: text('universe_id')
      .notNull()
      .references(() => universes.id),
    name: text('name').notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    createdAt: integer('created_at').notNull(),
    revokedAt: integer('revoked_at'),
  },
  (t) => [index('connection_universe_idx').on(t.universeId, t.ownerId)],
);
