import { LoreHeader } from './tabs';
import { useState } from 'react';
import {
  effectiveFields,
  type LoreType,
  type Entry,
  type Definition,
  type Change,
} from '../../../../modules/lore';
import { Button, buttonClasses } from '../../../../ui/button';
import { Checkbox } from '../../../../ui/checkbox';
import { Select } from '../../../../ui/select';
import { Field } from '../../../../ui/field';
import { Notice } from '../../../../ui/notice';
import { Results } from '../../../../ui/results';
import { preview, useLore } from './context';
import { TypePicker, Facts } from './fields';
import { LoreImage } from './images.client';
import { Removal } from './removal';

function RestoreAction({ changes }: { changes: Change[] }) {
  const { state, save, busy } = useLore();
  const { error } = preview(state, changes);
  return (
    <>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex flex-wrap gap-3">
        <Button
          disabled={busy || !!error}
          onClick={() => {
            save(changes, 'trash');
          }}
        >
          Confirm restore
        </Button>
        <a href="#trash" className={buttonClasses('quiet') + ' no-underline'}>
          Cancel
        </a>
      </div>
    </>
  );
}

function RestoreType({ type }: { type: LoreType }) {
  const { state } = useLore();
  const [parent, setParent] = useState(type.parentId ?? '');
  const available = state.types.some((t) => t.id === parent && !t.trashed);
  return (
    <>
      <h1>Restore {type.name}</h1>
      <TypePicker label="Parent type" empty="No parent" value={parent} onChange={setParent} />
      {parent && !available && (
        <Notice>
          The original parent is unavailable. Restore it first or choose a new parent.
        </Notice>
      )}
      <Facts fields={type.fields} />
      <RestoreAction changes={[{ op: 'restore', id: type.id, parentId: parent || null }]} />
    </>
  );
}

