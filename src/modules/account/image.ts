// Decides from the bytes, never from the file name or the declared type, whether an upload is a
// whole PNG, JPEG or WebP picture of a sane size.
// shortcut: checks the container structure, not the pixel data, so a file that passes can still
// fail to decode. Use a decoder if avatars are ever processed on the server or shown to others.
export interface ImageKind {
  type: 'image/png' | 'image/jpeg' | 'image/webp';
  ext: 'png' | 'jpg' | 'webp';
  /** Bytes that make up the picture. Less than the file for a JPEG with data after its end. */
  length: number;
}

// Far above any avatar; refuses headers that claim absurd sizes.
const MAX_SIDE = 8192;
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

// In picture data an FF is followed by 00 or a restart marker; anything else is the next marker.
function nextMarker(bytes: Uint8Array, from: number): number {
  for (let at = from; at + 1 < bytes.length; at++) {
    const next = bytes[at + 1] ?? 0;
    if (bytes[at] === 0xff && next !== 0 && next !== 0xff && (next < 0xd0 || next > 0xd7))
      return at;
  }
  return bytes.length;
}

const isFrame = (marker: number) => marker >= 0xc0 && marker <= 0xc2;

// Segments of FF, marker and length from the start marker to the end marker, with picture data
// after each scan header. The frame header holds the size. Returns where the picture ends: cameras
// append their own data after it, which is not part of the picture and is not kept.
function jpeg(bytes: Uint8Array, view: DataView): number {
  if (view.getUint16(0) !== 0xffd8) return 0;
  let framed = false;
  let at = 2;
  while (bytes[at] === 0xff) {
    const marker = bytes[at + 1] ?? 0;
    if (marker === 0xd9) return framed ? at + 2 : 0;
    if (isFrame(marker)) {
      if (!sane(view.getUint16(at + 7), view.getUint16(at + 5))) return 0;
      framed = true;
    }
    at += 2 + view.getUint16(at + 2);
    if (marker === 0xda) at = nextMarker(bytes, at);
  }
  return 0;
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
    const length = bytes.length;
    if (png(bytes, view)) return { type: 'image/png', ext: 'png', length };
    const end = jpeg(bytes, view);
    if (end) return { type: 'image/jpeg', ext: 'jpg', length: end };
    if (webp(bytes, view)) return { type: 'image/webp', ext: 'webp', length };
  } catch {
    // A read past the end: the file is cut short.
  }
  return null;
}
