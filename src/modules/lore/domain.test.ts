import { describe, expect, it } from 'vitest';
import {
  apply,
  backlinks,
  changeSchema,
  effectiveFields,
  query,
  querySchema,
  queryTrash,
  queryTypes,
  type Change,
  type Definition,
  type Lore,
} from './index';
import { z } from 'zod';

const uuid = () => crypto.randomUUID();
const field = (name: string, kind: Definition['kind']): Definition => ({
  id: uuid(),
  name,
  kind,
  required: true,
});
const mass = field('Weight', 'number');
const sealed = field('Sealed', 'boolean');
const rune = { ...field('Rune', 'choice'), options: ['Ash', 'Storm'] };
const finder = field('First keeper', 'text');

function type(
  name: string,
  parentId: string | null = null,
  fields: Definition[] = [],
): Extract<Change, { op: 'type' }> {
  return { op: 'type', create: true, id: uuid(), name, parentId, fields };
}
const empty: Lore = { types: [], entries: [] };
const weapon = type('Weapon', null, [mass]);
const sword = type('Sword', weapon.id, [sealed]);
const great = type('Greatsword', sword.id, [rune]);
const branch = [weapon, sword, great].reduce(apply, empty);
function blade(name: string): Extract<Change, { op: 'entry' }> {
  return {
    op: 'entry',
    id: uuid(),
    name,
    create: true,
    typeId: great.id,
    fields: [],
    description: [],
    values: { [mass.id]: 0, [sealed.id]: false, [rune.id]: 'Storm' },
  };
}
const star = {
  ...blade('Starfall'),
  fields: [finder],
  values: { ...blade('').values, [finder.id]: 'Kestrel' },
};
const catalogue = apply(branch, star);
const edit = { ...star, create: false };
const trash = (id: string): Change => ({ op: 'trash', id });
const restore = (id: string): Change => ({ op: 'restore', id });
const erase = (id: string): Change => ({ op: 'erase', id });

describe('type inheritance', () => {
  it('exposes strict transport schemas without trusting image identifiers or arbitrary fields', () => {
    expect(z.toJSONSchema(changeSchema, { io: 'input' })).toHaveProperty('oneOf');
    expect(z.toJSONSchema(querySchema, { io: 'input' })).toHaveProperty('properties');
    expect(changeSchema.safeParse({ ...star, image: uuid() }).success).toBe(false);
    expect(changeSchema.safeParse({ ...sword, groupId: uuid() }).success).toBe(false);
    expect(changeSchema.safeParse({ op: 'image', id: star.id, image: uuid() }).success).toBe(false);
    expect(() => apply(catalogue, star)).toThrow(/in use/);
    expect(() => apply(branch, edit)).toThrow(/active/);
  });
  it('resolves arbitrary depth and rejects direct and indirect cycles', () => {
    let state = branch;
    let last = great.id;
    for (let i = 0; i < 120; i++) {
      const next = type('Line ' + String(i), last);
      state = apply(state, next);
      last = next.id;
    }
    expect(effectiveFields(state, last)).toEqual([mass, sealed, rune]);
    for (const parentId of [last, weapon.id])
      expect(() => apply(state, { ...weapon, create: false, parentId })).toThrow(/ancestor/);
    expect(() => apply(state, type('Relic', uuid()))).toThrow(/active/);
  });
  it('rejects duplicate siblings only and filters by exact parent', () => {
    expect(() => apply(branch, type(' sword ', weapon.id))).toThrow(/name/);
    const state = apply(branch, type('Sword'));
    expect(queryTypes(state, { parentId: null, q: 'SWORD' }).total).toBe(1);
    expect(queryTypes(state, { q: 'sword', limit: 1, offset: 1 })).toMatchObject({
      total: 3,
      items: [{ name: 'Sword' }],
    });
    expect(() => queryTypes(state, { parentId: uuid() })).toThrow();
  });
  it('rejects conflicting names or IDs, including collisions introduced by a parent', () => {
    expect(() => apply(branch, type('Relic', null, [mass]))).toThrow(/unique/);
    expect(() =>
      apply(branch, { ...weapon, create: false, fields: [mass, field('RUNE', 'text')] }),
    ).toThrow(/Duplicate/);
    expect(() => apply(branch, { ...star, fields: [field('sealed', 'text')] })).toThrow(
      /Duplicate/,
    );
    const choices = { ...rune, options: ['Storm', ' storm '] };
    expect(() => apply(branch, { ...great, create: false, fields: [choices] })).toThrow(
      /duplicate/,
    );
  });
  it('validates changed schemas against all active descendants before publishing', () => {
    const changes = [
      { ...weapon, fields: [] },
      { ...weapon, fields: [mass, field('Smith', 'text')] },
      { ...weapon, fields: [{ ...mass, kind: 'text' as const }] },
      { ...great, fields: [{ ...rune, options: ['Ash'] }] },
      { ...sword, parentId: null },
    ];
    for (const change of changes)
      expect(() => apply(catalogue, { ...change, create: false })).toThrow(/Starfall/);
    const newMass = { ...mass, name: 'Burden' };
    const updated = apply(catalogue, { ...weapon, create: false, fields: [newMass] });
    const branchType = type('Forged', weapon.id, [{ ...field('Temper', 'text'), required: false }]);
    const moved = apply(apply(updated, branchType), {
      ...sword,
      create: false,
      parentId: branchType.id,
    });
    expect(effectiveFields(moved, great.id)).toEqual([newMass, ...branchType.fields, sealed, rune]);
    expect(moved.entries[0]?.values).toEqual(star.values);
    expect(effectiveFields(catalogue, great.id)).toEqual([mass, sealed, rune]);
  });
});

