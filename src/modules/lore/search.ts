import { z } from 'zod';
import { id, value, type Lore, type Entry } from './model';
import { checkValue, folded } from './fields';
import { descendants } from './hierarchy';

export const trashQuerySchema = z.strictObject({
  q: z.string().trim().max(160).optional(),
  sort: z.enum(['asc', 'desc']).optional(),
  limit: z.int().min(1).max(100).optional(),
  offset: z.int().min(0).optional(),
});
export const typeQuerySchema = trashQuerySchema.extend({ parentId: id.nullable().optional() });
export const querySchema = trashQuerySchema.extend({
  typeId: id.optional(),
  filters: z.record(id, value).optional(),
});
export type Query = z.infer<typeof querySchema>;
type Bounds = z.infer<typeof trashQuerySchema>;

const names = new Intl.Collator('en', { sensitivity: 'base' });

function page<T extends { name: string; id: string }>(records: T[], bounds: Bounds) {
  const { q = '', offset = 0, limit = 24, sort } = bounds;
  const direction = sort === 'desc' ? -1 : 1;
  const term = folded(q);
  const results = records.filter((record) => folded(record.name).includes(term));
  results.sort(
    (a, b) => direction * (names.compare(a.name, b.name) || a.id.localeCompare(b.id, 'en')),
  );
  return { total: results.length, items: results.slice(offset, offset + limit) };
}

export function queryTypes(lore: Lore, input: z.infer<typeof typeQuerySchema>) {
  const options = typeQuerySchema.parse(input);
  const { parentId } = options;
  if (parentId && !lore.types.some((t) => !t.trashed && t.id === parentId))
    throw new Error('Unknown parent.');
  return page(
    lore.types.filter((t) => !t.trashed && (parentId === undefined || parentId === t.parentId)),
    options,
  );
}

export function queryTrash(lore: Lore, input: Bounds) {
  return page(
    [...lore.types, ...lore.entries].filter((record) => record.trashed),
    trashQuerySchema.parse(input),
  );
}

export function query(lore: Lore, input: Query, include?: (entry: Entry) => boolean) {
  const options = querySchema.parse(input);
  const ids = options.typeId ? descendants(lore, options.typeId) : undefined;
  const filters = Object.entries(options.filters ?? {});
  if (filters.length) validateFilters(lore, filters);
  const matched = lore.entries.filter(
    (entry) =>
      !entry.trashed &&
      (!include || include(entry)) &&
      (!ids || ids.has(entry.typeId)) &&
      filters.every(([key, wanted]) => entry.values[key] === wanted),
  );
  return page(matched, options);
}

function validateFilters(lore: Lore, filters: [string, z.infer<typeof value>][]) {
  const definitions = new Map(
    [...lore.types, ...lore.entries]
      .filter((r) => !r.trashed)
      .flatMap((r) => r.fields)
      .map((f) => [f.id, f]),
  );
  for (const [key, wanted] of filters) {
    const field = definitions.get(key);
    if (!field) throw new Error('Choose an available field to filter.');
    checkValue(field, wanted);
  }
}

export function backlinks(lore: Lore, targetId: string): Entry[] {
  if (!lore.entries.some((e) => e.id === targetId && !e.trashed)) return [];
  return lore.entries.filter(
    (e) =>
      !e.trashed && e.description.some((span) => 'mention' in span && span.mention === targetId),
  );
}
