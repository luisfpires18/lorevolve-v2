import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

// Account IDs come from authenticated actors. The account schema stays private.
export const universes = sqliteTable(
  'universe',
  {
    id: text('id').primaryKey(),
    ownerId: text('owner_id').notNull(),
    name: text('name').notNull(),
    autoApprove: integer('auto_approve', { mode: 'boolean' }).notNull().default(false),
    accent: text('accent'),
    coverKey: text('cover_key'),
    iconKey: text('icon_key'),
    description: text('description').notNull().default(''),
    version: integer('version').notNull().default(1),
    loreVersion: integer('lore_version').notNull().default(1),
    loreWrite: text('lore_write'),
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

export const proposals = sqliteTable(
  'proposal',
  {
    id: text('id').primaryKey(),
    universeId: text('universe_id')
      .notNull()
      .references(() => universes.id),
    actorId: text('actor_id').notNull(),
    connectionId: text('connection_id')
      .notNull()
      .references(() => mcpConnections.id),
    requester: text('requester').notNull(),
    batchId: text('batch_id').notNull(),
    requestId: text('request_id').notNull(),
    status: text('status').notNull(),
    kind: text('kind').notNull(),
    before: text('before').notNull(),
    after: text('after').notNull(),
    version: integer('version').notNull(),
    createdAt: integer('created_at').notNull(),
    decidedAt: integer('decided_at'),
    decisionId: text('decision_id'),
  },
  (t) => [
    uniqueIndex('proposal_retry_idx').on(t.connectionId, t.requestId),
    index('proposal_universe_idx').on(t.universeId, t.createdAt),
  ],
);
