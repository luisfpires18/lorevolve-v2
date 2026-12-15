import { expect, test } from '@playwright/test';
import { openMenu, register } from './e2e.helpers';

test('the browser finds the standalone app and its full-size icons', async ({ page }) => {
  await page.goto('/');
  const manifest = page.locator('head link[rel="manifest"]');
  await expect(manifest).toHaveAttribute('href', '/manifest.webmanifest');
  const response = await page.request.get('/manifest.webmanifest');
  expect(response.headers()['content-type']).toContain('application/manifest+json');
  const app = (await response.json()) as {
    icons: { src: string; sizes: string; type: string }[];
  };
  expect(app).toMatchObject({
    name: 'LorEvolve',
    id: '/app',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    icons: [
      { sizes: '192x192', type: 'image/png' },
      { sizes: '512x512', type: 'image/png' },
      { sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  });
  for (const { src, sizes } of app.icons) {
    const size = await page.evaluate(async (url) => {
      const icon = new Image();
      icon.src = url;
      await icon.decode();
      return [icon.naturalWidth, icon.naturalHeight].join('x');
    }, src);
    expect(size, src).toBe(sizes);
  }
});

test('signing out clears other open windows and leaves no cached private data', async ({
  page,
  context,
}) => {
  const email = await register(page);
  const other = await context.newPage();
  const account = await other.goto('/account');
  expect(account?.headers()['cache-control']).toContain('no-store');
  await openMenu(other);
  await expect(other.locator('header')).toContainText(email);

  const workspace = await page.goto('/workspace');
  expect(workspace?.headers()['cache-control']).toContain('no-store');
  for (const path of ['/api/auth/get-session', '/api/account/avatar']) {
    const response = await page.request.get(path);
    expect(response.headers()['cache-control'], path).toContain('no-store');
  }
  await openMenu(page);
  const signOut = page.getByRole('button', { name: 'Sign out' });
  await page.route('**/api/auth/sign-out', (route) => route.abort(), { times: 1 });
  await signOut.click();
  await expect(page.locator('header').getByRole('alert')).toBeVisible();
  await expect(other.locator('header')).toContainText(email);
  await signOut.click();
  for (const window of [page, other]) {
    await expect(window).toHaveURL('/');
    await expect(window.getByRole('button', { name: /Account menu/ })).toHaveCount(0);
    await expect(window.locator('body')).not.toContainText(email);
    expect(await window.evaluate(() => caches.keys())).toEqual([]);
    expect(
      await window.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length),
    ).toBe(0);
  }
  expect((await page.request.get('/api/account/avatar')).status()).toBe(401);
  expect(await (await page.request.get('/api/auth/get-session')).json()).toBeNull();
});
