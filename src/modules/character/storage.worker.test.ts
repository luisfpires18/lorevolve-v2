/// <reference types="vite/client" />
import { sql } from 'drizzle-orm';
import { beforeAll, expect, it } from 'vitest';
import { db } from '../../platform/db';
import { assembleLore, loadRecords, storeRecords } from '../lore/server';
import { type Character } from './index';
import { characterUsesImage, loadCharacters, storeCharacters } from './server';

const migrations = import.meta.glob<string>('../../../drizzle/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const uuid = () => crypto.randomUUID();
const owner = uuid();
const universe = uuid();
const id = uuid();
const key = uuid();
const old = {
  types: [],
  entries: [
    {
      id,
      name: 'Old',
      typeId: uuid(),
      description: [],
      fields: [],
      values: {},
      image: null,
      trashed: false,
    },
  ],
};

beforeAll(async () => {
  for (const path of Object.keys(migrations).sort()) {
    if (path.includes('/0009_')) await storeRecords(owner, universe, old, [id], sql`1`);
    for (const statement of (migrations[path] ?? '').split('--> statement-breakpoint'))
      if (statement.trim()) await db.run(sql.raw(statement));
  }
});

it('upgrades a populated Lore catalogue and preserves same-ID entries across guarded character writes', async () => {
  const people = () => loadCharacters(owner, universe);
  const oldRecords = () => loadRecords(owner, universe);
  expect(await people()).toEqual([]);
  expect(assembleLore(await oldRecords()).state).toEqual(old);
  const character: Character = {
    id,
    name: 'Robin',
    typeId: uuid(),
    description: [],
    fields: [],
    values: {},
    image: key,
    trashed: false,
    profile: { aliases: [], status: 'Draft' },
  };
  const state = { types: [], entries: [character] };
  await storeCharacters(owner, universe, state, [id], sql`0`);
  expect(await people()).toEqual([]);
  await storeCharacters(owner, universe, state, [id], sql`1`);
  expect(assembleLore(await people()).state).toEqual(state);
  expect(await loadCharacters(uuid(), universe)).toEqual([]);
  expect(await loadCharacters(owner, uuid())).toEqual([]);
  expect(await characterUsesImage(owner, universe, key, id)).toBe(true);
  expect(await characterUsesImage(owner, universe, key)).toBe(true);
  expect(await characterUsesImage(owner, universe, key, uuid())).toBe(false);
  expect(await characterUsesImage(uuid(), universe, key, id)).toBe(false);
  expect(await characterUsesImage(owner, uuid(), key, id)).toBe(false);
  await storeCharacters(owner, universe, { types: [], entries: [] }, [id], sql`1`);
  expect(await people()).toEqual([{ id, payload: null }]);
  expect(await characterUsesImage(owner, universe, key, id)).toBe(false);
  expect(assembleLore(await oldRecords()).state).toEqual(old);
});
