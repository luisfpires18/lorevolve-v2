import { z } from 'zod';
import { query, querySchema } from './search';
import { folded } from './fields';
import { statuses } from './identity';
import type { Lore, Entry } from './model';
type Nested = Entry & { profile: { parentId: string | null; aliases: string[]; status: string } };
export function isNested(item: Entry): item is Nested {
  return (
    'profile' in item &&
    !!item.profile &&
    typeof item.profile === 'object' &&
    'parentId' in item.profile
  );
}
export function clearParent(state: Lore, id: string) {
  return {
    ...state,
    entries: state.entries.map((e) =>
      isNested(e) && e.profile.parentId === id
        ? { ...e, profile: { ...e.profile, parentId: null } }
        : e,
    ),
  };
}
function active(state: Lore) {
  return state.entries.filter(isNested).filter((item) => !item.trashed);
}
export function ancestors(state: Lore, id: string) {
  const places = new Map(active(state).map((e) => [e.id, e]));
  const path: Nested[] = [];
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
  for (const item of state.entries.filter(isNested)) {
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
export function validateParent(state: Lore, id: string, parentId: string | null, subject: string) {
  if (!parentId) return;
  if (containedIds(state, id).has(parentId))
    throw new Error('A ' + subject + ' cannot be inside itself or one of its descendants.');
  const places = state.entries.filter(isNested);
  if (places.find((e) => e.id === id)?.profile.parentId === parentId) return;
  if (!places.some((e) => e.id === parentId && !e.trashed))
    throw new Error('Choose an active parent ' + subject + '.');
}
const key = z.uuid().lowercase();
export const branchQuerySchema = querySchema.extend({
  status: z.enum(statuses).optional(),
  parentId: key.nullable().optional(),
  ancestorId: key.optional(),
});
export function queryBranch<T extends Entry>(
  state: Lore,
  input: unknown,
  accept: (e: Entry) => e is T,
  subject: string,
) {
  const { q = '', status, parentId, ancestorId, ...filters } = branchQuerySchema.parse(input);
  const term = folded(q);
  for (const id of [parentId, ancestorId]) {
    if (id && !active(state).some((e) => e.id === id)) throw new Error('Unknown ' + subject + '.');
  }
  const branch = ancestorId ? containedIds(state, ancestorId, false) : undefined;
  const result = query(state, filters, (e) => {
    if (!isNested(e) || !accept(e)) return false;
    if (status && e.profile.status !== status) return false;
    if (parentId !== undefined && e.profile.parentId !== parentId) return false;
    if (branch && !branch.has(e.id)) return false;
    return [e.name, ...e.profile.aliases].some((name) => folded(name).includes(term));
  });
  return { ...result, items: result.items.filter(accept) };
}
