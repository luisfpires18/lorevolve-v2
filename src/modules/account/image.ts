// Decides from the bytes, never from the file name or the declared type, whether an upload is a
// whole PNG, JPEG or WebP picture of a sane size.
// shortcut: checks the container structure, not the pixel data, so a file that passes can still
// fail to decode. Use a decoder if avatars are ever processed on the server or shown to others.
export interface ImageKind {
  type: 'image/png' | 'image/jpeg' | 'image/webp';
  ext: 'png' | 'jpg' | 'webp';
}

const MAX_SIDE = 4096;
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const ascii = (bytes: Uint8Array, at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));
const sane = (width: number, height: number) =>
  width > 0 && height > 0 && width <= MAX_SIDE && height <= MAX_SIDE;

// Chunks of length, type, data and CRC: IHDR first, IEND last and nothing after it.
function png(bytes: Uint8Array, view: DataView): boolean {
  if (!PNG_SIGNATURE.every((byte, index) => bytes[index] === byte)) return false;
  if (ascii(bytes, 12) !== 'IHDR' || !sane(view.getUint32(16), view.getUint32(20))) return false;
  let at = 8;
  while (at + 12 <= bytes.length) {
    const end = at + 12 + view.getUint32(at);
    if (ascii(bytes, at + 4) === 'IEND') return end === bytes.length;
    at = end;
  }
  return false;
}

// Segments of FF, marker and length between the start and end markers. The frame header holds
// the size and comes before the picture data.
function jpeg(bytes: Uint8Array, view: DataView): boolean {
  if (view.getUint16(0) !== 0xffd8 || view.getUint16(bytes.length - 2) !== 0xffd9) return false;
  let at = 2;
  while (at + 4 <= bytes.length && bytes[at] === 0xff) {
    const marker = bytes[at + 1] ?? 0;
    if (marker >= 0xc0 && marker <= 0xc2)
      return sane(view.getUint16(at + 7), view.getUint16(at + 5));
    at += 2 + view.getUint16(at + 2);
  }
  return false;
}

// A RIFF container whose stated size is the file's size, holding one of the three WebP forms.
function webp(bytes: Uint8Array, view: DataView): boolean {
  if (ascii(bytes, 0) !== 'RIFF' || ascii(bytes, 8) !== 'WEBP') return false;
  if (view.getUint32(4, true) !== bytes.length - 8) return false;
  switch (ascii(bytes, 12)) {
    case 'VP8X':
      return sane(
        1 + (view.getUint32(24, true) & 0xffffff),
        1 + (view.getUint32(27, true) & 0xffffff),
      );
    case 'VP8L': {
      const bits = view.getUint32(21, true);
      return bytes[20] === 0x2f && sane(1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff));
    }
    case 'VP8 ':
      return sane(view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff);
    default:
      return false;
  }
}

/** The kind of picture these bytes are, or null when they are not an accepted, whole picture. */
export function imageKind(bytes: Uint8Array): ImageKind | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  try {
    if (png(bytes, view)) return { type: 'image/png', ext: 'png' };
    if (jpeg(bytes, view)) return { type: 'image/jpeg', ext: 'jpg' };
    if (webp(bytes, view)) return { type: 'image/webp', ext: 'webp' };
  } catch {
    // A read past the end: the file is cut short.
  }
  return null;
}
