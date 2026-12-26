import { and, desc, eq, exists, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../platform/db';
import {
  type Actor,
  type Connection,
  type Proposal,
  owned,
  live,
  scoped,
  summary,
  lookup,
  verdict,
  recordDomain,
} from './review-guards';
import { decideLore, cleanProposal } from './lore-review';
import { MetadataPatch } from './metadata';
import { sweepUniverseMedia, universeImageExists } from './media-sweep';
import { MediaPatch, RequestFields, RequestConflict } from './review-policy';
import { imageResult } from './image-request';
import { universes as u, proposals as p, mcpConnections as c } from './schema';

const Edit = z.strictObject({ ...RequestFields, patch: MetadataPatch });
const Upload = z.strictObject({ ...RequestFields, patch: MediaPatch, fingerprint: z.string() });
type Request = z.infer<typeof Edit> | z.infer<typeof Upload>;
export async function setAutoApprove(actor: Actor, id: string, enabled: boolean) {
  const rows = await db
    .update(u)
    .set({ autoApprove: z.boolean().parse(enabled) })
    .where(owned(actor, id))
    .returning({ id: u.id });
  if (!rows.length) throw new Error('Universe unavailable');
}

export async function listChanges(actor: Actor, id: string) {
  const rows = await db
    .select()
    .from(p)
    .where(scoped(actor, id))
    .orderBy(desc(p.createdAt), desc(p.id));
  return rows.map(
    ({ id, batchId, kind, status, requester, createdAt, decidedAt, before, after }) => ({
      id,
      batchId,
      kind,
      status,
      requester,
      createdAt,
      decidedAt,
      before: JSON.parse(before) as Record<string, unknown>,
      after: JSON.parse(after) as Record<string, unknown>,
    }),
  );
}

export async function changeStatus(conn: Connection, id: string) {
  const row = await lookup(conn, eq(p.id, z.uuid().parse(id)));
  if (!row) throw new Error('Change unavailable');
  return summary(row);
}

export function proposeChange(conn: Connection, input: unknown) {
  return propose(conn, Edit.parse(input));
}
export function proposeMedia(conn: Connection, input: unknown) {
  return propose(conn, Upload.parse(input));
}

// Each write is guarded by a fresh decision nonce inside the D1 batch.
// A duplicate insert or a competing decision cannot replay the data write.
function apply(conn: Connection, patch: Request['patch'], decisionId: string) {
  const accepted = db
    .select({ id: p.id })
    .from(p)
    .where(
      and(
        eq(p.decisionId, decisionId),
        eq(p.connectionId, conn.id),
        sql`${p.status} in ('approved','automatic')`,
      ),
    );
  return db
    .update(u)
    .set({ ...patch, version: sql`${u.version}+1` })
    .where(and(owned({ id: conn.ownerId }, conn.universeId), exists(accepted)));
}

async function propose(conn: Connection, input: Request) {
  const actor = { id: conn.ownerId };
  const { universeId } = conn;
  const [row] = await db
    .select({ universe: u, requester: c.name })
    .from(u)
    .innerJoin(c, live(conn))
    .where(owned(actor, universeId));
  if (!row) throw new Error('Connection unavailable');
  const { requestId, version, patch } = input;
  await verifyImage(universeId, patch);
  const before = Object.fromEntries(
    Object.keys(patch).map((k) => [k, row.universe[k as keyof typeof row.universe]]),
  );
  const decisionId = crypto.randomUUID();
  const id = crypto.randomUUID();
  const status =
    version === row.universe.version ? verdict(conn, version, true, 'update') : 'stale';
  const now = Date.now();
  const insert = db
    .insert(p)
    .values({
      id,
      decisionId,
      actorId: actor.id,
      universeId,
      connectionId: conn.id,
      requester: row.requester,
      requestId,
      version,
      kind: 'update',
      batchId: input.batchId ?? id,
      createdAt: now,
      before: JSON.stringify(
        'fingerprint' in input ? { ...before, fingerprint: input.fingerprint } : before,
      ),
      after: JSON.stringify(patch),
      status,
      decidedAt: sql`case when (${status})='pending' then null else ${now} end`,
    })
    .onConflictDoNothing({ target: [p.connectionId, p.requestId] });
  await db.batch([insert, apply(conn, patch, decisionId)]);
  return savedResult(conn, input);
}
async function savedResult(conn: Connection, input: Request) {
  const saved = await lookup(conn, eq(p.requestId, input.requestId));
  if (!saved) throw new Error('Connection unavailable');
  if ('fingerprint' in input) return imageResult(saved, input.fingerprint, 'update', input);
  if (saved.after !== JSON.stringify(input.patch)) throw new RequestConflict();
  await cleanup(saved);
  return summary(saved);
}

async function cleanup(row: Proposal) {
  if (recordDomain(row.kind)) return cleanProposal(row);
  if (row.status !== 'pending' && MediaPatch.safeParse(JSON.parse(row.after)).success) {
    await sweepUniverseMedia({ id: row.actorId }, row.universeId);
  }
}

async function decide(actor: Actor, universeId: string, id: string, approve: boolean) {
  const filter = and(scoped(actor, universeId), eq(p.id, id));
  const [row] = await db.select().from(p).where(filter);
  if (!row) throw new Error('Change unavailable');
  if (row.status !== 'pending') {
    await cleanup(row);
    return summary(row);
  }
  const conn = { id: row.connectionId, ownerId: actor.id, universeId };
  const decisionId = crypto.randomUUID();
  const status = approve ? verdict(conn, row.version, false, row.kind) : 'rejected';
  const update = db
    .update(p)
    .set({ status, decisionId, decidedAt: Date.now() })
    .where(and(filter, eq(p.status, 'pending')));
  if (recordDomain(row.kind) && approve) await decideLore(row, decisionId);
  else if (approve) {
    const patch = z.union([MetadataPatch, MediaPatch]).parse(JSON.parse(row.after));
    await verifyImage(universeId, patch);
    await db.batch([update, apply(conn, patch, decisionId)]);
  } else await update;
  const [saved] = await db.select().from(p).where(filter);
  if (!saved) throw new Error('Change unavailable');
  await cleanup(saved);
  return summary(saved);
}

export async function decideChanges(
  actor: Actor,
  universeId: string,
  ids: string[],
  decision: 'approve' | 'reject',
) {
  const approve = z.enum(['approve', 'reject']).parse(decision) === 'approve';
  const results = [];
  for (const id of new Set(z.array(z.uuid()).min(1).parse(ids))) {
    try {
      results.push(await decide(actor, universeId, id, approve));
    } catch {
      results.push({ id, status: 'failed' });
    }
  }
  return results;
}

async function verifyImage(id: string, patch: Request['patch']) {
  const image = MediaPatch.safeParse(patch);
  if (!image.success) return;
  const key = 'coverKey' in image.data ? image.data.coverKey : image.data.iconKey;
  if (!(await universeImageExists(id, key))) throw new Error('Image unavailable');
}
