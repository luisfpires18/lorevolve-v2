// Browser checks for the public landing page (#5). Registration closed is covered by
// src/app/landing.test.tsx: the dev server always has registration open.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { signIn } from './e2e.helpers';

const HEADING = 'A workspace for your fictional worlds';

test('signed out: says what works today and leads to both entry points', async ({ page }) => {
  const response = await page.goto('/');
  // Rendered per request and never stored: the header depends on the session.
  expect(response?.headers()['cache-control']).toContain('no-store');
  await expect(page.locator('header')).toHaveAttribute('data-actor', '');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(HEADING);
  await expect(page.getByRole('main')).toContainText(
    'Create your account to keep your characters and lore together in one private place.',
  );
  await expect(page.getByText('My Universes')).toHaveCount(0);
  await expect(page.locator('img, [role="img"], header input[type="radio"]')).toHaveCount(0);
  await expect(page.getByRole('heading')).toHaveCount(1);

  await page.getByRole('main').getByRole('link', { name: 'Create an account' }).click();
  await expect(page).toHaveURL(/\/sign-up$/);
  await page.goto('/');
  await page.getByRole('main').getByRole('link', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
});

test('keyboard reaches both entry points in order, with a visible ring', async ({ page }) => {
  await page.goto('/');
  const main = page.getByRole('main');
  const stops = [
    page.getByRole('link', { name: 'Skip to content' }),
    page.getByRole('link', { name: 'LorEvolve' }),
    main.getByRole('link', { name: 'Create an account' }),
    main.getByRole('link', { name: 'Sign in' }),
  ];
  for (const stop of stops) {
    await page.keyboard.press('Tab');
    await expect(stop).toBeFocused();
  }
  const ring = await stops[3]?.evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(ring).toBe('solid');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/sign-up$/);
});

test('the hero is the first screen, with its actions in view', async ({ page }) => {
  for (const [width, height] of [
    [2560, 1260],
    [1440, 900],
    [768, 1024],
    [390, 844],
    [320, 640],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    const size = await page.evaluate(() => ({
      sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      scroll: document.documentElement.scrollHeight - window.innerHeight,
    }));
    expect(size.sideways, `sideways scroll at ${String(width)}`).toBe(0);
    expect((await page.getByRole('main').boundingBox())?.width).toBe(width);
    expect(size.scroll, `page height at ${String(width)}`).toBe(0);
    for (const name of ['Create an account', 'Sign in']) {
      const link = page.getByRole('main').getByRole('link', { name });
      await expect(link).toBeInViewport({ ratio: 1 });
      // Rounded: Linux Chromium reports 43.99997 for a 44px box.
      expect(Math.round((await link.boundingBox())?.height ?? 0)).toBeGreaterThanOrEqual(44);
    }
  }
});

test('the hero enters once on load and rests under reduced motion', async ({ page }) => {
  await page.goto('/');
  const hero = page.getByRole('heading', { level: 1 }).locator('..');
  expect(await hero.evaluate((el) => getComputedStyle(el).animationName)).toBe('enter');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  expect(await hero.evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
  await expect(hero).toHaveCSS('opacity', '1');
});

test('landing passes axe-core in both themes from 320 to 1440', async ({ page }) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations, `axe ${colorScheme} at ${String(width)}`).toEqual([]);
      await page.screenshot({ path: `test-results/landing-${colorScheme}-${String(width)}.png` });
    }
  }
});

test('signed in: the root leads to the workspace and shows nothing public', async ({ page }) => {
  await signIn(page);
  const direct = await page.request.get('/', { maxRedirects: 0 });
  expect(direct.status()).toBe(307);
  expect(direct.headers()['cache-control']).toContain('no-store');
  expect(await direct.text()).not.toContain('Ada');
  await page.goto('/');
  await expect(page).toHaveURL(/\/workspace$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('My Universes');
  // The logo is the same entry from anywhere.
  await page.goto('/account');
  await page.getByRole('link', { name: 'LorEvolve' }).click();
  await expect(page).toHaveURL(/\/workspace$/);
});

test('account access fills the viewport with one readable form and no artwork', async ({
  page,
}) => {
  for (const width of [1024, 2560]) {
    await page.setViewportSize({ width, height: 1100 });
    for (const path of ['/sign-in', '/sign-up', '/forgot-password']) {
      await page.goto(path);
      const main = page.getByRole('main');
      await expect(page.locator('img, [role="img"], header input[type="radio"]')).toHaveCount(0);
      expect((await main.boundingBox())?.width, path).toBe(width);
      const form = await main.locator('form').boundingBox();
      expect(form?.width, path).toBe(width === 1024 ? 384 : 544);
      expect((form?.x ?? 0) + (form?.width ?? 0) / 2, path).toBeCloseTo(width / 2);
    }
  }
});
