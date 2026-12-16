import { useState } from 'react';
import type { Definition, LoreType } from '../../../../modules/lore';
import { Checkbox } from '../../../../ui/checkbox';
import { Button } from '../../../../ui/button';
import { Field, TextArea } from '../../../../ui/field';
import { Select } from '../../../../ui/select';
import { useLore, typePath } from './context';

const labels = {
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
  const { state } = useLore();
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

export function fieldSources(types: LoreType[]) {
  const sources = new Map<string, string>();
  for (const type of types) {
    for (const field of type.fields) sources.set(field.id, type.name);
  }
  return sources;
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
    <dl className="divide-y divide-border border-y border-border">
      {fields.map((field) => (
        <div key={field.id} className="grid grid-cols-2 gap-3 py-2">
          <dt className="text-sm text-muted">
            {field.name}
            {sources?.has(field.id) && <span className="block">From {sources.get(field.id)}</span>}
          </dt>
          <dd className="text-sm font-medium whitespace-pre-wrap">
            {values
              ? display(values[field.id])
              : labels[field.kind] + (field.required ? ' · Required' : '')}
          </dd>
        </div>
      ))}
    </dl>
  );
}
function display(value?: string | number | boolean) {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return value ?? '—';
}

function Choices({ field, update }: { field: Definition; update: (value: Definition) => void }) {
  const [value, setValue] = useState(field.options?.join('\n') ?? '');
  return (
    <TextArea
      label="Choices, one per line"
      value={value}
      required
      onChange={(event) => {
        const text = event.target.value;
        setValue(text);
        update({
          ...field,
          options: text
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
        });
      }}
    />
  );
}

function DefinitionEditor({
  field,
  index,
  open,
  compact,
  update,
  remove,
}: {
  field: Definition;
  index: number;
  open: boolean;
  compact: boolean;
  update: (field: Definition) => void;
  remove: () => void;
}) {
  return (
    <details
      onInvalidCapture={(event) => {
        event.currentTarget.open = true;
      }}
      className="min-w-0"

      open={open}
    >
      <summary className="min-h-11 cursor-pointer py-3 font-medium text-primary">
        {field.name ? 'Edit ' + field.name + ' field' : 'New field'}
      </summary>
      <div className="grid min-w-0 gap-3 rounded-control bg-surface p-3">
        <div className={compact ? 'grid gap-3' : 'grid gap-3 sm:grid-cols-2'}>
          <Field
            name={field.id}
            label="Field name"
            required
            maxLength={160}
            value={field.name}
            onChange={(e) => {
              update({ ...field, name: e.target.value });
            }}
          />
          <Select
            label="Field kind"
            value={field.kind}
            onChange={(e) => {
              const kind = e.target.value as Definition['kind'];
              update({ name: field.name, id: field.id, required: field.required, kind });
            }}
          >
            {Object.entries(labels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </div>
        {field.kind === 'choice' && <Choices field={field} update={update} />}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Checkbox
            checked={field.required}
            onChange={(required) => {
              update({ ...field, required });
            }}
          >
            Required
          </Checkbox>
          <Button
            variant="secondary"
            aria-label={'Remove field ' + (field.name || String(index + 1))}
            onClick={() => {
              remove();
            }}
          >
            Remove field
          </Button>
        </div>
      </div>
    </details>
  );
}

export function Definitions({
  compact = false,
  fields,
  onChange,
}: {
  fields: Definition[];
  compact?: boolean;
  onChange: (fields: Definition[]) => void;
}) {
  const [initialIds] = useState(() => new Set(fields.map((f) => f.id)));
  function update(value: Definition) {
    onChange(fields.map((item) => (item.id === value.id ? value : item)));
  }
  return (
    <div className="grid gap-3">
      {fields.map((field, i) => (
        <DefinitionEditor
          key={field.id}
          field={field}
          index={i}
          open={!compact || !initialIds.has(field.id)}
          compact={compact}
          update={update}
          remove={() => {
            onChange(fields.filter((item) => item.id !== field.id));
          }}
        />
      ))}
      <div>
        <Button
          variant="secondary"
          onClick={() => {
            onChange([
              ...fields,
              { id: crypto.randomUUID(), kind: 'text', name: '', required: false },
            ]);
          }}
        >
          Add field
        </Button>
      </div>
    </div>
  );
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
