import { DetailSection } from './details';
import { useProfile } from './character';
import { useEffect, useState, useRef } from 'react';
import {
  effectiveFields,
  type Entry,
  type Definition,
  type Change,
} from '../../../../modules/lore';
import { EditActions } from './tabs';
import { Button } from '@/ui/button';
import { Field } from '../../../../ui/field';
import { Notice } from '../../../../ui/notice';
import { RichTextEditor } from '../../../../ui/rich-text.client';
import { preview, useCollection } from './context';
import { Definitions } from './definitions';
import { inheritedFields, fieldSources, TypePicker, ValueInput, withValue } from './fields';
import { EntryPictureEditor } from './images.client';

const link = (id: string) => '#entry/' + id;
function ValueFields({
  fields,
  values,
  setValues,
  previous,
  typeId,
}: {
  typeId?: string;
  fields: Definition[];
  values: Entry['values'];
  setValues: (next: Entry['values']) => void;
  previous: Definition[];
}) {
  const { state } = useCollection();
  const sources = fieldSources(state.types);
  const nested = state.types.some((type) => type.id === typeId && type.parentId);
  return (
    <div className="property-inputs grid min-w-0 items-start gap-4">
      {fields.map((field) => {
        const source = previous.find(
          (item) =>
            item.kind === field.kind &&
            item.name.toLowerCase() === field.name.toLowerCase() &&
            values[item.id] !== undefined,
        );
        const key = source?.id ?? field.id;
        return (
          <div
            className={
              field.kind === 'multiline' ? 'col-span-full grid min-w-0 gap-1' : 'grid min-w-0 gap-1'
            }
            key={field.id}
          >
            <ValueInput
              key={field.id}
              field={field}
              value={values[key]}
              onChange={(next) => {
                setValues(withValue(values, key, next));
              }}
            />
            {nested && sources.has(field.id) && (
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

function PictureSection({ entry }: { entry?: Entry }) {
  const { labels, universeId, version, onSaved } = useCollection();
  return (
    <DetailSection icon="picture" title={labels.picture === 'picture' ? 'Picture' : 'Portrait'}>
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
    </DetailSection>
  );
}

function ValidationLink({ invalid }: { invalid: boolean }) {
  if (!invalid) return null;
  return (
    <Button
      variant="quiet"
      onClick={(event) => {
        const form = event.currentTarget.form;
        form?.querySelector<HTMLElement>('[aria-invalid=true], [role=alert][tabindex]')?.focus();
      }}
    >
      Review errors
    </Button>
  );
}

function PendingRemovals({ fields }: { fields: Definition[] }) {
  if (!fields.length) return null;
  const names = fields.map((field) => '“' + field.name + '”').join(', ');
  return (
    <p role="status" className="text-sm text-muted">
      Saving will remove {names} and any associated values.
    </p>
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
  const remaining = new Set(fields.map((field) => field.id));
  const removed = initial.fields.filter((field) => !remaining.has(field.id));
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
    removedFieldIds: removed.map((field) => field.id),
  };
  const inherited = inheritedFields(state, typeId);
  const previous = previousSchema(entry, typeId, state);
  const warning = profile.invalid ? '' : checkEdit(change, collection);
  const shared = { values, setValues, previous };
  const notice = useRef<HTMLParagraphElement>(null);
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
  const invalid = Boolean(warning || profile.invalid);
  const dirty = profile.dirty || hasEdits(change, initial);
  useDraftWarning(dirty && !busy, labels.single);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!invalid) save([change], 'entry/' + id);
      }}
      className="entry-editor grid min-w-0 gap-5"
    >
      <EditActions
        feedback={<ValidationLink invalid={invalid} />}
        subject={labels.single}
        cancel={entry ? link(id) : '#catalogue'}
        creating={!entry}
        dirty={dirty}
        disabled={busy || invalid || !typeId}
      />
      {warning && (
        <Notice ref={notice} tone="error">
          {warning}
        </Notice>
      )}
      <div className="entry-layout">
        <div className="entry-writing grid min-w-0 gap-5">
          <DetailSection icon="identity" title="Identity">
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
            <div className="grid min-w-0 gap-4 @min-[34rem]:has-[>div:nth-child(2)]:grid-cols-2">
              <TypePicker
                label="Type"
                empty="Choose a type (required)"
                value={typeId}
                onChange={setType}
              />
              {profile.status}
            </div>
            {profile.aliases}
          </DetailSection>
          <DetailSection icon="writing" title="Description">
            <RichTextEditor value={description} onChange={setDescription} targets={targets} />
          </DetailSection>
        </div>
        <div className="grid min-w-0 gap-5">
          <PictureSection entry={entry} />
          {profile.chronology}
        </div>
      </div>
      {inherited.length > 0 && (
        <DetailSection title="Type fields" icon="type">
          <ValueFields {...shared} fields={inherited} typeId={typeId} />
        </DetailSection>
      )}
      <DetailSection icon="custom" title={labels.label + '-only fields'}>
        <ValueFields {...shared} fields={fields} />
        <PendingRemovals fields={removed} />
        <Definitions fields={fields} onChange={update} compact />
      </DetailSection>
    </form>
  );
}
