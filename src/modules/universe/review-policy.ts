import { z } from 'zod';

export class RequestConflict extends Error {
  constructor() {
    super('Request ID already used. Check the original proposal or choose a new requestId.');
  }
}

export function eligibleForAutomaticReview(kind: string) {
  return ['create', 'update', 'trash'].includes(kind);
}

const key = z.uuid();
export const MediaPatch = z.union([
  z.strictObject({ coverKey: key }),
  z.strictObject({ iconKey: key }),
]);
export const RequestFields = {
  requestId: z.string().trim().min(1).max(96),
  batchId: z.string().trim().min(1).max(96).optional(),
  version: z.number().int().positive(),
};
