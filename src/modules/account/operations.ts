import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { PRESETS, validHex } from '../../ui/accent';
import { db } from '../../platform/db';
import { emailConfigured } from '../../platform/email';
import { turnstileSiteKey } from '../../platform/runtime';
import { auth } from './auth';
import { avatarVersion } from './avatar';
import { THEMES, type Actor } from './index';
import { user } from './schema';

export const authHandler = (request: Request) => auth.handler(request);

/** The signed-in user behind these request headers, from a verified session only. */
export async function getActor(headers: Headers): Promise<Actor | null> {
  const session = await auth.api.getSession({ headers });
  // Workspace access needs a verified email, whatever the session says.
  if (!session?.user.emailVerified) return null;
  const { id, name, email, theme, avatarKey } = session.user;
  return {
    id,
    name,
    email,
    theme: Theme.catch('system').parse(theme),
    accent: Accent.catch(PRESETS.Crimson).parse(session.user.accent),
    useUniverseAccent: session.user.useUniverseAccent,
    avatar: avatarKey ? avatarVersion(avatarKey) : null,
  };
}

/** What the auth screens need to render: whether registration is open, and the Turnstile site key. */
export const authSettings = () => ({ signUpOpen: emailConfigured, turnstileSiteKey });

const Name = z.string().trim().min(1).max(80);
const Theme = z.enum(THEMES);

/** Renames the actor's own account and returns the stored state. There is no target parameter. */
export async function renameAccount(
  actor: Actor,
  input: unknown,
): Promise<Pick<Actor, 'id' | 'name' | 'email'>> {
  const name = Name.parse(input);
  const [row] = await db
    .update(user)
    .set({ name, updatedAt: new Date() })
    .where(eq(user.id, actor.id))
    .returning({ id: user.id, name: user.name, email: user.email });
  if (!row) throw new Error('Account not found');
  return row;
}

/** Stores the actor's own appearance preference. */
export async function setTheme(actor: Actor, input: unknown): Promise<void> {
  const theme = Theme.parse(input);
  await db.update(user).set({ theme, updatedAt: new Date() }).where(eq(user.id, actor.id));
}

const Accent = z.string().refine(validHex).toLowerCase();
const Preferences = z.strictObject({ accent: Accent, useUniverseAccent: z.boolean() });

export async function setAccent(actor: Actor, input: unknown) {
  const values = Preferences.parse(input);
  const updated = await db
    .update(user)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(user.id, actor.id))
    .returning({ id: user.id });
  if (!updated.length) throw new Error('Account not found');
  return values;
}
