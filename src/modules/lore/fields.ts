import { z } from 'zod';
import type { Definition, Entry, Lore } from './model';

export function folded(text: string) {
  return text.normalize('NFKC').toLowerCase();
}

export function checkNames(fields: Definition[]) {
  const names = new Set<string>();
  for (const field of fields) {
    const name = folded(field.name);
    if (names.has(name))
      throw new Error(
        'Duplicate field “' + field.name + '”. Check inherited and individual fields.',
      );
    names.add(name);
  }
}

function reservedIds(lore: Lore, owner: string) {
  const used = new Set<string>();
  const own = new Set<string>();
  for (const record of [...lore.types, ...lore.entries]) {
    const ids = record.id === owner ? own : used;
    for (const field of record.fields) ids.add(field.id);
  }
  // An erased type may leave values in recovery snapshots. Don't let another
  // definition claim their identity while the entry is in Trash.
  for (const entry of lore.entries) {
    for (const field of entry.snapshot?.fields ?? []) if (!own.has(field.id)) used.add(field.id);
  }
  return used;
}

export function checkDefinitions(lore: Lore, owner: string, fields: Definition[]) {
  const used = reservedIds(lore, owner);
  for (const field of fields) {
    if (used.has(field.id)) throw new Error('Each field needs a unique ID.');
    used.add(field.id);
    checkOptions(field);
  }
}

function checkOptions(field: Definition) {
  const choices = field.options ?? [];
  if (field.kind === 'choice' && !choices.length)
    throw new Error('Add choices for “' + field.name + '”.');
  if (field.kind !== 'choice' && choices.length)
    throw new Error('Only choice fields accept options.');
  if (new Set(choices.map(folded)).size !== choices.length)
    throw new Error('Remove duplicate choices for “' + field.name + '”.');
}

const shortText = z
  .string()
  .max(500)
  .regex(/^[^\r\n]*$/);
const calendarDate = z.iso.date();

function accepts(field: Definition, value: unknown) {
  switch (field.kind) {
    case 'number':
      return typeof value === 'number';
    case 'boolean':
      return typeof value === 'boolean';
    case 'text':
      return shortText.safeParse(value).success;
    case 'multiline':
      return typeof value === 'string';
    case 'date':
      return calendarDate.safeParse(value).success;
    case 'choice':
      return typeof value === 'string' && field.options?.includes(value);
  }
}

export function checkValue(field: Definition, value: unknown) {
  if (value === undefined && !field.required) return;
  if (!accepts(field, value) || (field.required && typeof value === 'string' && !value.trim())) {
    throw new Error('Provide a valid ' + field.kind + ' value for “' + field.name + '”.');
  }
}

export function checkEntry(entry: Entry, fields: Definition[]) {
  checkNames(fields);
  const known = new Set(fields.map((f) => f.id));
  if (Object.keys(entry.values).some((k) => !known.has(k)))
    throw new Error(
      'An existing field value would be lost. Keep the field or clear its value first.',
    );
  for (const field of fields) checkValue(field, entry.values[field.id]);
}
