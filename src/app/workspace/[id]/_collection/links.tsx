import { linksSchemaForRead } from '@/modules/faction';
import { Service, TerritoryPeriod } from './assignments';
import { useState, useMemo } from 'react';
import {
  diplomaticTargets,
  related,
  linkKey,
  linkDomain,
  type FactionLink,
} from '@/modules/faction';
import { folded, type Entry } from '@/modules/lore';
import { Button } from '@/ui/button';
import { Field } from '@/ui/field';
import { useCollection } from './context';
import { HierarchyPicker } from './fields';
import { DetailSection } from './details';
import { collectionPaths } from '../destinations';

const titles = {
  alliance: 'Alliance',
  war: 'War',
  tribute: 'Tribute',
  member: 'Roster',
  allegiance: 'Political allegiance',
  capital: 'Capital',
  headquarters: 'Headquarters',
  territory: 'Territories',
};
const addLabels = {
  alliance: 'Allied with',
  war: 'At war with',
  tribute: 'Pays tribute to',
  member: 'Add member',
  allegiance: 'Add allegiance',
  capital: 'Choose capital',
  headquarters: 'Choose headquarters',
  territory: 'Add territory',
};
type Props = { owner?: string; links: FactionLink[]; change: (links: FactionLink[]) => void };
function LinkGroup({ kind, links, change, owner }: Props & { kind: FactionLink['kind'] }) {
  const endpoints = useEndpoints().filter((t) => t.domain !== 'faction' || t.id !== owner);
  const [query, search] = useState('');
  const targets = endpoints.filter((t) => t.domain === linkDomain[kind]);
  const rows = links.filter((r) => r.kind === kind);
  const options = targets
    .filter(
      (t) =>
        !t.trashed &&
        !rows.some((r) => r.target === t.id) &&
        [t.name, ...t.aliases].some((s) => folded(s).includes(folded(query))),
    )
    .map((t) => ({ id: t.id, label: t.name }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const title = titles[kind];
  const subject = linkDomain[kind];
  const single = kind === 'capital' || kind === 'headquarters';
  return (
    <DetailSection title={title} icon="identity">
      {rows.map((row) => {
        const person = targets.find((t) => t.id === row.target);
        const editable = !person?.trashed;
        const update = (next: FactionLink) => {
          change(links.map((r) => (r === row ? next : r)));
        };
        return (
          <fieldset key={linkKey(row)} className="grid min-w-0 gap-2 border-b border-border pb-3">
            <legend className="mb-2 font-semibold">
              {person ? person.name + (person.trashed ? ' (in Trash)' : '') : 'Unavailable'}
            </legend>
            {row.kind === 'territory' && editable && <TerritoryPeriod row={row} change={update} />}
            {row.kind === 'member' && editable && (
              <Service
                id={row.target}
                rows={row.assignments ?? [{}]}
                change={(assignments) => {
                  update({ ...row, assignments });
                }}
              />
            )}
            <Button
              variant="quiet"
              onClick={() => {
                change(links.filter((r) => r !== row));
              }}
            >
              {kind === 'member'
                ? 'Remove member and all assignments'
                : 'Remove ' + title.toLowerCase()}
            </Button>
          </fieldset>
        );
      })}
      <Field
        name={kind + '-search'}
        type="search"
        label={'Search ' + subject + 's for ' + title.toLowerCase()}
        value={query}
        onChange={(e) => {
          search(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.preventDefault();
        }}
      />
      <HierarchyPicker
        label={addLabels[kind]}
        empty={options.length ? 'Choose ' + subject : 'No available ' + subject + 's'}
        options={options}
        value=""
        onChange={(target) => {
          if (target) {
            change([
              ...(single ? links.filter((r) => r.kind !== kind) : links),
              kind === 'member' ? { kind, target, assignments: [{}] } : { kind, target },
            ]);
            search('');
          }
        }}
      />
    </DetailSection>
  );
}
export function LinkEditor(props: Props) {
  const result = linksSchemaForRead.safeParse(props.links);
  return (
    <>
      {!result.success && (
        <p role="alert" className="text-danger">
          Check for duplicate links, repeated assignments or invalid dates.
        </p>
      )}
      <LinkGroup {...props} kind="member" />
      <LinkGroup {...props} kind="allegiance" />
      <LinkGroup {...props} kind="capital" />
      <LinkGroup {...props} kind="headquarters" />
      <LinkGroup {...props} kind="territory" />
      <LinkGroup {...props} kind="alliance" />
      <LinkGroup {...props} kind="war" />
      <LinkGroup {...props} kind="tribute" />
    </>
  );
}
export function LinkList({ entry }: { entry: Entry }) {
  const { universeId, domain } = useCollection();
  const endpoints = useEndpoints();
  const rows = related(entry, domain, endpoints);
  if (!rows.length) return null;
  return (
    <DetailSection title={domain !== 'faction' ? 'Factions' : 'Faction links'} icon="identity">
      <ul className="divide-y divide-border">
        {rows.map(({ label, link, target }) => (
          <li
            className="flex flex-wrap items-center justify-between gap-x-3 py-1"
            key={linkKey(link) + String(target?.id) + label}
          >
            <span className="text-muted">{label}</span>
            {target && !target.trashed ? (
              <span className="flex flex-wrap items-center gap-3">
                <a
                  className="link-row"
                  href={
                    '/workspace/' +
                    universeId +
                    collectionPaths[target.domain] +
                    '#entry/' +
                    target.id
                  }
                >
                  {target.name}
                </a>
                {domain === 'faction' && target.domain === 'faction' && (
                  <a
                    className="link-row"
                    href={'#edit/' + (link.target === entry.id ? target.id : entry.id)}
                  >
                    Edit diplomacy
                  </a>
                )}
              </span>
            ) : (
              <span>Unavailable</span>
            )}
          </li>
        ))}
      </ul>
    </DetailSection>
  );
}
export function LinkImpact({ item }: { item: { id: string } }) {
  const { state, domain } = useCollection();
  const endpoints = useEndpoints();
  const entry = state.entries.find((e) => e.id === item.id);
  if (!entry) return null;
  const rows = related(entry, domain, endpoints);
  return rows.length ? (
    <p>
      Linked records ·{' '}
      {rows.map((r) => r.label + ' · ' + (r.target?.name ?? 'Unavailable')).join(', ')}
    </p>
  ) : null;
}

function useEndpoints() {
  const { domain, endpoints, state } = useCollection();
  return useMemo(
    () => (domain === 'faction' ? [...endpoints, ...diplomaticTargets(state.entries)] : endpoints),
    [domain, endpoints, state.entries],
  );
}
