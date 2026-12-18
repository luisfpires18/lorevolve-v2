import { ENTRY_MAX_BYTES } from '../../media/limits';
import { and, eq, sql } from 'drizzle-orm';
import { db } from '../../platform/db';
import { records } from './schema';
import { z } from 'zod';
import { files } from '../../platform/files';
import {
  stagePicture,
  decodePicture,
  pictureExists,
  sweepPictures,
} from '../../platform/private.server';

type References = () => Promise<string[]>;
type Upload = { landscape?: boolean; bytes?: Uint8Array; base64?: string; crop?: unknown };

const prefix = (id: string) => 'lore/' + z.uuid().parse(id) + '/';

// Entry screens supply the entry ID for a primary-key lookup. Review previews
// may refer to a key without the entry, including while a decision is pending.
export async function entryUsesImage(owner: string, id: string, key: string, entryId?: string) {
  const match = await db
    .select({ id: records.id })
    .from(records)
    .where(
      and(
        eq(records.universeId, id),
        eq(records.ownerId, owner),
        entryId === undefined ? undefined : eq(records.id, entryId),
        sql`json_extract(${records.payload},'$.image')=${key}`,
      ),
    )
    .limit(1)
    .get();
  return Boolean(match);
}

export async function readLoreImage(
  id: string,
  key: string,
  source: boolean,
  authorized: () => Promise<boolean>,
) {
  if (!z.uuid().safeParse(key).success || !(await authorized())) return null;
  return files.get(prefix(id) + key + (source ? '.original' : ''));
}

// The caller supplies the current entry's key from the authorized version, never a client key.
// A re-crop creates a new pair so the prior picture stays intact until a decision commits.
export async function stageLoreImage(
  id: string,
  originalKey: string | null,
  input: Upload,
  bucket: R2Bucket = files,
) {
  let bytes = input.bytes;
  if (input.base64 !== undefined) bytes = decodePicture(input.base64, ENTRY_MAX_BYTES);
  if (!bytes) {
    if (!originalKey || input.crop === undefined) throw new Error('Provide an image or a crop.');
    const source = await bucket.get(prefix(id) + z.uuid().parse(originalKey) + '.original');
    if (!source) throw new Error('Original unavailable.');
    bytes = new Uint8Array(await source.arrayBuffer());
  }
  return stagePicture(
    prefix(id),
    input.landscape ? 'landscape' : 'picture',
    bytes,
    input.crop,
    bucket,
  );
}

export function verifyLoreImage(id: string, key: string) {
  return pictureExists(prefix(id), z.uuid().parse(key));
}

export function cleanupLoreImages(
  id: string,
  references: References,
  fresh: string[] = [],
  now = Date.now(),
) {
  return sweepPictures(prefix(id), async () => new Set(await references()), fresh, now);
}
