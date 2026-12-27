import {
  applyWithTargets,
  validateParent,
  clearParent,
  queryBranch,
  type Entry,
  type MentionTarget,
  type Lore,
  type Change,
} from '../lore';

import { profileSchema, type FactionChange, type Faction } from './model';

export {
  factionChangeSchema,
  factionWorkspaceChangeSchema,
  profileSchema as factionProfileSchema,
  type FactionChange,
  type Faction,
} from './model';

export function isFaction(entry: Entry): entry is Faction {
  return (
    'profile' in entry &&
    typeof entry.profile === 'object' &&
    entry.profile !== null &&
    'kind' in entry.profile &&
    entry.profile.kind === 'faction' &&
    profileSchema.safeParse(entry.profile).success
  );
}

export { branchQuerySchema as factionQuerySchema } from '../lore';
export function queryFactions(state: Lore, input: unknown) {
  return queryBranch(state, input, isFaction, 'faction');
}
export function applyFaction(
  state: Lore,
  change: Change | FactionChange,
  targets: MentionTarget[],
): Lore {
  if (change.op === 'erase')
    return clearParent(applyWithTargets(state, change, targets), change.id);
  if (change.op !== 'entry') return applyWithTargets(state, change, targets);
  if (!('profile' in change)) throw new Error('Missing profile.');
  const { profile, ...entry } = change;
  const parsed = profileSchema.safeParse(profile);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new Error(
      'Check ' + (first?.path.join('.') || 'the profile') + '. ' + (first?.message ?? ''),
    );
  }
  validateParent(state, entry.id, parsed.data.parentId, 'faction');
  const next = applyWithTargets(state, entry, targets);
  return {
    ...next,
    entries: next.entries.map((record) =>
      record.id === entry.id ? { ...record, profile: parsed.data } : record,
    ),
  };
}
