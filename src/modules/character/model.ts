import { z } from 'zod';
import {
  collectionChanges,
  entryChangeSchema,
  workspaceEntrySchema,
  folded,
  type Change,
  type Entry,
} from '../lore';

export const statuses = ['Idea', 'Draft', 'Canon'] as const;
const when = z.union([z.iso.date(), z.string().regex(/^[+-]?\d{1,10}$/)]);

function year(date: string) {
  return Number(date[4] === '-' ? date.slice(0, 4) : date);
}

// A year is less precise than a date. Don't order two moments within a
// year unless both specify a day, or infer an age from the system clock.
function chronological({ birth, death }: { birth?: string; death?: string }) {
  if (!birth || !death) return true;
  if (year(birth) !== year(death)) return year(birth) < year(death);
  if (birth[4] !== '-' || death[4] !== '-') return true;
  return birth <= death;
}

const aliases = z
  .array(z.string().trim().min(1).max(160))
  .max(100)
  .refine((names) => new Set(names.map(folded)).size === names.length, 'Remove repeated aliases.');
export const profileSchema = z
  .strictObject({
    aliases,
    status: z.enum(statuses),
    birth: when.optional(),
    death: when.optional(),
    age: z.int().nonnegative().optional(),
  })
  .refine(chronological, { path: ['death'], error: 'Death cannot precede birth.' });

export type Profile = z.infer<typeof profileSchema>;
export type Character = Entry & { profile: Profile };
export const characterChangeSchema = z.discriminatedUnion('op', [
  entryChangeSchema.extend({ profile: profileSchema }),
  ...collectionChanges,
]);
export const characterWorkspaceChangeSchema = z.discriminatedUnion('op', [
  workspaceEntrySchema.extend({ profile: profileSchema }),
  ...collectionChanges,
]);
export type CharacterChange =
  z.infer<typeof characterWorkspaceChangeSchema> | Extract<Change, { op: 'image' }>;
