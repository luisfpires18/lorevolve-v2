import { useState } from 'react';
import { related, linkKey, linkDomain, type FactionLink } from '@/modules/faction';
import { folded, type Entry } from '@/modules/lore';
import { Button } from '@/ui/button';
import { Field } from '@/ui/field';
import { useCollection } from './context';
import { HierarchyPicker } from './fields';
import { DetailSection } from './details';
import { collectionPaths } from '../destinations';

const titles = { member: 'Roster', allegiance: 'Political allegiance' };
type Props = { links: FactionLink[]; change: (links: FactionLink[]) => void };
function LinkGroup({ kind, links, change }: Props & { kind: FactionLink['kind'] }) {
  const { endpoints } = useCollection();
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
  return (
    <DetailSection title={title} icon="identity">
      {rows.map((row) => {
        const person = targets.find((t) => t.id === row.target);
        const update = (next: FactionLink) => {
          change(links.map((r) => (r === row ? next : r)));
        };
        return (
          <fieldset key={linkKey(row)} className="grid min-w-0 gap-2 border-b border-border pb-3">
            <legend className="mb-2 font-semibold">
              {person ? person.name + (person.trashed ? ' (in Trash)' : '') : 'Unavailable'}
            </legend>
            {row.kind === 'member' && !person?.trashed && (
              <div className="grid gap-2 sm:grid-cols-2">
                <Field
                  name={'rank-' + row.target}
                  label="Rank"
                  maxLength={160}
                  value={row.rank ?? ''}
                  onChange={(e) => {
                    update({ ...row, rank: e.target.value });
                  }}
                />
                <Field
                  name={'role-' + row.target}
                  label="Role"
                  maxLength={160}
                  value={row.role ?? ''}
                  onChange={(e) => {
                    update({ ...row, role: e.target.value });
                  }}
                />
              </div>
            )}
            <Button
              variant="quiet"
              onClick={() => {
                change(links.filter((r) => r !== row));
              }}
            >
              {kind === 'member' ? 'Remove member' : 'Remove allegiance'}
            </Button>
          </fieldset>
        );
      })}
      <Field
        name={kind + '-search'}
        type="search"
        label={'Search characters for ' + title.toLowerCase()}
        value={query}
        onChange={(e) => {
          search(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.preventDefault();
        }}
      />
      <HierarchyPicker
        label={kind === 'member' ? 'Add member' : 'Add allegiance'}
        empty={options.length ? 'Choose character' : 'No available characters'}
        options={options}
        value=""
        onChange={(target) => {
          if (target) {
            change([...links, { kind, target }]);
            search('');
          }
        }}
      />
    </DetailSection>
  );
}
export function LinkEditor(props: Props) {
  return (
    <>
      <LinkGroup {...props} kind="member" />
      <LinkGroup {...props} kind="allegiance" />
    </>
  );
}
export function LinkList({ entry }: { entry: Entry }) {
  const { universeId, domain, endpoints } = useCollection();
  const rows = related(entry, domain, endpoints);
  if (!rows.length) return null;
  return (
    <DetailSection
      title={domain === 'character' ? 'Factions' : 'Members and allegiance'}
      icon="identity"
    >
      <ul className="divide-y divide-border">
        {rows.map(({ label, link, target }) => (
          <li
            className="flex flex-wrap items-center justify-between gap-x-3 py-1"
            key={linkKey(link) + String(target?.id)}
          >
            <span className="text-muted">{label}</span>
            {target && !target.trashed ? (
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
  const { state, domain, endpoints } = useCollection();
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
