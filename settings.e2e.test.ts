// Browser checks for account settings (#7): the per-account theme, the private avatar through
// its Route Handlers, and the password change with its session policy.
// Named to run after auth.e2e: both sign in, and sign-in allows three attempts in ten seconds.
import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { register, signIn } from './e2e.helpers';

const AVATAR = '/api/account/avatar';
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAwAAAAGCAYAAAD37n+BAAAAIklEQVR4AdyLsQkAAAyDJP//bB9oh64RXAQjuHlkw5OGYQAAAP//5bjOvQAAAAZJREFUAwApbxf14IeFwgAAAABJRU5ErkJggg==',
  'base64',
);
const file = (buffer: Buffer, name = 'me.png', mimeType = 'image/png') => ({
  name,
  mimeType,
  buffer,
});

const picture = (page: Page) => page.getByRole('img', { name: 'Your picture' });
const origin = () => new URL(test.info().project.use.baseURL ?? '').origin;

// The file may be chosen before hydration. A single selection must suffice.
async function upload(page: Page, payload: ReturnType<typeof file>, outcome: () => Promise<void>) {
  await page.locator('input[type=file]').setInputFiles(payload);
  if (payload.buffer.equals(PNG)) await page.getByRole('button', { name: 'Save picture' }).click();
  await outcome();
}

test('the theme is saved with the account and follows it to another browser', async ({
  page,
  browser,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await signIn(page);
  await page.goto('/account#appearance');
  const appearance = page.locator('section', { hasText: 'Appearance' });
  await expect(async () => {
    const saved = page.waitForResponse((r) => r.request().method() === 'POST', { timeout: 3000 });
    await appearance.getByText('Dark', { exact: true }).click();
    await saved;
  }).toPass();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  // A browser that has never seen this site: same account, nothing in localStorage.
  const other = await browser.newContext({ colorScheme: 'light' });
  await other.addCookies(await page.context().cookies());
  const second = await other.newPage();
  await second.goto('/workspace');
  await expect(second.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await second.evaluate(() => localStorage.getItem('theme'))).toBe('dark');
  await other.close();

  // Back to System here; a stale local value elsewhere must not win over the account.
  await expect(async () => {
    const saved = page.waitForResponse((r) => r.request().method() === 'POST', { timeout: 3000 });
    await appearance.getByText('System', { exact: true }).click();
    await saved;
  }).toPass();
  const stale = await browser.newContext({ colorScheme: 'light' });
  await stale.addCookies(await page.context().cookies());
  await stale.addInitScript(() => {
    localStorage.setItem('theme', 'dark');
  });
  const third = await stale.newPage();
  await third.goto('/workspace');
  await expect(third.locator('html')).not.toHaveAttribute('data-theme');
  await stale.close();
});

test('two quick theme changes store the last one (#28)', async ({ page, browser }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await signIn(page);
  await page.goto('/account#appearance');
  const appearance = page.locator('section', { hasText: 'Appearance' });
  // The first save is held back, as on a slow connection. It must still reach the server first.
  let saves = 0;
  await page.route('**/account', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    saves += 1;
    if (saves === 1) await new Promise((resolve) => setTimeout(resolve, 1500));
    return route.continue();
  });
  const answered: number[] = [];
  page.on('response', (response) => {
    if (response.request().method() === 'POST') answered.push(response.status());
  });
  // Retries cover key presses before hydration.
  await expect(async () => {
    await appearance.getByRole('radio', { name: 'System' }).focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark', { timeout: 1000 });
  }).toPass();
  await expect.poll(() => answered).toEqual([200, 200]);

  const other = await browser.newContext({ colorScheme: 'light' });
  await other.addCookies(await page.context().cookies());
  const second = await other.newPage();
  await second.goto('/workspace');
  const stored = await second.locator('html').getAttribute('data-theme');
  await other.close();

  // Back to System for the tests that follow, before the verdict.
  await page.unroute('**/account');
  await expect(async () => {
    const saved = page.waitForResponse((r) => r.request().method() === 'POST', { timeout: 3000 });
    await appearance.getByText('System', { exact: true }).click();
    await saved;
  }).toPass();
  expect(saves, 'both saves went through the held route').toBe(2);
  expect(stored).toBe('dark');
});

