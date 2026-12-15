/// <reference types="vite/client" />
// #9: the real auth configuration against local D1 in workerd. Resend and Turnstile are the only
// stubs (outbound fetch); everything else is the production code path.
import { sql, type SQL } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../platform/db';
import { getActor, renameAccount, setAccent } from './server';
import { authHandler } from './server';

const ORIGIN = 'http://localhost';
const PASSWORD = 'correct horse battery staple';
const mail = { sent: [] as { to: string; text: string }[], failing: false };
let seq = 0;
const newEmail = () => `user${String(++seq)}-${crypto.randomUUID()}@example.com`;
const newIp = () => `203.0.113.${String(++seq)}`;

function stubFetch(input: RequestInfo | URL, init?: RequestInit): Response {
  const url = input instanceof Request ? input.url : input.toString();
  const body = typeof init?.body === 'string' ? init.body : '';
  if (url.includes('turnstile')) return Response.json({ success: !body.includes('bad-token') });
  if (url.includes('api.resend.com')) {
    if (mail.failing) return new Response('down', { status: 500 });
    mail.sent.push(JSON.parse(body) as { to: string; text: string });
    return Response.json({ id: 'stub' });
  }
  throw new Error(`Unexpected outbound request: ${url}`);
}

interface CallOptions {
  cookie?: string;
  ip?: string;
  origin?: string;
  captcha?: string | null;
  headers?: Record<string, string>;
}

async function call(path: string, body?: unknown, options: CallOptions = {}) {
  const headers = new Headers({
    Origin: options.origin ?? ORIGIN,
    'CF-Connecting-IP': options.ip ?? newIp(),
    ...options.headers,
  });
  if (options.captcha !== null) headers.set('x-captcha-response', options.captcha ?? 'ok');
  if (options.cookie) headers.set('Cookie', options.cookie);
  if (body) headers.set('Content-Type', 'application/json');
  const response = await authHandler(
    new Request(`${ORIGIN}/api/auth${path}`, {
      method: body ? 'POST' : 'GET',
      headers,
      body: body ? JSON.stringify(body) : undefined,
      redirect: 'manual',
    }),
  );
  const cookie = response.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
  return { status: response.status, cookie, response };
}

const linkFor = async (to: string) => {
  const found = await vi.waitFor(() => {
    const match = mail.sent.findLast((m) => m.to === to);
    if (!match) throw new Error(`No email for ${to}`);
    return match;
  });
  const url = /https?:\/\/\S+/.exec(found.text)?.[0];
  if (!url) throw new Error('No link in email');
  return new URL(url);
};
const authPath = (url: URL) => url.pathname.replace('/api/auth', '') + url.search;
const resetToken = (url: URL) => url.pathname.split('/').pop() ?? '';

/** Registers, verifies and signs in. */
async function signedIn(ip = newIp()) {
  const email = newEmail();
  await call('/sign-up/email', { name: 'Ada', email, password: PASSWORD }, { ip });
  await call(authPath(await linkFor(email)));
  const login = await call('/sign-in/email', { email, password: PASSWORD }, { ip });
  expect(login.status).toBe(200);
  return { email, cookie: login.cookie };
}

const first = <T>(query: SQL) => db.get<T | undefined>(query);
const count = async (query: SQL) => (await first<{ n: number }>(query))?.n;

beforeAll(async () => {
  // Clean install: every migration in order, as `cf d1 migrations apply` would.
  const files = import.meta.glob<string>('../../../drizzle/*.sql', {
    query: '?raw',
    import: 'default',
    eager: true,
  });
  for (const name of Object.keys(files).sort()) {
    for (const statement of (files[name] ?? '').split('--> statement-breakpoint')) {
      await db.run(sql.raw(statement));
    }
  }
});

beforeEach(() => {
  mail.failing = false;
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
    Promise.resolve(stubFetch(input, init)),
  );
});

