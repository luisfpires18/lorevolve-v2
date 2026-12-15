import { z } from 'zod';

export interface Universe {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  version: number;
}

export const NewUniverse = z.strictObject({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(2000).optional(),
});
