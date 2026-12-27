import { characterTargets } from '../character/server';
import { linkedFactions } from '../faction/server';
import { linksSchemaForRead, type LinkTarget, related } from '../faction';
import type { Domain } from './collections';
import type { Lore } from '../lore';
export async function endpoints(
  owner: string,
  universe: string,
  domain: Domain,
): Promise<LinkTarget[]> {
  if (domain === 'faction')
    return (await characterTargets(owner, universe)).map((row) => ({
      ...row,
      domain: 'character',
      aliases: JSON.parse(row.aliases) as string[],
      trashed: !!row.trashed,
    }));
  if (domain === 'character')
    return (await linkedFactions(owner, universe)).map((row) => ({
      ...row,
      domain: 'faction',
      aliases: [],
      links: linksSchemaForRead.parse(JSON.parse(row.links)),
      trashed: !!row.trashed,
    }));
  return [];
}
export function readings(state: Lore, domain: Domain, id: string, targets: LinkTarget[]) {
  const entry = state.entries.find((r) => r.id === id);
  if (!entry) return [];
  return related(entry, domain, targets).map(({ link, label, target }) => ({
    kind: link.kind,
    label,
    domain: target?.domain,
    id: target?.id,
    name: target?.trashed ? undefined : target?.name,
    unavailable: !target || target.trashed,
  }));
}