describe('registration and sessions', () => {
  it('registers, verifies, signs in, persists the session in D1 and signs out', async () => {
    const email = newEmail();
    const signup = await call('/sign-up/email', { name: 'Ada', email, password: PASSWORD });
    expect(signup.status).toBe(200);
    expect(signup.cookie).toBe('');

    const early = await call('/sign-in/email', { email, password: PASSWORD });
    expect(early.status).toBe(403);

    const verified = await call(authPath(await linkFor(email)));
    expect(verified.status).toBeLessThan(400);

    const login = await call('/sign-in/email', { email, password: PASSWORD });
    expect(login.status).toBe(200);
    expect(await count(sql`SELECT count(*) n FROM session`)).toBeGreaterThan(0);
    const session = await call('/get-session', undefined, { cookie: login.cookie });
    expect(await session.response.json()).toMatchObject({ user: { email, emailVerified: true } });

    expect((await call('/sign-out', {}, { cookie: login.cookie })).status).toBe(200);
    const after = await call('/get-session', undefined, { cookie: login.cookie });
    expect(await after.response.json()).toBeNull();
  });

  it('uses the profile name rules before registration checks the email', async () => {
    const email = newEmail();
    const register = (name: string) => call('/sign-up/email', { name, email, password: PASSWORD });
    for (const name of [' ', 'x'.repeat(81)]) {
      const bad = await register(name);
      expect(bad.status).toBe(400);
      expect(await bad.response.json()).toMatchObject({ code: 'INVALID_NAME' });
    }
    expect((await register('  Ada  ')).status).toBe(200);
    expect(await first(sql`SELECT name FROM user WHERE email = ${email}`)).toEqual({ name: 'Ada' });
    expect((await register(' ')).status).toBe(400);
  });

  it('stores scrypt hashes, never the password', async () => {
    const { email } = await signedIn();
    const row = await first<{ p: string }>(
      sql`SELECT a.password p FROM account a JOIN user u ON u.id = a.user_id WHERE u.email = ${email}`,
    );
    expect(row?.p).toMatch(/^[0-9a-f]{32}:[0-9a-f]{128}$/);
  });

  it('keeps one identity when duplicate registrations race', async () => {
    const email = newEmail();
    const body = { name: 'Ada', email, password: PASSWORD };
    const results = await Promise.all([1, 2, 3, 4].map(() => call('/sign-up/email', body)));
    expect(results.some((r) => r.status === 200)).toBe(true);
    expect(await count(sql`SELECT count(*) n FROM user WHERE email = ${email}`)).toBe(1);
    expect(
      await count(
        sql`SELECT count(*) n FROM account a JOIN user u ON u.id = a.user_id WHERE u.email = ${email}`,
      ),
    ).toBe(1);
  });

  it('does not reveal whether an email is registered', async () => {
    const { email } = await signedIn();
    const body = (address: string) => ({ name: 'Ada', email: address, password: PASSWORD });
    const taken = await call('/sign-up/email', body(email));
    const fresh = await call('/sign-up/email', body(newEmail()));
    expect(taken.status).toBe(fresh.status);
    const keys = async (r: Response) => Object.keys(await r.json<object>()).sort();
    expect(await keys(taken.response)).toEqual(await keys(fresh.response));

    const known = await call('/request-password-reset', { email });
    const unknown = await call('/request-password-reset', { email: newEmail() });
    expect(known.status).toBe(unknown.status);
    expect(await known.response.text()).toBe(await unknown.response.text());
  });

  it('does not disclose an unverified address on a resend outage', async () => {
    const email = newEmail();
    await call('/sign-up/email', { name: 'Ada', email, password: PASSWORD });
    mail.failing = true;
    const known = await call('/send-verification-email', { email });
    const unknown = await call('/send-verification-email', { email: newEmail() });
    expect(known.status).toBe(200);
    expect(unknown.status).toBe(known.status);
    expect(await known.response.text()).toBe(await unknown.response.text());
  });

  it('recovers an interrupted registration when the first email fails', async () => {
    const email = newEmail();
    mail.failing = true;
    await call('/sign-up/email', { name: 'Ada', email, password: PASSWORD });
    mail.failing = false;
    expect(await count(sql`SELECT count(*) n FROM user WHERE email = ${email}`)).toBe(1);

    // Signing in with the unverified account sends a fresh link.
    expect((await call('/sign-in/email', { email, password: PASSWORD })).status).toBe(403);
    await call(authPath(await linkFor(email)));
    expect((await call('/sign-in/email', { email, password: PASSWORD })).status).toBe(200);
  });
});

describe('password recovery', () => {
  const requestReset = async (email: string) => {
    await call('/request-password-reset', { email, redirectTo: '/reset' });
    return resetToken(await linkFor(email));
  };

  it('resets once, rejects replay and revokes existing sessions', async () => {
    const { email, cookie } = await signedIn();
    const other = await call('/sign-in/email', { email, password: PASSWORD });
    expect(other.status).toBe(200);
    const token = await requestReset(email);
    const newPassword = 'a brand new long password';

    const reset = await call('/reset-password', { newPassword, token });
    expect(reset.status).toBe(200);
    expect(
      (await call('/reset-password', { newPassword: 'replayed password 1', token })).status,
    ).toBe(400);

    const old = await call('/get-session', undefined, { cookie });
    expect(await old.response.json()).toBeNull();
    const elsewhere = await call('/get-session', undefined, { cookie: other.cookie });
    expect(await elsewhere.response.json()).toBeNull();
    expect((await call('/sign-in/email', { email, password: PASSWORD })).status).toBe(401);
    expect((await call('/sign-in/email', { email, password: newPassword })).status).toBe(200);
  });

  it('allows exactly one reset when two requests race for one token', async () => {
    const { email } = await signedIn();
    const token = await requestReset(email);
    const results = await Promise.all(
      ['racing password one', 'racing password two'].map((newPassword) =>
        call('/reset-password', { newPassword, token }),
      ),
    );
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
  });

  it('rejects an expired token', async () => {
    const { email } = await signedIn();
    const token = await requestReset(email);
    await db.run(sql`UPDATE verification SET expires_at = 1`);
    const reset = await call('/reset-password', { newPassword: 'too late password', token });
    expect(reset.status).toBe(400);
  });

  it('revokes other sessions on password change when asked', async () => {
    const { email, cookie } = await signedIn();
    const other = await call('/sign-in/email', { email, password: PASSWORD });
    const change = await call(
      '/change-password',
      {
        currentPassword: PASSWORD,
        newPassword: 'changed long password',
        revokeOtherSessions: true,
      },
      { cookie },
    );
    expect(change.status).toBe(200);
    const stale = await call('/get-session', undefined, { cookie: other.cookie });
    expect(await stale.response.json()).toBeNull();
  });
});

