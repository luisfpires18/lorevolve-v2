import { and, eq } from 'drizzle-orm';
import { db } from '../../platform/db';
import { files } from '../../platform/files';
import { proposals, universes } from './schema';

type Owner = { id: string };
const prefix = (id: string) => 'universes/' + id + '/';
export const imagePath = (id: string, key: string) => prefix(id) + key;

export async function universeImageExists(id: string, key: string) {
  const path = imagePath(id, key);
  return Boolean((await files.head(path)) && (await files.head(path + '.original')));
}

// Atomic snapshot: an approval may move a pending key into the universe at any time.
async function references(actor: Owner, id: string) {
  const [rows, pending] = await db.batch([
    db
      .select({ coverKey: universes.coverKey, iconKey: universes.iconKey })
      .from(universes)
      .where(and(eq(universes.id, id), eq(universes.ownerId, actor.id))),
    db
      .select({ after: proposals.after })
      .from(proposals)
      .where(
        and(
          eq(proposals.actorId, actor.id),
          eq(proposals.universeId, id),
          eq(proposals.status, 'pending'),
        ),
      ),
  ]);
  const row = rows[0];
  if (!row) return null;
  const keys = new Set([row.coverKey, row.iconKey]);
  for (const item of pending) {
    const patch = JSON.parse(item.after) as { coverKey?: string; iconKey?: string };
    if (patch.coverKey) keys.add(patch.coverKey);
    if (patch.iconKey) keys.add(patch.iconKey);
  }
  return keys;
}

export async function readUniverseImage(actor: Owner, id: string, key: string, source = false) {
  if (!(await references(actor, id))?.has(key)) return null;
  return files.get(imagePath(id, key) + (source ? '.original' : ''));
}

// New references can only originate in a fresh upload or an already referenced proposal.
// Leave in-flight writes alone. Completed uploads and retired keys are safe to inspect.
export async function sweepUniverseMedia(
  actor: Owner,
  id: string,
  fresh?: string | null,
  now = Date.now(),
) {
  try {
    let cursor: string | undefined;
    do {
      const page: R2Objects = await files.list({ prefix: prefix(id), cursor });
      const keep = await references(actor, id);
      if (!keep) return;
      const stale = page.objects
        .filter((object) => {
          const key = object.key.slice(prefix(id).length).replace(/\.original$/, '');
          return !keep.has(key) && (fresh === key || now - object.uploaded.getTime() > 600000);
        })
        .map((object) => object.key);
      if (stale.length) await files.delete(stale);
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);
  } catch {
    // Retry after the next upload or decision. Never delete on an uncertain read.
  }
}
