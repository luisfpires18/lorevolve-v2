import { and, eq, exists, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../platform/db';
import { apply, changeSchema, type Change, type Lore } from '../lore';
import { assembleLore, loadRecords, storeRecords, cleanupLoreImages } from '../lore/server';
import { universes as u, proposals as p } from './schema';

type Actor = { id: string };
const scope = (actor: Actor, id: string) =>
  and(eq(u.ownerId, actor.id), eq(u.id, z.uuid().parse(id)));

export async function snapshot(actor: Actor, id: string) {
  const [[row], rows] = await db.batch([
    db.select({ version: u.loreVersion }).from(u).where(scope(actor, id)),
    loadRecords(actor.id, id),
  ]);
  if (!row) throw new Error('Universe unavailable.');
  const records = assembleLore(rows);
  return { ...row, ...records };
}
export async function readLore(actor: Actor, id: string) {
  const { version, state } = await snapshot(actor, id);
  return { version, state };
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
        eq(p.kind, 'lore.image'),
      ),
    );
  const { state } = await readLore(actor, id);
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
  const redact = db
    .update(p)
    .set({
      before: '{}',
      after: sql`json_object('id',json_extract(${p.after},'$.id'))`,
      status: sql`case when ${p.status}='pending' then 'stale' else ${p.status} end`,
      decidedAt: sql`coalesce(${p.decidedAt},${Date.now()})`,
    })
    .where(
      and(
        written,
        eq(p.actorId, actor.id),
        eq(p.universeId, id),
        sql`${p.kind} like 'lore.%' and json_extract(${p.after},'$.id') in (select value from json_each(${JSON.stringify(removed)}))`,
      ),
    );
  return [
    advance,
    storeRecords(actor.id, id, state, ids, written),
    ...(removed.length ? [redact] : []),
  ] as const;
}

type Snapshot = Awaited<ReturnType<typeof snapshot>>;
export function previewLore(current: Snapshot, change: Change) {
  if (current.erased.has(change.id)) throw new Error('This ID was permanently deleted.');
  const { state } = current;
  if (change.op === 'erase' && live(state, change.id))
    return apply(apply(state, { op: 'trash', id: change.id }), change);
  return apply(state, change);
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
  const [result] = await db.batch([...prepareLore(actor, id, current.version, state, ids)]);
  if (!result.length) throw new Error('Stale revision.');
  return { ...current, state, version: current.version + 1 };
}

export async function saveLoreImage(
  actor: Actor,
  id: string,
  version: number,
  entryId: string,
  image: string | null,
) {
  const current = await snapshot(actor, id);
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

export async function saveLore(actor: Actor, id: string, expected: number, input: unknown) {
  const changes = z.array(changeSchema).min(1).max(100).parse(input);
  const errors: string[] = [];
  let current = await snapshot(actor, id);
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
    const removed = current.state.entries
      .filter((e) => e.image && !state.entries.some((r) => r.id === e.id))
      .map((e) => String(e.image));
    if (removed.length) await cleanupLoreImages(id, () => loreImageReferences(actor, id), removed);
    return { state, version, errors };
  } catch {
    return {
      ...(await readLore(actor, id)),
      errors: [
        ...errors,
        'Could not confirm all changes. Check Trash and the latest records before retrying.',
      ],
    };
  }
}
