/// <reference types="vite/client" />
import { proposeLore, proposePicture } from './lore-review';
import { dispatch } from './mcp-tools';
import { RequestConflict } from './review-policy';
import { readEntryPicture, publishEntryPicture } from './media-lore';
import { readLore, saveLore, saveLoreImage } from './lore';
import { stageLoreImage, verifyLoreImage } from '../lore/server';
import { sql } from 'drizzle-orm';
import { beforeAll, expect, it } from 'vitest';
import { db } from '../../platform/db';
import { files } from '../../platform/files';
import { proposeUniverseImage, readUniverseImage, setUniverseImage } from './media';
import { sweepUniverseMedia, universeImageExists } from './media-sweep';
import { createUniverse, readUniverse } from './operations';
import { decideChanges, listChanges, proposeChange, setAutoApprove } from './review';
import { mcpConnections } from './schema';

const base64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAwAAAAGCAYAAAD37n+BAAAAIklEQVR4AdyLsQkAAAyDJP//bB9oh64RXAQjuHlkw5OGYQAAAP//5bjOvQAAAAZJREFUAwApbxf14IeFwgAAAABJRU5ErkJggg==';
const png = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
const upload = { kind: 'cover', version: 1, requestId: 'upload', base64 } as const;
const migrations = import.meta.glob<string>('../../../drizzle/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
});
beforeAll(async () => {
  for (const path of Object.keys(migrations).sort()) {
    for (const stmt of (migrations[path] ?? '').split('--> statement-breakpoint'))
      await db.run(sql.raw(stmt));
  }
});

async function fixture() {
  const actor = { id: crypto.randomUUID() };
  const { id } = await createUniverse(actor, { name: 'Picture test' });
  const conn = { id: crypto.randomUUID(), ownerId: actor.id, universeId: id };
  await db
    .insert(mcpConnections)
    .values({ ...conn, name: 'Studio', tokenHash: crypto.randomUUID(), createdAt: Date.now() });
  const sweep = () => sweepUniverseMedia(actor, id, undefined, Date.now() + 3600000);
  const objects = async () => (await files.list({ prefix: 'universes/' + id + '/' })).objects;
  return { actor, id, conn, sweep, objects };
}

it('keeps pending previews private and publishes a complete pair once on retry', async () => {
  const { actor, id, conn, sweep, objects } = await fixture();
  const change = await proposeUniverseImage(conn, upload);
  expect(change.status).toBe('pending');
  expect((await proposeUniverseImage(conn, upload)).id).toBe(change.id);
  expect(await objects()).toHaveLength(2);
  expect((await readUniverse(actor, id))?.coverKey).toBeNull();
  const key = String((await listChanges(actor, id)).pending[0]?.after.coverKey);
  await sweep();
  expect(await readUniverseImage({ id: 'other' }, id, key)).toBeNull();
  expect(await readUniverseImage(actor, id, key)).toBeTruthy();
  await decideChanges(actor, id, [change.id], 'approve');
  expect((await readUniverse(actor, id))?.coverKey).toBe(key);
  await sweep();
  expect(await universeImageExists(id, key)).toBe(true);
  expect(await proposeUniverseImage(conn, upload)).toEqual({ ...change, status: 'approved' });
  await expect(proposeUniverseImage(conn, { ...upload, kind: 'icon' })).rejects.toThrow(
    'Request ID',
  );
});

it('binds automatic image retries to the original request and reports MCP conflicts', async () => {
  const { actor, id, conn, objects } = await fixture();
  await setAutoApprove(actor, id, true);
  const universe = await readUniverse(actor, id);
  if (!universe) throw new Error('Missing fixture');
  const call = (args: object) =>
    dispatch({ connection: conn, universe }, 'tools/call', {
      name: 'propose_image',
      arguments: args,
    });
  const result = await call(upload);
  expect(JSON.stringify(result)).toContain('automatic');
  expect(await call(upload)).toEqual(result);
  for (const change of [
    { kind: 'icon' },
    { base64: 'YQ==' },
    { version: 2 },
    { crop: { x: 0, y: 0, width: 0.5, height: 1 } },
    { batchId: 'other' },
  ]) {
    const conflict = await call({ ...upload, ...change });
    expect(conflict).toMatchObject({ result: { isError: true } });
    expect(JSON.stringify(conflict)).toContain('Request ID already used');
  }
  expect(await readUniverse(actor, id)).toMatchObject({ version: 2, iconKey: null });
  expect((await listChanges(actor, id)).history).toHaveLength(1);
  expect(await objects()).toHaveLength(2);
});

