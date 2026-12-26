import { it, expect } from 'vitest';
import {
  applyFaction,
  queryFactions,
  factionChangeSchema,
  factionProfileSchema,
  isFaction,
} from './index';
import { isCharacter } from '../character';
import { isLocation } from '../location';
const uuid = () => crypto.randomUUID();
const profile = { aliases: ['The Circle'], status: 'Canon' };
const field = { id: uuid(), kind: 'number' as const, name: 'Seats', required: true };
const parent = {
  op: 'type' as const,
  id: uuid(),
  name: 'Kingdom',
  parentId: null,
  fields: [field],
  create: true,
};
const child = { ...parent, id: uuid(), parentId: parent.id, name: 'Council', fields: [] };
const initial = applyFaction(applyFaction({ types: [], entries: [] }, parent, []), child, []);
const entry = {
  op: 'entry',
  id: uuid(),
  name: 'Senate',
  create: true,
  typeId: child.id,
  fields: [],
  values: { [field.id]: 8 },
  description: [],
  profile,
};
it('keeps an undated faction distinct and preserves inherited values across type renames', () => {
  const saved = applyFaction(initial, factionChangeSchema.parse(entry), []);
  const renamed = applyFaction(saved, { ...parent, name: 'Realm', create: false }, []);
  const result = queryFactions(renamed, {
    typeId: parent.id,
    status: 'Canon',
    q: 'circle',
    filters: { [field.id]: 8 },
  });
  expect(result).toMatchObject({
    total: 1,
    items: [{ id: entry.id, values: entry.values, profile: { ...profile, kind: 'faction' } }],
  });
  expect(result.items.some(isCharacter)).toBe(false);
  expect(result.items.some(isLocation)).toBe(false);
  expect(result.items.every(isFaction)).toBe(true);
  expect(queryFactions(renamed, { status: 'Idea' }).total).toBe(0);
  const trash = applyFaction(renamed, { op: 'trash', id: entry.id }, []);
  expect(queryFactions(trash, {}).total).toBe(0);
  expect(queryFactions(applyFaction(trash, { op: 'restore', id: entry.id }, []), {})).toEqual(
    result,
  );
});
it('preserves date precision and rejects invalid faction profiles', () => {
  for (const extra of [
    { founded: '-4', dissolved: '-5' },
    { founded: '2025-02-29' },
    { founded: '2024-02-29', dissolved: '2024-02-28' },
    { age: 13 },
    { parentId: null },
    { aliases: ['Council', ' COUNCIL '] },
  ]) {
    expect(factionProfileSchema.safeParse({ ...profile, ...extra }).success).toBe(false);
  }
  for (const dates of [
    { founded: '-10', dissolved: '0' },
    { founded: '2024-02-29', dissolved: '2024' },
    { dissolved: '+250' },
  ])
    expect(factionProfileSchema.parse({ ...profile, ...dates })).toMatchObject(dates);
});
