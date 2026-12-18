import { expect, it } from 'vitest';
import { z } from 'zod';
import { apply, type Lore, type Entry, type Definition } from '../lore';
import {
  applyCharacter,
  queryCharacters,
  characterChangeSchema,
  characterQuerySchema,
  statuses,
  profileSchema,
  isCharacter,
  type CharacterChange,
  type Profile,
} from './index';

const uuid = () => crypto.randomUUID();
const empty: Lore = { types: [], entries: [] };
const level: Definition = { id: uuid(), name: 'Level', kind: 'number', required: true };
const parent = {
  op: 'type' as const,
  name: 'Traveler',
  id: uuid(),
  parentId: null,
  fields: [level],
  create: true,
};
const child = { ...parent, id: uuid(), name: 'Guide', parentId: parent.id, fields: [] };
const state = applyCharacter(applyCharacter(empty, parent, []), child, []);
const profile: Profile = { aliases: ['North'], status: 'Idea', age: 0 };
const create: Extract<CharacterChange, { op: 'entry' }> = {
  op: 'entry',
  id: uuid(),
  typeId: child.id,
  create: true,
  name: 'Avery',
  profile,
  description: [],
  fields: [],
  values: { [level.id]: 0 },
};

it('enforces a distinct strict profile, allowing only supported statuses and explicit chronology', () => {
  expect(z.toJSONSchema(characterChangeSchema, { io: 'input' })).toHaveProperty('oneOf');
  for (const status of statuses)
    expect(profileSchema.parse({ aliases: [], status })).toEqual({ aliases: [], status });
  for (const extra of [
    { status: 'Unknown' },
    { age: -1 },
    { age: 3.5 },
    { aliases: [' ', 'A'] },
    { aliases: ['West', ' WEST '] },
    { birth: '2025-02-29' },
    { birth: '10', death: '9' },
    { birth: '-10', death: '-11' },
    { birth: '2024-02-29', death: '2024-02-28' },
    { hair: 'unspecified' },
  ])
    expect(profileSchema.safeParse({ ...profile, ...extra }).success).toBe(false);
  for (const dates of [
    { birth: '-1', death: '0' },
    { birth: '2024-02-29', death: '2024' },
  ])
    expect(profileSchema.parse({ ...profile, ...dates })).toMatchObject(dates);
  expect(characterChangeSchema.safeParse({ ...create, profile: undefined }).success).toBe(false);
  expect(
    characterChangeSchema.safeParse({ op: 'image', id: create.id, image: uuid() }).success,
  ).toBe(false);
  expect(() => apply(state, create)).toThrow();
});

it('matches aliases and statuses before ordering and paging, preserving shared subtree and typed filters', () => {
  let records = applyCharacter(state, create, []);
  for (const status of ['Draft', 'Canon'] as const) {
    records = applyCharacter(
      records,
      { ...create, name: status, id: uuid(), profile: { ...profile, status } },
      [],
    );
  }
  const filters = { q: 'nOrtH', typeId: parent.id, filters: { [level.id]: 0 }, limit: 1 };
  expect(queryCharacters(records, filters)).toMatchObject({
    total: 3,
    items: [{ name: create.name }],
  });
  expect(queryCharacters(records, { ...filters, offset: 1 }).items[0]?.name).toBe('Canon');
  expect(queryCharacters(records, { ...filters, sort: 'desc' }).items[0]?.name).toBe('Draft');
  expect(queryCharacters(records, { ...filters, status: 'Canon' })).toMatchObject({
    total: 1,
    items: [{ name: 'Canon' }],
  });
  expect(queryCharacters(records, { q: 'avery' }).total).toBe(1);
  expect(characterQuerySchema.safeParse({ status: 'Unsettled' }).success).toBe(false);
  expect(() => applyCharacter(records, { ...parent, create: false, fields: [] }, [])).toThrow(
    /affected/,
  );
});

it('resolves new mentions against active Lore only, retaining earlier unavailable links', () => {
  const target: Entry = {
    id: uuid(),
    name: 'North pole',
    fields: [],
    typeId: uuid(),
    description: [],
    values: {},
    image: null,
    trashed: false,
  };
  const link = { ...create, description: [{ mention: target.id }] };
  expect(() => applyCharacter(state, link, [])).toThrow(/active/);
  expect(() => applyCharacter(state, link, [{ ...target, trashed: true }])).toThrow(/active/);
  const records = applyCharacter(state, link, [target]);
  const edit = { ...link, create: false, profile: { ...profile, death: '114' } };
  expect(() =>
    applyCharacter(records, { ...edit, description: [{ mention: create.id }] }, [target]),
  ).toThrow(/active/);
  const saved = applyCharacter(records, edit, []);
  expect(saved.entries[0]).toMatchObject({ profile: edit.profile, description: link.description });
});

it('retains the character profile and portrait through Trash, restoration and removal', () => {
  const id = create.id;
  const records = applyCharacter(state, create, []);
  const original = applyCharacter(records, { op: 'image', id, image: uuid() }, []);
  const trash = applyCharacter(original, { op: 'trash', id }, []);
  expect(queryCharacters(trash, {}).total).toBe(0);
  expect(trash.entries.filter(isCharacter)[0]?.profile).toEqual(profile);
  expect(applyCharacter(trash, { op: 'restore', id }, [])).toEqual(original);
  expect(applyCharacter(trash, { op: 'erase', id }, [])).toEqual(state);
});

it('removes multiple local fields without losing other values or changing the profile', () => {
  const local = { ...level, id: uuid(), name: 'Score' };
  const hidden = { ...level, id: uuid(), name: 'Hidden', kind: 'boolean' as const };
  const kept = { ...level, id: uuid(), name: 'Rank' };
  const values = { ...create.values, [kept.id]: 2 };
  const saved = applyCharacter(
    state,
    {
      ...create,
      fields: [local, hidden, kept],
      values: { ...values, [local.id]: 0, [hidden.id]: false },
    },
    [],
  );
  const edit = { ...create, create: false, fields: [kept], values };
  expect(() => applyCharacter(saved, edit, [])).toThrow(/Clear/);
  const removal = { ...edit, removedFieldIds: [local.id, hidden.id] };
  expect(characterChangeSchema.safeParse(removal).success).toBe(false);
  const result = applyCharacter(saved, removal, []).entries[0];
  expect(result).toMatchObject({ profile, fields: [kept] });
  expect(result?.values).toEqual(values);
});