it('never returns another operation as an image retry', async () => {
  const { conn, objects } = await fixture();
  await proposeChange(conn, { requestId: upload.requestId, version: 1, patch: { name: 'Other' } });
  await expect(proposeUniverseImage(conn, upload)).rejects.toThrow('Request ID already used');
  expect(await objects()).toHaveLength(0);
});

it.each([true, false])(
  'keeps only the winning image pair under competing retries, identical %s',
  async (identical) => {
    const { actor, id, conn, objects } = await fixture();
    const results = await Promise.allSettled([
      proposeUniverseImage(conn, upload),
      proposeUniverseImage(conn, { ...upload, kind: identical ? 'cover' : 'icon' }),
    ]);
    const winner = (await listChanges(actor, id)).pending[0];
    if (!winner) throw new Error('Missing proposal');
    expect(winner.status).toBe('pending');
    const accepted = results.filter((r) => r.status === 'fulfilled');
    expect(accepted).toHaveLength(identical ? 2 : 1);
    for (const result of accepted) expect(result.value.id).toBe(winner.id);
    if (!identical)
      expect(results.find((r) => r.status === 'rejected')?.reason).toBeInstanceOf(RequestConflict);
    expect(await objects()).toHaveLength(2);
    expect(
      await universeImageExists(id, String(winner.after.coverKey ?? winner.after.iconKey)),
    ).toBe(true);
  },
);

it('collects rejected images and preserves replacements under automatic approval', async () => {
  const { actor, id, conn, sweep, objects } = await fixture();
  const change = await proposeUniverseImage(conn, upload);
  await decideChanges(actor, id, [change.id], 'reject');
  await sweep();
  expect(await objects()).toHaveLength(0);
  await setAutoApprove(actor, id, true);
  await proposeUniverseImage(conn, { ...upload, requestId: 'second' });
  const old = (await readUniverse(actor, id))?.coverKey;
  expect(old).toBeTruthy();
  expect(await setUniverseImage(actor, id, 1, 'cover', png)).toBe(false);
  expect(await setUniverseImage(actor, id, 2, 'cover', png)).toBe(true);
  await sweep();
  expect(await readUniverseImage(actor, id, String(old))).toBeNull();
  expect(await objects()).toHaveLength(2);
});

it('rejects invalid images and crops and recovers after an interrupted second write', async () => {
  const { actor, id, conn, objects } = await fixture();
  await expect(proposeUniverseImage(conn, { ...upload, base64: 'YQ==' })).rejects.toThrow();
  await expect(proposeUniverseImage(conn, { ...upload, crop: { x: -1 } })).rejects.toThrow();
  const bucket = new Proxy(files, {
    get(target, key) {
      if (key === 'put')
        return (path: string, body: Uint8Array) =>
          path.endsWith('.original')
            ? target.put(path, body)
            : Promise.reject(new Error('interrupted'));
      const value: unknown = Reflect.get(target, key);
      return typeof value === 'function' ? (value.bind(target) as unknown) : value;
    },
  });
  await expect(setUniverseImage(actor, id, 1, 'icon', png, undefined, bucket)).rejects.toThrow(
    'interrupted',
  );
  expect(await objects()).toHaveLength(0);
  expect(await setUniverseImage(actor, id, 1, 'icon', png)).toBe(true);
  const key = String((await readUniverse(actor, id))?.iconKey);
  const original = await readUniverseImage(actor, id, key, true);
  expect(original?.customMetadata?.crop).toBeTruthy();
  expect(
    await setUniverseImage(actor, id, 2, 'icon', null, { x: 0, y: 0, width: 0.5, height: 1 }),
  ).toBe(true);
  expect(await setUniverseImage(actor, id, 3, 'icon', null)).toBe(true);
  expect((await readUniverse(actor, id))?.iconKey).toBeNull();
  expect(await objects()).toHaveLength(0);
});

async function runes() {
  const { actor, id, conn } = await fixture();
  const typeId = crypto.randomUUID();
  const entryId = crypto.randomUUID();
  const sibling = crypto.randomUUID();
  const base = { op: 'entry', create: true, typeId, fields: [], description: [], values: {} };
  const created = await saveLore(actor, id, 1, [
    { op: 'type', create: true, id: typeId, parentId: null, name: 'Runes', fields: [] },
    { ...base, id: entryId, name: 'Tide mark' },
    { ...base, id: sibling, name: 'Ebb mark' },
  ]);
  expect(created.errors).toEqual([]);

  return { actor, id, conn, entryId, sibling, created };
}

