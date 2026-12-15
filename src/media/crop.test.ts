import { describe, it, expect } from 'vitest';
import { frame, pixels, validCrop } from './crop';

describe('crop geometry', () => {
  const size = { width: 400, height: 200 };
  it('centres and clamps the whole frame to source pixels', () => {
    expect(pixels(size, frame(size, 1))).toEqual({ left: 100, top: 0, width: 200, height: 200 });
    expect(pixels(size, frame(size, 1, 4, { x: -1, y: 2 }))).toEqual({
      left: 0,
      top: 150,
      width: 50,
      height: 50,
    });
    expect(pixels(size, frame(size, 1.6))).toEqual({ left: 40, top: 0, width: 320, height: 200 });
  });
  it('accepts fractional coordinates from the preview even at the last pixel', () => {
    for (const aspect of [1, 1.6]) {
      for (const zoom of [1, 1.2, 2.77, 4]) {
        const portrait = { width: 901, height: 2000 };
        const crop = frame(portrait, aspect, zoom, { x: 1, y: 1 });
        expect(validCrop(portrait, aspect, crop)).toEqual(crop);
      }
    }
  });
  it('refuses overflow, non-finite, zero, extreme zoom, incorrect aspect and unexpected fields', () => {
    const valid = frame(size, 1);
    for (const override of [
      { x: -0.01 },
      { x: 0.51 },
      { y: 0.01 },
      { height: NaN },
      { width: 0 },
      { width: 0.1, height: 0.2 },
      { height: 0.9 },
      { id: 'a' },
    ]) {
      expect(validCrop(size, 1, { ...valid, ...override })).toBeNull();
    }
  });
});
