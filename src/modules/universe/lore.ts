import { applyLocation, locationWorkspaceChangeSchema, type LocationChange } from '../location';
import { loadLocations, storeLocations } from '../location/server';
import { applyCharacter, characterWorkspaceChangeSchema, type CharacterChange } from '../character';
import { loadCharacters, storeCharacters } from '../character/server';
import { and, eq, exists, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../platform/db';
import { apply, workspaceChangeSchema, type Change, type Lore } from '../lore';
import { assembleLore, loadRecords, storeRecords, cleanupLoreImages } from '../lore/server';
import { universes as u, proposals as p } from './schema';

const stores = { lore: storeRecords, character: storeCharacters, location: storeLocations };
const schemas = {
  lore: workspaceChangeSchema,
  character: characterWorkspaceChangeSchema,
  location: locationWorkspaceChangeSchema,
};
export type Domain = keyof typeof stores;
type Actor = { id: string };
const scope = (actor: Actor, id: string) =>
  and(eq(u.ownerId, actor.id), eq(u.id, z.uuid().parse(id)));

export async function snapshot(actor: Actor, id: string, domain: Domain = 'lore') {
  const revision = db.select({ version: u.loreVersion }).from(u).where(scope(actor, id));
  const entries = loadRecords(actor.id, id);
  const [[row], rows, extra] =
    domain !== 'lore'
      ? await db.batch([
          revision,
          entries,
          (domain === 'character' ? loadCharacters : loadLocations)(actor.id, id),
        ])
      : await db.batch([revision, entries]);
  if (!row) throw new Error('Universe unavailable.');
  const lore = assembleLore(rows);
  const records = extra ? assembleLore(extra) : lore;
  return { ...row, ...records, domain, targets: lore.state.entries.filter((e) => !e.trashed) };
}
export async function readLore(actor: Actor, id: string, domain: Domain = 'lore') {
  const { version, state, targets } = await snapshot(actor, id, domain);
  return { version, state, targets: domain !== 'lore' ? targets : [] };
}

// Pending first: a concurrent approval can only move a key from pending into storage.
export async function loreImageReferences(actor: Actor, id: string) {
  const pending = await db
    .select({ after: p.after })
    .from(p)
    .where(
      and(
        eq(p.actorId, actor.id),
        eq(p.universeId, id),
        eq(p.status, 'pending'),
        sql`${p.kind} in ('lore.image','character.image','location.image')`,
      ),
    );
  const rows = await db.batch([
    loadRecords(actor.id, id),
    loadCharacters(actor.id, id),
    loadLocations(actor.id, id),
  ]);
  const { state } = assembleLore(rows.flat());
  return [
    ...pending.map((row) => (JSON.parse(row.after) as { image: string | null }).image),
    ...state.entries.map((e) => e.image),
  ].filter((k): k is string => !!k);
}

export function prepareLore(
  actor: Actor,
  id: string,
  version: number,
  state: Lore,
  ids: string[],
  domain: Domain,
  approved?: SQL,
) {
  const nonce = crypto.randomUUID();
  const advance = db
    .update(u)
    .set({ loreVersion: version + 1, loreWrite: nonce })
    .where(and(scope(actor, id), eq(u.loreVersion, version), approved))
    .returning({ version: u.loreVersion });
  const written = exists(
    db
      .select({ id: u.id })
      .from(u)
      .where(and(scope(actor, id), eq(u.loreWrite, nonce))),
  );
  const retained = new Set([...state.entries, ...state.types].map((r) => r.id));
  const removed = ids.filter((key) => !retained.has(key));
  const writes = [advance, stores[domain](actor.id, id, state, ids, written)] as const;
  if (!removed.length) return writes;
  return [...writes, ...redactChanges(actor, id, domain, removed, written)] as const;
}

function redactChanges(actor: Actor, id: string, domain: Domain, removed: string[], written: SQL) {
  const affected = and(
    written,
    eq(p.actorId, actor.id),
    eq(p.universeId, id),
    sql`${p.kind} like ${domain + '.%'} and json_extract(${p.after},'$.id') in (select value from json_each(${JSON.stringify(removed)}))`,
  );
  // Capture pending keys in the same guarded batch before erasure redacts the proposals.
  const image = sql<string>`json_extract(${p.after},'$.image')`;
  const pending = db
    .select({ key: image })
    .from(p)
    .where(
      and(
        affected,
        eq(p.kind, domain + '.image'),
        eq(p.status, 'pending'),
        sql`${image} is not null`,
      ),
    );
  const redact = db
    .update(p)
    .set({
      before: '{}',
      after: sql`json_object('id',json_extract(${p.after},'$.id'))`,
      status: sql`case when ${p.status}='pending' then 'stale' else ${p.status} end`,
      decidedAt: sql`coalesce(${p.decidedAt},${Date.now()})`,
    })
    .where(affected);
  return [pending, redact] as const;
}

type Snapshot = Awaited<ReturnType<typeof snapshot>>;
export function previewLore(current: Snapshot, change: Change) {
  if (current.erased.has(change.id)) throw new Error('This ID was permanently deleted.');
  const { state } = current;
  const applyChange = (state: Lore, edit: Change) =>
    current.domain === 'location'
      ? applyLocation(state, edit as LocationChange, current.targets)
      : current.domain === 'character'
        ? applyCharacter(state, edit as CharacterChange, current.targets)
        : apply(state, edit);
  if (change.op === 'erase' && live(state, change.id))
    return applyChange(applyChange(state, { op: 'trash', id: change.id }), change);
  return applyChange(state, change);
}

function live(state: Lore, id: string) {
  return [...state.entries, ...state.types].some((r) => r.id === id && !r.trashed);
}
function plan(current: Snapshot, changes: Change[], errors: string[]) {
  const ids = new Set<string>();
  let state = current.state;
  for (const change of changes) {
    try {
      if (ids.has(change.id)) throw new Error('Only one change per record is allowed.');
      state = previewLore({ ...current, state }, change);
      ids.add(change.id);
    } catch (reason) {
      const item = [...state.entries, ...state.types].find((r) => r.id === change.id);
      errors.push(
        (item?.name ?? change.id) +
          ' · ' +
          (reason instanceof Error ? reason.message : 'Invalid change.'),
      );
    }
  }
  return { state, ids: [...ids] };
}

async function commit(
  actor: Actor,
  id: string,
  current: Snapshot,
  changes: Change[],
  errors: string[],
) {
  const { state, ids } = plan(current, changes, errors);
  if (!ids.length) return current;
  const [result, , pending] = await db.batch([
    ...prepareLore(actor, id, current.version, state, ids, current.domain),
  ]);
  if (!result.length) throw new Error('Stale revision.');
  if (pending) {
    const retired = pending.map((row) => row.key);
    for (const item of current.state.entries)
      if (item.image && !state.entries.some((r) => r.id === item.id)) retired.push(item.image);
    if (retired.length) await cleanupLoreImages(id, () => loreImageReferences(actor, id), retired);
  }
  return { ...current, state, version: current.version + 1 };
}

export async function saveLoreImage(
  actor: Actor,
  id: string,
  version: number,
  entryId: string,
  image: string | null,
  domain: Domain = 'lore',
) {
  const current = await snapshot(actor, id, domain);
  if (version !== current.version) throw new Error('Stale revision.');
  const errors: string[] = [];
  const { state, version: next } = await commit(
    actor,
    id,
    current,
    [{ op: 'image', id: entryId, image }],
    errors,
  );
  if (errors.length) throw new Error('Image change failed.');
  return { state, version: next };
}

export async function saveLore(
  actor: Actor,
  id: string,
  expected: number,
  input: unknown,
  domain: Domain = 'lore',
) {
  const changes = z.array(schemas[domain]).min(1).max(100).parse(input);
  const errors: string[] = [];
  let current = await snapshot(actor, id, domain);
  if (current.version !== expected)
    return {
      state: current.state,
      version: current.version,
      errors: ['Lore has changed. Reopen this record before saving.'],
    };
  const first = changes
    .filter((c) => c.op === 'erase' && live(current.state, c.id))
    .map((c) => ({ id: c.id, op: 'trash' as const }));
  try {
    current = await commit(actor, id, current, first, errors);
    const ready = changes.filter((c) => c.op !== 'erase' || !live(current.state, c.id));
    const { state, version } = await commit(actor, id, current, ready, errors);
    return { state, version, errors };
  } catch {
    return {
      ...(await readLore(actor, id, domain)),
      errors: [
        ...errors,
        'Could not confirm all changes. Check Trash and the latest records before retrying.',
      ],
    };
  }
}
