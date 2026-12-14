import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../platform/db';
import { auth } from './auth';
import type { Actor } from './index';
import { user } from './schema';

export const authHandler = (request: Request) => auth.handler(request);

/** The signed-in user behind these request headers, from a verified session only. */
export async function getActor(headers: Headers): Promise<Actor | null> {
  const session = await auth.api.getSession({ headers });
  if (!session) return null;
  const { id, name, email } = session.user;
  return { id, name, email };
}

const Name = z.string().trim().min(1).max(80);

/** Renames the actor's own account and returns the stored state. There is no target parameter. */
export async function renameAccount(actor: Actor, input: unknown): Promise<Actor> {
  const name = Name.parse(input);
  const [row] = await db
    .update(user)
    .set({ name, updatedAt: new Date() })
    .where(eq(user.id, actor.id))
    .returning({ id: user.id, name: user.name, email: user.email });
  if (!row) throw new Error('Account not found');
  return row;
}