describe('entry values and search', () => {
  it('enforces value kinds and required fields while accepting false and zero', () => {
    for (const values of [
      {},
      { ...star.values, [mass.id]: '0' },
      { ...star.values, [sealed.id]: 0 },
      { ...star.values, [rune.id]: 'Mist' },
      { ...star.values, [finder.id]: ' ' },
    ])
      expect(() => apply(branch, { ...star, values })).toThrow();
    expect(() => apply(catalogue, { ...edit, fields: [], values: blade('').values })).toThrow(
      /Clear/,
    );
    const day = field('Found', 'date');
    const notes = field('Inscription', 'multiline');
    const input = {
      ...star,
      fields: [finder, day, notes],
      values: { ...star.values, [day.id]: '2026-02-29', [notes.id]: 'a\nb' },
    };
    expect(() => apply(branch, input)).toThrow(/date/);
    const saved = apply(branch, { ...input, values: { ...input.values, [day.id]: '2024-02-29' } });
    expect(saved.entries[0]?.values[notes.id]).toBe('a\nb');
    expect(() => apply(saved, { ...blade('Winter'), fields: [finder] })).toThrow(/unique/);
    expect(() => apply(saved, { ...blade('Winter'), values: star.values })).toThrow();
  });
  it('removes only explicitly selected local values, including during a type change', () => {
    const newRune = { ...rune, id: uuid() };
    const next = type('Shortsword', sword.id, [newRune]);
    const removal = {
      ...edit,
      fields: [],
      values: blade('').values,
      removedFieldIds: [finder.id],
    };
    expect(changeSchema.safeParse(removal).success).toBe(false);
    const saved = apply(catalogue, removal).entries[0];
    expect(saved?.fields).toEqual([]);
    expect(saved?.values).toEqual(removal.values);
    expect(catalogue.entries[0]?.values).toEqual(star.values);
    const moved = apply(apply(catalogue, next), { ...removal, typeId: next.id }).entries[0];
    expect(moved?.values).toEqual({
      [mass.id]: 0,
      [sealed.id]: false,
      [newRune.id]: 'Storm',
    });
    for (const invalid of [
      { ...removal, removedFieldIds: [mass.id] },
      { ...removal, removedFieldIds: [uuid()] },
      { ...removal, values: star.values },
      { ...removal, fields: [{ ...finder, kind: 'number' as const }] },
      { ...removal, typeId: sword.id },
    ])
      expect(() => apply(catalogue, invalid)).toThrow();
  });
  it('remaps compatible fields by kind and name on type changes and never drops a stored value', () => {
    const newRune = { ...rune, id: uuid() };
    const other = type('Shortsword', sword.id, [newRune]);
    const changed = apply(apply(catalogue, other), { ...edit, typeId: other.id, values: {} });
    expect(changed.entries[0]?.values).toEqual({
      [newRune.id]: 'Storm',
      [sealed.id]: false,
      [mass.id]: 0,
      [finder.id]: 'Kestrel',
    });
    expect(() => apply(catalogue, { ...edit, typeId: sword.id, values: {} })).toThrow(/Rune/);
    expect(() =>
      apply(apply(catalogue, other), {
        ...edit,
        typeId: other.id,
        values: { [newRune.id]: 'Ash' },
      }),
    ).toThrow(/Two/);
  });
  it('uses stable page boundaries on ties, exact typed filters and subtree search', () => {
    const second = blade('Starfall');
    const state = apply(apply(catalogue, second), blade('Thorn'));
    const search = {
      q: 'STar',
      typeId: weapon.id,
      filters: { [mass.id]: 0, [sealed.id]: false, [rune.id]: 'Storm' },
      limit: 1,
    };
    const first = query(state, search);
    const next = query(state, { ...search, offset: 1 });
    expect(first.total).toBe(2);
    expect(first.items).not.toEqual(next.items);
    expect(query(state, { ...search, sort: 'desc' })).toEqual(next);
    expect(query(state, { filters: { [finder.id]: 'Kestrel' } }).total).toBe(1);
    expect(query(state, { filters: { [sealed.id]: true } }).items).toEqual([]);
    expect(query(apply(state, trash(second.id)), search).total).toBe(1);
    expect(() => query(empty, search)).toThrow();
    for (const bad of [
      { limit: 101 },
      { limit: 0 },
      { offset: -1 },
      { filters: { [uuid()]: true } },
      { filters: { [mass.id]: '0' } },
    ])
      expect(() => query(state, bad)).toThrow();
  });
});

