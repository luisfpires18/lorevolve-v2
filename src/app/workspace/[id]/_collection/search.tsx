import { useState, type ReactNode } from 'react';
import { StatusPicker } from './character';
import { Icon } from '../../../../ui/icon';
import { Button } from '../../../../ui/button';
import { CollectionTools, SearchField, NameOrder } from '../../../../ui/collection';
import { Select } from '../../../../ui/select';
import { TypePicker, ValueInput, withValue } from './fields';
import { type Criteria, typePath, useCollection } from './context';
function filteredLabel(count: number) {
  return count ? 'Filters (' + String(count) + ')' : 'Filters';
}
function canReset(q: string, count: number, sort: string, extra: string[]) {
  return !!q || count > 0 || sort === 'desc' || extra.length > 0;
}
export interface SearchProps {
  criteria: Criteria;
  update: (next: Criteria) => void;
}

export function Search({ criteria, update, children }: SearchProps & { children: ReactNode }) {
  const { state, domain, labels } = useCollection();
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
    update({ limit: criteria.limit });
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
  const count = Object.keys(filters).length + Number(!!typeId) + Number(!!criteria.status);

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
        <Select
          label="Items per page"
          value={criteria.limit}
          onChange={(event) => {
            update({ ...criteria, limit: Number(event.target.value) });
          }}
        >
          {[12, 24, 48, 96].map((size) => (
            <option key={size} value={size}>
              {size} per page
            </option>
          ))}
        </Select>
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
          {domain === 'character' && (
            <StatusPicker
              filter
              value={criteria.status}
              update={(status) => {
                update({ ...criteria, status });
              }}
            />
          )}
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
