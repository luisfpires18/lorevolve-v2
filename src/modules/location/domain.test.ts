import { it, expect } from 'vitest';
import {
  applyLocation,
  ancestors,
  containedIds,
  children,
  queryLocations,
  locationProfileSchema,
  type LocationChange,
} from './index';
import { type Lore, effectiveFields } from '../lore';
const uuid = () => crypto.randomUUID();
const field = { id: uuid(), kind: 'boolean' as const, required: true, name: 'Coastal' };
const region = { id: uuid(), parentId: null, fields: [field], name: 'Region', trashed: false };
const city = { ...region, id: uuid(), name: 'City', fields: [] };
const port = { ...city, id: uuid(), name: 'Port', parentId: city.id };
const empty: Lore = { types: [region, city, port], entries: [] };
const save = (state: Lore, change: LocationChange) => applyLocation(state, change, []);
const place = (name: string, parentId: string | null) => ({
  op: 'entry' as const,
  id: uuid(),
  name,
  create: true,
  profile: { aliases: [name + ' alias'], status: 'Canon' as const, parentId },
  typeId: port.id,
  values: {},
  fields: [],
  description: [],
});
const world = { ...place('World', null), typeId: region.id, values: { [field.id]: false } };
const town = place('Town', world.id),
  house = place('House', town.id);
const state = [world, town, house].reduce<Lore>(save, empty);
function move(item: ReturnType<typeof place>, parentId: string | null) {
  return { ...item, create: false, profile: { ...item.profile, parentId } };
}
it('keeps type inheritance separate from active containment, aliases and exact field filters', () => {
  expect(effectiveFields(state, port.id)).toEqual([]);
  expect(ancestors(state, house.id).map((e) => e.id)).toEqual([world.id, town.id]);
  expect(children(state, world.id).map((e) => e.id)).toEqual([town.id]);
  expect(queryLocations(state, { ancestorId: town.id, typeId: city.id })).toMatchObject({
    total: 2,
  });
  expect(queryLocations(state, { parentId: null, filters: { [field.id]: false } })).toMatchObject({
    total: 1,
  });
  expect(queryLocations(state, { q: 'WN ALIAS', status: 'Canon', parentId: world.id }).total).toBe(
    1,
  );
  expect(queryLocations(save(state, move(house, null)), { parentId: null }).total).toBe(2);
  expect(() => queryLocations(state, { ancestorId: uuid() })).toThrow();
  expect(locationProfileSchema.safeParse({ ...house.profile, age: 1 }).success).toBe(false);
});
it('prevents loops through Trash and restores links without inventing a replacement parent', () => {
  const trash = save(state, { op: 'trash', id: town.id });
  expect(containedIds(trash, world.id)).toEqual(new Set([world.id, town.id, house.id]));
  expect(ancestors(trash, house.id)).toEqual([]);
  for (const parent of [house.id, world.id, town.id, uuid()])
    expect(() => save(trash, move(world, parent))).toThrow();
  expect(() => save(trash, place('New', town.id))).toThrow();
  const renamed = save(trash, { ...house, create: false, name: 'Villa' });
  expect(ancestors(save(renamed, { op: 'restore', id: town.id }), house.id)).toHaveLength(2);
  const erased = save(renamed, { op: 'erase', id: town.id });
  expect(ancestors(erased, house.id)).toEqual([]);
  expect(ancestors(save(erased, move(house, world.id)), house.id)).toHaveLength(1);
});
it('handles deep chains iteratively and rejects invalid mentions', () => {
  let tree = state;
  let leaf = house;
  for (let n = 0; n < 100; n++) {
    leaf = place(String(n), leaf.id);
    tree = save(tree, leaf);
  }
  expect(ancestors(tree, leaf.id)).toHaveLength(102);
  expect(() => save(tree, move(world, leaf.id))).toThrow();
  expect(() => save(tree, { ...move(leaf, null), description: [{ mention: house.id }] })).toThrow();
});
