/// <reference types="vite/client" />
import { sql } from 'drizzle-orm';
import { beforeAll, expect, it } from 'vitest';
import { db } from '../../platform/db';
import { createUniverse, listUniverses, readUniverse } from './operations';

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

it('reads an existing universe by ID', async () => {
  expect(await readUniverse(owner, legacy)).toMatchObject({
    name: 'Legacy',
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
  expect(await readUniverse(owner, first.id)).toEqual(first);
});

it.each([{ name: ' ' }, { name: 'a'.repeat(101) }, { name: 'abc', ownerId: 'another' }])(
  'rejects invalid creation %o',
  async (input) => {
    await expect(createUniverse(owner, input)).rejects.toThrow();
  },
);