describe('structured mentions', () => {
  it('recomputes incoming links and retains unavailable links without allowing new ones', () => {
    const target = blade('Lodestone');
    const mentioned = {
      ...edit,
      description: [{ text: 'Named for ', bold: true }, { mention: target.id }],
    };
    expect(() => apply(catalogue, mentioned)).toThrow(/active/);
    const linked = apply(apply(catalogue, target), mentioned);
    const renamed = apply(linked, { ...target, create: false, name: 'Axis' });
    expect(backlinks(renamed, target.id).map((e) => e.id)).toEqual([star.id]);
    expect(backlinks(apply(renamed, edit), target.id)).toEqual([]);
    const gone = apply(renamed, trash(target.id));
    expect(backlinks(gone, target.id)).toEqual([]);
    expect(() =>
      apply(gone, {
        ...mentioned,
        description: [...mentioned.description, { mention: target.id }],
      }),
    ).toThrow();
    const updated = apply(gone, { ...mentioned, name: 'Dawn' });
    expect(backlinks(apply(updated, restore(target.id)), target.id)[0]?.name).toBe('Dawn');
    expect(apply(apply(updated, erase(target.id)), mentioned).entries[0]?.description).toEqual(
      mentioned.description,
    );
  });
});

describe('recovery', () => {
  it('protects active dependents and restores nested types, images and local fields', () => {
    expect(() => apply(catalogue, trash(great.id))).toThrow(/Starfall/);
    expect(() => apply(catalogue, trash(sword.id))).toThrow(/Greatsword/);
    expect(() => apply(catalogue, erase(star.id))).toThrow(/Trash/);
    const image = uuid();
    const illustrated = apply(catalogue, { op: 'image', id: star.id, image });
    const state = [star, great, sword, weapon].map((r) => trash(r.id)).reduce(apply, illustrated);
    expect(queryTrash(state, { limit: 2 })).toMatchObject({ total: 4 });
    expect(queryTypes(state, {}).total).toBe(0);
    expect(() => apply(state, restore(star.id))).toThrow();
    expect(() => apply(state, restore(great.id))).toThrow();
    const restored = [weapon, sword, great, star].map((r) => restore(r.id)).reduce(apply, state);
    expect(restored).toEqual(illustrated);
  });
  it('protects the old definition IDs while recovering to a freshly created replacement', () => {
    const state = [trash(star.id), trash(great.id), erase(great.id)].reduce(apply, catalogue);
    expect(() => apply(state, type('Unrelated', null, [rune]))).toThrow(/unique/);
    const fields = [mass, sealed, rune].map((f) => ({ ...f, id: uuid() }));
    const replacement = type('Greatsword', null, fields);
    const restored = apply(apply(state, replacement), {
      op: 'restore',
      id: star.id,
      typeId: replacement.id,
    });
    const values = restored.entries[0]?.values;
    expect(fields.map((f) => values?.[f.id])).toEqual([0, false, 'Storm']);
    expect(values?.[finder.id]).toBe('Kestrel');
  });
  it('requires compatible mapping when a type is erased and rejects incomplete or ambiguous mappings', () => {
    const erased = [trash(star.id), trash(great.id), erase(great.id)].reduce(apply, catalogue);
    expect(erased.entries[0]?.snapshot).toEqual({
      name: 'Greatsword',
      fields: [mass, sealed, rune],
    });
    const newRune = { ...rune, id: uuid(), name: 'Glyph' };
    const newType = type('Relic', sword.id, [newRune]);
    const state = apply(erased, newType);
    const recover = { op: 'restore' as const, id: star.id, typeId: newType.id };
    expect(() => apply(state, recover)).toThrow(/Rune/);
    expect(() => apply(state, { ...recover, mapping: { [rune.id]: sealed.id } })).toThrow();
    expect(() => apply(state, { ...recover, mapping: { [uuid()]: newRune.id } })).toThrow();
    const restored = apply(state, { ...recover, mapping: { [rune.id]: newRune.id } });
    expect(restored.entries[0]?.values[newRune.id]).toBe('Storm');
    expect(restored.entries[0]?.values[finder.id]).toBe('Kestrel');
    expect(queryTrash(state, {}).total).toBe(1);
  });
});
