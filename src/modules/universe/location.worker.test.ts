/// <reference types="vite/client" />
import { sql } from 'drizzle-orm';
import { beforeAll, expect, it } from 'vitest';
import { db } from '../../platform/db';
import { grantConnection } from './connections';
import { readLore, saveLore } from './lore';
import { proposeLore } from './lore-review';
import { createUniverse } from './operations';
import { decideChanges, setAutoApprove } from './review';
const migrations = import.meta.glob<string>('../../../drizzle/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
});
beforeAll(async () => {
  for (const path of Object.keys(migrations).sort())
    for (const statement of (migrations[path] ?? '').split('--> statement-breakpoint'))
      if (statement.trim()) await db.run(sql.raw(statement));
});
const uuid = () => crypto.randomUUID();
const owner = { id: uuid() };
const type = {
  op: 'type' as const,
  create: true,
  name: 'Place',
  id: uuid(),
  parentId: null,
  fields: [],
};
const entry = {
  op: 'entry' as const,
  create: true,
  id: uuid(),
  typeId: type.id,
  name: 'River',
  values: {},
  fields: [],
  description: [],
  profile: { aliases: [], status: 'Idea' as const, parentId: null },
};
it('isolates scoped rows and recovers after partial failure without rewriting Characters', async () => {
  const a = await createUniverse(owner, { name: 'A' });
  const b = await createUniverse(owner, { name: 'B' });
  await saveLore(owner, a.id, 1, [type], 'character');
  const before = await readLore(owner, a.id, 'character');
  const foreign = { ...entry, id: uuid() };
  await saveLore(owner, b.id, 1, [type, foreign], 'location');
  const invalid = { ...entry, id: uuid(), profile: { ...entry.profile, parentId: foreign.id } };
  const result = await saveLore(owner, a.id, 2, [type, invalid, entry], 'location');
  expect(result.errors).toHaveLength(1);
  expect(result.state.entries).toMatchObject([{ id: entry.id }]);
  expect((await readLore(owner, a.id, 'character')).state).toEqual(before.state);
  await expect(readLore({ id: uuid() }, a.id, 'location')).rejects.toThrow();
  expect(
    (await saveLore(owner, a.id, 3, [{ ...invalid, profile: entry.profile }], 'location')).errors,
  ).toEqual([]);
});
it('reviews location changes, rechecks revisions and protects permanent erasure', async () => {
  const { id } = await createUniverse(owner, { name: 'Review' });
  const { connection } = await grantConnection(owner, id, 'Atlas');
  const conn = { id: connection.id, ownerId: owner.id, universeId: id };
  const input = { domain: 'location' as const, version: 1, requestId: uuid(), change: type };
  const p = await proposeLore(conn, input);
  expect(p.status).toBe('pending');
  await decideChanges(owner, id, [p.id], 'reject');
  expect((await readLore(owner, id, 'location')).state.types).toEqual([]);
  await setAutoApprove(owner, id, true);
  expect((await proposeLore(conn, { ...input, requestId: uuid() })).status).toBe('automatic');
  expect((await proposeLore(conn, { ...input, requestId: uuid(), change: entry })).status).toBe(
    'stale',
  );
  await saveLore(owner, id, 2, [entry], 'location');
  const erase = {
    ...input,
    version: 3,
    change: { op: 'erase' as const, id: entry.id },
    requestId: uuid(),
  };
  const first = await proposeLore(conn, erase);
  const second = await proposeLore(conn, { ...erase, requestId: uuid() });
  expect(first.status).toBe('pending');
  expect(
    (await decideChanges(owner, id, [first.id, second.id], 'approve')).map((r) => r.status),
  ).toEqual(['approved', 'stale']);
  expect((await saveLore(owner, id, 4, [entry], 'location')).errors[0]).toMatch(
    /permanently deleted/,
  );
});
