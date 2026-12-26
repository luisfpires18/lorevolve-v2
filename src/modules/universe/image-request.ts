import { type Proposal, summary } from './review-guards';
import { RequestConflict } from './review-policy';

// Keep only a digest of the validated intent. R2 keys differ even for identical retries.
export async function imageFingerprint(input: object) {
  const hash = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify(input)),
  );
  return btoa(String.fromCharCode(...new Uint8Array(hash)));
}

// Check both an early retry and the winner of a concurrent insert. Older universe
// proposals without a fingerprint cannot safely establish an identical upload.
export function imageResult(
  row: Proposal,
  fingerprint: string,
  kind: string,
  request: { version: number; id?: string },
) {
  const stored = JSON.parse(row.before) as { fingerprint?: string };
  if (
    row.kind !== kind ||
    stored.fingerprint !== fingerprint ||
    row.version !== request.version ||
    (request.id !== undefined && (JSON.parse(row.after) as { id?: string }).id !== request.id)
  )
    throw new RequestConflict();
  return summary(row);
}
