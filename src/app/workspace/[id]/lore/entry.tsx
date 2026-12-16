import { useState } from 'react';
import {
  effectiveFields,
  type Entry,
  type Definition,
  type Change,
} from '../../../../modules/lore';
import { Button } from '../../../../ui/button';
import { Field } from '../../../../ui/field';
import { Notice } from '../../../../ui/notice';
import { RichTextEditor } from '../../../../ui/rich-text.client';
import { preview, useLore } from './context';
import { Definitions, TypePicker, ValueInput, withValue } from './fields';
import { LorePictureEditor } from './images.client';

const link = (id: string) => '#entry/' + id;
function ValueFields({
  fields,
  values,
  setValues,
  previous,
}: {
  fields: Definition[];
  values: Entry['values'];
  setValues: (next: Entry['values']) => void;
  previous: Definition[];
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((field) => {
        const source = previous.find(
          (item) =>
            item.kind === field.kind &&
            item.name.toLowerCase() === field.name.toLowerCase() &&
            values[item.id] !== undefined,
        );
        const key = source?.id ?? field.id;
        return (
          <ValueInput
            key={field.id}
            field={field}
            value={values[key]}
            onChange={(next) => {
              setValues(withValue(values, key, next));
            }}
          />
        );
      })}
    </div>
  );
}

function initialEntry(entry?: Entry, initialType?: string) {
  if (entry) return entry;
  return {
    id: crypto.randomUUID(),
    name: '',
    typeId: initialType ?? '',
    description: [],
    values: {},
    fields: [],
  };
}
function checkEdit(change: Extract<Change, { op: 'entry' }>, state: Parameters<typeof preview>[0]) {
  return change.name.trim() && change.typeId && change.fields.every((f) => f.name.trim())
    ? preview(state, [change]).error
    : '';
}
function previousSchema(
  entry: Entry | undefined,
  typeId: string,
  state: Parameters<typeof effectiveFields>[0],
) {
  return entry && entry.typeId !== typeId ? effectiveFields(state, entry.typeId) : [];
}
export function EditEntry({ entry, initialType }: { entry?: Entry; initialType?: string }) {
  const { state, universeId, version, save, onSaved, busy } = useLore();
  const [initial] = useState(() => initialEntry(entry, initialType));
  const { id } = initial;
  const [name, setName] = useState(initial.name);
  const [typeId, setType] = useState(initial.typeId);
  const [description, setDescription] = useState<Entry['description']>(initial.description);
  const [values, setValues] = useState<Entry['values']>(initial.values);
  const [fields, setFields] = useState<Entry['fields']>(initial.fields);
  const change: Change = {
    op: 'entry',
    create: !entry,
    id,
    name,
    typeId,
    description,
    values,
    fields,
  };
  const inherited = state.types.some((t) => t.id === typeId && !t.trashed)
    ? effectiveFields(state, typeId)
    : [];
  const previous = previousSchema(entry, typeId, state);
  const warning = checkEdit(change, state);
  const shared = { values, setValues, previous };
  function update(next: Definition[]) {
    const kept = new Set(next.map((f) => f.id));
    setValues(
      Object.fromEntries(
        Object.entries(values).filter(
          ([key]) => kept.has(key) || !fields.some((f) => f.id === key),
        ),
      ),
    );
    setFields(next);
  }
  return (
    <>
      <h1>{entry ? 'Edit entry' : 'New entry'}</h1>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save([change], 'entry/' + id);
        }}
        className="grid gap-6"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Entry name"
            name="name"
            required
            maxLength={160}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
          <TypePicker label="Type" empty="Choose a type" value={typeId} onChange={setType} />
        </div>
        <RichTextEditor
          value={description}
          onChange={setDescription}
          targets={state.entries.filter((e) => !e.trashed)}
        />
        {inherited.length > 0 && (
          <div className="grid gap-4 border-t border-border pt-4">
            <h2>Type fields</h2>
            <ValueFields {...shared} fields={inherited} />
          </div>
        )}
        <div className="grid gap-4 border-t border-border pt-4">
          <h2>Fields for this entry only</h2>
          <Definitions fields={fields} onChange={update} />
          <ValueFields {...shared} fields={fields} />
        </div>
        {warning && <Notice tone="error">{warning}</Notice>}
        <div className="flex flex-wrap gap-4 border-t border-border pt-4">
          <Button type="submit" disabled={busy || !!warning || !typeId}>
            Save entry
          </Button>
          <a href={entry ? link(id) : '#catalogue'} className="link-row">
            Cancel
          </a>
        </div>
      </form>
      <div className="grid gap-3 border-t border-border pt-4">
        <h2>Picture</h2>
        {entry ? (
          <LorePictureEditor
            entry={entry}
            universeId={universeId}
            version={version}
            onSaved={onSaved}
          />
        ) : (
          <p className="text-muted">Save your entry before adding a picture.</p>
        )}
      </div>
    </>
  );
}
