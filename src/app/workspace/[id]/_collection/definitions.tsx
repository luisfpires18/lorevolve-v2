import { useState } from 'react';
import type { Definition } from '../../../../modules/lore';
import { Checkbox } from '../../../../ui/checkbox';
import { Button } from '../../../../ui/button';
import { Field, TextArea } from '../../../../ui/field';
import { Select } from '../../../../ui/select';
import { labels } from './fields';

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