describe('request controls', () => {
  it('rejects a missing or invalid Turnstile token', async () => {
    const body = { name: 'Ada', email: newEmail(), password: PASSWORD };
    expect((await call('/sign-up/email', body, { captcha: null })).status).toBe(400);
    expect((await call('/sign-up/email', body, { captcha: 'bad-token' })).status).toBe(403);
    expect(await count(sql`SELECT count(*) n FROM user WHERE email = ${body.email}`)).toBe(0);
  });

  it('rejects a cookie-bearing POST from an untrusted origin', async () => {
    const { cookie } = await signedIn();
    const forged = await call('/sign-out', {}, { cookie, origin: 'https://evil.example' });
    expect(forged.status).toBe(403);
    const session = await call('/get-session', undefined, { cookie });
    expect(await session.response.json()).not.toBeNull();
  });

  it('records CF-Connecting-IP and ignores X-Forwarded-For', async () => {
    const ip = newIp();
    const email = newEmail();
    await call('/sign-up/email', { name: 'Ada', email, password: PASSWORD });
    await call(authPath(await linkFor(email)));
    await call(
      '/sign-in/email',
      { email, password: PASSWORD },
      { ip, headers: { 'X-Forwarded-For': '198.51.100.9' } },
    );
    const row = await first<{ ip: string }>(
      sql`SELECT s.ip_address ip FROM session s JOIN user u ON u.id = s.user_id WHERE u.email = ${email} ORDER BY s.created_at DESC`,
    );
    expect(row?.ip).toBe(ip);
  });

  it('limits repeated sign-ins per client in D1 and leaves other clients alone', async () => {
    const ip = newIp();
    const attempt = (from: string) =>
      call('/sign-in/email', { email: 'nobody@example.com', password: PASSWORD }, { ip: from });
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) statuses.push((await attempt(ip)).status);
    expect(statuses.slice(0, 3)).toEqual([401, 401, 401]);
    expect(statuses.at(-1)).toBe(429);
    expect(await count(sql`SELECT count(*) n FROM rate_limit WHERE key LIKE ${`%${ip}%`}`)).toBe(1);
    expect((await attempt(newIp())).status).toBe(401);
  });
});

describe('authorized operation', () => {
  const headersFor = (cookie?: string) => new Headers(cookie ? { Cookie: cookie } : {});

  it('offers no profile update outside the module operations', async () => {
    const { cookie } = await signedIn();
    const attempt = await call('/update-user', { name: 'x'.repeat(500), image: 'x' }, { cookie });
    expect(attempt.status).toBe(404);
    expect((await getActor(headersFor(cookie)))?.name).not.toContain('xxx');
  });

  it('derives no actor from an anonymous or forged request', async () => {
    expect(await getActor(headersFor())).toBeNull();
    expect(await getActor(headersFor('better-auth.session_token=forged.signature'))).toBeNull();
  });

  it('isolates accent preferences and rejects malformed colours and target ids', async () => {
    const a = await signedIn();
    const b = await signedIn();
    const actor = await getActor(headersFor(a.cookie));
    if (!actor) throw new Error('Missing actor');
    const input = { accent: '#0011AB', useUniverseAccent: false };
    await expect(setAccent(actor, { ...input, id: 'other' })).rejects.toThrow();
    await expect(setAccent(actor, { ...input, accent: 'red' })).rejects.toThrow();
    await setAccent(actor, input);
    expect(await getActor(headersFor(a.cookie))).toMatchObject({
      accent: '#0011ab',
      useUniverseAccent: false,
    });
    expect(await getActor(headersFor(b.cookie))).toMatchObject({
      accent: '#dc143c',
      useUniverseAccent: true,
    });
  });

  it('renames only the actor and returns fresh state after switching users', async () => {
    const a = await signedIn();
    const b = await signedIn();
    const actorA = await getActor(headersFor(a.cookie));
    const actorB = await getActor(headersFor(b.cookie));
    if (!actorA || !actorB) throw new Error('Expected two actors');

    expect(await renameAccount(actorB, '  Grace  ')).toMatchObject({
      id: actorB.id,
      name: 'Grace',
    });
    expect((await getActor(headersFor(b.cookie)))?.name).toBe('Grace');
    expect((await getActor(headersFor(a.cookie)))?.name).toBe('Ada');
    await expect(renameAccount(actorA, '')).rejects.toThrow();
  });
});
