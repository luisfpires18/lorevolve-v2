import type { Definition, Lore, LoreType } from './model';
import { checkDefinitions, checkEntry, checkNames, folded } from './fields';

function activeTypes(lore: Lore) {
  return new Map(lore.types.filter((t) => !t.trashed).map((type) => [type.id, type]));
}

function lineage(types: Map<string, LoreType>, typeId: string) {
  const result: LoreType[] = [];
  const seen = new Set<string>();
  let next: string | null = typeId;
  while (next !== null) {
    if (seen.has(next)) throw new Error('A type cannot be its own ancestor.');
    const type = types.get(next);
    if (!type) throw new Error('Choose an active type or restore the missing parent.');
    seen.add(next);
    result.push(type);
    next = type.parentId;
  }
  return result.reverse();
}

export function effectiveFields(lore: Lore, typeId: string) {
  return lineage(activeTypes(lore), typeId).flatMap((type) => type.fields);
}

export function descendants(lore: Lore, root: string) {
  const types = activeTypes(lore);
  if (!types.has(root)) throw new Error('Choose an active type.');
  const children = new Map<string, string[]>();
  for (const type of types.values()) {
    if (!type.parentId) continue;
    const siblings = children.get(type.parentId) ?? [];
    siblings.push(type.id);
    children.set(type.parentId, siblings);
  }
  const ids = new Set([root]);
  for (const id of ids) for (const child of children.get(id) ?? []) ids.add(child);
  return ids;
}

function checkAffected(before: Lore, after: Lore, changed: LoreType) {
  const types = activeTypes(after);
  const schemas = new Map<string, Definition[]>();
  for (const id of descendants(after, changed.id)) {
    const fields = lineage(types, id).flatMap((t) => t.fields);
    checkNames(fields);
    schemas.set(id, fields);
  }
  const old = before.types.find((t) => t.id === changed.id);
  const retyped =
    old?.fields.filter((field) =>
      changed.fields.some((f) => f.id === field.id && f.kind !== field.kind),
    ) ?? [];
  for (const entry of after.entries) {
    const fields = schemas.get(entry.typeId);
    if (entry.trashed || !fields) continue;
    try {
      const locked = retyped.find((f) => entry.values[f.id] !== undefined);
      if (locked) throw new Error('Keep the kind of “' + locked.name + '” while it has values.');
      checkEntry(entry, [...fields, ...entry.fields]);
    } catch (error) {
      throw new Error(
        '“' +
          entry.name +
          '” would be affected. ' +
          (error instanceof Error ? error.message : 'Check its fields.'),
        { cause: error },
      );
    }
  }
}

export function saveType(lore: Lore, type: LoreType): Lore {
  const others = lore.types.filter((t) => t.id !== type.id);
  const duplicate = others.some(
    (t) => !t.trashed && t.parentId === type.parentId && folded(type.name) === folded(t.name),
  );
  if (duplicate) throw new Error('A type with this name already exists under this parent.');
  checkDefinitions(lore, type.id, type.fields);
  const result = { ...lore, types: [...others, type] };
  checkAffected(lore, result, type);
  return result;
}
