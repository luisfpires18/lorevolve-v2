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

export type { Assignment } from './assignments';
import {
  diplomaticTargets,
  checkDiplomacy,
  removeDiplomacy,
  linksOf,
  service,
  checkLinks,
  type LinkTarget,
} from './links';
export {
  linksSchema as linksSchemaForRead,
  linksOf,
  diplomaticTargets,
  related,
  linkText,
  linkKey,
  linkDomain,
  linkSchema,
  type FactionLink,
  type LinkTarget,
} from './links';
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
function preserveLinks(state: Lore, id: string, data: Faction['profile'], endpoints: LinkTarget[]) {
  const prior = state.entries.find((e) => e.id === id);
  const links = data.links ?? (prior && isFaction(prior) ? linksOf(prior) : undefined);
  if (links) {
    data.links = service(links, prior);
    const targets = [...endpoints, ...diplomaticTargets(state.entries)];
    checkDiplomacy(data.links, id, targets);
    checkLinks(data.links, prior, targets);
  }
}
export function applyFaction(
  state: Lore,
  change: Change | FactionChange,
  targets: MentionTarget[],
  endpoints: LinkTarget[] = [],
): Lore {
  if (change.op === 'erase') {
    const next = clearParent(applyWithTargets(state, change, targets), change.id);
    return { ...next, entries: removeDiplomacy(next.entries, change.id) };
  }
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
  preserveLinks(state, entry.id, parsed.data, endpoints);
  const next = applyWithTargets(state, entry, targets);
  return {
    ...next,
    entries: next.entries.map((record) =>
      record.id === entry.id ? { ...record, profile: parsed.data } : record,
    ),
  };
}
