import { Buffer } from 'node:buffer';
import { files } from './files';
import { ENTRY_MAX_BYTES, PICTURE_MAX_BYTES } from '../media/limits';
import { preparePicture } from '../media/prepare.server';

const widths = { cover: 1600, icon: 256, picture: 640, landscape: 960 };

export async function stagePicture(
  prefix: string,
  kind: keyof typeof widths,
  bytes: Uint8Array,
  crop: unknown,
  bucket: R2Bucket = files,
) {
  const limit = kind === 'picture' || kind === 'landscape' ? ENTRY_MAX_BYTES : PICTURE_MAX_BYTES;
  if (bytes.byteLength > limit) throw new Error('Image exceeds the upload limit.');
  const cover = kind === 'cover' || kind === 'landscape';
  const picture = await preparePicture(bytes, cover ? 16 / 9 : 1, crop, widths[kind]);
  if (!picture) throw new Error('Invalid PNG, JPEG, WebP or crop rectangle.');
  const key = crypto.randomUUID();
  const path = prefix + key;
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

export function decodePicture(base64: string, limit = PICTURE_MAX_BYTES) {
  if (base64.length > Math.ceil(limit / 3) * 4) throw new Error('Image exceeds the upload limit.');
  const bytes = Buffer.from(base64, 'base64');
  if (bytes.toString('base64') !== base64 || bytes.length > limit)
    throw new Error('Expected standard padded base64 within the upload limit.');
  return new Uint8Array(bytes);
}

export async function pictureExists(prefix: string, key: string) {
  const path = prefix + key;
  return Boolean((await files.head(path)) && (await files.head(path + '.original')));
}

// New references can only originate in a fresh upload or an already referenced proposal.
// Leave in-flight writes alone. Completed uploads and retired keys are safe to inspect.
export async function sweepPictures(
  prefix: string,
  references: () => Promise<Set<string | null> | null>,
  fresh: string[],
  now = Date.now(),
) {
  try {
    let cursor: string | undefined;
    do {
      const page: R2Objects = await files.list({ prefix, cursor });
      const keep = await references();
      if (!keep) return;
      const stale = page.objects
        .filter((object) => {
          const key = object.key.slice(prefix.length).replace(/\.original$/, '');
          return (
            !keep.has(key) && (fresh.includes(key) || now - object.uploaded.getTime() > 600000)
          );
        })
        .map((object) => object.key);
      if (stale.length) await files.delete(stale);
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);
  } catch {
    // Retry after the next upload or decision. Never delete on an uncertain read.
  }
}
