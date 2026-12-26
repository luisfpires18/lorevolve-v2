import { z } from 'zod';
import {
  collectionChanges,
  entryChangeSchema,
  workspaceEntrySchema,
  aliases,
  historicalDate,
  chronological,
  statuses,
  type Change,
  type Entry,
} from '../lore';

export { statuses };
export const profileSchema = z
  .strictObject({
    aliases,
    status: z.enum(statuses),
    birth: historicalDate.optional(),
    death: historicalDate.optional(),
    age: z.int().nonnegative().optional(),
  })
  .refine(({ birth, death }) => chronological(birth, death), {
    path: ['death'],
    error: 'Death cannot precede birth.',
  });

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
