import { expect, it } from 'vitest';
import { files } from '../../platform/files';
import { stageLoreImage, cleanupLoreImages, readLoreImage, verifyLoreImage } from './media';

const base64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAwAAAAGCAYAAAD37n+BAAAAIklEQVR4AdyLsQkAAAyDJP//bB9oh64RXAQjuHlkw5OGYQAAAP//5bjOvQAAAAZJREFUAwApbxf14IeFwgAAAABJRU5ErkJggg==';
const png = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

const crop = { x: 0, y: 0, width: 0.5, height: 1 };

it('derives identical private thumbnails for an uploaded file, base64 and re-crop', async () => {
  const id = crypto.randomUUID();
  const file = await stageLoreImage(id, null, { bytes: png, crop });
  const mcp = await stageLoreImage(id, null, { base64, crop });
  const initial = await stageLoreImage(id, null, { base64 });
  const recrop = await stageLoreImage(id, initial, { crop });
  const refs = () => Promise.resolve(true);
  const read = (key: string, source = false) => readLoreImage(id, key, source, refs);
  const thumbnail = await (await read(file))?.arrayBuffer();
  expect(thumbnail?.byteLength).toBeGreaterThan(0);
  expect(await (await read(mcp))?.arrayBuffer()).toEqual(thumbnail);
  expect(await (await read(recrop))?.arrayBuffer()).toEqual(thumbnail);
  expect((await read(recrop, true))?.customMetadata?.crop).toBe(JSON.stringify(crop));
  expect(new Uint8Array((await (await read(recrop, true))?.arrayBuffer()) ?? [])).toEqual(png);
  expect(await readLoreImage(id, file, true, () => Promise.resolve(false))).toBeNull();
  expect(await readLoreImage(crypto.randomUUID(), file, false, refs)).toBeNull();
  expect(await verifyLoreImage(id, initial)).toBe(true);
});

it('collects a rejected or retired pair only after the last private reference disappears', async () => {
  const id = crypto.randomUUID();
  const key = await stageLoreImage(id, null, { base64 });
  const inFlight = await stageLoreImage(id, null, { base64 });
  const sweep = (active: string[], now?: number) =>
    cleanupLoreImages(id, () => Promise.resolve(active), [key], now);
  await sweep([key, key]);
  await sweep([key]);
  expect(await verifyLoreImage(id, key)).toBe(true);
  await cleanupLoreImages(id, () => Promise.reject(new Error('interrupted')), [key]);
  expect(await verifyLoreImage(id, key)).toBe(true);
  await sweep([]);
  expect(await verifyLoreImage(id, key)).toBe(false);
  expect(await verifyLoreImage(id, inFlight)).toBe(true);
  await sweep([], Date.now() + 3600000);
  expect((await files.list({ prefix: 'lore/' + id + '/' })).objects).toHaveLength(0);
});

it('writes nothing on invalid pictures, crops, missing originals or interrupted transforms', async () => {
  const id = crypto.randomUUID();
  await expect(stageLoreImage(id, null, { base64: 'YQ==' })).rejects.toThrow();
  await expect(stageLoreImage(id, null, { base64, crop: { ...crop, x: -1 } })).rejects.toThrow();
  await expect(stageLoreImage(id, crypto.randomUUID(), { crop })).rejects.toThrow();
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

  await expect(stageLoreImage(id, null, { base64 }, bucket)).rejects.toThrow('interrupted');
  expect((await files.list({ prefix: 'lore/' + id + '/' })).objects).toHaveLength(0);
});

it('bounds private entry originals before transforming or storing them', async () => {
  await expect(
    stageLoreImage(crypto.randomUUID(), null, { bytes: new Uint8Array(6 * 1024 * 1024 + 1) }),
  ).rejects.toThrow('upload limit');
});
