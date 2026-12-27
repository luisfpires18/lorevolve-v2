import { z } from 'zod';
import {
  aliases,
  statuses,
  queryBranch,
  validateParent,
  applyWithTargets,
  collectionChanges,
  entryChangeSchema,
  workspaceEntrySchema,
  type Lore,
  type Entry,
  type MentionTarget,
  type Change,
} from '../lore';

const key = z.uuid().lowercase();
export const locationProfileSchema = z.strictObject({
  aliases,
  status: z.enum(statuses),
  parentId: key.nullable(),
});
export type Location = Entry & { profile: z.infer<typeof locationProfileSchema> };
export const locationChangeSchema = z.discriminatedUnion('op', [
  entryChangeSchema.extend({ profile: locationProfileSchema }),
  ...collectionChanges,
]);
export const locationWorkspaceChangeSchema = z.discriminatedUnion('op', [
  workspaceEntrySchema.extend({ profile: locationProfileSchema }),
  ...collectionChanges,
]);
export type LocationChange =
  z.infer<typeof locationWorkspaceChangeSchema> | Extract<Change, { op: 'image' }>;
export function isLocation(entry: Entry): entry is Location {
  return 'profile' in entry && locationProfileSchema.safeParse(entry.profile).success;
}

export function applyLocation(
  state: Lore,
  change: Change | LocationChange,
  targets: MentionTarget[],
): Lore {
  if (change.op !== 'entry') return applyWithTargets(state, change, targets);
  if (!('profile' in change)) throw new Error('Missing profile.');
  const { profile, ...entry } = change;
  const parsed = locationProfileSchema.safeParse(profile);
  if (!parsed.success)
    throw new Error(parsed.error.issues[0]?.message ?? 'Check the location profile.');
  validateParent(state, entry.id, parsed.data.parentId, 'location');
  const next = applyWithTargets(state, entry, targets);
  return {
    ...next,
    entries: next.entries.map((record) =>
      record.id === entry.id ? { ...record, profile: parsed.data } : record,
    ),
  };
}
export {
  ancestors,
  children,
  containedIds,
  branchQuerySchema as locationQuerySchema,
} from '../lore';
export function queryLocations(state: Lore, input: unknown) {
  return queryBranch(state, input, isLocation, 'location');
}
