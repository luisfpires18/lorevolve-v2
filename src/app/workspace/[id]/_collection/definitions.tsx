import { useEffect, useRef, useState } from 'react';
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
      rows={2}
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
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  const controls = (
    <div
      className={
        compact
          ? 'grid min-w-0 gap-3 rounded-control bg-surface p-3'
          : 'grid min-w-0 items-end gap-3 py-4 first:pt-0 last:pb-0 @min-[25rem]:grid-cols-2 @min-[38rem]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)_15rem]'
      }
    >
      <Field
        ref={input}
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
      <div className="flex flex-wrap items-center justify-between gap-2 @max-[38rem]:col-span-full">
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
      {field.kind === 'choice' && (
        <div className={compact ? 'min-w-0' : 'col-span-full @min-[38rem]:col-span-2'}>
          <Choices field={field} update={update} />
        </div>
      )}
    </div>
  );
  if (!compact) return controls;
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
      {controls}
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
  const add = (
    <Button
      variant="secondary"
      onClick={() => {
        onChange([...fields, { id: crypto.randomUUID(), kind: 'text', name: '', required: false }]);
      }}
    >
      Add field
    </Button>
  );
  return (
    <div className="@container grid min-w-0 gap-4">
      {!compact && (
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg">Fields</h2>
          {add}
        </div>
      )}
      {!compact && !fields.length && (
        <p className="text-sm text-muted">No fields defined on this type.</p>
      )}
      {fields.length > 0 && (
        <div className={compact ? 'grid min-w-0 gap-4' : 'grid min-w-0 divide-y divide-border'}>
          {fields.map((field, i) => (
            <DefinitionEditor
              key={field.id}
              field={field}
              index={i}
              open={!initialIds.has(field.id)}
              compact={compact}
              update={update}
              remove={() => {
                onChange(fields.filter((item) => item.id !== field.id));
              }}
            />
          ))}
        </div>
      )}
      {compact && <div>{add}</div>}
    </div>
  );
}
