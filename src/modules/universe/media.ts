import { and, eq } from 'drizzle-orm';
import { preparePicture } from '../../media/prepare.server';
import { db } from '../../platform/db';
import { files } from '../../platform/files';
import { AVATAR_MAX_BYTES } from '../account';
import { imagePath, sweepUniverseMedia } from './media-sweep';
import { readUniverse } from './operations';
import { proposeCover } from './review';
import { universes } from './schema';

export { readUniverseImage } from './media-sweep';

type Kind = 'cover' | 'icon';
type Owner = { id: string };

async function stage(id: string, kind: Kind, bytes: Uint8Array, crop: unknown, bucket: R2Bucket) {
  if (bytes.byteLength > AVATAR_MAX_BYTES) throw new Error('Image exceeds 2 MiB.');
  const cover = kind === 'cover';
  const picture = await preparePicture(bytes, cover ? 16 / 9 : 1, crop, cover ? 1600 : 256);
  if (!picture) throw new Error('Invalid PNG, JPEG, WebP or crop rectangle.');
  const key = crypto.randomUUID();
  const path = imagePath(id, key);
  try {
    await bucket.put(path + '.original', picture.original, {
      httpMetadata: { contentType: picture.contentType },
      customMetadata: { crop: JSON.stringify(picture.crop) },
    });
    await bucket.put(path, picture.thumbnail, { httpMetadata: { contentType: 'image/png' } });
  } catch (error) {
    await bucket.delete([path, path + '.original']).catch(() => undefined);
    throw error;
  }
  return key;
}

function patch(kind: Kind, key: string | null) {
  return kind === 'cover' ? { coverKey: key } : { iconKey: key };
}

export async function setUniverseImage(
  actor: Owner,
  id: string,
  version: number,
  kind: Kind,
  bytes: Uint8Array | null,
  crop?: unknown,
  bucket: R2Bucket = files,
) {
  const row = await readUniverse(actor, id);
  if (!row || row.version !== version) return false;
  if (bytes === null && crop !== undefined) {
    const prior = row[`${kind}Key`];
    if (!prior) return false;
    const source = await bucket.get(imagePath(id, prior) + '.original');
    if (!source) return false;
    bytes = new Uint8Array(await source.arrayBuffer());
  }
  const key = bytes ? await stage(id, kind, bytes, crop, bucket) : null;
  const rows = await db
    .update(universes)
    .set({ ...patch(kind, key), version: version + 1 })
    .where(
      and(eq(universes.id, id), eq(universes.ownerId, actor.id), eq(universes.version, version)),
    )
    .returning({ id: universes.id });
  const retired = rows.length === 1 ? row[`${kind}Key`] : key;
  await sweepUniverseMedia(actor, id, retired ?? undefined);
  return rows.length === 1;
}

interface Upload {
  requestId: string;
  batchId?: string;
  version: number;
  kind: Kind;
  base64: string;
  crop?: unknown;
}

function decode(base64: string) {
  if (base64.length > Math.ceil(AVATAR_MAX_BYTES / 3) * 4) throw new Error('Image exceeds 2 MiB.');
  let raw: string;
  try {
    raw = atob(base64);
  } catch {
    throw new Error('Invalid base64 image.');
  }
  if (btoa(raw) !== base64) throw new Error('Expected standard padded base64.');
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export async function proposeUniverseImage(
  connection: { id: string; ownerId: string; universeId: string },
  input: Upload,
) {
  const actor = { id: connection.ownerId };
  const id = connection.universeId;
  if (!(await readUniverse(actor, id))) throw new Error('Universe unavailable.');
  const key = await stage(id, input.kind, decode(input.base64), input.crop, files);
  const result = await proposeCover(connection, {
    version: input.version,
    requestId: input.requestId,
    batchId: input.batchId,
    patch: input.kind === 'cover' ? { coverKey: key } : { iconKey: key },
  });
  await sweepUniverseMedia(actor, id, key);
  return result;
}
