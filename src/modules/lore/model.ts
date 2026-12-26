import { z } from 'zod';

export const id = z.uuid().lowercase();
const name = z.string().trim().min(1).max(160);
const definition = z.strictObject({
  id,
  name,
  kind: z.enum(['text', 'multiline', 'number', 'boolean', 'date', 'choice']),
  required: z.boolean(),
  options: z.array(name).max(100).optional(),
});
export type Definition = z.infer<typeof definition>;

const inline = z.union([
  z.strictObject({
    text: z.string().max(50000),
    bold: z.boolean().optional(),
    italic: z.boolean().optional(),
  }),
  z.strictObject({ mention: id }),
]);
export const value = z.union([z.string().max(10000), z.number(), z.boolean()]);
const record = { id, name, fields: z.array(definition).max(100) };
const loreType = z.strictObject({ ...record, parentId: id.nullable() });
const entry = z.strictObject({
  ...record,
  typeId: id,
  values: z.record(id, value),
  description: z.array(inline).max(2000),
});

export type LoreType = z.infer<typeof loreType> & { trashed: boolean };
export type Entry = z.infer<typeof entry> & {
  image: string | null;
  trashed: boolean;
  snapshot?: { name: string; fields: Definition[] };
};
export type Lore = { types: LoreType[]; entries: Entry[] };
// An active target needs only a label. Local edits may also pass entries in Trash.
export type MentionTarget = Pick<Entry, 'id' | 'name'> & { trashed?: boolean };

const batchLimit = 100;
export function selectionWarning(count: number) {
  return count > batchLimit
    ? String(count) + ' selected. Select up to ' + String(batchLimit) + ' records at a time.'
    : '';
}

const create = z.boolean().optional();
export const entryChangeSchema = entry.extend({ op: z.literal('entry'), create });
export const collectionChanges = [
  loreType.extend({ op: z.literal('type'), create }),
  z.strictObject({ op: z.literal('trash'), id }),
  z.strictObject({
    op: z.literal('restore'),
    id,
    parentId: id.nullable().optional(),
    typeId: id.optional(),
    mapping: z.record(id, id).optional(),
  }),
  z.strictObject({ op: z.literal('erase'), id }),
] as const;
export const changeSchema = z.discriminatedUnion('op', [entryChangeSchema, ...collectionChanges]);

// Only the workspace can explicitly discard saved local values. Proposals
// keep the strict entryChangeSchema and cannot opt into this operation.
export const workspaceEntrySchema = entryChangeSchema.extend({
  removedFieldIds: z.array(id).max(100).optional(),
});
export const workspaceChangeSchema = z.discriminatedUnion('op', [
  workspaceEntrySchema,
  ...collectionChanges,
]);

// Image IDs come exclusively from the private upload operation.
export const imageSchema = z.strictObject({ op: z.literal('image'), id, image: id.nullable() });
export type Change = z.infer<typeof workspaceChangeSchema> | z.infer<typeof imageSchema>;
