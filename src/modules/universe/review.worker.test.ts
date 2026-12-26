/// <reference types="vite/client" />
import { eq, sql } from 'drizzle-orm';
import { beforeAll, expect, it } from 'vitest';
import { db } from '../../platform/db';
import { changeStatus, decideChanges, listChanges, proposeChange, setAutoApprove } from './review';
import { eligibleForAutomaticReview } from './review-policy';
import { universes, mcpConnections, proposals } from './schema';

const migrations = import.meta.glob<string>('../../../drizzle/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
});
beforeAll(async () => {
  for (const file of Object.keys(migrations).sort()) {
    for (const stmt of (migrations[file] ?? '').split('--> statement-breakpoint'))
      await db.run(sql.raw(stmt));
  }
});

async function fixture(ownerId: string = crypto.randomUUID()) {
  const universeId = crypto.randomUUID();
  const conn = { id: crypto.randomUUID(), ownerId, universeId };
  await db.insert(universes).values({ id: universeId, name: 'Before', ownerId });
  await db
    .insert(mcpConnections)
    .values({ ...conn, name: 'Editor', tokenHash: crypto.randomUUID(), createdAt: Date.now() });
  const read = async () =>
    (await db.select().from(universes).where(eq(universes.id, universeId)))[0];
  return { actor: { id: ownerId }, conn, universeId, read };
}
const input = { version: 1, requestId: 'a', batchId: 'test', patch: { name: 'After' } };

it('preserves pending diffs and applies once on retries, even with conflicting decisions', async () => {
  const { actor, conn, universeId, read } = await fixture();
  const first = await proposeChange(conn, input);
  expect(first.status).toBe('pending');
  expect(await read()).toMatchObject({ name: 'Before', version: 1 });
  expect((await listChanges(actor, universeId)).pending).toMatchObject([
    { before: { name: 'Before' }, after: { name: 'After' }, requester: 'Editor', decidedAt: null },
  ]);
  await setAutoApprove(actor, universeId, true);
  expect(await proposeChange(conn, input)).toEqual(first);
  await decideChanges(actor, universeId, [first.id], 'approve');
  await decideChanges(actor, universeId, [first.id], 'reject');
  expect(await changeStatus(conn, first.id)).toEqual({ ...first, status: 'approved' });
  expect(await read()).toMatchObject({ name: 'After', version: 2 });
});

it('preserves item results across mixed batches and denies cross-universe changes', async () => {
  const { actor, conn, universeId } = await fixture();
  const other = await fixture(actor.id);
  const foreign = await proposeChange(other.conn, input);
  const a = await proposeChange(conn, input);
  const b = await proposeChange(conn, {
    ...input,
    requestId: 'b',
    patch: { description: 'stale' },
  });
  const ids = [a.id, b.id, foreign.id];
  for (const attempt of [1, 2]) {
    const results = await decideChanges(actor, universeId, ids, 'approve');
    expect(
      results.map((r) => r.status),
      String(attempt),
    ).toEqual(['approved', 'stale', 'failed']);
  }
  expect(await changeStatus(other.conn, foreign.id)).toEqual(foreign);
  await expect(changeStatus(conn, foreign.id)).rejects.toThrow();
  await decideChanges(actor, other.universeId, [foreign.id], 'reject');
  expect(await other.read()).toMatchObject({ version: 1 });
  expect((await changeStatus(other.conn, foreign.id)).status).toBe('rejected');
});

it('checks current ownership and connection revocation', async () => {
  const { actor, conn, universeId, read } = await fixture();
  const other = await fixture();
  const change = await proposeChange(conn, input);
  expect(await listChanges(other.actor, universeId)).toMatchObject({ pending: [], history: [] });
  await expect(setAutoApprove(other.actor, universeId, true)).rejects.toThrow();
  await db
    .update(mcpConnections)
    .set({ revokedAt: Date.now() })
    .where(eq(mcpConnections.id, conn.id));
  expect(await decideChanges(actor, universeId, [change.id], 'approve')).toMatchObject([
    { status: 'revoked' },
  ]);
  await expect(changeStatus(conn, change.id)).rejects.toThrow();
  expect(await read()).toMatchObject({ version: 1 });
});

it('isolates automatic policy and blocks callers overriding it', async () => {
  const { actor, conn, universeId, read } = await fixture();
  const other = await fixture(actor.id);
  for (const kind of ['create', 'update', 'trash'])
    expect(eligibleForAutomaticReview(kind)).toBe(true);
  for (const kind of ['delete', 'permanentDelete', 'policy', 'unknown'])
    expect(eligibleForAutomaticReview(kind)).toBe(false);
  expect(() => proposeChange(conn, { ...input, kind: 'delete' })).toThrow();
  expect(() => proposeChange(conn, { ...input, patch: { autoApprove: true } })).toThrow();
  await setAutoApprove(actor, universeId, true);
  const result = await proposeChange(conn, input);
  expect(result.status).toBe('automatic');
  expect(await proposeChange(conn, input)).toEqual(result);
  expect(await read()).toMatchObject({ version: 2 });
  expect((await proposeChange(other.conn, input)).status).toBe('pending');
  expect((await listChanges(actor, universeId)).history[0]?.decidedAt).toBeTypeOf('number');
  expect((await listChanges(actor, universeId)).history).toMatchObject([{ status: 'automatic' }]);
});

it('pages decisions by stable creation time and ID while retaining all pending reviews', async () => {
  const { actor, conn, universeId } = await fixture();
  const ids = Array.from({ length: 44 }, () => crypto.randomUUID())
    .sort()
    .reverse();
  for (const id of ids) {
    await db.insert(proposals).values({
      id,
      connectionId: conn.id,
      actorId: actor.id,
      universeId,
      requestId: id,
      version: 1,
      requester: 'Editor',
      status: 'rejected',
      kind: 'update',
      before: '{}',
      after: '{}',
      createdAt: 12345,
      batchId: id,
    });
  }
  const pending = await proposeChange(conn, input);
  const first = await listChanges(actor, universeId);
  expect(first.history).toHaveLength(20);
  expect(first.newer).toBeUndefined();
  expect(first.older).toBeTruthy();
  await setAutoApprove(actor, universeId, true);
  await proposeChange(conn, { ...input, requestId: 'newer' });
  const middle = await listChanges(actor, universeId, first.older);
  const last = await listChanges(actor, universeId, middle.older);
  for (const page of [first, middle, last])
    expect(page.pending.map((row) => row.id)).toEqual([pending.id]);
  expect([...first.history, ...middle.history, ...last.history].map((row) => row.id)).toEqual(ids);
  expect(last.older).toBeUndefined();
  expect(await listChanges(actor, universeId, last.newer)).toEqual(middle);
  expect((await listChanges(actor, universeId, middle.newer)).history).toEqual(first.history);
  expect(await listChanges(actor, universeId, 'malformed')).toEqual(
    await listChanges(actor, universeId),
  );
  expect(await listChanges({ id: crypto.randomUUID() }, universeId, first.older)).toMatchObject({
    pending: [],
    history: [],
  });
});
