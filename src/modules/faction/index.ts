import { z } from 'zod';
import {
  applyWithTargets,
  folded,
  statuses,
  query,
  querySchema,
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

export const factionQuerySchema = querySchema.extend({ status: z.enum(statuses).optional() });

export function queryFactions(state: Lore, input: unknown) {
  const { status, q = '', ...filters } = factionQuerySchema.parse(input);
  const term = folded(q);
  const { total, items } = query(state, filters, (entry) => {
    if (!isFaction(entry) || (status && status !== entry.profile.status)) return false;
    return [entry.name, ...entry.profile.aliases].some((name) => folded(name).includes(term));
  });
  return { total, items: items.filter(isFaction) };
}

export function applyFaction(
  state: Lore,
  change: Change | FactionChange,
  targets: MentionTarget[],
): Lore {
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
  const next = applyWithTargets(state, entry, targets);
  return {
    ...next,
    entries: next.entries.map((record) =>
      record.id === entry.id ? { ...record, profile: parsed.data } : record,
    ),
  };
}
