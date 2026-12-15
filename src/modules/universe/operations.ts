import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../platform/db';
import type { Actor } from '../account';
import { MetadataPatch, NewUniverse, type Universe } from './metadata';
import { universes } from './schema';

type Owner = Pick<Actor, 'id'>;

function ownedBy(actor: Owner, id: string) {
  return and(eq(universes.ownerId, actor.id), eq(universes.id, id));
}

// Account-wide operations are for the signed-in workspace only.
export async function listUniverses(actor: Owner): Promise<Universe[]> {
  return db
    .select()
    .from(universes)
    .where(eq(universes.ownerId, actor.id))
    .orderBy(universes.name, universes.id);
}

export async function createUniverse(actor: Owner, input: unknown): Promise<Universe> {
  const values = NewUniverse.parse(input);
  const [created] = await db
    .insert(universes)
    .values({ ...values, ownerId: actor.id, id: crypto.randomUUID() })
    .returning();
  if (!created) throw new Error('Universe creation failed');
  return created;
}

export async function readUniverse(actor: Owner, id: string): Promise<Universe | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const [row] = await db.select().from(universes).where(ownedBy(actor, id));
  return row ?? null;
}

// Direct owner edit only. AI changes use the same validator and a separate review decision.
export async function updateUniverse(
  actor: Owner,
  id: string,
  version: number,
  patch: unknown,
): Promise<Universe | null> {
  const changes = MetadataPatch.parse(patch);
  const expected = z.int().positive().parse(version);
  const [updated] = await db
    .update(universes)
    .set({ ...changes, version: sql`${universes.version} + 1` })
    .where(and(ownedBy(actor, id), eq(universes.version, expected)))
    .returning();
  return updated ?? null;
}
