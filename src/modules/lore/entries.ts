import type { Change, Entry, Definition, Lore, MentionTarget } from './model';
import { checkDefinitions, checkEntry, folded } from './fields';
import { effectiveFields } from './hierarchy';

type Edit = Extract<Change, { op: 'entry' }>;
type Mapping = Record<string, string>;
type Values = Entry['values'];

function existingMentions(old?: Entry) {
  // Existing unresolved links survive unrelated edits. They cannot be introduced anew.
  const existing = new Map<string, number>();
  for (const span of old?.description ?? []) {
    if ('mention' in span) existing.set(span.mention, (existing.get(span.mention) ?? 0) + 1);
  }
  return existing;
}

function checkMentions(entries: MentionTarget[], edit: Edit, old?: Entry) {
  const targets = new Set(entries.filter((e) => !e.trashed).map((e) => e.id));
  const existing = existingMentions(old);
  let size = 0;
  for (const span of edit.description) {
    if ('text' in span) size += span.text.length;
    else if (!targets.has(span.mention)) {
      const count = existing.get(span.mention);
      if (!count) throw new Error('Choose an active entry for each new mention.');
      existing.set(span.mention, count - 1);
    }
  }
  if (size > 50000) throw new Error('Use 50,000 characters or fewer in the description.');
}

function destination(source: Definition, fields: Definition[], mapping: Mapping) {
  const explicit = mapping[source.id];
  const target =
    fields.find((f) => f.id === (explicit ?? source.id)) ??
    (!explicit && fields.find((f) => folded(f.name) === folded(source.name)));
  if (!target || target.kind !== source.kind)
    throw new Error(
      'Add a compatible ' +
        source.kind +
        ' field for “' +
        source.name +
        '” or choose a different type.',
    );
  return target;
}

// Read from the old values and write to a fresh object. Never overwrite another
// source or a newly supplied value, even if a mapping swaps two field IDs.
function remap(
  sources: Definition[],
  targets: Definition[],
  values: Values,
  mapping: Mapping,
): Values {
  const from = new Map(sources.map((f) => [f.id, f]));
  if (Object.keys(mapping).some((id) => !from.has(id) || values[id] === undefined))
    throw new Error('Only map fields with existing values.');
  const moved: Values = {};
  const taken = new Set<string>();
  for (const [key, value] of Object.entries(values)) {
    const source = from.get(key);
    const target = source ? destination(source, targets, mapping).id : key;
    if ((source && taken.has(target)) || (moved[target] !== undefined && moved[target] !== value))
      throw new Error('Two values would be assigned to the same field.');
    moved[target] = value;
    if (source) taken.add(target);
  }
  return moved;
}

export function saveEntry(
  lore: Lore,
  edit: Edit,
  old: Entry | undefined,
  mentions: MentionTarget[],
): Entry {
  checkDefinitions(lore, edit.id, edit.fields);
  checkMentions(mentions, edit, old);
  const { id, name, typeId, description, fields } = edit;
  const targets = [...effectiveFields(lore, typeId), ...fields];
  const retained = retainedValues(old ?? { fields: [], values: {} }, edit);
  let values = edit.values;
  if (old && typeId !== old.typeId) {
    const previous = effectiveFields(lore, old.typeId);
    values = remap(previous, targets, { ...retained, ...values }, {});
  }
  const saved = {
    id,
    name,
    typeId,
    description,
    fields,
    values,
    image: old?.image ?? null,
    trashed: false,
  };
  checkEntry(saved, targets);
  return saved;
}

// Only explicitly removed entry-owned fields can lose a value and definition
// together. Remove them before remapping so a type change cannot revive them.
function retainedValues(old: Pick<Entry, 'fields' | 'values'>, edit: Edit) {
  const removed = new Set(edit.removedFieldIds);
  const kept = new Map(edit.fields.map((field) => [field.id, field.kind]));
  for (const id of removed) {
    if (
      !old.fields.some((field) => field.id === id) ||
      kept.has(id) ||
      edit.values[id] !== undefined
    )
      throw new Error('Only remove a field and its value from this record.');
  }
  for (const field of old.fields) {
    if (old.values[field.id] === undefined || removed.has(field.id)) continue;
    if (kept.get(field.id) !== field.kind)
      throw new Error('Clear “' + field.name + '” and save before removing or changing its kind.');
  }
  return Object.fromEntries(Object.entries(old.values).filter(([id]) => !removed.has(id)));
}

export function restoreEntry(
  lore: Lore,
  entry: Entry,
  change: Extract<Change, { op: 'restore' }>,
): Entry {
  if (change.parentId !== undefined) throw new Error('Only a type can have a parent.');
  const typeId = change.typeId ?? entry.typeId;
  const { snapshot, ...data } = entry;
  if (!snapshot) throw new Error('Missing recovery information.');
  const inherited = effectiveFields(lore, typeId);
  const values = remap(snapshot.fields, inherited, entry.values, change.mapping ?? {});
  const saved = { ...data, typeId, values, trashed: false };
  checkEntry(saved, [...inherited, ...data.fields]);
  return saved;
}
