import { z } from 'zod';

const fraction = z.number().min(0).max(1);
const cropSchema = z
  .strictObject({
    x: fraction,
    y: fraction,
    width: fraction.positive(),
    height: fraction.positive(),
  })
  .refine((c) => c.x + c.width <= 1 && c.y + c.height <= 1);

export type Crop = z.infer<typeof cropSchema>;
export interface Size {
  width: number;
  height: number;
}

const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n));

/** Keep the frame within the original, in source pixels independent of screen size. */
export function frame(size: Size, aspect: number, zoom = 1, center = { x: 0.5, y: 0.5 }): Crop {
  const scale = Math.min(size.width / aspect, size.height) / zoom;
  const width = Math.max(1, Math.round(scale * aspect));
  const height = Math.max(1, Math.round(scale));
  const x = clamp(Math.round(center.x * size.width - width / 2), size.width - width) / size.width;
  const y =
    clamp(Math.round(center.y * size.height - height / 2), size.height - height) / size.height;
  return {
    x,
    y,
    width: Math.min(width / size.width, 1 - x),
    height: Math.min(height / size.height, 1 - y),
  };
}

export function pixels(size: Size, crop: Crop) {
  return {
    left: Math.round(size.width * crop.x),
    top: Math.round(size.height * crop.y),
    width: Math.round(size.width * crop.width),
    height: Math.round(size.height * crop.height),
  };
}

export function validCrop(size: Size, aspect: number, input: unknown): Crop | null {
  const result = cropSchema.safeParse(input);
  if (!result.success) return null;
  const crop = result.data;
  const { width, height, left, top } = pixels(size, crop);
  const smallest = pixels(size, frame(size, aspect, 4));
  if (width < smallest.width || height < smallest.height) return null;
  if (left + width > size.width || top + height > size.height) return null;
  // Independently rounded dimensions may differ from the requested ratio by half a pixel each.
  const tolerance = aspect === 1 ? 0 : (1 + aspect) / 2;
  return Math.abs(width - height * aspect) <= tolerance ? crop : null;
}
