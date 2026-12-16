import { and, eq, exists, sql } from 'drizzle-orm';
import { db } from '../../platform/db';
import { type Change, type Lore, backlinks } from '../lore';
import { cleanupLoreImages, stageLoreImage, verifyLoreImage } from '../lore/server';
import { loreImageReferences, prepareLore, previewLore, snapshot } from './lore';
import {
  type Connection,
  type Proposal,
  lookup,
  summary,
  live,
  verdict,
  scoped,
} from './review-guards';
import { mcpConnections as c, proposals as p } from './schema';

type Input = { requestId: string; batchId?: string; version: number };
type Picture = Input & { id: string; base64?: string; crop?: unknown; remove?: boolean };
const actor = (conn: Connection) => ({ id: conn.ownerId });
const current = (conn: Connection) => snapshot(actor(conn), conn.universeId);
const byRequest = (conn: Connection, input: Input) =>
  lookup(conn, eq(p.requestId, input.requestId));

function category(change: Change) {
  if (change.op === 'entry' || change.op === 'type')
    return change.create ? 'lore.create' : 'lore.update';
  return 'lore.' + change.op;
}

function previous(state: Lore, id: string) {
  const item = [...state.entries, ...state.types].find((r) => r.id === id);
  if (!item) return {};
  const ids = new Set([id]);
  for (const parent of ids) {
    for (const type of state.types) if (type.parentId === parent && !type.trashed) ids.add(type.id);
  }
  const affected = [
    ...state.types.filter((t) => ids.has(t.id) && t.id !== id),
    ...state.entries.filter((e) => ids.has(e.typeId) && !e.trashed),
    ...backlinks(state, id),
  ];
  return { ...item, affected: affected.map((r) => r.name) };
}

function mutations(conn: Connection, decisionId: string, version: number, state: Lore, id: string) {
  const accepted = exists(
    db
      .select({ id: p.id })
      .from(p)
      .where(
        and(
          eq(p.connectionId, conn.id),
          eq(p.decisionId, decisionId),
          sql`${p.status} in ('approved','automatic')`,
        ),
      ),
  );
  return prepareLore(actor(conn), conn.universeId, version, state, [id], accepted);
}

async function submit(conn: Connection, input: Input, change: Change, fingerprint?: string) {
  const grant = await db.select({ name: c.name }).from(c).where(live(conn)).get();
  if (!grant) throw new Error('Access revoked.');
  const base = await current(conn);
  const { version, requestId } = input;
  const kind = category(change);
  const decisionId = crypto.randomUUID();
  const id = crypto.randomUUID();
  const now = Date.now();
  const status =
    version === base.version ? verdict(conn, version, true, kind) : sql<string>`'stale'`;
  const insert = db
    .insert(p)
    .values({
      id,
      decisionId,
      kind,
      version,
      requestId,
      actorId: conn.ownerId,
      universeId: conn.universeId,
      requester: grant.name,
      connectionId: conn.id,
      batchId: input.batchId ?? id,
      createdAt: now,
      before: JSON.stringify({ ...previous(base.state, change.id), fingerprint }),
      after: JSON.stringify(change),
      status,
      decidedAt: sql`case when (${status})='pending' then null else ${now} end`,
    })
    .onConflictDoNothing({ target: [p.connectionId, p.requestId] });
  if (version !== base.version) await insert;
  else {
    const state = previewLore(base, change);
    await db.batch([insert, ...mutations(conn, decisionId, version, state, change.id)]);
  }
  const saved = await byRequest(conn, input);
  if (!saved) throw new Error('Change unavailable.');
  return saved;
}

export async function proposeLore(conn: Connection, input: Input & { change: Change }) {
  const row = (await byRequest(conn, input)) ?? (await submit(conn, input, input.change));
  if (
    row.kind.startsWith('lore.') &&
    row.after === JSON.stringify({ id: input.change.id }) &&
    row.version === input.version
  )
    return summary(row);
  if (row.after !== JSON.stringify(input.change) || row.version !== input.version)
    throw new Error('Request already used.');
  return summary(row);
}

export async function proposePicture(conn: Connection, input: Picture) {
  const hash = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify(input)),
  );
  const fingerprint = btoa(String.fromCharCode(...new Uint8Array(hash)));
  const prior = await byRequest(conn, input);
  if (prior) {
    if (
      prior.kind !== 'lore.image' ||
      (JSON.parse(prior.before) as { fingerprint?: string }).fingerprint !== fingerprint ||
      prior.version !== input.version ||
      (JSON.parse(prior.after) as Change).id !== input.id
    )
      throw new Error('Request already used.');
    return summary(prior);
  }
  const { state, version } = await current(conn);
  const item = state.entries.find((e) => e.id === input.id && !e.trashed);
  if (!item || version !== input.version) throw new Error('Entry unavailable.');
  const id = conn.universeId;
  const image = input.remove ? null : await stageLoreImage(id, item.image, input);
  try {
    const row = await submit(conn, input, { op: 'image', id: item.id, image }, fingerprint);
    return summary(row);
  } finally {
    const keys = [item.image, image].filter((k): k is string => !!k);
    await cleanupLoreImages(id, () => loreImageReferences(actor(conn), id), keys);
  }
}

export async function decideLore(row: Proposal, decisionId: string) {
  const { version, kind, universeId, actorId: ownerId } = row;
  const conn = { id: row.connectionId, universeId, ownerId };
  const change = JSON.parse(row.after) as Change;
  const base = await current(conn);
  const update = db
    .update(p)
    .set({ decisionId, decidedAt: Date.now(), status: verdict(conn, version, false, kind) })
    .where(and(scoped(actor(conn), universeId), eq(p.id, row.id), eq(p.status, 'pending')));
  if (base.version !== version) {
    await update;
    return;
  }
  if (change.op === 'image' && change.image && !(await verifyLoreImage(universeId, change.image)))
    throw new Error('Missing image.');
  const state = previewLore(base, change);
  await db.batch([update, ...mutations(conn, decisionId, version, state, change.id)]);
  if (change.op === 'erase') await cleanProposal({ ...row, status: 'approved' });
}

export async function cleanProposal(row: Proposal) {
  if (!['lore.image', 'lore.erase'].includes(row.kind) || row.status === 'pending') return;
  const keys = [row.before, row.after]
    .map((raw) => (JSON.parse(raw) as { image?: string }).image)
    .filter((k): k is string => !!k);
  const id = row.universeId;
  if (keys.length)
    await cleanupLoreImages(id, () => loreImageReferences({ id: row.actorId }, id), keys);
}
