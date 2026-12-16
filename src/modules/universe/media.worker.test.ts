/// <reference types="vite/client" />
import { proposePicture } from './lore-review';
import { readEntryPicture, publishEntryPicture } from './media-lore';
import { readLore, saveLore, saveLoreImage } from './lore';
import { verifyLoreImage } from '../lore/server';
import { sql } from 'drizzle-orm';
import { beforeAll, expect, it } from 'vitest';
import { db } from '../../platform/db';
import { files } from '../../platform/files';
import { proposeUniverseImage, readUniverseImage, setUniverseImage } from './media';
import { sweepUniverseMedia, universeImageExists } from './media-sweep';
import { createUniverse, readUniverse } from './operations';
import { decideChanges, listChanges, setAutoApprove } from './review';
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
  const key = String((await listChanges(actor, id))[0]?.after.coverKey);
  await sweep();
  expect(await readUniverseImage({ id: 'other' }, id, key)).toBeNull();
  expect(await readUniverseImage(actor, id, key)).toBeTruthy();
  await decideChanges(actor, id, [change.id], 'approve');
  expect((await readUniverse(actor, id))?.coverKey).toBe(key);
  await sweep();
  expect(await universeImageExists(id, key)).toBe(true);
});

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
  await expect(proposePicture(conn, { ...input, base64: 'changed' })).rejects.toThrow();
  const key = String((await listChanges(actor, id))[0]?.after.image);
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