function Mapping({
  source,
  targets,
  onChange,
  value,
}: {
  source: Definition;
  targets: Definition[];
  onChange: (target: string) => void;
  value: string;
}) {
  return (
    <Select
      label={'Map ' + source.name + ' to'}
      value={value}
      onChange={(e) => {
        onChange(e.target.value);
      }}
    >
      <option value="">Match by ID or name</option>
      {targets
        .filter((t) => t.kind === source.kind)
        .map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
    </Select>
  );
}

export function Restore({ item }: { item: Entry | LoreType }) {
  if ('parentId' in item) return <RestoreType type={item} />;
  return <RestoreEntry entry={item} />;
}

function savedSchema(entry: Entry) {
  return entry.snapshot ?? { name: '', fields: [] };
}
function RestoreEntry({ entry }: { entry: Entry }) {
  const { state, universeId } = useLore();
  const [typeId, setType] = useState(entry.typeId);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const original = savedSchema(entry);
  const [name, setName] = useState(original.name);
  const [copy] = useState(() => ({
    id: crypto.randomUUID(),
    fields: original.fields.map((f) => ({ ...f, id: crypto.randomUUID() })),
  }));
  const create = typeId === 'new';
  const available = state.types.some((t) => t.id === typeId && !t.trashed);
  const fields = original.fields;
  const targets = available ? effectiveFields(state, typeId) : [];
  const sources = available ? fields.filter((f) => entry.values[f.id] !== undefined) : [];
  const changes: Change[] = [];
  if (create) changes.push({ op: 'type', ...copy, name, parentId: null, create: true });
  changes.push({ op: 'restore', id: entry.id, typeId: create ? copy.id : typeId, mapping });
  return (
    <>
      <h1>Restore {entry.name}</h1>
      <div className="grid min-w-0 items-start gap-6 wrap-anywhere lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section className="min-w-0 space-y-4 rounded-control bg-surface p-4">
          <h2>Saved details</h2>
          <div className="flex items-center gap-3">
            <span className="size-20 shrink-0 overflow-hidden rounded-control">
              <LoreImage entry={entry} universeId={universeId} />
            </span>
            <p>Original type · {original.name}</p>
          </div>
          <Facts fields={[...fields, ...entry.fields]} values={entry.values} />
        </section>
        <section className="grid min-w-0 gap-4">
          <h2>Destination</h2>
          {create ? (
            <Field
              label="New type name"
              name="name"
              required
              maxLength={160}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
              }}
            />
          ) : (
            <TypePicker
              label="Restore to type"
              empty="Choose a type"
              value={typeId}
              onChange={(id) => {
                setType(id);
                setMapping({});
              }}
            />
          )}
          <div>
            <Button
              variant="secondary"
              onClick={() => {
                setType(create ? entry.typeId : 'new');
                setMapping({});
              }}
            >
              {create ? 'Use existing type' : 'Create a type from saved fields'}
            </Button>
          </div>
          {sources.length > 0 && (
            <p className="text-sm text-muted">
              We match each field by ID, then by name. To choose another field, select one of the
              same kind for each value.
            </p>
          )}
          {sources.map((field) => (
            <Mapping
              key={field.id}
              source={field}
              targets={targets}
              value={mapping[field.id] ?? ''}
              onChange={(target) => {
                const next = { ...mapping };
                if (target) next[field.id] = target;
                else Reflect.deleteProperty(next, field.id);
                setMapping(next);
              }}
            />
          ))}
          {available || create ? (
            <RestoreAction changes={changes} />
          ) : (
            <div>
              <Notice>
                Choose a compatible type, restore the original or create a new type with the saved
                fields.
              </Notice>
              <a href="#trash" className={buttonClasses('quiet') + ' no-underline'}>
                Cancel
              </a>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

export function Trash() {
  const { state, universeId, save, busy } = useLore();
  const [selected, setSelected] = useState<string[]>([]);
  const records = [...state.entries, ...state.types]
    .filter((r) => r.trashed)
    .sort((a, b) => a.name.localeCompare(b.name));
  const items = records.filter((r) => selected.includes(r.id));
  return (
    <>
      <LoreHeader route="trash" total={records.length} />
      {records.length > 0 && (
        <p className="text-muted">
          Choose Restore to review saved details. Restoring a selection uses the original types and
          parents.
        </p>
      )}
      {items.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            disabled={busy}
            onClick={() => {
              save(
                items.map(({ id }) => ({ op: 'restore', id })),
                'trash',
              );
            }}
          >
            Restore selected
          </Button>
          <Removal destination="trash" items={items} key={items.map((i) => i.id).join()} />
        </div>
      )}
      {!records.length && (
        <p className="text-muted">
          Trash is empty. Entries and types you move here can be restored.
        </p>
      )}
      <Results list>
        {records.map((record) => (
          <li
            key={record.id}
            className="flex min-w-0 flex-wrap items-center gap-3 py-4 wrap-anywhere"
          >
            <div className="flex min-w-0 basis-full items-center gap-2 sm:basis-60 sm:grow">
              <div className="w-11 shrink-0">
                <Checkbox
                  checked={selected.includes(record.id)}
                  onChange={(checked) => {
                    setSelected(
                      checked
                        ? [...selected, record.id]
                        : selected.filter((id) => id !== record.id),
                    );
                  }}
                >
                  <span className="sr-only">Select {record.name}</span>
                </Checkbox>
              </div>
              {!('parentId' in record) && (
                <span className="size-12 shrink-0 overflow-hidden rounded-inner">
                  <LoreImage entry={record} universeId={universeId} />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="font-serif font-semibold">{record.name}</p>
                <p className="text-sm text-muted">
                  {'parentId' in record ? 'Type' : record.snapshot?.name}
                </p>
              </div>
            </div>
            <a
              className={buttonClasses('secondary') + ' no-underline'}
              href={'#restore/' + record.id}
            >
              Restore
            </a>
            <Removal items={[record]} destination="trash" />
          </li>
        ))}
      </Results>
    </>
  );
}
