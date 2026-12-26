import {
  workspaceChangeSchema,
  imageSchema,
  type Change,
  type Lore,
  type Entry,
  type MentionTarget,
  type LoreType,
} from './model';
import { effectiveFields, saveType } from './hierarchy';
import { restoreEntry, saveEntry } from './entries';

function replace(lore: Lore, entry: Entry): Lore {
  const others = lore.entries.filter((e) => e.id !== entry.id);
  return { ...lore, entries: [...others, entry] };
}

function trash(lore: Lore, record: Entry | LoreType): Lore {
  if ('parentId' in record) {
    const child = lore.types.find((t) => !t.trashed && t.parentId === record.id);
    const entry = lore.entries.find((e) => !e.trashed && e.typeId === record.id);
    const dependent = child ?? entry;
    if (dependent)
      throw new Error('Move “' + dependent.name + '” first. This type has active dependents.');
    return {
      ...lore,
      types: lore.types.map((t) => (t.id === record.id ? { ...t, trashed: true } : t)),
    };
  }
  const type = lore.types.find((t) => t.id === record.typeId);
  if (!type) throw new Error('Missing type.');
  const snapshot = { name: type.name, fields: effectiveFields(lore, type.id) };
  return replace(lore, { ...record, snapshot, trashed: true });
}

function recover(
  lore: Lore,
  record: Entry | LoreType,
  change: Extract<Change, { op: 'restore' }>,
): Lore {
  if (!('parentId' in record)) return replace(lore, restoreEntry(lore, record, change));
  if (change.typeId || change.mapping) throw new Error('Only entries can map to a different type.');
  const parentId = change.parentId === undefined ? record.parentId : change.parentId;
  return saveType(lore, { ...record, parentId, trashed: false });
}

function checkIntent(create: boolean | undefined, record?: Entry | LoreType) {
  if (create && record) throw new Error('That ID is already in use.');
  if (!create && (!record || record.trashed)) throw new Error('Choose an active record to edit.');
}

function edit(
  lore: Lore,
  change: Extract<Change, { op: 'type' | 'entry' }>,
  targets: MentionTarget[],
  record?: Entry | LoreType,
) {
  checkIntent(change.create, record);
  if (change.op === 'entry') {
    if (record && !('typeId' in record)) throw new Error('Choose a lore entry.');
    return replace(lore, saveEntry(lore, change, record, targets));
  }
  if (record && !('parentId' in record)) throw new Error('Choose a lore type.');
  const { id, name, parentId, fields } = change;
  return saveType(lore, { id, name, parentId, fields, trashed: false });
}

// The caller supplies one authorized universe. Preview and commit use the same
// pure operation, so failed validation leaves the current revision unchanged.
export function apply(lore: Lore, input: Change): Lore {
  return applyWithTargets(lore, input, lore.entries);
}

// Cross-collection descriptions must resolve against the authorized Lore entries,
// independently of the records receiving the update.
export function applyWithTargets(lore: Lore, input: Change, targets: MentionTarget[]): Lore {
  const parsed =
    input.op === 'image' ? imageSchema.safeParse(input) : workspaceChangeSchema.safeParse(input);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new Error(
      'Check ' + (first?.path.join('.') || 'the requested change') + '. ' + (first?.message ?? ''),
    );
  }
  return applyValidated(lore, parsed.data, targets);
}

function attachImage(lore: Lore, record: Entry | LoreType, image: string | null): Lore {
  if (record.trashed || !('typeId' in record)) throw new Error('Choose an active entry.');
  return replace(lore, { ...record, image });
}

function applyValidated(lore: Lore, change: Change, targets: MentionTarget[]): Lore {
  const record =
    lore.types.find((t) => t.id === change.id) ?? lore.entries.find((e) => e.id === change.id);
  if (change.op === 'type' || change.op === 'entry') return edit(lore, change, targets, record);
  if (!record) throw new Error('Record unavailable.');
  if (change.op === 'image') return attachImage(lore, record, change.image);
  if (change.op === 'trash') {
    if (record.trashed) throw new Error('Already in Trash.');
    return trash(lore, record);
  }
  if (!record.trashed) throw new Error('Move to Trash first.');
  if (change.op === 'restore') return recover(lore, record, change);
  return {
    types: lore.types.filter((t) => t.id !== record.id),
    entries: lore.entries.filter((e) => e.id !== record.id),
  };
}