it('rejects concurrent collection uploads with the same request ID and different targets', async () => {
  const { actor, id, conn, entryId, sibling, created } = await runes();
  const results = await Promise.allSettled(
    [entryId, sibling].map((target) =>
      proposePicture(conn, { requestId: 'image', base64, id: target, version: created.version }),
    ),
  );
  expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  expect(results.find((r) => r.status === 'rejected')?.reason).toBeInstanceOf(RequestConflict);
  expect((await listChanges(actor, id)).pending).toHaveLength(1);
  expect((await files.list({ prefix: 'lore/' + id + '/' })).objects).toHaveLength(2);
});

it.each(['workspace', 'review'])('retires pending art on permanent erase via %s', async (path) => {
  const { actor, id, conn, entryId, sibling, created } = await runes();
  const version = created.version;
  const pending = await proposePicture(conn, { requestId: 'first', base64, id: entryId, version });
  const retained = await proposePicture(conn, {
    requestId: 'second',
    base64,
    id: sibling,
    version,
  });
  const changes = (await listChanges(actor, id)).pending;
  const key = String(changes.find((row) => row.id === pending.id)?.after.image);
  const retainedKey = String(changes.find((row) => row.id === retained.id)?.after.image);
  expect(await verifyLoreImage(id, key)).toBe(true);
  const inFlight = await stageLoreImage(id, null, { base64 });
  const erase = { op: 'erase' as const, id: entryId };
  if (path === 'review') {
    const request = await proposeLore(conn, { requestId: 'erase', change: erase, version });
    expect(request.status).toBe('pending');
    expect(await verifyLoreImage(id, key)).toBe(true);
    expect(await decideChanges(actor, id, [request.id], 'approve')).toMatchObject([
      { status: 'approved' },
    ]);
  } else {
    expect((await saveLore(actor, id, version, [erase])).errors).toEqual([]);
  }
  const stale = (await listChanges(actor, id)).history.find((row) => row.id === pending.id);
  expect(stale?.status).toBe('stale');
  expect(stale?.before).toEqual({});
  expect(stale?.after).toEqual({ id: entryId });
  expect(await readEntryPicture(actor, id, key, false)).toBeNull();
  expect(await verifyLoreImage(id, key)).toBe(false);
  expect(await verifyLoreImage(id, retainedKey)).toBe(true);
  expect(await verifyLoreImage(id, inFlight)).toBe(true);
  const remaining = await files.list({ prefix: 'lore/' + id + '/' });
  expect(remaining.objects).toHaveLength(4);
});

it('retains a shared picture in Trash, guards owner and version, and retires only the last copy', async () => {
  const { actor, id, entryId, sibling, created } = await runes();
  const intruder = { id: crypto.randomUUID() };
  await expect(publishEntryPicture(intruder, id, entryId, created.version, png)).rejects.toThrow();
  const uploaded = await publishEntryPicture(actor, id, entryId, created.version, png);
  const key = String(uploaded?.state.entries.find((item) => item.id === entryId)?.image);
  expect(await verifyLoreImage(id, key)).toBe(true);
  expect(await publishEntryPicture(actor, id, entryId, created.version, png)).toBeNull();
  expect(await readEntryPicture(intruder, id, key, false)).toBeNull();
  expect(await readEntryPicture(actor, id, key, true, sibling)).toBeNull();
  expect(await readEntryPicture(actor, id, key, false, entryId)).toBeTruthy();
  const copy = await saveLoreImage(actor, id, created.version + 1, sibling, key);
  const trashed = await saveLore(actor, id, copy.version, [{ op: 'trash', id: sibling }]);
  const crop = { x: 0, y: 0, width: 0.5, height: 1 };
  const changed = await publishEntryPicture(actor, id, entryId, trashed.version, null, crop);
  const replacement = String(changed?.state.entries.find((item) => item.id === entryId)?.image);
  expect(replacement).not.toBe(key);
  expect(
    (await readEntryPicture(actor, id, replacement, true, entryId))?.customMetadata?.crop,
  ).toBe(JSON.stringify(crop));
  expect(await verifyLoreImage(id, key)).toBe(true);
  const restored = await saveLore(actor, id, trashed.version + 1, [{ op: 'restore', id: sibling }]);
  expect(restored.errors).toEqual([]);
  expect(await readEntryPicture(actor, id, key, false, sibling)).toBeTruthy();
  const erased = await saveLore(actor, id, restored.version, [{ op: 'erase', id: sibling }]);
  expect(erased.errors).toEqual([]);
  expect(await verifyLoreImage(id, key)).toBe(false);
  expect(await verifyLoreImage(id, replacement)).toBe(true);
  await publishEntryPicture(actor, id, entryId, erased.version, null);
  expect(await verifyLoreImage(id, replacement)).toBe(false);
  expect((await readLore(actor, id)).state.entries[0]?.image).toBeNull();
});

