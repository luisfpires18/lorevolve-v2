import { locationTargets } from '../location/server';
import { characterTargets } from '../character/server';
import { linkedFactions } from '../faction/server';
import {
  linkDomain,
  diplomaticTargets,
  linksSchemaForRead,
  type LinkTarget,
  related,
} from '../faction';
import type { Domain } from './collections';
import type { Lore } from '../lore';
export async function endpoints(
  owner: string,
  universe: string,
  domain: Domain,
): Promise<LinkTarget[]> {
  if (domain === 'faction') {
    const [people, places] = await Promise.all([
      characterTargets(owner, universe),
      locationTargets(owner, universe),
    ]);
    return [
      ...people.map((row) => ({ ...row, domain: 'character' as const })),
      ...places.map((row) => ({ ...row, domain: 'location' as const })),
    ].map((row) => ({
      ...row,
      aliases: JSON.parse(row.aliases) as string[],
      trashed: !!row.trashed,
    }));
  }
  if (domain === 'character' || domain === 'location')
    return (await linkedFactions(owner, universe))
      .map((row): LinkTarget => ({
        ...row,
        domain: 'faction',
        aliases: [],
        links: linksSchemaForRead
          .parse(JSON.parse(row.links))
          .filter((r) => linkDomain[r.kind] === domain),
        trashed: !!row.trashed,
      }))
      .filter((r) => r.links?.length);
  return [];
}
export function readings(state: Lore, domain: Domain, id: string, targets: LinkTarget[]) {
  const entry = state.entries.find((r) => r.id === id);
  if (!entry) return [];
  return related(
    entry,
    domain,
    domain === 'faction' ? [...targets, ...diplomaticTargets(state.entries)] : targets,
  ).map(({ link, label, target }) => ({
    kind: link.kind,
    ...(link.kind === 'member' ? { assignments: link.assignments } : {}),
    ...(link.kind === 'territory'
      ? { former: link.former ?? false, start: link.start, end: link.end }
      : {}),
    label,
    domain: target?.domain,
    id: target?.id,
    name: target?.trashed ? undefined : target?.name,
    unavailable: !target || target.trashed,
  }));
}

function leaders(links: ReturnType<typeof readings>) {
  return links.flatMap((link) =>
    (link.assignments ?? [])
      .filter((a) => 'leader' in a && a.leader && !link.unavailable)
      .map((assignment) => ({ id: link.id, name: link.name, assignment })),
  );
}

export async function relationshipDetails(
  connection: { ownerId: string; universeId: string },
  state: Lore,
  domain: Domain,
  id: string,
) {
  const relationships = readings(
    state,
    domain,
    id,
    await endpoints(connection.ownerId, connection.universeId, domain),
  );
  return { relationships, leaders: domain === 'faction' ? leaders(relationships) : undefined };
}
