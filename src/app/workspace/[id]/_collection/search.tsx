import { BranchFilter } from './branches';
import { useState, type ReactNode } from 'react';
import { StatusPicker } from './identity';
import { Icon } from '../../../../ui/icon';
import { Button } from '../../../../ui/button';
import { CollectionTools, SearchField, NameOrder } from '../../../../ui/collection';
import { Select } from '../../../../ui/select';
import { TypePicker, ValueInput, withValue } from './fields';
import { type SearchProps, typePath, useCollection } from './context';
function filteredLabel(count: number) {
  return count ? 'Filters (' + String(count) + ')' : 'Filters';
}
function canReset(q: string, count: number, sort: string, extra: string[]) {
  return !!q || count > 0 || sort === 'desc' || extra.length > 0;
}
function ProfileFilters({ criteria, update }: SearchProps) {
  const { domain } = useCollection();
  return (
    <>
      {domain !== 'lore' && (
        <StatusPicker
          filter
          value={criteria.status}
          update={(status) => {
            update({ ...criteria, status });
          }}
        />
      )}
      {(domain === 'location' || domain === 'faction') && (
        <BranchFilter criteria={criteria} update={update} />
      )}
    </>
  );
}
export function Search({ criteria, update, children }: SearchProps & { children: ReactNode }) {
  const { state, labels } = useCollection();
  const [expanded, setExpanded] = useState(false);
  const { q = '', sort = 'asc', typeId = '', filters = {} } = criteria;
  const [extra, setExtra] = useState<string[]>([]);
  const fields = [...state.types, ...state.entries]
    .filter((record) => !record.trashed)
    .flatMap((record) =>
      record.fields.map((field) => ({
        field,
        label:
          ('parentId' in record ? typePath(state.types, record.id) : record.name) +
          ' / ' +
          field.name,
      })),
    );
  const used = fields.filter(({ field }) => field.id in filters || extra.includes(field.id));
  function reset() {
    update({});
    setExtra([]);
  }
  const typePicker = (
    <TypePicker
      label="Filter by type"
      empty="All types"
      value={typeId}
      onChange={(id) => {
        update({ ...criteria, typeId: id || undefined });
      }}
    />
  );
  const geographic = criteria.parentId === null || !!criteria.ancestorId;
  const count =
    Object.keys(filters).length + Number(!!typeId) + Number(!!criteria.status) + Number(geographic);

  return (
    <div className="grid gap-3 max-md:has-[button[aria-expanded=false]]:sticky max-md:top-0 max-md:z-10 max-md:bg-background">
      <CollectionTools>
        <SearchField
          label={'Search ' + labels.catalogue.toLowerCase()}
          value={q}
          update={(value) => {
            update({ ...criteria, q: value });
          }}
        />
        {!expanded && <div className="hidden w-40 lg:block">{typePicker}</div>}
        <Button
          variant="quiet"
          aria-expanded={expanded}
          title="Filters"
          onClick={() => {
            setExpanded(!expanded);
          }}
        >
          <span className="flex items-center gap-2">
            <Icon path="M3 5h18M6 12h12M9 19h6" />
            <span className="max-[23rem]:sr-only">{filteredLabel(count)}</span>
          </span>
        </Button>
        {children}
        {canReset(q, count, sort, extra) && (
          <Button variant="quiet" onClick={reset}>
            Reset filters
          </Button>
        )}
      </CollectionTools>
      {expanded && (
        <div className="grid gap-3 rounded-control bg-surface p-4 sm:grid-cols-2">
          {typePicker}
          <NameOrder
            fullWidth
            value={sort}
            update={(value) => {
              update({ ...criteria, sort: value });
            }}
          />
          <ProfileFilters criteria={criteria} update={update} />
          {fields.length > 0 && (
            <Select
              label="Add field filter"
              value=""
              onChange={(e) => {
                setExtra([...extra, e.target.value]);
              }}
            >
              <option value="">Choose a field</option>
              {fields
                .filter((item) => !used.includes(item))
                .map(({ field, label }) => (
                  <option key={field.id} value={field.id}>
                    {label}
                  </option>
                ))}
            </Select>
          )}
          {used.map(({ field, label }) => (
            <ValueInput
              key={field.id}
              field={{ ...field, name: label }}
              filter
              value={filters[field.id]}
              onChange={(next) => {
                update({ ...criteria, filters: withValue(filters, field.id, next) });
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
