/// <reference types="vite/client" />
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
