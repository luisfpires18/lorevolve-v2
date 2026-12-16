// Shared by the *.e2e.test.ts files. Local email is never delivered, so tests sign the
// verification token themselves with the placeholder secret from .dev.vars.example.
import { setTimeout as wait } from 'node:timers/promises';
import { createHmac, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, test, type Cookie, type Page } from '@playwright/test';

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

/**
 * Registers a new user through the API and opens their verification link, which leaves the
 * page's browser context signed in as them. Sign-up is rate limited: a few per run at most.
 */
export async function register(page: Page, name = 'Ada', password = randomUUID()): Promise<string> {
  // Keep the masked fixture at two lines on both Linux account snapshots. A full UUID
  // sometimes wraps onto a third line depending on the widths of its last twelve digits.
  const email = `e2e-${randomUUID().slice(0, 28)}@example.com`;
  const origin = new URL(test.info().project.use.baseURL ?? '').origin;
  const createFixture = () =>
    page.request.post('/api/auth/sign-up/email', {
      headers: { 'x-captcha-response': 'e2e', origin },
      data: { name, email, password },
    });
  // Shared local D1 limits sign-ups across browser contexts. Only fixture setup
  // honors one explicit server cooldown. The sign-up UI and throttle tests never retry.
  let signUp = await createFixture();
  if (signUp.status() === 429) {
    const seconds = Number(signUp.headers()['x-retry-after']);
    expect(seconds).toBeGreaterThan(0);
    expect(seconds).toBeLessThanOrEqual(10);
    await wait(seconds * 1000);
    signUp = await createFixture();
  }
  expect(signUp.status()).toBe(200);
  await page.request.get(verifyLink(email));
  return email;
}

// Kept in a file because Playwright starts a new worker process after a failed test. The output
// folder is emptied before each run.
const SESSION_FILE = 'test-results/session.json';

/** Signs the page in as the one account every test file shares, registering it on first use. */
export async function signIn(page: Page): Promise<string> {
  if (existsSync(SESSION_FILE)) {
    const session = JSON.parse(readFileSync(SESSION_FILE, 'utf8')) as {
      email: string;
      cookies: Cookie[];
    };
    await page.context().addCookies(session.cookies);
    return session.email;
  }
  const email = await register(page);
  mkdirSync('test-results', { recursive: true });
  writeFileSync(SESSION_FILE, JSON.stringify({ email, cookies: await page.context().cookies() }));
  return email;
}

/** Opens the account menu in the header. Retries cover a click before hydration. */
export async function openMenu(page: Page) {
  const button = page.getByRole('button', { name: /Account menu/ });
  await expect(async () => {
    if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
    await expect(button).toHaveAttribute('aria-expanded', 'true', { timeout: 1000 });
  }).toPass();
}