test('avatar: upload, replace, refuse bad files, remove', async ({ page }) => {
  await signIn(page);
  await page.goto('/account');
  await expect(picture(page)).toHaveCount(0);

  await upload(page, file(PNG), async () => {
    await expect(page.getByText('Picture updated.')).toBeVisible({ timeout: 3000 });
  });
  await expect(picture(page)).toBeVisible();
  await expect(picture(page)).toHaveJSProperty('naturalWidth', 6);
  const first = await picture(page).getAttribute('src');

  const served = await page.request.get(AVATAR);
  expect(served.headers()).toMatchObject({
    'content-type': 'image/png',
    'cache-control': 'private, no-store',
    'x-content-type-options': 'nosniff',
  });
  expect(Buffer.compare(await served.body(), PNG)).not.toBe(0);
  const source = await page.request.get(AVATAR + '?original');
  expect(source.headers()['cache-control']).toBe('private, no-store');
  expect(Buffer.compare(await source.body(), PNG)).toBe(0);

  // A failed save keeps the crop open and preserves both the thumbnail and its source.
  await page.route('**/api/account/avatar', (route) => route.fulfill({ status: 503 }), {
    times: 1,
  });
  await page.locator('input[type=file]').setInputFiles(file(PNG));
  await page.getByRole('button', { name: 'Save picture' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByLabel('Replace picture')).toBeFocused();
  await expect(picture(page)).toHaveAttribute('src', first ?? '');
  await page.reload();
  await expect(picture(page)).toHaveAttribute('src', first ?? '');
  expect(Buffer.compare(await (await page.request.get(AVATAR + '?original')).body(), PNG)).toBe(0);

  // A text file with a picture's name and type is refused; the picture stays.
  await upload(page, file(Buffer.from('<script>alert(1)</script>')), async () => {
    await expect(
      page.getByText('That file is not a PNG, JPEG or WebP picture this site can use.'),
    ).toBeVisible({
      timeout: 3000,
    });
  });
  expect(await picture(page).getAttribute('src')).toBe(first);
  const big = Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]);
  await upload(page, file(big), async () => {
    await expect(page.getByText('The picture is larger than 2 MB.')).toBeVisible({ timeout: 3000 });
  });

  await upload(page, file(PNG), async () => {
    await expect(page.getByText('Picture updated.')).toBeVisible({ timeout: 3000 });
  });
  expect(await picture(page).getAttribute('src')).not.toBe(first);
  await page.reload();
  await expect(picture(page)).toBeVisible();

  await page.getByRole('button', { name: 'Remove picture' }).click();
  await expect(page.getByText('Picture removed.')).toBeVisible();
  await expect(picture(page)).toHaveCount(0);
  expect((await page.request.get(AVATAR)).status()).toBe(404);
});

test.describe('framing', () => {
  test.use({ hasTouch: true });
  test('crop, reposition with touch and keys, reopen original and cancel', async ({ page }) => {
    await signIn(page);
    await page.goto('/account');
    const dialog = page.getByRole('dialog', { name: 'Crop picture' });
    await page.locator('input[type=file]').setInputFiles(file(PNG));
    await expect(dialog).toBeVisible();
    const stage = dialog.getByRole('application');
    const preview = dialog.getByRole('img', { name: 'Crop preview' });
    await expect(stage).toHaveAttribute('viewBox', '3 0 6 6');
    await stage.press('ArrowLeft');
    await expect(preview).toHaveAttribute('viewBox', '4 0 6 6');
    await dialog.getByRole('slider').press('End');
    await expect(preview).toHaveAttribute('viewBox', '6 2 2 2');
    await dialog.getByRole('button', { name: 'Reset' }).click();
    await expect(stage).toHaveAttribute('viewBox', '3 0 6 6');
    await stage.tap({ position: { x: 1, y: 50 } });
    await expect(preview).toHaveAttribute('viewBox', '0 0 6 6');
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      for (const width of [1440, 768, 390, 320]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
        await page.screenshot({ path: `test-results/crop-${colorScheme}-${String(width)}.png` });
      }
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    }
    await dialog.getByRole('button', { name: 'Save picture' }).click();
    await expect(page.getByText('Picture updated.')).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: 'Re-crop picture' }).click();
    await expect(stage).toHaveAttribute('viewBox', '0 0 6 6');
    await stage.press('ArrowLeft');
    await dialog.getByRole('button', { name: 'Save picture' }).click();
    await expect(page.getByText('Picture updated.')).toBeVisible();
    const stored = await picture(page).getAttribute('src');
    await page.getByRole('button', { name: 'Re-crop picture' }).click();
    await expect(stage).toHaveAttribute('viewBox', '1 0 6 6');
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(page.getByRole('button', { name: 'Re-crop picture' })).toBeFocused();
    await expect(picture(page)).toHaveAttribute('src', stored ?? '');
    await page.getByRole('button', { name: 'Remove picture' }).click();
    await expect(page.getByText('Picture removed.')).toBeVisible();
  });
});

