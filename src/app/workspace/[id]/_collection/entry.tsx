import { useProfile } from './character';
import { useEffect, useState } from 'react';
import {
  effectiveFields,
  type Entry,
  type Definition,
  type Change,
} from '../../../../modules/lore';
import { Button, buttonClasses } from '../../../../ui/button';
import { Field } from '../../../../ui/field';
import { Notice } from '../../../../ui/notice';
import { RichTextEditor } from '../../../../ui/rich-text.client';
import { preview, useCollection } from './context';
import { Definitions } from './definitions';
import { fieldSources, TypePicker, ValueInput, withValue } from './fields';
import { EntryPictureEditor } from './images.client';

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
  const { state } = useCollection();
  const sources = fieldSources(state.types);
  return (
    <div className="grid min-w-0 gap-4">
      {fields.map((field) => {
        const source = previous.find(
          (item) =>
            item.kind === field.kind &&
            item.name.toLowerCase() === field.name.toLowerCase() &&
            values[item.id] !== undefined,
        );
        const key = source?.id ?? field.id;
        return (
          <div className="grid min-w-0 gap-1" key={field.id}>
            <ValueInput
              key={field.id}
              field={field}
              value={values[key]}
              onChange={(next) => {
                setValues(withValue(values, key, next));
              }}
            />
            {sources.has(field.id) && (
              <p className="text-sm text-muted">From {sources.get(field.id)}</p>
            )}
          </div>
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
type Draft = Pick<Entry, 'name' | 'typeId' | 'description' | 'fields' | 'values'>;
function hasEdits(change: Draft, initial: Draft) {
  return (
    change.name !== initial.name ||
    change.typeId !== initial.typeId ||
    change.description !== initial.description ||
    change.fields !== initial.fields ||
    change.values !== initial.values
  );
}

function inheritedFields(state: Parameters<typeof effectiveFields>[0], typeId: string) {
  return state.types.some((t) => t.id === typeId && !t.trashed)
    ? effectiveFields(state, typeId)
    : [];
}

// No draft content leaves the tab. Guard links and browser reload while editing.
function useDraftWarning(dirty: boolean, single: string) {
  useEffect(() => {
    if (!dirty) return;
    const editor = location.href;
    const discard = () => window.confirm('Discard unsaved changes to this ' + single + '?');
    let leaving = false;
    function leave(event: BeforeUnloadEvent) {
      if (!leaving) event.preventDefault();
    }
    function follow(event: MouseEvent) {
      const anchor = event.target instanceof Element && event.target.closest('a');
      if (!anchor || event.ctrlKey || event.metaKey || event.shiftKey || anchor.hash === '#main')
        return;
      if (discard()) {
        leaving = true;
        return;
      }
      event.preventDefault();
      event.stopPropagation();
    }
    function back(event: PopStateEvent) {
      if (leaving || location.href === editor || discard()) return;
      event.stopImmediatePropagation();
      history.pushState(history.state, '', editor);
    }
    window.addEventListener('beforeunload', leave);
    window.addEventListener('popstate', back, true);
    document.addEventListener('click', follow, true);
    return () => {
      window.removeEventListener('beforeunload', leave);
      window.removeEventListener('popstate', back, true);
      document.removeEventListener('click', follow, true);
    };
  }, [dirty, single]);
}

function EditActions({
  id,
  creating,
  dirty,
  disabled,
}: {
  id: string;
  creating: boolean;
  dirty: boolean;
  disabled: boolean;
}) {
  const { labels } = useCollection();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h1>
        {creating ? 'New' : 'Edit'} {labels.single}
      </h1>
      {dirty && <span className="text-sm text-muted">Unsaved changes</span>}
      <div className="ml-auto flex items-center gap-4">
        <a
          href={creating ? '#catalogue' : link(id)}
          className={buttonClasses('quiet') + ' no-underline'}
        >
          Cancel
        </a>
        <Button type="submit" disabled={disabled}>
          Save {labels.single}
        </Button>
      </div>
    </div>
  );
}
function PictureSection({ entry }: { entry?: Entry }) {
  const { labels, universeId, version, onSaved } = useCollection();
  return (
    <section className="grid min-w-0 gap-3 border-t border-border pt-4">
      <h2 className="text-lg">{labels.picture === 'picture' ? 'Picture' : 'Portrait'}</h2>
      {entry ? (
        <EntryPictureEditor
          entry={entry}
          universeId={universeId}
          version={version}
          onSaved={onSaved}
        />
      ) : (
        <p className="text-sm text-muted">
          Save your {labels.single} before adding a {labels.picture}.
        </p>
      )}
    </section>
  );
}

export function EditEntry({ entry, initialType }: { entry?: Entry; initialType?: string }) {
  const collection = useCollection();
  const { state, targets, domain, labels, save, busy } = collection;
  const profile = useProfile(entry, domain === 'character');
  const [initial] = useState(() => initialEntry(entry, initialType));
  const { id } = initial;
  const [name, setName] = useState(initial.name);
  const [typeId, setType] = useState(initial.typeId);
  const [description, setDescription] = useState<Entry['description']>(initial.description);
  const [values, setValues] = useState<Entry['values']>(initial.values);
  const [fields, setFields] = useState<Entry['fields']>(initial.fields);
  const change: Change = {
    ...profile.data,
    op: 'entry',
    create: !entry,
    id,
    name,
    typeId,
    description,
    values,
    fields,
  };
  const inherited = inheritedFields(state, typeId);
  const previous = previousSchema(entry, typeId, state);
  const warning = profile.invalid ? '' : checkEdit(change, collection);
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
  const dirty = profile.dirty || hasEdits(change, initial);
  useDraftWarning(dirty && !busy, labels.single);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!profile.invalid) save([change], 'entry/' + id);
      }}
      className="grid min-w-0 gap-5"
    >
      <EditActions
        id={id}
        creating={!entry}
        dirty={dirty}
        disabled={busy || !!warning || !typeId || profile.invalid}
      />
      {warning && <Notice tone="error">{warning}</Notice>}
      <div className="entry-layout grid min-w-0 items-start gap-6 xl:gap-10">
        <div className="entry-writing grid min-w-0 gap-5">
          <Field
            label={labels.label + ' name'}
            name="name"
            required
            maxLength={160}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
          <RichTextEditor value={description} onChange={setDescription} targets={targets} />
        </div>
        <div className="entry-support grid min-w-0 gap-6">
          <div className="grid min-w-0 gap-5">
            <TypePicker label="Type" empty="Choose a type" value={typeId} onChange={setType} />
            {profile.fields}
            <PictureSection entry={entry} />
          </div>
          <div className="grid min-w-0 gap-6">
            {inherited.length > 0 && (
              <section className="grid min-w-0 gap-3">
                <h2 className="text-lg">Type fields</h2>
                <ValueFields {...shared} fields={inherited} />
              </section>
            )}
            <section className="grid min-w-0 gap-3">
              <h2 className="text-lg">{labels.label}-only fields</h2>
              <ValueFields {...shared} fields={fields} />
              <Definitions fields={fields} onChange={update} compact />
            </section>
          </div>
        </div>
      </div>
    </form>
  );
}
