import { z } from 'zod';
import { folded } from './fields';
export const statuses = ['Idea', 'Draft', 'Canon'] as const;
export const aliases = z
  .array(z.string().trim().min(1).max(160))
  .max(100)
  .refine((names) => new Set(names.map(folded)).size === names.length, 'Remove repeated aliases.');
