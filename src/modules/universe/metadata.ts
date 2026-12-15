import { z } from 'zod';
import { validHex } from '../../ui/accent';

export interface Universe {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  version: number;
  accent: string | null;
  coverKey: string | null;
  iconKey: string | null;
  autoApprove: boolean;
}

export const NewUniverse = z.strictObject({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(2000).optional(),
});

export const MetadataPatch = NewUniverse.extend({
  accent: z.string().refine(validHex).toLowerCase().nullable(),
})
  .partial()
  .refine(
    (patch) =>
      patch.name !== undefined || patch.description !== undefined || patch.accent !== undefined,
  );
