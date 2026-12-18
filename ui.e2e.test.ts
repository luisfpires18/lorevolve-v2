// Browser checks for the shared UI (#3): themes, keyboard, layout and axe-core on a real M1 screen.
// Needs the local dev server with .dev.vars copied from .dev.vars.example and local migrations applied.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { openMenu, register, signIn } from './e2e.helpers';

const WIDTHS = [320, 390, 768, 1024, 1440];
const THEMES = ['light', 'dark'] as const;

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
      await expect(page.locator('main').getByText(email)).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `sideways scroll at ${String(width)}`).toBe(0);
      const picture = await page.getByLabel('Add picture', { exact: true }).boundingBox();
      const portrait = await page.locator('main').getByText('A', { exact: true }).boundingBox();
      if (!picture || !portrait) throw Error('Profile picture controls are missing');
      expect(Math.abs(portrait.x + portrait.width / 2 - width / 2)).toBeLessThan(1);
      expect(picture.x).toBeLessThan(portrait.x + portrait.width);
      expect(picture.height).toBeGreaterThanOrEqual(44);
      await expect(page.getByRole('tablist')).toHaveCount(0);
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations, `axe at ${String(width)}`).toEqual([]);
    }
  });
}

// Baselines are rendered on the CI image, so they only compare there. To refresh one, delete it,
// let CI fail, and commit the file from the "browser-results" artifact.
const BASELINES = [
  { name: 'account', path: '/account', signedIn: true },
  { name: 'landing', path: '/', signedIn: false },
  { name: 'sign-in', path: '/sign-in', signedIn: false },
  { name: 'workspace', path: '/workspace', signedIn: true },
];

for (const { name, path, signedIn } of BASELINES) {
  for (const theme of THEMES) {
    for (const width of [390, 1440]) {
      test(`${name} screen matches its baseline (${theme}, ${String(width)})`, async ({ page }) => {
        test.skip(process.platform !== 'linux', 'visual baselines are Linux only');
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        if (signedIn) await signIn(page);
        await page.setViewportSize({ width, height: 700 });
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        // The profile controls are visibly disabled until the client is ready.
        if (name === 'account') {
          for (const control of [/^Edit name$/, /^Password/, /^Appearance/]) {
            await expect(page.getByRole('button', { name: control })).toBeEnabled();
          }
        }
        // Turnstile draws its own frame in a closed shadow root, so its box is masked whole.
        const turnstile = page.locator('form > div:has(input[name="cf-turnstile-response"])');
        if (name === 'sign-in') await expect(turnstile).toBeVisible();
        await expect(page).toHaveScreenshot(`${name}-${theme}-${String(width)}.png`, {
          // The email differs per run.
          mask: [page.getByText('Signed in as'), turnstile],
        });
      });
    }
  }
}

test('controls are at least 44px tall', async ({ page }) => {
  await signIn(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/account');
  for (const name of ['Password', 'Appearance', 'Edit name']) {
    const trigger = page.getByRole('button', { name: new RegExp('^' + name) });
    await trigger.click();
    if (name === 'Edit name') await openMenu(page);
    else await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const targets = page.locator(
      'main button, main input:not([type=hidden]):not([type=radio]):not([type=checkbox]), label:has(input:is([type=radio],[type=checkbox])), header a, header button',
    );
    for (const target of await targets.filter({ visible: true }).all()) {
      const box = await target.boundingBox();
      expect(
        box?.height ?? 0,
        await target.evaluate((el) => el.outerHTML.slice(0, 80)),
      ).toBeGreaterThanOrEqual(44);
    }
  }
});

test('keyboard reaches every control in order with a visible focus ring', async ({ page }) => {
  await signIn(page);
  await page.goto('/account');
  const edit = page.getByRole('button', { name: 'Edit name' });
  await expect(edit).toBeEnabled();
  const skip = page.getByRole('link', { name: 'Skip to content' });
  const system = page.locator('header').getByRole('radio', { name: 'System' });
  const picture = page.getByLabel('Add picture', { exact: true });
  const menu = page.getByRole('button', { name: /Account menu/ });
  const save = page.getByRole('button', { name: 'Save name' });
  const home = page.getByRole('link', { name: 'LorEvolve' });
  const name = page.getByRole('textbox', { name: 'Name' });
  for (const stop of [
    skip,
    home,
    menu,
    page.getByRole('link', { name: 'My Universes' }),
    picture,
    edit,
  ]) {
    await page.keyboard.press('Tab');
    await expect(stop).toBeFocused();
  }
  await edit.press('Enter');
  await expect(name).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(save).toBeFocused();
  await expect(save).toHaveCSS('outline-style', 'solid');
  // The skip link is on screen as soon as it has focus.
  await page.goto('/account');
  await page.keyboard.press('Tab');
  await expect(skip).toBeInViewport();
  // Arrow keys move through the theme options.
  await openMenu(page);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  await system.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('header').getByRole('radio', { name: 'Light' })).toBeChecked();
  // Leave the shared account on System for the tests that follow.
  await page.keyboard.press('ArrowLeft');
});

