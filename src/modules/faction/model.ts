import { linksSchema } from './links';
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

export const profileSchema = z
  .strictObject({
    aliases,
    links: linksSchema.optional(),
    parentId: z.uuid().lowercase().nullable().default(null),
    status: z.enum(statuses),
    founded: historicalDate.optional(),
    dissolved: historicalDate.optional(),
    kind: z.literal('faction').default('faction'),
  })
  .refine(({ founded, dissolved }) => chronological(founded, dissolved), {
    path: ['dissolved'],
    error: 'Dissolution cannot precede founding.',
  });

type Profile = z.infer<typeof profileSchema>;
export type Faction = Entry & { profile: Profile };
export const factionChangeSchema = z.discriminatedUnion('op', [
  entryChangeSchema.extend({ profile: profileSchema }),
  ...collectionChanges,
]);
export const factionWorkspaceChangeSchema = z.discriminatedUnion('op', [
  workspaceEntrySchema.extend({ profile: profileSchema }),
  ...collectionChanges,
]);
export type FactionChange =
  z.infer<typeof factionWorkspaceChangeSchema> | Extract<Change, { op: 'image' }>;