test('avatar handlers refuse missing sessions, other sites and oversized bodies', async ({
  page,
  playwright,
}) => {
  const data = PNG;
  const anonymous = await playwright.request.newContext({ baseURL: origin() });
  expect((await anonymous.get(AVATAR)).status()).toBe(401);
  expect((await anonymous.post(AVATAR, { data, headers: { origin: origin() } })).status()).toBe(
    401,
  );
  expect((await anonymous.delete(AVATAR, { headers: { origin: origin() } })).status()).toBe(401);
  await anonymous.dispose();

  await signIn(page);
  const evil = { origin: 'https://evil.example' };
  expect((await page.request.post(AVATAR, { data, headers: evil })).status()).toBe(403);
  expect((await page.request.delete(AVATAR, { headers: evil })).status()).toBe(403);
  expect((await page.request.post(AVATAR, { data })).status()).toBe(403);
  const huge = Buffer.concat([PNG, Buffer.alloc(3 * 1024 * 1024)]);
  const refused = await page.request.post(AVATAR, {
    data: huge,
    headers: { origin: origin() },
  });
  expect(refused.status()).toBe(413);
  // Not a picture: other content, and a picture wrapped in a form.
  const wrapped = await page.request.post(AVATAR, {
    multipart: { avatar: file(PNG) },
    headers: { origin: origin() },
  });
  expect(wrapped.status()).toBe(400);
  const disguised = Buffer.from('GIF89a not really');
  const invalid = await page.request.post(AVATAR, {
    data: disguised,
    headers: { origin: origin() },
  });
  expect(invalid.status()).toBe(400);
});

test('settings pass axe-core in both themes at every target width', async ({ page }) => {
  await signIn(page);
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/account#appearance');
      await expect(page.getByRole('heading', { name: 'Appearance' })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `sideways scroll at ${String(width)}`).toBe(0);
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations, `axe ${colorScheme} at ${String(width)}`).toEqual([]);
      await page.screenshot({
        path: `test-results/account-${colorScheme}-${String(width)}.png`,
        fullPage: true,
      });
    }
  }
});

test('another account never gets the picture, and a password change ends other sessions', async ({
  page,
  browser,
  playwright,
}) => {
  // A has a picture.
  await signIn(page);
  expect(
    (
      await page.request.post(AVATAR, {
        data: PNG,
        headers: { origin: origin() },
      })
    ).status(),
  ).toBe(200);

  // B, in a browser of their own, has none and cannot reach A's.
  const password = randomUUID();
  const context = await browser.newContext();
  const b = await context.newPage();
  const email = await register(b, 'Bea', password);
  expect((await b.request.get(AVATAR)).status()).toBe(404);
  expect((await b.request.get(AVATAR + '?original')).status()).toBe(404);
  expect((await b.request.delete(AVATAR, { headers: { origin: origin() } })).status()).toBe(200);
  expect((await page.request.get(AVATAR)).status()).toBe(200);

  // Switch identities in the same browser with a fresh navigation each way.
  const cookies = await page.context().cookies();
  await page.context().clearCookies();
  await page.context().addCookies(await context.cookies());
  await page.goto('/account');
  await expect(page.getByText('Signed in as ' + email)).toBeVisible();
  await expect(picture(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Edit name' }).click();
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Bea');
  await page.context().clearCookies();
  await page.context().addCookies(cookies);
  await page.reload();
  await expect(picture(page)).toBeVisible();
  await page.getByRole('button', { name: 'Edit name' }).click();
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Ada');
  await page.request.delete(AVATAR, { headers: { origin: origin() } });

  // B signs in a second time elsewhere, then changes the password here.
  const elsewhere = await playwright.request.newContext({ baseURL: origin() });
  const headers = { origin: origin(), 'x-captcha-response': 'e2e' };
  const login = await elsewhere.post('/api/auth/sign-in/email', {
    headers,
    data: { email, password },
  });
  expect(login.status()).toBe(200);
  expect(await (await elsewhere.get('/api/auth/get-session')).json()).toMatchObject({
    user: { email },
  });

  await b.goto('/account#password');
  const next = randomUUID();
  const current = b.getByRole('textbox', { name: 'Current password' });
  await expect(async () => {
    await current.fill('not-the-password');
    await b.getByRole('textbox', { name: 'New password' }).fill(next);
    await b.getByRole('button', { name: 'Change password' }).click();
    await expect(b.getByText('Current password is incorrect.')).toBeVisible({ timeout: 3000 });
  }).toPass();
  await current.fill(password);
  await b.getByRole('textbox', { name: 'New password' }).fill(next);
  await b.getByRole('button', { name: 'Change password' }).click();
  const done = b.getByText('Password changed. Your other devices are signed out.');
  await expect(done).toBeVisible();
  await expect(done).toBeFocused();

  // This session continues; the other one is over; only the new password signs in.
  await b.reload();
  await expect(b.locator('main').getByText(`Signed in as ${email}`)).toBeVisible();
  expect(await (await elsewhere.get('/api/auth/get-session')).json()).toBeNull();
  await b.waitForTimeout(10_000); // sign-in allows three attempts in ten seconds
  const old = await elsewhere.post('/api/auth/sign-in/email', {
    headers,
    data: { email, password },
  });
  expect(old.status()).toBe(401);
  const fresh = await elsewhere.post('/api/auth/sign-in/email', {
    headers,
    data: { email, password: next },
  });
  expect(fresh.status()).toBe(200);
  await elsewhere.dispose();
  await context.close();
});
