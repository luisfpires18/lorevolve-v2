import { z } from 'zod';
import { applyCharacter } from '../character';
import { applyFaction, type LinkTarget } from '../faction';
import { applyLocation } from '../location';
import { apply, type Change, type MentionTarget, type Lore } from '../lore';

export const domains = ['lore', 'character', 'location', 'faction'] as const;
export const domainSchema = z.enum(domains);
export type Domain = z.infer<typeof domainSchema>;

export const landscape = {
  lore: false,
  character: false,
  location: true,
  faction: false,
} satisfies Record<Domain, boolean>;

const rules = {
  lore: apply,
  character: applyCharacter,
  location: applyLocation,
  faction: applyFaction,
} satisfies Record<Domain, (state: Lore, change: Change, targets: MentionTarget[]) => Lore>;

// Draft previews, direct saves and approved changes run the same domain rules.
export function applyCollection(
  domain: Domain,
  state: Lore,
  change: Change,
  targets: MentionTarget[],
  endpoints: LinkTarget[] = [],
) {
  return rules[domainSchema.parse(domain)](state, change, targets, endpoints);
}

const collectionKind = z.tuple([
  domainSchema,
  z.enum(['create', 'update', 'trash', 'restore', 'erase', 'image']),
]);

// The only unqualified proposal kind is a universe update.
export function parseCollectionKind(kind: string) {
  if (kind === 'update') return;
  const [domain, action] = collectionKind.parse(kind.split('.'));
  return { domain, action };
}
