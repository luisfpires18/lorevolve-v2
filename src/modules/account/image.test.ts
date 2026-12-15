import { describe, expect, it } from 'vitest';
import { imageKind } from './image';

const PNG = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  ),
  (c) => c.charCodeAt(0),
);

// Start marker, an application segment, a frame header of the given size, end marker.
const jpeg = (width: number, height: number) =>
  Uint8Array.from([
    0xff,
    0xd8,
    0xff,
    0xe0,
    0x00,
    0x04,
    0x00,
    0x00,
    0xff,
    0xc0,
    0x00,
    0x0b,
    0x08,
    height >> 8,
    height & 0xff,
    width >> 8,
    width & 0xff,
    0x01,
    0x01,
    0x11,
    0x00,
    0xff,
    0xd9,
  ]);

// A lossless WebP header: RIFF size, WEBP, VP8L chunk, signature, 14-bit width and height minus 1.
function webp(width: number, height: number) {
  const bytes = new Uint8Array(30);
  const view = new DataView(bytes.buffer);
  bytes.set(new TextEncoder().encode('RIFF'), 0);
  view.setUint32(4, bytes.length - 8, true);
  bytes.set(new TextEncoder().encode('WEBPVP8L'), 8);
  view.setUint32(16, 10, true);
  bytes[20] = 0x2f;
  view.setUint32(21, (width - 1) | ((height - 1) << 14), true);
  return bytes;
}

describe('imageKind', () => {
  it('accepts whole PNG, JPEG and WebP pictures', () => {
    expect(imageKind(PNG)).toEqual({ type: 'image/png', ext: 'png', length: PNG.length });
    expect(imageKind(jpeg(640, 480))).toMatchObject({ type: 'image/jpeg', ext: 'jpg', length: 23 });
    expect(imageKind(webp(640, 480))).toMatchObject({
      type: 'image/webp',
      ext: 'webp',
      length: 30,
    });
  });

  it('rejects files that only claim to be pictures', () => {
    const text = new TextEncoder().encode(
      '<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>',
    );
    const gif = new TextEncoder().encode('GIF89a' + '\0'.repeat(40));
    const signatureOnly = PNG.slice(0, 8);
    const html = new Uint8Array([
      ...PNG.slice(0, 8),
      ...new TextEncoder().encode('<script>x</script>'),
    ]);
    for (const bytes of [new Uint8Array(0), text, gif, signatureOnly, html]) {
      expect(imageKind(bytes)).toBeNull();
    }
  });

  it('rejects cut-short files and data after the end', () => {
    expect(imageKind(PNG.slice(0, PNG.length - 5))).toBeNull();
    expect(imageKind(new Uint8Array([...PNG, 0x00]))).toBeNull();
    expect(imageKind(jpeg(640, 480).slice(0, 12))).toBeNull();
    const short = webp(640, 480);
    expect(imageKind(short.slice(0, 20))).toBeNull();
  });

  it('ends a JPEG at its end marker, through scans and past appended data', () => {
    // Two scans, each a header then picture data holding a stuffed FF and a restart marker.
    const scan = [0xff, 0xda, 0x00, 0x02, 0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56];
    const whole = [...jpeg(640, 480).slice(0, -2), ...scan, ...scan, 0xff, 0xd9];
    // What a phone camera appends: its own trailer, which may hold marker-like bytes.
    const trailer = [0x53, 0x45, 0x46, 0x54, 0xff, 0xd9, 0x00];
    expect(imageKind(Uint8Array.from(whole))?.length).toBe(whole.length);
    expect(imageKind(Uint8Array.from([...whole, ...trailer]))?.length).toBe(whole.length);
    // No frame header, or no end marker: not a picture.
    expect(imageKind(Uint8Array.from([0xff, 0xd8, ...scan, 0xff, 0xd9]))).toBeNull();
    expect(imageKind(Uint8Array.from(whole.slice(0, -2)))).toBeNull();
  });

  it('rejects empty and oversized dimensions', () => {
    expect(imageKind(jpeg(0, 480))).toBeNull();
    expect(imageKind(jpeg(8193, 480))).toBeNull();
    expect(imageKind(webp(9000, 10))).toBeNull();
    const huge = PNG.slice();
    new DataView(huge.buffer).setUint32(16, 100_000);
    expect(imageKind(huge)).toBeNull();
  });
});
