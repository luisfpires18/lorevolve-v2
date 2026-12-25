import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { register } from './e2e.helpers';
import { crossPage, rune } from './lore.helpers';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
const parent = (page: Page) => page.getByLabel('Parent location', { exact: true });
const preview = (page: Page, name: string) =>
  page.getByRole('button', { name: new RegExp('^Preview ' + name) });

async function check(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name).toBe(
    true,
  );
  expect((await new AxeBuilder({ page }).analyze()).violations, name).toEqual([]);
  const folder = process.env.LOCATION_EVIDENCE;
  if (folder)
    await page.screenshot({
      path: folder + '/' + name + '.png',
      fullPage: !name.includes('preview'),
    });
}

async function setup(page: Page) {
  await register(page, 'Mira');
  await page.goto('/workspace');
  await page.getByLabel('Universe name').fill('Windward');
  await button(page, 'Create universe').click();
  await link(page, 'Locations').click();
  await link(page, 'New type').click();
  await page.getByLabel('Type name').fill('Landmark');
  await button(page, 'Add field').click();
  await page.getByLabel('Field name').fill('Terrain');
  await button(page, 'Save type').click();
  await expect(link(page, 'New type')).toBeVisible();
  await link(page, 'Landmark 1 field').click();
  const actions = page.locator('.entry-page .entry-editor .entry-actions');
  await expect(actions).toHaveCSS('position', 'sticky');
  await check(page, 'type-1440-dark');
  await link(page, 'Cancel').click();
  await link(page, 'Back to locations').click();
}

async function add(page: Page, name: string, inside?: string) {
  await link(page, 'New location').click();
  await page.getByLabel('Location name').fill(name);
  await page.getByLabel('Type', { exact: true }).selectOption({ label: 'Landmark' });
  await expect(page.getByLabel('Birth', { exact: true })).toHaveCount(0);
  if (inside) {
    await page.getByLabel('Find a parent').fill(inside);
    await parent(page).selectOption({ index: 1 });
  }
  if (name === 'Beacon') {
    await page.getByLabel('Aliases (one per line)').fill('North Light');
    await page.getByLabel('Status', { exact: true }).selectOption('Canon');
    await page.getByLabel('Terrain').fill('Basalt');
    await page
      .getByLabel('Description')
      .fill('A narrow stone stair rises from the shore to the lamp room. '.repeat(12));
    await check(page, 'create-1440-dark');
  }
  await button(page, 'Save location').click();
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
}

async function geography(page: Page) {
  await add(page, 'Island');
  await link(page, 'Back to locations').click();
  await add(page, 'Cliff', 'Island');
  await link(page, 'Back to locations').click();
  await add(page, 'Beacon', 'Cliff');
  const path = page.getByRole('navigation', { name: 'Parent locations' });
  await expect(path.getByRole('link')).toHaveText(['Island', 'Cliff']);
  await link(page, 'Island').click();
  await page.getByRole('link', { name: /^Cliff Landmark/ }).click();
  await link(page, 'Edit location').click();
  await expect(parent(page).locator('option')).toHaveText(['No parent', 'Island']);
  await link(page, 'Cancel').click();
  await page.getByRole('link', { name: /^Beacon Landmark/ }).click();
  await link(page, 'Edit location').click();
  await parent(page).selectOption({ label: 'Island' });
  await button(page, 'Save location').click();
  await expect(path.getByRole('link')).toHaveText(['Island']);
  await link(page, 'Edit location').click();
  await parent(page).selectOption({ label: 'Cliff · Island' });
  await page.getByLabel('Add picture').setInputFiles(await rune(page));
  await button(page, 'Save picture').click();
  await expect(button(page, 'Re-crop picture')).toBeEnabled();
  await check(page, 'edit-1440-dark');
  await button(page, 'Save location').click();
  await expect(path.getByRole('link')).toHaveText(['Island', 'Cliff']);
  await page.reload();
  await expect(path.getByRole('link')).toHaveText(['Island', 'Cliff']);
  await check(page, 'profile-1440-dark');
}

