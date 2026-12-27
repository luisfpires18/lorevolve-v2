import { useState } from 'react';
import { ancestors, containedIds, isNested } from '@/modules/lore';
import { folded, type Entry, type Lore } from '@/modules/lore';
import { Field } from '@/ui/field';
import { useCollection, type SearchProps } from './context';
import { DetailSection } from './details';
import { HierarchyPicker } from './fields';

function places(state: Lore) {
  const active = state.entries.filter(isNested).filter((entry) => !entry.trashed);
  const names = new Map(active.map((p) => [p.id, p.name]));
  return active
    .map(({ id, name, profile }) => {
      const region = profile.parentId && names.get(profile.parentId);
      return { id, label: region ? name + ' · ' + region : name, aliases: profile.aliases };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}

interface ParentProps {
  id?: string;
  value: string | null;
  onChange: (id: string | null) => void;
}
export function ParentPicker({ id, value, onChange }: ParentProps) {
  const { state, labels, domain } = useCollection();
  const [query, setQuery] = useState('');
  const excluded = id ? containedIds(state, id) : new Set<string>();
  const possible = places(state).filter((p) => !excluded.has(p.id));
  const term = folded(query);
  const matches = possible.filter((p) =>
    [p.label, ...p.aliases].some((name) => folded(name).includes(term)),
  );
  const selected = possible.find((p) => p.id === value);
  const options = matches.filter((p) => p.id !== value);
  if (value) options.unshift(selected ?? { id: value, label: 'Parent unavailable', aliases: [] });
  return (
    <DetailSection title={domain === 'location' ? 'Geography' : 'Reporting line'} icon="geography">
      <Field
        type="search"
        label="Find a parent"
        name="parent-search"
        value={query}
        maxLength={160}
        onChange={(event) => {
          setQuery(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.preventDefault();
        }}
      />
      {term && !matches.length && (
        <p role="status" className="text-sm text-muted">
          No matching {labels.plural}.
        </p>
      )}
      <HierarchyPicker
        label={'Parent ' + labels.single}
        empty="No parent"
        options={options}
        value={value ?? ''}
        onChange={(next) => {
          onChange(next || null);
          setQuery('');
        }}
      />
      {value && !selected && (
        <p className="text-sm text-muted">
          The saved parent is unavailable. Leave it unchanged to keep the link or choose a new
          parent.
        </p>
      )}
    </DetailSection>
  );
}

export function BranchFilter({ criteria, update }: SearchProps) {
  const { state, labels } = useCollection();
  const options = [{ id: 'root', label: 'Root ' + labels.plural }, ...places(state)];
  return (
    <HierarchyPicker
      label={labels.label + ' and descendants'}
      empty={'All ' + labels.plural}
      options={options}
      value={criteria.parentId === null ? 'root' : (criteria.ancestorId ?? '')}
      onChange={(choice) => {
        const root = choice === 'root';
        update({
          ...criteria,
          parentId: root ? null : undefined,
          ancestorId: !root && choice ? choice : undefined,
        });
      }}
    />
  );
}

export function ParentPath({ entry }: { entry: Entry }) {
  const { state, labels, domain } = useCollection();
  if (!isNested(entry) || !entry.profile.parentId) return null;
  const parent = state.entries.find((e) => e.id === entry.profile.parentId && !e.trashed);
  const path = parent ? [...ancestors(state, parent.id), parent] : [];
  if (!path.length) return <p className="text-sm text-muted">Parent {labels.single} unavailable</p>;
  return (
    <nav aria-label={'Parent ' + labels.plural} className="flex flex-wrap items-center gap-x-2">
      <span className="text-sm text-muted">{domain === 'location' ? 'Within' : 'Reports to'}</span>
      {path.map((place, i) => (
        <span className="flex min-w-0 items-center gap-2" key={place.id}>
          {i > 0 && (
            <span className="text-muted" aria-hidden="true">
              /
            </span>
          )}
          <a className="link-row min-w-0 wrap-anywhere" href={'#entry/' + place.id}>
            {place.name}
          </a>
        </span>
      ))}
    </nav>
  );
}
