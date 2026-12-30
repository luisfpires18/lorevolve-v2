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
    { parentId: 'invalid' },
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

it('moves branches independently of types and protects ancestry through Trash', () => {
  const create = (name: string, parentId: string | null) =>
    factionChangeSchema.parse({ ...entry, id: uuid(), name, profile: { ...profile, parentId } });
  const a = create('Crown', null),
    b = create('Scouts', a.id),
    d = create('Guard', a.id),
    e = create('Patrol', b.id);
  const state = [a, b, d, e].reduce((s, r) => applyFaction(s, r, []), initial);
  const move = (id: string, parentId: string | null) =>
    factionChangeSchema.parse({ ...entry, create: false, id, profile: { ...profile, parentId } });
  expect(queryFactions(state, { parentId: a.id, q: 'circle' }).total).toBe(2);
  const moved = applyFaction(state, move(b.id, d.id), []);
  expect(queryFactions(moved, { ancestorId: d.id }).total).toBe(3);
  expect(queryFactions(moved, { parentId: null }).total).toBe(1);
  const hidden = applyFaction(state, { op: 'trash', id: b.id }, []);
  for (const id of [a.id, b.id, e.id, uuid()])
    expect(() => applyFaction(hidden, move(a.id, id), [])).toThrow();
  expect(() => applyFaction(hidden, move(e.id, b.id), [])).not.toThrow();
  const erased = applyFaction(hidden, { op: 'erase', id: b.id }, []);
  expect(queryFactions(erased, { parentId: null }).items.map((x) => x.id)).toContain(e.id);
});

it('accepts undated former territory and validates known control dates', () => {
  const valid = (period: object) =>
    factionProfileSchema.safeParse({
      ...profile,
      links: [{ kind: 'territory', target: uuid(), ...period }],
    }).success;
  expect(valid({})).toBe(true);
  expect(valid({ former: true })).toBe(true);
  expect(valid({ former: true, start: '-2', end: '1' })).toBe(true);
  expect(valid({ former: true, start: '2', end: '1' })).toBe(false);
  expect(valid({ end: '1' })).toBe(false);
  expect(valid({ start: '2025-02-29' })).toBe(false);
});

it('rejects repeated assignments and reversed known bounds without guessing a day', () => {
  const valid = (assignments: unknown[]) =>
    factionProfileSchema.safeParse({
      ...profile,
      links: [{ kind: 'member', target: uuid(), assignments }],
    }).success;
  expect(valid([])).toBe(false);
  expect(valid([{ start: '-2', end: '-3' }])).toBe(false);
  expect(valid([{ rank: 'Captain' }, { rank: 'Captain', leader: false }])).toBe(false);
  expect(valid([{ start: '2024-12-30', end: '2024' }, { start: '-7' }])).toBe(true);
});
