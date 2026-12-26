import { z } from 'zod';
import {
  applyWithTargets,
  folded,
  query,
  querySchema,
  type Entry,
  type MentionTarget,
  type Lore,
  type Change,
} from '../lore';
import { profileSchema, statuses, type CharacterChange, type Character } from './model';

export {
  characterChangeSchema,
  characterWorkspaceChangeSchema,
  profileSchema,
  statuses,
  type CharacterChange,
  type Character,
  type Profile,
} from './model';

export function isCharacter(entry: Entry): entry is Character {
  return 'profile' in entry && profileSchema.safeParse(entry.profile).success;
}

export const characterQuerySchema = querySchema.extend({ status: z.enum(statuses).optional() });

export function queryCharacters(state: Lore, input: z.infer<typeof characterQuerySchema>) {
  const { status, q = '', ...filters } = characterQuerySchema.parse(input);
  const term = folded(q);
  const { total, items } = query(state, filters, (entry) => {
    if (!isCharacter(entry) || (status && status !== entry.profile.status)) return false;
    return [entry.name, ...entry.profile.aliases].some((name) => folded(name).includes(term));
  });
  return { total, items: items.filter(isCharacter) };
}

export function applyCharacter(
  state: Lore,
  change: Change | CharacterChange,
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
