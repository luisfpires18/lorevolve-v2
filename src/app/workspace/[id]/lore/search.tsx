import { useState, type ReactNode } from 'react';
import type { Query } from '../../../../modules/lore';
import { Icon } from '../icon';
import { Button } from '../../../../ui/button';
import { Field } from '../../../../ui/field';
import { Select } from '../../../../ui/select';
import { TypePicker, ValueInput, withValue } from './fields';
import { typePath, useLore } from './context';
function canReset(q: string, count: number, sort: string, extra: string[]) {
  return !!q || count > 0 || sort === 'desc' || extra.length > 0;
}
export interface SearchProps {
  criteria: Query;
  update: (next: Query) => void;
}

export function Search({ criteria, update, children }: SearchProps & { children: ReactNode }) {
  const { state } = useLore();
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
  const count = Object.keys(filters).length + Number(!!typeId);
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-end justify-between gap-2 sm:justify-start sm:gap-3">
        <div className="min-w-40 flex-1 basis-full sm:max-w-2xl sm:basis-40">
          <Field
            label="Search lore"
            name="search"
            type="search"
            maxLength={160}
            value={q}
            onChange={(event) => {
              update({ ...criteria, q: event.target.value });
            }}
          />
        </div>
        <Button
          variant="quiet"
          aria-expanded={expanded}
          onClick={() => {
            setExpanded(!expanded);
          }}
        >
          <span className="flex items-center gap-2">
            <Icon path="M3 5h18M6 12h12M9 19h6" />
            Filters{count > 0 ? ' (' + String(count) + ')' : ''}
          </span>
        </Button>
        <div className="sm:ml-auto">
          <Select
            label="Sort by name"
            value={sort}
            onChange={(e) => {
              update({ ...criteria, sort: e.target.value === 'desc' ? 'desc' : 'asc' });
            }}
          >
            <option value="asc">A to Z</option>
            <option value="desc">Z to A</option>
          </Select>
        </div>
        {children}
        {canReset(q, count, sort, extra) && (
          <Button variant="quiet" onClick={reset}>
            Reset filters
          </Button>
        )}
      </div>
      {expanded && (
        <div className="grid gap-3 rounded-control bg-surface p-4 sm:grid-cols-2">
          <TypePicker
            label="Filter by type"
            empty="All types"
            value={typeId}
            onChange={(id) => {
              update({ ...criteria, typeId: id || undefined });
            }}
          />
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
