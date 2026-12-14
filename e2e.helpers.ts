// Shared by the *.e2e.test.ts files. Local email is never delivered, so tests sign the
// verification token themselves with the placeholder secret from .dev.vars.example.
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';

const SECRET = /^BETTER_AUTH_SECRET=(.+)$/m.exec(readFileSync('.dev.vars.example', 'utf8'))?.[1];

const b64 = (value: string) => Buffer.from(value).toString('base64url');

/** The link a verification email would carry. A negative lifetime gives an expired link. */
export function verifyLink(email: string, lifetimeSeconds = 600): string {
  if (!SECRET) throw new Error('BETTER_AUTH_SECRET missing from .dev.vars.example');
  const now = Math.floor(Date.now() / 1000);
  const claims = { email, iat: now - 3600, exp: now + lifetimeSeconds };
  const body = `${b64('{"alg":"HS256"}')}.${b64(JSON.stringify(claims))}`;
  const token = `${body}.${createHmac('sha256', SECRET).update(body).digest('base64url')}`;
  return `/api/auth/verify-email?token=${token}&callbackURL=%2Fverified`;
}
