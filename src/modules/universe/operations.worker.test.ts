/// <reference types="vite/client" />
import { sql } from 'drizzle-orm';
import { beforeAll, expect, it } from 'vitest';
import { db } from '../../platform/db';
import { createUniverse, listUniverses, readUniverse, updateUniverse } from './operations';

const migrations = import.meta.glob<string>('../../../drizzle/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const owner = { id: 'owner' };
const other = { id: 'other' };
const legacy = crypto.randomUUID();

beforeAll(async () => {
  for (const name of Object.keys(migrations).sort()) {
    for (const statement of (migrations[name] ?? '').split('--> statement-breakpoint')) {
      await db.run(sql.raw(statement));
    }
    if (name.endsWith('/0003_universes.sql')) {
      await db.run(
        sql`insert into universe(id, owner_id, name) values (${legacy}, 'owner', 'Legacy')`,
      );
    }
  }
});

it('upgrades an existing universe with review enabled and no colour override', async () => {
  expect(await readUniverse(owner, legacy)).toMatchObject({
    name: 'Legacy',
    autoApprove: false,
    accent: null,
    coverKey: null,
    iconKey: null,
    version: 1,
  });
});

it('keeps duplicate names distinct and lists only owned universes', async () => {
  const first = await createUniverse(owner, { name: '  Atlas ' });
  const second = await createUniverse(owner, { name: 'Atlas' });
  const foreign = await createUniverse(other, { name: 'Atlas' });
  expect(first.name).toBe('Atlas');
  expect(first.id).not.toBe(second.id);
  expect(await listUniverses(owner)).toEqual(expect.arrayContaining([first, second]));
  expect(await listUniverses(other)).toEqual([foreign]);
  expect(await readUniverse(owner, foreign.id)).toBeNull();
  expect(await readUniverse(owner, first.name)).toBeNull();
  expect(await updateUniverse(other, first.id, first.version, { name: 'Changed' })).toBeNull();
  expect(await readUniverse(owner, first.id)).toEqual(first);
});

it.each([{ name: ' ' }, { name: 'a'.repeat(101) }, { name: 'abc', ownerId: 'another' }])(
  'rejects invalid creation %o',
  async (input) => {
    await expect(createUniverse(owner, input)).rejects.toThrow();
  },
);

it('preserves the immutable ID across edits and rejects stale versions', async () => {
  const original = await createUniverse(owner, { name: 'Atlas' });
  const patch = { name: 'Terra', description: 'New', accent: '#AABBCC' };
  const saved = await updateUniverse(owner, original.id, 1, patch);
  expect(saved).toEqual({ ...original, ...patch, version: 2, accent: '#aabbcc' });
  expect(await updateUniverse(owner, original.id, 1, { name: 'Race' })).toBeNull();
  expect(await readUniverse(owner, original.id)).toEqual(saved);
  expect(await updateUniverse(owner, original.id, 2, { accent: null })).toMatchObject({
    accent: null,
    version: 3,
  });
});

it.each([
  {},
  { name: ' ' },
  { accent: '#bad' },
  { description: 'x'.repeat(2001) },
  { autoApprove: true },
  { coverKey: 'foreign' },
  { iconKey: null },
  { ownerId: 'other' },
])('rejects invalid metadata %o', async (patch) => {
  await expect(updateUniverse(owner, legacy, 1, patch)).rejects.toThrow();
});
