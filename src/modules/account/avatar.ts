// Private avatars. The picture is an R2 object; the account row holds its key. R2 and D1 share
// no transaction, so every change is ordered to fail safe: an object is deleted only once the
// row certainly no longer points at it, and anything left behind is swept later.
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '../../platform/db';
import { files } from '../../platform/files';
import { preparePicture } from '../../media/prepare.server';
import { AVATAR_MAX_BYTES, type Actor } from './index';
import { user } from './schema';

type Owner = Pick<Actor, 'id'>;

// An unreferenced object younger than this may belong to an upload that has not reached D1 yet.
const GRACE_MS = 10 * 60 * 1000;

const pair = (key: string) => [key, key + '.original'];

const prefix = (owner: Owner) => `avatars/${owner.id}/`;

async function currentKey(owner: Owner): Promise<string | null> {
  const [row] = await db.select({ key: user.avatarKey }).from(user).where(eq(user.id, owner.id));
  return row?.key ?? null;
}

/** Points the account at `next` only if it still points at `previous`. True when this call did. */
async function swap(owner: Owner, previous: string | null, next: string | null) {
  const unchanged = previous === null ? isNull(user.avatarKey) : eq(user.avatarKey, previous);
  const rows = await db
    .update(user)
    .set({ avatarKey: next, updatedAt: new Date() })
    .where(and(eq(user.id, owner.id), unchanged))
    .returning({ id: user.id });
  return rows.length === 1;
}

/** Deletes objects that are certainly unreferenced. A failure leaves them for the sweep. */
async function discard(bucket: R2Bucket, keys: string[]) {
  await bucket.delete(keys).catch(() => undefined);
}

/**
 * Deletes this account's unreferenced objects once they are past the grace period. Safe to run
 * at any time and any number of times; a failure changes nothing and the next run retries.
 * shortcut: runs inside the owner's next avatar request, so an orphan waits for that request and
 * uploads are not rate limited. Move to a scheduled sweep with a per-account limit when avatar
 * storage or R2 operations start to matter.
 */
export async function sweepAvatars(owner: Owner, bucket: R2Bucket = files, now = Date.now()) {
  try {
    const listed = await bucket.list({ prefix: prefix(owner) });
    // Read after listing, so the object referenced now is never in the list to delete.
    const current = await currentKey(owner);
    const keep = current ? pair(current) : [];
    const stale = listed.objects
      .filter((object) => !keep.includes(object.key) && now - object.uploaded.getTime() > GRACE_MS)
      .map((object) => object.key);
    if (stale.length > 0) await bucket.delete(stale);
  } catch {
    // Nothing is lost: orphans stay until a later sweep.
  }
}

export type AvatarResult =
  { saved: true; key: string } | { saved: false; reason: 'invalid' | 'too-large' | 'conflict' };

/** Stores a new avatar for the actor's own account. There is no target parameter. */
export async function setAvatar(
  owner: Owner,
  bytes: Uint8Array | null,
  bucket: R2Bucket = files,
  crop?: unknown,
  version?: string,
): Promise<AvatarResult> {
  const previous = await currentKey(owner);
  if (!bytes) {
    if (!previous || avatarVersion(previous) !== version || !crop)
      return { saved: false, reason: 'conflict' };
    const source = await original(bucket, previous);
    if (!source) return { saved: false, reason: 'invalid' };
    bytes = new Uint8Array(await source.arrayBuffer());
  }
  if (bytes.byteLength > AVATAR_MAX_BYTES) return { saved: false, reason: 'too-large' };
  const picture = await preparePicture(bytes, 1, crop);
  if (!picture) return { saved: false, reason: 'invalid' };
  const key = `${prefix(owner)}${crypto.randomUUID()}.png`;
  // Every version owns a complete pair. Nothing currently referenced is ever overwritten.
  await bucket.put(key + '.original', picture.original, {
    httpMetadata: { contentType: picture.contentType },
    customMetadata: { crop: JSON.stringify(picture.crop) },
  });
  try {
    await bucket.put(key, picture.thumbnail, {
      httpMetadata: { contentType: 'image/png' },
      customMetadata: { derived: '1' },
    });
  } catch (error) {
    await discard(bucket, pair(key));
    throw error;
  }
  return publish(owner, bucket, previous, key);
}

async function publish(
  owner: Owner,
  bucket: R2Bucket,
  previous: string | null,
  key: string,
): Promise<AvatarResult> {
  // 2. Move the reference, unless another request moved it first.
  let moved: boolean;
  try {
    moved = await swap(owner, previous, key);
  } catch (error) {
    // The write may or may not have landed. The database decides; the new object is left for
    // the sweep, which deletes it only if the row does not point at it.
    if ((await currentKey(owner)) !== key) throw error;
    moved = true;
  }
  if (!moved) {
    // Certain: zero rows changed, so nothing points at the new object.
    await discard(bucket, pair(key));
    return { saved: false, reason: 'conflict' };
  }
  // 3. Confirmed. The old key is unreferenced now and will never be used again.
  if (previous) await discard(bucket, pair(previous));
  await sweepAvatars(owner, bucket);
  return { saved: true, key };
}

/** Removes the actor's own avatar. False when another request changed it first. */
export async function removeAvatar(owner: Owner, bucket: R2Bucket = files): Promise<boolean> {
  const previous = await currentKey(owner);
  const removed = previous === null || (await swap(owner, previous, null));
  if (previous && removed) await discard(bucket, pair(previous));
  await sweepAvatars(owner, bucket);
  return removed;
}

/**
 * The actor's own avatar, or null when there is none or its object is gone (for example after
 * the database was restored to an earlier state).
 */
export async function readAvatar(owner: Owner, bucket: R2Bucket = files, source = false) {
  const key = await currentKey(owner);
  if (!key) return null;
  return source ? original(bucket, key) : bucket.get(key);
}

// M1 stored only the uploaded original. Its first re-crop creates a new pair.
async function original(bucket: R2Bucket, key: string) {
  const source = await bucket.get(key + '.original');
  if (source) return source;
  const legacy = await bucket.get(key);
  return legacy?.customMetadata?.derived ? null : legacy;
}

/** A short token that changes with the picture, for cache-safe URLs. Not the storage key. */
export const avatarVersion = (key: string) =>
  key.slice(key.lastIndexOf('/') + 1, key.lastIndexOf('.')).slice(-12);
