import { z } from 'zod';
import {
  aliases,
  statuses,
  query,
  querySchema,
  folded,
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

function active(state: Lore) {
  return state.entries.filter(isLocation).filter((item) => !item.trashed);
}
export function ancestors(state: Lore, id: string) {
  const places = new Map(active(state).map((e) => [e.id, e]));
  const path: Location[] = [];
  let current = places.get(id);
  while (current?.profile.parentId) {
    places.delete(current.id);
    current = places.get(current.profile.parentId);
    if (current) path.push(current);
  }
  return path.reverse();
}
export function children(state: Lore, id: string) {
  return active(state).filter((e) => e.profile.parentId === id);
}

// Include hidden links when checking cycles: restoring a place must never create a loop.
export function containedIds(state: Lore, id: string, includeTrash = true) {
  const branches = new Map<string, string[]>();
  for (const item of state.entries.filter(isLocation)) {
    const parent = item.profile.parentId;
    if (!parent || (!includeTrash && item.trashed)) continue;
    const branch = branches.get(parent) ?? [];
    branch.push(item.id);
    branches.set(parent, branch);
  }
  const ids = new Set([id]);
  for (const parent of ids) for (const child of branches.get(parent) ?? []) ids.add(child);
  return ids;
}
function validateParent(state: Lore, id: string, parentId: string | null) {
  if (!parentId) return;
  if (containedIds(state, id).has(parentId))
    throw new Error('A location cannot be inside itself or one of its descendants.');
  const places = state.entries.filter(isLocation);
  if (places.find((e) => e.id === id)?.profile.parentId === parentId) return;
  if (!places.some((e) => e.id === parentId && !e.trashed))
    throw new Error('Choose an active parent location.');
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
  validateParent(state, entry.id, parsed.data.parentId);
  const next = applyWithTargets(state, entry, targets);
  return {
    ...next,
    entries: next.entries.map((record) =>
      record.id === entry.id ? { ...record, profile: parsed.data } : record,
    ),
  };
}
export const locationQuerySchema = querySchema.extend({
  status: z.enum(statuses).optional(),
  parentId: key.nullable().optional(),
  ancestorId: key.optional(),
});
export function queryLocations(state: Lore, input: z.infer<typeof locationQuerySchema>) {
  const { q = '', status, parentId, ancestorId, ...filters } = locationQuerySchema.parse(input);
  const term = folded(q);
  for (const id of [parentId, ancestorId]) {
    if (id && !active(state).some((e) => e.id === id)) throw new Error('Unknown location.');
  }
  const branch = ancestorId ? containedIds(state, ancestorId, false) : undefined;
  const result = query(state, filters, (e) => {
    if (!isLocation(e)) return false;
    if (status && e.profile.status !== status) return false;
    if (parentId !== undefined && e.profile.parentId !== parentId) return false;
    if (branch && !branch.has(e.id)) return false;
    return [e.name, ...e.profile.aliases].some((name) => folded(name).includes(term));
  });
  return { ...result, items: result.items.filter(isLocation) };
}
