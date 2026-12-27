/// <reference types="vite/client" />
import { sql } from 'drizzle-orm';
import { beforeAll, expect, it } from 'vitest';
import { db } from '../../platform/db';
import { grantConnection } from './connections';
import { readCollection, saveLore } from './lore';
import { proposeLore } from './lore-review';
import { createUniverse } from './operations';
import { endpoints, readings } from './links';
import { decideChanges } from './review';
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

const person = { ...entry, name: 'Ada', profile: { aliases: ['Scout'], status: 'Canon' } };
const member = { kind: 'member', target: person.id, assignments: [{ rank: 'Captain' }] };
const allegiance = { kind: 'allegiance', target: person.id };
const group = (links: unknown[]) => ({
  ...entry,
  name: 'Assembly',
  profile: { ...entry.profile, links },
});
async function fixture() {
  const { id } = await createUniverse(owner, { name: 'Roster' });
  const saved = await saveLore(owner, id, 1, [type, person], 'character');
  expect(saved.errors).toEqual([]);
  return { id, version: saved.version };
}
it('keeps one membership per pair and derives both readings without unrelated text', async () => {
  const { id, version } = await fixture();
  const second = { ...group([member]), name: 'Court', id: uuid() };
  const result = await saveLore(
    owner,
    id,
    version,
    [type, group([member, allegiance]), second],
    'faction',
  );
  expect(result.errors).toEqual([]);
  const state = (await readCollection(owner, id, 'character')).state;
  const inverse = async () =>
    readings(state, 'character', person.id, await endpoints(owner.id, id, 'character'));
  expect(await inverse()).toHaveLength(3);
  for (const links of [
    [member, member],
    [allegiance, allegiance],
    [{ ...member, target: uuid() }],
  ]) {
    await expect(
      saveLore(owner, id, result.version, [{ ...group(links), create: false }], 'faction').then(
        (r) => r.errors.length > 0,
        () => true,
      ),
    ).resolves.toBe(true);
  }
  const edit = await saveLore(
    owner,
    id,
    result.version,
    [{ ...group([allegiance]), create: false }],
    'faction',
  );
  expect(edit.errors).toEqual([]);
  expect(await inverse()).toHaveLength(2);
  const trash = await saveLore(
    owner,
    id,
    edit.version,
    [{ op: 'trash', id: second.id }],
    'faction',
  );
  expect((await inverse()).filter((r) => r.unavailable)).toHaveLength(1);
  await saveLore(owner, id, trash.version, [{ op: 'restore', id: second.id }], 'faction');
  expect((await inverse()).filter((r) => r.unavailable)).toHaveLength(0);
});
it('erases character links and stales pending membership while the same-ID faction survives', async () => {
  const { id, version } = await fixture();
  const result = await saveLore(owner, id, version, [type, group([member])], 'faction');
  const { connection } = await grantConnection(owner, id, 'Review');
  const conn = { id: connection.id, ownerId: owner.id, universeId: id };
  const change = { ...group([member, allegiance]), create: false };
  const pending = await proposeLore(conn, {
    domain: 'faction',
    change,
    version: result.version,
    requestId: uuid(),
  });
  const erased = await saveLore(
    owner,
    id,
    result.version,
    [{ op: 'erase', id: person.id }],
    'character',
  );
  expect(erased.errors).toEqual([]);
  expect(await decideChanges(owner, id, [pending.id], 'approve')).toMatchObject([
    { status: 'stale' },
  ]);
  expect((await readCollection(owner, id, 'faction')).state.entries).toMatchObject([
    { id: person.id, profile: { links: [] } },
  ]);
});

it('retains shared leadership, rejoining and service when assignments are omitted', async () => {
  const { id, version } = await fixture();
  const other = { ...person, id: uuid(), name: 'Jo' };
  const added = await saveLore(owner, id, version, [other], 'character');
  const terms = [
    { start: '10', end: '15', role: 'Scout' },
    { start: '20', rank: 'Captain', leader: true },
    { start: '20', role: 'Advisor' },
  ];
  const first = { ...member, assignments: terms };
  const next = { ...member, target: other.id, assignments: [{ leader: true }] };
  const result = await saveLore(owner, id, added.version, [type, group([first, next])], 'faction');
  expect(result.errors).toEqual([]);
  const edit = await saveLore(
    owner,
    id,
    result.version,
    [{ ...group([{ kind: 'member', target: person.id }, next]), create: false }],
    'faction',
  );
  expect(edit.state.entries[0]).toMatchObject({ profile: { links: [first, next] } });
  const state = (await readCollection(owner, id, 'character')).state;
  const rows = readings(state, 'character', person.id, await endpoints(owner.id, id, 'character'));
  expect(rows).toMatchObject([{ assignments: terms }]);
});

it('keeps political roles independent and retires only the erased collection endpoint', async () => {
  const { id, version } = await fixture();
  const port = { ...entry, id: uuid(), name: 'Port' };
  const start = await saveLore(owner, id, version, [type, entry, port], 'location');
  const capital = { kind: 'capital', target: entry.id },
    hq = { kind: 'headquarters', target: entry.id },
    land = { kind: 'territory', target: entry.id };
  const result = await saveLore(
    owner,
    id,
    start.version,
    [type, group([member, capital, hq, land])],
    'faction',
  );
  expect(result.errors).toEqual([]);
  const inverse = async () =>
    readings(start.state, 'location', entry.id, await endpoints(owner.id, id, 'location'));
  expect(await inverse()).toHaveLength(3);
  const moved = await saveLore(
    owner,
    id,
    result.version,
    [{ ...group([member, capital, { ...hq, target: port.id }, land]), create: false }],
    'faction',
  );
  expect(await inverse()).toHaveLength(2);
  const { connection } = await grantConnection(owner, id, 'Review');
  const conn = { id: connection.id, ownerId: owner.id, universeId: id };
  const pending = await proposeLore(conn, {
    domain: 'faction',
    change: { ...group([capital]), create: false },
    version: moved.version,
    requestId: uuid(),
  });
  const erased = await saveLore(
    owner,
    id,
    moved.version,
    [{ op: 'erase', id: entry.id }],
    'location',
  );
  expect(erased.errors).toEqual([]);
  expect(await decideChanges(owner, id, [pending.id], 'approve')).toMatchObject([
    { status: 'stale' },
  ]);
  expect((await readCollection(owner, id, 'faction')).state.entries).toMatchObject([
    { id: person.id, profile: { links: [member, { ...hq, target: port.id }] } },
  ]);
  expect(erased.state.entries).toMatchObject([{ id: port.id }]);
});
