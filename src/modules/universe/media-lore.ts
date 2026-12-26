import { domainSchema, type Domain, landscape } from './collections';
import { storage } from './collection-storage';
import { and, eq, sql } from 'drizzle-orm';
import { db } from '../../platform/db';
import { proposals as p } from './schema';
import { readUniverse } from './operations';
import { cleanupLoreImages, readLoreImage, stageLoreImage } from '../lore/server';
import { readCollection, saveLoreImage, loreImageReferences } from './lore';

type Actor = { id: string };

export async function readEntryPicture(
  actor: Actor,
  id: string,
  key: string,
  source: boolean,
  entryId?: string,
  domain: Domain = 'lore',
) {
  const collection = storage[domainSchema.parse(domain)];
  return readLoreImage(id, key, source, async () => {
    if (!(await readUniverse(actor, id))) return false;
    if (entryId === undefined) {
      const pending = await db
        .select({ id: p.id })
        .from(p)
        .where(
          and(
            eq(p.actorId, actor.id),
            eq(p.universeId, id),
            eq(p.status, 'pending'),
            eq(p.kind, domain + '.image'),
            sql`json_extract(${p.after},'$.image')=${key}`,
          ),
        )
        .limit(1)
        .get();
      if (pending) return true;
    }
    return collection.usesImage(actor.id, id, key, entryId);
  });
}

export async function publishEntryPicture(
  actor: Actor,
  id: string,
  entryId: string,
  version: number,
  bytes: Uint8Array | null,
  crop?: unknown,
  domain: Domain = 'lore',
) {
  const snapshot = await readCollection(actor, id, domain);
  const entry = snapshot.state.entries.find((item) => item.id === entryId && !item.trashed);
  if (!entry || snapshot.version !== version) return null;
  const image =
    bytes || crop !== undefined
      ? await stageLoreImage(id, entry.image, {
          bytes: bytes ?? undefined,
          crop,
          landscape: landscape[domain],
        })
      : null;
  const candidates = [entry.image, image].filter((key): key is string => key !== null);
  try {
    return await saveLoreImage(actor, id, version, entryId, image, domain);
  } finally {
    await cleanupLoreImages(id, () => loreImageReferences(actor, id), candidates);
  }
}
