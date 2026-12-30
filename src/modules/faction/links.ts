import { assignments, describe } from './assignments';
import { z } from 'zod';
import { historicalDate, chronological, type Entry } from '../lore';

const id = z.uuid().lowercase();
const currentLink = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.enum(['alliance', 'war', 'tribute']), target: id }),
  z.strictObject({ kind: z.enum(['capital', 'headquarters']), target: id }),
  z
    .strictObject({
      kind: z.literal('territory'),
      target: id,
      former: z.boolean().optional(),
      start: historicalDate.optional(),
      end: historicalDate.optional(),
    })
    .refine((r) => !r.end || r.former, 'Only former territories can have an end date.')
    .refine((r) => chronological(r.start, r.end), 'End cannot precede start.'),
  z.strictObject({
    kind: z.literal('member'),
    target: id,
    assignments: assignments.optional(),
  }),
  z.strictObject({ kind: z.literal('allegiance'), target: id }),
]);
// Older undated members held rank and role directly. Normalize before editing or reading.
const undated = z
  .strictObject({
    kind: z.literal('member'),
    target: id,
    rank: z.string().optional(),
    role: z.string().optional(),
  })
  .transform(({ kind, target, rank, role }) => ({ kind, target, assignments: [{ rank, role }] }));
export const linkSchema = z.union([currentLink, undated]);
export type FactionLink = z.infer<typeof linkSchema>;
export const linksSchema = z
  .array(linkSchema)
  .max(500)
  .refine((rows) => new Set(rows.map(linkKey)).size === rows.length, 'Remove duplicate links.');
export const linkKey = (r: FactionLink) =>
  r.kind === 'capital' || r.kind === 'headquarters' ? r.kind : r.kind + ':' + r.target;
export const linkDomain = {
  member: 'character',
  allegiance: 'character',
  capital: 'location',
  headquarters: 'location',
  territory: 'location',
  alliance: 'faction',
  war: 'faction',
  tribute: 'faction',
} as const;
export type LinkTarget = {
  id: string;
  name: string;
  aliases: string[];
  trashed: boolean;
  domain: 'character' | 'faction' | 'location';
  links?: FactionLink[];
};
export function linksOf(item: unknown): FactionLink[] {
  if (!item || typeof item !== 'object' || !('profile' in item)) return [];
  const p = item.profile;
  return p && typeof p === 'object' && 'links' in p ? linksSchema.parse(p.links) : [];
}
export function checkLinks(links: FactionLink[], prior: Entry | undefined, targets: LinkTarget[]) {
  const saved = linksOf(prior);
  for (const link of links) {
    const target = targets.find((t) => t.domain === linkDomain[link.kind] && t.id === link.target);
    if (!target) throw new Error('Choose an existing ' + linkDomain[link.kind] + '.');
    if (target.trashed && !saved.some((r) => JSON.stringify(r) === JSON.stringify(link)))
      throw new Error('Restore the ' + linkDomain[link.kind] + ' before changing this link.');
  }
}
const labels = {
  alliance: ['Allied with', 'Allied with'],
  war: ['At war with', 'At war with'],
  tribute: ['Pays tribute to', 'Receives tribute from'],
  capital: ['Capital', 'Capital of'],
  headquarters: ['Headquarters', 'Headquarters of'],
  territory: ['Territory', 'Territory of'],
  member: ['Member', 'Member of'],
  allegiance: ['Allegiance from', 'Allegiance to'],
} as const;
export function linkText(link: FactionLink, inverse = false) {
  const name = labels[link.kind][inverse ? 1 : 0];
  if (link.kind === 'territory') {
    const title = link.former ? (inverse ? 'Former territory of' : 'Former territory') : name;
    return [title, describe({ start: link.start, end: link.end })].filter(Boolean).join(' · ');
  }
  return link.kind === 'member'
    ? [name, ...(link.assignments ?? []).map(describe)].filter(Boolean).join(' · ')
    : name;
}
export function related(entry: Entry, domain: string, targets: LinkTarget[]) {
  const outgoing =
    domain === 'faction'
      ? linksOf(entry).map((link) => ({
          link,
          label: linkText(link),
          target: targets.find((t) => t.domain === linkDomain[link.kind] && t.id === link.target),
        }))
      : [];
  const incoming = targets.flatMap((target) =>
    (target.links ?? [])
      .filter((r) => linkDomain[r.kind] === domain && r.target === entry.id)
      .map((link) => ({ link, label: linkText(link, true), target })),
  );
  return [...outgoing, ...incoming];
}

export function service(links: FactionLink[], prior: Entry | undefined) {
  const saved = linksOf(prior);
  return links.map((row) => {
    if (row.kind !== 'member' || row.assignments) return row;
    const old = saved.find((r) => r.kind === 'member' && r.target === row.target);
    return { ...row, assignments: old?.kind === 'member' ? (old.assignments ?? [{}]) : [{}] };
  });
}

export function diplomaticTargets(entries: Entry[]): LinkTarget[] {
  return entries.map((entry) => ({
    id: entry.id,
    name: entry.name,
    trashed: entry.trashed,
    domain: 'faction',
    aliases: entryAliases(entry),
    links: linksOf(entry).filter((r) => linkDomain[r.kind] === 'faction'),
  }));
}
function entryAliases(entry: Entry) {
  if (
    'profile' in entry &&
    entry.profile &&
    typeof entry.profile === 'object' &&
    'aliases' in entry.profile &&
    Array.isArray(entry.profile.aliases)
  )
    return entry.profile.aliases as string[];
  return [];
}
export function checkDiplomacy(links: FactionLink[], id: string, targets: LinkTarget[]) {
  for (const link of links) {
    if (linkDomain[link.kind] !== 'faction') continue;
    if (link.target === id) throw new Error('Choose a different faction.');
    const other = targets.find((t) => t.domain === 'faction' && t.id === link.target);
    if (
      link.kind !== 'tribute' &&
      other?.links?.some((r) => r.target === id && r.kind === link.kind)
    )
      throw new Error('These factions already share this diplomatic link.');
  }
}
export function removeDiplomacy(entries: Entry[], id: string) {
  return entries.map((entry) => {
    const links = linksOf(entry);
    const keep = links.filter((link) => linkDomain[link.kind] !== 'faction' || link.target !== id);
    if (keep.length === links.length || !('profile' in entry) || typeof entry.profile !== 'object')
      return entry;
    return { ...entry, profile: { ...entry.profile, links: keep } };
  });
}
