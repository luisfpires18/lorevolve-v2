// Browser checks for the private workspace shell (#6): the account menu, session checks on
// every kind of navigation, and two accounts in one browser.
import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { openMenu, register, signIn } from './e2e.helpers';

const menuButton = (page: Page) => page.getByRole('button', { name: /Account menu/ });

test('a private route needs a session on direct access, and is never cached', async ({ page }) => {
  for (const path of ['/workspace', '/account']) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`/sign-in\\?next=${path}$`));
  }
  await signIn(page);
  const response = await page.goto('/workspace');
  expect(response?.headers()['cache-control'] ?? '').toMatch(/no-store|private/);
  // The public home sends a signed-in visitor to the workspace.
  await page.goto('/');
  await expect(page).toHaveURL(/\/workspace$/);
});

test('the account menu works by keyboard and closes when it should', async ({ page }) => {
  await signIn(page);
  await page.goto('/workspace');
  await expect(page.getByRole('heading', { name: 'No universes yet' })).toBeVisible();
  await openMenu(page);
  const panel = page.getByRole('navigation', { name: 'Account' });
  await expect(panel).toBeVisible();

  // Tab continues from the button into the panel, in reading order.
  await menuButton(page).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Account profile', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(menuButton(page)).toBeFocused();

  // Focus leaving the panel closes it; so does a click outside.
  await openMenu(page);
  await page.getByRole('textbox', { name: 'Universe name' }).focus();
  await expect(panel).toBeHidden();
  await openMenu(page);
  await page.getByRole('heading', { level: 1 }).click();
  await expect(panel).toBeHidden();

  await openMenu(page);
  await panel.getByRole('button', { name: 'Settings', exact: true }).press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Settings', exact: true });
  await expect(dialog).toBeVisible();
  await expect(panel).toBeHidden();
  await expect(dialog.getByRole('button', { name: 'Close Settings' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('radio', { checked: true })).toBeFocused();
  await expect(dialog.getByRole('button', { name: 'Save accent' })).toBeEnabled();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(menuButton(page)).toBeFocused();

  // Following a link in the menu closes it.
  await openMenu(page);
  await page
    .getByRole('navigation', { name: 'Account' })
    .getByRole('link', { name: 'Account' })
    .click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(panel).toBeHidden();
});

test('two accounts in one browser never see each other', async ({ page }) => {
  const passwordB = randomUUID();
  const emailB = await register(page, 'Bea', passwordB);
  await page.context().clearCookies();
  const emailA = await register(page, 'Ada');

  await page.goto('/workspace');
  await expect(menuButton(page)).toContainText('Ada');
  await page.goto('/account');
  await expect(page.locator('main').getByText(`Signed in as ${emailA}`)).toBeVisible();
  await page.reload();
  await expect(menuButton(page)).toContainText('Ada');

  // Sign out from the menu: the header drops the account, and Back shows nothing of A.
  await openMenu(page);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/localhost:\d+\/$/);
  await expect(menuButton(page)).toHaveCount(0);
  // Sign-out replaced the account page in history, so Back reaches the page before it.
  await page.goBack();
  await expect(page).toHaveURL(/\/sign-in\?next=\/workspace$/);
  await expect(page.getByText(emailA)).toHaveCount(0);

  // B signs in on the same browser and lands in B's workspace.
  await page.getByRole('textbox', { name: 'Email' }).fill(emailB);
  await page.getByRole('textbox', { name: 'Password' }).fill(passwordB);
  await expect(page.locator('[name="cf-turnstile-response"]')).not.toHaveValue('', {
    timeout: 20_000,
  });
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/workspace$/);
  await expect(menuButton(page)).toContainText('Bea');
  await page.goto('/account');
  await expect(page.locator('main').getByText(`Signed in as ${emailB}`)).toBeVisible();
  await expect(page.getByText(emailA)).toHaveCount(0);

  // The session ends elsewhere (cookies gone). A Server Action is refused on its own, and the
  // next navigation inside the app goes to sign-in.
  const cookies = await page.context().cookies();
  await page.context().clearCookies();
  await page.getByRole('button', { name: 'Edit name' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Mallory');
  // Wait for the answer before the cookies come back, or the request could carry them.
  const [answer] = await Promise.all([
    page.waitForResponse((response) => response.request().method() === 'POST'),
    page.getByRole('button', { name: 'Save name' }).click(),
  ]);
  expect(answer.ok()).toBe(false);
  await expect(page.getByText('Name saved')).toHaveCount(0);
  await page.context().addCookies(cookies);
  await page.goto('/workspace');
  await expect(menuButton(page)).toContainText('Bea');

  await page.context().clearCookies();
  await openMenu(page);
  await page.getByRole('link', { name: 'Account profile' }).click();
  await expect(page).toHaveURL(/\/sign-in\?next=\/account$/);
  // The header was rendered for B and is not rendered again on a client navigation: it must go.
  await expect(menuButton(page)).toHaveCount(0);
  await expect(page.getByText(emailB)).toHaveCount(0);

  // The same when the tab only comes back into view.
  await page.context().addCookies(cookies);
  await page.goto('/workspace');
  await expect(menuButton(page)).toContainText('Bea');
  await page.context().clearCookies();
  await expect(async () => {
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page).toHaveURL(/\/sign-in\?next=\/workspace$/, { timeout: 2000 });
  }).toPass();
  await expect(menuButton(page)).toHaveCount(0);
});

for (const theme of ['light', 'dark'] as const) {
  test(`workspace and open menu pass axe-core from 320 to 1440 (${theme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await signIn(page);
    // A long name must not widen the header.
    await page.goto('/account');
    await page.getByRole('button', { name: 'Edit name' }).click();
    await expect(async () => {
      await page
        .getByRole('textbox', { name: 'Name' })
        .fill('A name long enough to need truncating in the header');
      await page.getByRole('button', { name: 'Save name' }).click();
      await expect(page.getByText('Name saved')).toBeVisible({ timeout: 2000 });
    }).toPass();
    await expect(menuButton(page)).toContainText('A name long enough');
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/workspace');
      await openMenu(page);
      const panel = await page.getByRole('navigation', { name: 'Account' }).boundingBox();
      expect(panel?.x, `menu panel on screen at ${String(width)}`).toBeGreaterThanOrEqual(0);
      expect((panel?.x ?? 0) + (panel?.width ?? 0)).toBeLessThanOrEqual(width);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `sideways scroll at ${String(width)}`).toBe(0);
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations, `axe at ${String(width)}`).toEqual([]);
      await page.screenshot({ path: `test-results/workspace-${theme}-${String(width)}.png` });
    }
  });
}
test('private universes keep separate identities across reloads, switches and deep links', async ({
  page,
}) => {
  await register(page);
  await page.goto('/workspace');
  const field = page.getByRole('textbox', { name: 'Universe name' });
  const submit = page.getByRole('button', { name: 'Create universe' });
  await field.fill('   ');
  await submit.click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Enter a universe name');
  const name = 'The Western Reach';
  const heading = page.getByRole('heading', { name, level: 1 });
  await field.fill(name);
  await expect(page.getByText('Enter a universe name.')).toHaveCount(0);
  await submit.click();
  await expect(heading).toBeVisible();
  const first = page.url();
  await page.reload();
  await expect(heading).toBeVisible();
  await page.getByRole('button', { name: 'Hide sidebar' }).click();
  await expect(page.getByRole('navigation', { name: 'Universe' })).toBeHidden();
  await page.getByRole('button', { name: 'Show sidebar' }).click();
  await page.getByRole('link', { name: 'Switch universe' }).click();
  const search = page.getByRole('searchbox', { name: 'Search universes' });
  await search.fill('Quiet Rivers');
  await expect(page.getByRole('status')).toContainText(['1', 'No matching universes']);
  await search.fill('western');
  await expect(page.getByRole('link', { name })).toBeVisible();
  await page.getByRole('button', { name: 'List', exact: true }).click();
  await expect(search).toHaveValue('western');
  // Full loads include hidden server action inputs before the name field.
  await page.reload();
  const create = page.getByRole('button', { name: 'New universe' });
  await expect(create).toBeEnabled();
  await openMenu(page);
  await page.getByRole('button', { name: 'Settings', exact: true }).press('Enter');
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menuButton(page)).toBeFocused();
  await create.press('Enter');
  await expect(field).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(create).toBeFocused();
  await create.click();
  await expect(field).toBeFocused();
  await field.fill(name);
  await submit.click();
  await expect(heading).toBeVisible();
  expect(page.url()).not.toBe(first);
  await page.setViewportSize({ width: 320, height: 800 });
  const menu = page.getByRole('button', { name: 'Menu', exact: true });
  await menu.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Universe navigation' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await menu.click();
  await dialog.getByRole('link', { name: 'Switch universe' }).click();
  await expect(page.getByRole('link', { name: new RegExp(name) })).toHaveCount(2);
  await page.goBack();
  await expect(heading).toBeVisible();
  await page.context().clearCookies();
  await signIn(page);
  await page.goto(first);
  await expect(page.locator('main')).not.toContainText(name);
  await page.goto('/workspace');
  await expect(page.getByRole('heading', { name: 'No universes yet' })).toBeVisible();
});
test('the universe rail follows keyboard navigation, hash history and responsive changes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await register(page, 'Mira Vale');
  await page.goto('/workspace');
  const name = 'Saltmere ' + 'x'.repeat(90);
  await page.getByLabel('Universe name').fill(name);
  await page.getByRole('button', { name: 'Create universe' }).click();
  const nav = page.getByRole('navigation', { name: 'Universe' });
  const active = (label: string) =>
    expect(nav.getByRole('link', { name: label, exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
  await active('Overview');
  const base = page.url();
  await expect(nav.getByRole('link', { name: /^(Types|Trash)$/ })).toHaveCount(0);
  await nav.getByRole('link', { name: 'Lore', exact: true }).click();
  const views = page.getByRole('navigation', { name: 'Lore views' });
  await views.getByRole('link', { name: 'Types', exact: true }).focus();
  await page.keyboard.press('Enter');
  await active('Lore');
  await expect(views.getByRole('link', { name: 'Types' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { name: 'Lore types' })).toBeVisible();
  await views.getByRole('link', { name: 'Trash', exact: true }).click();
  await active('Lore');
  await expect(views.getByRole('link', { name: 'Trash' })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('link', { name: 'Skip to content' }).press('Enter');
  await expect(page.locator('#universe-content')).toBeFocused();
  await expect(page).toHaveURL(/#trash$/);
  await page.goBack();
  await active('Lore');
  await expect(views.getByRole('link', { name: 'Types' })).toHaveAttribute('aria-current', 'page');
  await page.goto(base + '/changes');
  await active('AI Changes');
  await nav.getByRole('link', { name: 'MCP connections' }).click();
  await active('MCP connections');
  await page.getByRole('button', { name: 'Hide sidebar' }).click();
  await openMenu(page);
  await expect(page.getByRole('navigation', { name: 'Account' })).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(menuButton(page)).toBeFocused();
  await page.getByRole('button', { name: 'Show sidebar' }).click();
  await active('MCP connections');
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 720 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    if (width < 1024) {
      const trigger = page.getByRole('button', { name: 'Menu', exact: true });
      await trigger.press('Enter');
      await active('MCP connections');
      await page.keyboard.press('Escape');
      await expect(trigger).toBeFocused();
    }
  }
});
test('overview links follow entry and subtype identities, including the parent scope', async ({
  page,
}) => {
  await register(page);
  await page.goto('/workspace');
  await page.getByLabel('Universe name').fill('Saltmere');
  await page.getByRole('button', { name: 'Create universe' }).click();
  const link = (name: string) => page.getByRole('link', { name, exact: true });
  await expect(link('Create a type')).toBeVisible();
  const base = page.url();
  await link('Create a type').click();
  await page.getByLabel('Type name').fill('Weapon');
  await page.getByRole('button', { name: 'Save type' }).click();
  await link('Add subtype to Weapon').click();
  await page.getByLabel('Type name').fill('Sword');
  await page.getByRole('button', { name: 'Save type' }).click();
  await expect(link('New type')).toBeVisible();
  await page.goto(base);
  await link('Create an entry').click();
  await page.getByLabel('Entry name').fill('Vesper');
  await page.getByLabel('Type', { exact: true }).selectOption({ label: 'Weapon / Sword' });
  await page.getByRole('button', { name: 'Save entry' }).click();
  await expect(page.getByRole('heading', { name: 'Vesper' })).toBeVisible();
  const address = page.url();
  await page.goto(base);
  await page.getByRole('link', { name: /^Vesper/ }).click();
  await expect(page).toHaveURL(address);
  for (const name of ['Sword', 'Weapon']) {
    await page.goto(base);
    await link(name + ' 1').click();
    await expect(page).toHaveURL(/#catalogue\//);
    await page.reload();
    await expect(page.getByRole('button', { name: /Preview Vesper/ })).toBeVisible();
  }
});

test('skip navigation takes priority over pending Lore focus restoration', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await register(page);
  await page.goto('/workspace');
  await page.getByLabel('Universe name').fill('Saltmere');
  await page.getByRole('button', { name: 'Create universe' }).click();
  const nav = page.getByRole('navigation', { name: 'Universe' });
  await nav.getByRole('link', { name: 'Lore', exact: true }).click();
  const views = page.getByRole('navigation', { name: 'Lore views' });
  await views.getByRole('link', { name: 'Types', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Lore types' })).toBeFocused();
  // Activate Skip during the gap between rendering Trash and restoring focus.
  await page.getByRole('link', { name: 'Skip to content' }).evaluate((link) => {
    const observer = new MutationObserver(() => {
      if (document.querySelector('#lore-page [data-view-title]')?.textContent !== 'Trash') return;
      observer.disconnect();
      if (link instanceof HTMLAnchorElement) link.click();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  await views.getByRole('link', { name: 'Trash', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Trash', exact: true })).toBeVisible();
  await afterPaint(page);
  await expect(page.locator('#universe-content')).toBeFocused();
  await expect(page).toHaveURL(/#trash$/);

  // The keyboard may also reach a control in the new view before that frame.
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      const link = document.querySelector<HTMLAnchorElement>('#lore-page a[href="#new-type"]');
      if (!link) return;
      observer.disconnect();
      link.focus();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  await views.getByRole('link', { name: 'Types', exact: true }).click();
  await expect(page.getByRole('link', { name: 'New type', exact: true })).toBeVisible();
  await afterPaint(page);
  await expect(page.getByRole('link', { name: 'New type', exact: true })).toBeFocused();
});

async function afterPaint(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            resolve();
          }),
        );
      }),
  );
}
