// Browser checks for the shared UI (#3): themes, keyboard, layout and axe-core on a real M1 screen.
// Needs the local dev server with .dev.vars copied from .dev.vars.example and local migrations applied.
import { createHmac, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Cookie, type Page } from '@playwright/test';

const SECRET = /^BETTER_AUTH_SECRET=(.+)$/m.exec(readFileSync('.dev.vars.example', 'utf8'))?.[1];
const WIDTHS = [320, 390, 768, 1440];
const THEMES = ['light', 'dark'] as const;

const b64 = (value: string) => Buffer.from(value).toString('base64url');

// Registers a user and verifies the email with a token signed by the local placeholder secret, so
// the page under test is the signed-in account screen. Local email is never delivered.
// One account per run: sign-up is rate limited. The session is kept in a file because Playwright
// starts a new worker process after a failed test. The output folder is emptied before each run.
const SESSION_FILE = 'test-results/session.json';

async function signIn(page: Page): Promise<string> {
  if (existsSync(SESSION_FILE)) {
    const session = JSON.parse(readFileSync(SESSION_FILE, 'utf8')) as {
      email: string;
      cookies: Cookie[];
    };
    await page.context().addCookies(session.cookies);
    return session.email;
  }
  if (!SECRET) throw new Error('BETTER_AUTH_SECRET missing from .dev.vars.example');
  const email = `e2e-${randomUUID()}@example.com`;
  const origin = new URL(test.info().project.use.baseURL ?? '').origin;
  const signUp = await page.request.post('/api/auth/sign-up/email', {
    headers: { 'x-captcha-response': 'e2e', origin },
    data: { name: 'Ada', email, password: randomUUID() },
  });
  expect(signUp.status()).toBe(200);
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64('{"alg":"HS256"}')}.${b64(JSON.stringify({ email, iat: now, exp: now + 600 }))}`;
  const token = `${body}.${createHmac('sha256', SECRET).update(body).digest('base64url')}`;
  await page.request.get(`/api/auth/verify-email?token=${token}`);
  mkdirSync('test-results', { recursive: true });
  writeFileSync(SESSION_FILE, JSON.stringify({ email, cookies: await page.context().cookies() }));
  return email;
}

const background = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

// Retries until the page has hydrated and the choice has taken effect.
async function choose(page: Page, label: string, expected: string) {
  await expect(async () => {
    await page.getByText(label, { exact: true }).click();
    expect(await background(page)).toBe(expected);
  }).toPass();
}

for (const theme of THEMES) {
  test(`account screen passes axe-core and fits every width (${theme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    const email = await signIn(page);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/account');
      await expect(page.getByText(email)).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `sideways scroll at ${String(width)}`).toBe(0);
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations, `axe at ${String(width)}`).toEqual([]);
    }
  });
}

test('controls are at least 44px tall', async ({ page }) => {
  await signIn(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/account');
  const targets = page.locator(
    'main button, main input:not([type=hidden]), fieldset label, header a',
  );
  for (const target of await targets.all()) {
    const box = await target.boundingBox();
    expect(
      box?.height ?? 0,
      await target.evaluate((el) => el.outerHTML.slice(0, 80)),
    ).toBeGreaterThanOrEqual(44);
  }
});

test('keyboard reaches every control in order with a visible focus ring', async ({ page }) => {
  await signIn(page);
  await page.goto('/account');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  const system = page.getByRole('radio', { name: 'System' });
  const save = page.getByRole('button', { name: 'Save name' });
  const home = page.getByRole('link', { name: 'LorEvolve' });
  const name = page.getByRole('textbox', { name: 'Name' });
  for (const stop of [skip, home, system, name, save]) {
    await page.keyboard.press('Tab');
    await expect(stop).toBeFocused();
  }
  await expect(save).toHaveCSS('outline-style', 'solid');
  // The skip link is on screen as soon as it has focus.
  await page.goto('/account');
  await page.keyboard.press('Tab');
  await expect(skip).toBeInViewport();
  // Arrow keys move through the theme options.
  await system.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Light' })).toBeChecked();
});

test('theme follows the system, and a choice survives reload without a flash', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/account');
  const light = await background(page);
  await page.emulateMedia({ colorScheme: 'dark' });
  const dark = await background(page);
  expect(dark).not.toBe(light);

  // An explicit choice wins over the system setting.
  await choose(page, 'Light', light);

  // The attribute is set by the <head> script, before the body exists, so no dark frame is painted.
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!(document.body as HTMLElement | null)) return;
      (window as { themeAtBody?: string }).themeAtBody = document.documentElement.dataset.theme;
      observer.disconnect();
    }).observe(document, { childList: true, subtree: true });
  });
  await page.reload();
  expect(await page.evaluate(() => (window as { themeAtBody?: string }).themeAtBody)).toBe('light');
  expect(await background(page)).toBe(light);
  await expect(page.getByRole('radio', { name: 'Light' })).toBeChecked();

  await choose(page, 'System', dark);
});

test('theme switch works when localStorage is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('denied', 'SecurityError');
      },
    });
  });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/account');
  const dark = await background(page);
  await page.emulateMedia({ colorScheme: 'light' });
  const light = await background(page);
  await choose(page, 'Dark', dark);
  await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
  await choose(page, 'System', light);
});

test('saving the name confirms it and keeps the fresh value', async ({ page }) => {
  await signIn(page);
  await page.goto('/account');
  await expect(page).toHaveTitle('Account · LorEvolve');
  const name = page.getByRole('textbox', { name: 'Name' });
  await expect(async () => {
    await name.fill('Grace');
    await page.getByRole('button', { name: 'Save name' }).click();
    await expect(page.getByRole('status')).toHaveText('Name saved', { timeout: 2000 });
  }).toPass();
  await page.reload();
  await expect(name).toHaveValue('Grace');
});

test('an empty name shows its error under the field and keeps the input', async ({ page }) => {
  await signIn(page);
  await page.goto('/account');
  const name = page.getByRole('textbox', { name: 'Name' });
  await expect(async () => {
    await name.fill('   ');
    await page.getByRole('button', { name: 'Save name' }).click();
    await expect(page.getByRole('alert')).toHaveText('Enter a name.', { timeout: 2000 });
  }).toPass();
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(name).toHaveAccessibleDescription('Enter a name.');
  await expect(name).toHaveValue('   ');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