it('limits pending Lore previews to the owner, retires rejected pairs and applies one re-crop', async () => {
  const { actor, id, entryId, conn, created } = await runes();
  const input = { requestId: 'upload', base64, id: entryId, version: created.version };
  const first = await proposePicture(conn, input);
  expect(first.status).toBe('pending');
  expect(await proposePicture(conn, input)).toEqual(first);
  expect(await proposePicture(conn, { ...input, domain: 'lore' })).toEqual(first);
  await expect(proposePicture(conn, { ...input, base64: 'changed' })).rejects.toThrow();
  const key = String((await listChanges(actor, id)).pending[0]?.after.image);
  expect(await readEntryPicture(actor, id, key, false)).toBeTruthy();
  expect(await readEntryPicture({ id: 'other' }, id, key, true)).toBeNull();
  expect(await readEntryPicture(actor, id, key, false, entryId)).toBeNull();
  await decideChanges(actor, id, [first.id], 'reject');
  expect(await verifyLoreImage(id, key)).toBe(false);
  expect(await readEntryPicture(actor, id, key, false)).toBeNull();
  const rejected = await readLore(actor, id);
  expect(rejected.version).toBe(created.version);
  expect(rejected.state.entries.find((record) => record.id === entryId)?.image).toBeNull();
  const next = await proposePicture(conn, { ...input, requestId: 'new' });
  await decideChanges(actor, id, [next.id], 'approve');
  const prior = await readLore(actor, id);
  const old = String(prior.state.entries.find((record) => record.id === entryId)?.image);
  expect(await verifyLoreImage(id, old)).toBe(true);
  await setAutoApprove(actor, id, true);
  const crop = { x: 0, y: 0, width: 0.5, height: 1 };
  const edit = { requestId: 'reframe', id: entryId, crop, version: prior.version };
  const automatic = await proposePicture(conn, edit);
  expect(automatic.status).toBe('automatic');
  expect(await proposePicture(conn, edit)).toEqual(automatic);
  const current = await readLore(actor, id);
  expect(current.version).toBe(prior.version + 1);
  const now = String(current.state.entries.find((record) => record.id === entryId)?.image);
  expect((await readEntryPicture(actor, id, now, true))?.customMetadata?.crop).toBe(
    JSON.stringify(crop),
  );
  expect(await verifyLoreImage(id, old)).toBe(false);
});

it.each(['location', 'faction'] as const)(
  'scopes pending and approved %s artwork even for matching IDs',
  async (domain) => {
    const { actor, id, entryId, conn, created } = await runes();
    const typeId = crypto.randomUUID();
    const place = await saveLore(
      actor,
      id,
      created.version,
      [
        { op: 'type', id: typeId, name: 'Type', fields: [], parentId: null, create: true },
        {
          op: 'entry',
          id: entryId,
          name: 'Place',
          typeId,
          profile: {
            aliases: [],
            status: 'Idea',
            ...(domain === 'location' ? { parentId: null } : {}),
          },
          fields: [],
          values: {},
          description: [],
          create: true,
        },
      ],
      domain,
    );
    expect(place.errors).toEqual([]);
    const proposal = await proposePicture(conn, {
      domain,
      version: place.version,
      id: entryId,
      base64,
      requestId: 'place',
    });
    const key = String((await listChanges(actor, id)).pending[0]?.after.image);
    expect(await readEntryPicture(actor, id, key, false, undefined, domain)).toBeTruthy();
    expect(await readEntryPicture(actor, id, key, false, undefined, 'lore')).toBeNull();
    expect(await readEntryPicture(actor, id, key, false, entryId, domain)).toBeNull();
    await decideChanges(actor, id, [proposal.id], 'approve');
    expect(await readEntryPicture(actor, id, key, false, entryId, domain)).toBeTruthy();
    expect(await readEntryPicture(actor, id, key, false, entryId, 'lore')).toBeNull();
    expect(await readEntryPicture(actor, id, key, true, entryId, 'character')).toBeNull();
    const latest = await readLore(actor, id, 'lore');
    expect(
      (await saveLore(actor, id, latest.version, [{ op: 'erase', id: entryId }])).errors,
    ).toEqual([]);
    expect(await readEntryPicture(actor, id, key, true, entryId, domain)).toBeTruthy();
  },
);
