import type { ReactNode } from 'react';
import { effectiveFields, type Definition, type LoreType } from '../../../../modules/lore';
import { Field, TextArea } from '../../../../ui/field';
import { Select } from '../../../../ui/select';
import { useCollection, typePath } from './context';

export const labels = {
  text: 'Text',
  multiline: 'Long text',
  boolean: 'Yes or no',
  number: 'Number',
  date: 'Date',
  choice: 'Choice',
};
export function TypePicker({
  label,
  empty,
  value,
  onChange,
  exclude,
}: {
  label: string;
  empty: string;
  value: string;
  onChange: (id: string) => void;
  exclude?: string;
}) {
  const { state } = useCollection();
  const options = state.types
    .filter((t) => !t.trashed && t.id !== exclude)
    .map((t) => ({ id: t.id, label: typePath(state.types, t.id) }))
    .sort((a, b) => a.label.localeCompare(b.label));
  return (
    <Select
      label={label}
      value={value}
      onChange={(event) => {
        onChange(event.target.value);
      }}
    >
      <option value="">{empty}</option>
      {options.map((t) => (
        <option key={t.id} value={t.id}>
          {t.label}
        </option>
      ))}
    </Select>
  );
}

export function inheritedFields(state: Parameters<typeof effectiveFields>[0], typeId: string) {
  return state.types.some((t) => t.id === typeId && !t.trashed)
    ? effectiveFields(state, typeId)
    : [];
}

export function fieldSources(types: LoreType[]) {
  const sources = new Map<string, string>();
  for (const type of types) {
    for (const field of type.fields) sources.set(field.id, type.name);
  }
  return sources;
}

export function populated(
  entry: { values: Record<string, string | number | boolean> },
  fields: Definition[],
) {
  return fields.filter(({ id }) => {
    const value = entry.values[id];
    return value !== undefined && String(value).trim() !== '';
  });
}
export function Facts({
  fields,
  values,
  sources,
}: {
  fields: Definition[];
  sources?: ReadonlyMap<string, string>;
  values?: Record<string, string | number | boolean>;
}) {
  return (
    <FactList
      rows={fields.map((field) => ({
        id: field.id,
        name: field.name,
        source: sources?.get(field.id),
        value: values
          ? display(values[field.id])
          : labels[field.kind] + (field.required ? ' · Required' : ''),
      }))}
    />
  );
}
export function FactList({
  rows,
}: {
  rows: { id: string; name: string; source?: string; value: ReactNode }[];
}) {
  return (
    <dl className="grid gap-2">
      {rows.map(({ id, name, source, value }) => (
        <div key={id} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3">
          <dt className="text-sm text-muted">
            {name}
            {source && <span className="block">From {source}</span>}
          </dt>
          <dd className="text-sm font-medium whitespace-pre-wrap">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
function display(value?: string | number | boolean) {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return value ?? '—';
}

type Value = number | string | boolean;
function inputLabel(field: Definition, required: boolean) {
  return (field.name || 'Value') + (required ? ' (required)' : '');
}
export function ValueInput({
  field,
  value,
  onChange,
  filter = false,
}: {
  field: Definition;
  value?: Value;
  onChange: (value: Value | undefined) => void;
  filter?: boolean;
}) {
  const required = !filter && field.required;
  const label = inputLabel(field, required);
  const props = { name: field.id, label, required, value: String(value ?? '') };
  if (field.kind === 'boolean' || field.kind === 'choice') {
    return (
      <Select
        {...props}
        onChange={(e) => {
          onChange(parseValue(field, e.target.value));
        }}
      >
        <option value="">{filter ? 'Any' : 'Choose a value'}</option>
        {field.kind === 'boolean' ? (
          <>
            <option value="true">Yes</option>
            <option value="false">No</option>
          </>
        ) : (
          field.options?.map((option, i) => <option key={i}>{option}</option>)
        )}
      </Select>
    );
  }
  if (field.kind === 'multiline')
    return (
      <TextArea
        {...props}
        maxLength={10000}
        onChange={(e) => {
          onChange(e.target.value || undefined);
        }}
      />
    );
  return (
    <Field
      {...props}
      type={field.kind}
      step="any"
      maxLength={500}
      onChange={(e) => {
        onChange(parseValue(field, e.target.value));
      }}
    />
  );
}

function parseValue(field: Definition, text: string) {
  if (!text) return undefined;
  if (field.kind === 'boolean') return text === 'true';
  if (field.kind === 'number') return Number(text);
  return text;
}

export function withValue(values: Record<string, Value>, id: string, value?: Value) {
  const next = { ...values };
  if (value === undefined)
    return Object.fromEntries(Object.entries(values).filter(([key]) => key !== id));
  else next[id] = value;
  return next;
}
