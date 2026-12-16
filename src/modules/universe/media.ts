import { and, eq } from 'drizzle-orm';
import { stagePicture, decodePicture } from '../../platform/private.server';
import { db } from '../../platform/db';
import { files } from '../../platform/files';
import { imagePath, sweepUniverseMedia } from './media-sweep';
import { readUniverse } from './operations';
import { proposeCover } from './review';
import { universes } from './schema';

export { readUniverseImage } from './media-sweep';

type Kind = 'cover' | 'icon';
type Owner = { id: string };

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
  const key = bytes ? await stagePicture(imagePath(id, ''), kind, bytes, crop, bucket) : null;
  const rows = await db
    .update(universes)
    .set({ ...patch(kind, key), version: version + 1 })
    .where(
      and(eq(universes.id, id), eq(universes.ownerId, actor.id), eq(universes.version, version)),
    )
    .returning({ id: universes.id });
  const retired = rows.length === 1 ? row[`${kind}Key`] : key;
  await sweepUniverseMedia(actor, id, retired);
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

export async function proposeUniverseImage(
  connection: { id: string; ownerId: string; universeId: string },
  input: Upload,
) {
  const actor = { id: connection.ownerId };
  const id = connection.universeId;
  if (!(await readUniverse(actor, id))) throw new Error('Universe unavailable.');
  const key = await stagePicture(
    imagePath(id, ''),
    input.kind,
    decodePicture(input.base64),
    input.crop,
    files,
  );
  const result = await proposeCover(connection, {
    version: input.version,
    requestId: input.requestId,
    batchId: input.batchId,
    patch: input.kind === 'cover' ? { coverKey: key } : { iconKey: key },
  });
  await sweepUniverseMedia(actor, id, key);
  return result;
}
