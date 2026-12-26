/// <reference types="vite/client" />
import { sql } from 'drizzle-orm';
import { beforeAll, expect, it } from 'vitest';
import { db } from '../../platform/db';
import { grantConnection } from './connections';
import { readLore, saveLore } from './lore';
import { proposeLore } from './lore-review';
import { createUniverse } from './operations';
import { incomingMentions } from './mentions';
import { decideChanges, listChanges, setAutoApprove } from './review';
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
it('rejects oversized removal and restore batches before any writes', async () => {
  const { id } = await createUniverse(owner, { name: 'Bulk recovery' });
  const locations = Array.from({ length: 101 }, (_, index) => ({
    ...entry,
    id: uuid(),
    name: 'Place ' + String(index),
  }));
  const first = await saveLore(owner, id, 1, [type, ...locations.slice(0, 51)], 'location');
  expect(first.errors).toEqual([]);
  const second = await saveLore(owner, id, first.version, locations.slice(51), 'location');
  expect(second.errors).toEqual([]);
  let version = second.version;
  for (const op of ['trash', 'restore', 'erase']) {
    const changes = locations.map(({ id }) => ({ id, op }));
    const before = await readLore(owner, id, 'location');
    const invalid = await saveLore(owner, id, version, changes, 'location');
    expect(invalid.errors).toEqual(['101 selected. Select up to 100 records at a time.']);
    expect(await readLore(owner, id, 'location')).toEqual(before);
    const valid = await saveLore(owner, id, version, changes.slice(0, 100), 'location');
    expect(valid.errors).toEqual([]);
    const final = await saveLore(owner, id, valid.version, changes.slice(100), 'location');
    expect(final.errors).toEqual([]);
    version = final.version;
    if (op === 'erase') expect(final.state.entries).toHaveLength(0);
    else
      expect(final.state.entries.filter((e) => e.trashed)).toHaveLength(op === 'trash' ? 101 : 0);
  }
}, 30000);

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

it('reports scoped cross-collection impact even when a Lore target is in Trash', async () => {
  const { id } = await createUniverse(owner, { name: 'Mention impact' });
  const { connection } = await grantConnection(owner, id, 'Atlas');
  const conn = { id: connection.id, ownerId: owner.id, universeId: id };
  const term = {
    op: 'entry',
    create: true,
    id: uuid(),
    typeId: type.id,
    name: 'Term',
    description: [],
    fields: [],
    values: {},
  };
  const base = await saveLore(owner, id, 1, [type, term]);
  const description = [{ mention: term.id }, { text: ' and ' }, { mention: term.id }];
  const person = { ...entry, name: 'Aster', profile: { status: 'Idea', aliases: [] }, description };
  const c = await saveLore(owner, id, base.version, [type, person], 'character');
  const p = await saveLore(owner, id, c.version, [type, { ...entry, description }], 'location');
  expect(p.errors).toEqual([]);
  const rows = await incomingMentions(owner, id, term.id);
  expect(rows).toMatchObject([
    { domain: 'character', id: entry.id, name: 'Aster', target: term.id, trashed: false },
    { domain: 'location', id: entry.id, name: 'River', target: term.id, trashed: false },
  ]);
  expect(await incomingMentions({ id: uuid() }, id)).toEqual([]);
  expect(await incomingMentions(owner, uuid())).toEqual([]);
  expect(await incomingMentions(owner, id, uuid())).toEqual([]);
  const trashed = await saveLore(owner, id, p.version, [{ op: 'trash', id: term.id }]);
  const proposal = await proposeLore(conn, {
    requestId: uuid(),
    version: trashed.version,
    change: { op: 'erase', id: term.id },
  });
  expect((await listChanges(owner, id))[0]?.before.affected).toEqual([
    'Character · Aster',
    'Location · River',
  ]);
  await decideChanges(owner, id, [proposal.id], 'reject');
  const restored = await saveLore(owner, id, trashed.version, [{ op: 'restore', id: term.id }]);
  expect((await readLore(owner, id, 'location')).targets).toMatchObject([{ id: term.id }]);
  const erased = await saveLore(owner, id, restored.version, [{ op: 'erase', id: term.id }]);
  expect(erased.errors).toEqual([]);
  for (const domain of ['character', 'location'] as const) {
    const read = await readLore(owner, id, domain);
    expect(read.targets).toEqual([]);
    expect(read.state.entries[0]?.description).toEqual(description);
  }
});
