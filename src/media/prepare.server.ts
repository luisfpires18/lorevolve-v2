import { images } from '../platform/files';
import { appUrl } from '../platform/runtime';
import { frame, pixels, validCrop, type Size } from './crop';
import { imageKind } from './image';

type Rectangle = ReturnType<typeof pixels>;

// Miniflare's local Images emulator ignores trim. Apply the same four cuts losslessly
// using gravity. Each step holds one dimension fixed so no pixels are resampled.
async function localCut(stream: ReadableStream<Uint8Array>, size: Size, rect: Rectangle) {
  const { left, top, width, height } = rect;
  const cuts: ImageTransform[] = [];
  if (left) cuts.push({ width: size.width - left, height: size.height, gravity: 'right' });
  if (left + width < size.width) cuts.push({ width, height: size.height, gravity: 'left' });
  if (top) cuts.push({ width, height: size.height - top, gravity: 'bottom' });
  if (top + height < size.height) cuts.push({ width, height, gravity: 'top' });
  for (const cut of cuts) {
    const result = await images
      .input(stream)
      .transform({ ...cut, fit: 'crop' })
      .output({ format: 'image/png' });
    stream = result.image();
  }
  return images.input(stream);
}

async function transform(blob: Blob, size: Size, rect: Rectangle, maxWidth: number) {
  const { left, top, width, height } = rect;
  const trim = { left, top, right: size.width - width - left, bottom: size.height - height - top };
  const cropped = appUrl
    ? images.input(blob.stream()).transform({ trim })
    : await localCut(blob.stream(), size, rect);
  const result = await cropped
    .transform({ width: maxWidth, height: maxWidth, fit: 'scale-down' })
    .output({ format: 'image/png', anim: false });
  return result.response().arrayBuffer();
}

/** Derive from the decoded original. Neither source dimensions nor thumbnail bytes
 * are accepted from the client. A malformed image never reaches private storage. */
export async function preparePicture(
  bytes: Uint8Array,
  aspect: number,
  requested: unknown,
  maxWidth = 256,
) {
  const kind = imageKind(bytes);
  if (!kind) return null;
  const original = bytes.slice(0, kind.length);
  const blob = new Blob([original], { type: kind.type });
  try {
    const size = await images.info(blob.stream());
    if (!('width' in size)) return null;
    const crop = validCrop(size, aspect, requested === undefined ? frame(size, aspect) : requested);
    if (!crop) return null;
    const thumbnail = await transform(blob, size, pixels(size, crop), maxWidth);
    return { original, contentType: kind.type, crop, thumbnail };
  } catch (error) {
    if (error instanceof Error && 'code' in error && [9412, 9520].includes(Number(error.code)))
      return null;
    throw error;
  }
}