async function filter(page: Page) {
  await link(page, 'Back to locations').click();
  const image = preview(page, 'Beacon').locator('img');
  await expect
    .poll(() =>
      image.evaluate((el) => el instanceof HTMLImageElement && el.naturalWidth > el.naturalHeight),
    )
    .toBe(true);
  await button(page, 'Filters').click();
  const area = page.getByLabel('Location and descendants');
  const results = page.locator('button[id^="preview-"]');
  await area.selectOption('root');
  await expect(results).toHaveCount(1);
  await area.selectOption({ label: 'Cliff · Island' });
  await expect(results).toHaveCount(2);
  await page.getByLabel('Search locations').fill('north light');
  await page.getByLabel('Filter by status').selectOption('Canon');
  await expect(results).toHaveCount(1);
  await preview(page, 'Beacon').press('Enter');
  await expect(page.getByRole('dialog')).toContainText('Basalt');
  await check(page, 'preview-1440-dark');
  await page.keyboard.press('Escape');
  await expect(preview(page, 'Beacon')).toBeFocused();
  await button(page, 'Reset filters').click();
  await button(page, 'Filters').click();
  await expect(results).toHaveCount(3);
  await button(page, 'List').click();
  await check(page, 'list-1440-dark');
  await button(page, 'Grid').click();
}

async function recover(page: Page) {
  await preview(page, 'Cliff').click();
  await link(page, 'Open location').click();
  await button(page, 'Location actions').click();
  await button(page, 'Move to Trash').click();
  await expect(page.getByText('The parent will be unavailable for Beacon.')).toBeVisible();
  await button(page, 'Confirm move').click();
  await preview(page, 'Beacon').click();
  await expect(page.getByText('Parent location unavailable')).toBeVisible();
  await page.keyboard.press('Escape');
  await link(page, 'Trash').click();
  await link(page, 'Restore').click();
  await button(page, 'Confirm restore').click();
  await expect(page.getByText(/Trash is empty/)).toBeVisible();
  await link(page, 'Back to locations').click();
  await preview(page, 'Beacon').click();
  await expect(
    page.getByRole('navigation', { name: 'Parent locations' }).getByRole('link'),
  ).toHaveText(['Island', 'Cliff']);
  await page.keyboard.press('Escape');
}

async function browseTree(page: Page) {
  const chain = ['Beacon', 'Tower', 'Staircase', 'Landing', 'Study', 'Cabinet', 'Drawer'];
  let previous = 'Beacon';
  for (const name of chain.slice(1)) {
    await add(page, name, previous);
    previous = name;
    if (name !== 'Drawer') await link(page, 'Back to locations').click();
  }
  await expect(
    page.getByRole('navigation', { name: 'Parent locations' }).getByRole('link'),
  ).toHaveCount(8);
  await page.setViewportSize({ width: 320, height: 820 });
  await check(page, 'hierarchy-320-dark');
  await link(page, 'Back to locations').click();
  await crossPage(page);
  await page.getByLabel('Items per page').selectOption('48');
  await expect(page.getByLabel('Items per page')).toHaveValue('48');
}

test('locations share the collection journey and preserve containment across edits and recovery', async ({
  page,
}) => {
  test.setTimeout(150000);
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 950 });
  await setup(page);
  await geography(page);
  await filter(page);
  await recover(page);
  await browseTree(page);
  for (const width of [2560, 1440, 1280, 768, 390, 320]) {
    const theme = width >= 1440 ? 'dark' : 'light';
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    await check(page, 'grid-' + String(width) + '-' + theme);
  }
  await preview(page, 'Beacon').click();
  await check(page, 'preview-320-light');
  await link(page, 'Open location').click();
  await check(page, 'profile-320-light');
  await link(page, 'Edit location').click();
  const thumbnail = page.locator('form img');
  await thumbnail.scrollIntoViewIfNeeded();
  await thumbnail.evaluate(async (el) => {
    if (el instanceof HTMLImageElement) await el.decode();
  });
  await page.evaluate(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  await check(page, 'edit-320-light');
});