test('theme follows the system, and a choice survives reload without a flash', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await register(page);
  await page.goto('/account#appearance');
  const light = await background(page);
  await page.emulateMedia({ colorScheme: 'dark' });
  const dark = await background(page);
  expect(dark).not.toBe(light);

  // An explicit choice wins over the system setting.
  const persisted = page.waitForResponse((response) => response.request().method() === 'POST');
  await choose(page, 'Light', light);
  await persisted;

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
  await register(page);
  await page.goto('/account#appearance');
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
  await page.getByRole('button', { name: 'Edit name' }).click();
  const name = page.getByRole('textbox', { name: 'Name' });
  await expect(async () => {
    await name.fill('Grace');
    await page.getByRole('button', { name: 'Save name' }).click();
    await expect(page.getByRole('status')).toHaveText('Name saved.', { timeout: 2000 });
  }).toPass();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Grace' })).toBeVisible();
  await page.getByRole('button', { name: 'Edit name' }).click();
  await expect(name).toHaveValue('Grace');
});

test('an empty name shows its error under the field and keeps the input', async ({ page }) => {
  await signIn(page);
  await page.goto('/account');
  await page.getByRole('button', { name: 'Edit name' }).click();
  const name = page.getByRole('textbox', { name: 'Name' });
  await expect(async () => {
    await name.fill('   ');
    await page.getByRole('button', { name: 'Save name' }).click();
    // Scoped to main: the route announcer outside it is an alert too.
    await expect(page.locator('main').getByRole('alert')).toHaveText('Enter a name.', {
      timeout: 2000,
    });
  }).toPass();
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(name).toHaveAccessibleDescription('Enter a name.');
  await expect(name).toHaveValue('   ');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await name.fill('Mira');
  await expect(name).not.toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByText('Enter a name.')).toHaveCount(0);
});

test('profile disclosures retain edits and follow keyboard and browser navigation', async ({
  page,
}) => {
  await signIn(page);
  await page.goto('/account');
  const input = page.getByRole('textbox', { name: 'Name' });
  const control = (name: string) => page.getByRole('button', { name: new RegExp('^' + name) });
  await control('Edit name').click();
  const original = await input.inputValue();
  await input.fill('My draft');
  await control('Password').press('Enter');
  await expect(control('Password')).toBeFocused();
  await expect(page.getByLabel('Current password')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await control('Appearance').press('Space');
  await expect(control('Appearance')).toBeFocused();
  await expect(page.getByLabel('Current password')).toBeHidden();
  await expect(page).toHaveURL(/#appearance$/);
  await page.goBack();
  await expect(control('Password')).toHaveAttribute('aria-expanded', 'true');
  await expect(input).toHaveValue('My draft');
  await input.press('Escape');
  await expect(control('Edit name')).toBeFocused();
  await expect(page.getByRole('heading', { name: original, exact: true })).toBeVisible();
  await control('Appearance').press('Enter');
  await page.reload();
  await expect(control('Appearance')).toHaveAttribute('aria-expanded', 'true');
  const heading = page.getByRole('heading', { level: 1 });
  const account = await heading.boundingBox();
  await page.getByRole('link', { name: 'My Universes' }).click();
  await expect(heading).toHaveText('My Universes');
  expect((await heading.boundingBox())?.x).toBe(account?.x);
});
