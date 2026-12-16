import { useState } from 'react';
import {
  backlinks,
  effectiveFields,
  type Entry,
  type Definition,
  type Change,
} from '../../../../modules/lore';
import { Button, buttonClasses } from '../../../../ui/button';
import { Field } from '../../../../ui/field';
import { Notice } from '../../../../ui/notice';
import { RichText, RichTextEditor } from '../../../../ui/rich-text.client';
import { typePath, preview, useLore } from './context';
import { Definitions, Facts, TypePicker, ValueInput, withValue } from './fields';
import { LoreImage, LorePictureEditor } from './images.client';
import { excerpt } from './summary';
import { Removal } from './removal';

const link = (id: string) => '#entry/' + id;
function EntryFacts({ entry, compact }: { entry: Entry; compact: boolean }) {
  const { state, universeId } = useLore();
  const fields = [...effectiveFields(state, entry.typeId), ...entry.fields];
  const incoming = backlinks(state, entry.id);
  return (
    <div className="grid min-w-0 gap-4">
      {!compact && entry.image && (
        <div className="aspect-square overflow-hidden rounded-control bg-surface">
          <LoreImage entry={entry} universeId={universeId} original />
        </div>
      )}
      {fields.length > 0 && <Facts fields={fields} values={entry.values} />}
      {incoming.length > 0 && (
        <div className="mt-2">
          <h2 className="text-lg">Mentioned in</h2>
          <ul>
            {incoming.map((item) => (
              <li key={item.id}>
                <a href={link(item.id)} className="link-row">
                  {item.name}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
export function EntryDetails({ entry, compact = false }: { entry: Entry; compact?: boolean }) {
  const { state, universeId } = useLore();
  const Title = compact ? 'h2' : 'h1';
  return (
    <>
      {compact && entry.image && (
        <div className="max-h-60 overflow-hidden rounded-control [&_img]:max-h-60 [&_img]:h-auto">
          <LoreImage entry={entry} universeId={universeId} original />
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-base font-semibold text-primary">
          {typePath(state.types, entry.typeId)}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {compact && (
            <a href={link(entry.id)} className="link-row">
              Open entry
            </a>
          )}
          <a href={'#edit/' + entry.id} className={buttonClasses('secondary') + ' no-underline'}>
            Edit entry
          </a>
        </div>
      </div>
      <article className={compact ? 'grid gap-6' : 'grid items-start gap-8 lg:grid-cols-[3fr_2fr]'}>
        <div className="grid min-w-0 gap-4">
          <Title>{entry.name}</Title>
          {entry.description.length ? (
            <RichText
              value={compact ? excerpt(entry.description) : entry.description}
              targets={state.entries.filter((e) => !e.trashed)}
              link={link}
            />
          ) : (
            <p className="text-muted">No description yet.</p>
          )}
        </div>
        <EntryFacts entry={entry} compact={compact} />
      </article>
      {!compact && (
        <div className="mt-8 border-t border-border pt-4">
          <Removal items={[entry]} destination="catalogue" />
        </div>
      )}
    </>
  );
}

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
