import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { stagePicture, decodePicture } from '../../platform/private.server';
import { db } from '../../platform/db';
import { files } from '../../platform/files';
import { imagePath, sweepUniverseMedia } from './media-sweep';
import { readUniverse } from './operations';
import { proposeMedia } from './review';
import { imageFingerprint, imageResult } from './image-request';
import { lookup } from './review-guards';
import { RequestFields } from './review-policy';
import { universes, proposals } from './schema';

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
  const request = z.object(RequestFields).parse(input);
  const { kind, base64, crop } = input;
  const fingerprint = await imageFingerprint({ ...request, kind, base64, crop });
  const prior = await lookup(connection, eq(proposals.requestId, request.requestId));
  if (prior) return imageResult(prior, fingerprint, 'update', request);
  const key = await stagePicture(imagePath(id, ''), kind, decodePicture(base64), crop, files);
  try {
    return await proposeMedia(connection, { ...request, fingerprint, patch: patch(kind, key) });
  } finally {
    await sweepUniverseMedia(actor, id, key);
  }
}
