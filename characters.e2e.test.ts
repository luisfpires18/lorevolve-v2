import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { register } from './e2e.helpers';
import { rune } from './lore.helpers';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
async function check(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name).toBe(
    true,
  );
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations, name).toEqual([]);
  const folder = process.env.CHARACTER_EVIDENCE;
  if (folder)
    await page.screenshot({
      path: folder + '/' + name + '.png',
      fullPage: !name.includes('preview'),
    });
}
async function startType(page: Page) {
  await register(page, 'Mira');
  await page.goto('/workspace');
  await page.getByLabel('Universe name').fill('The Estuary');
  await button(page, 'Create universe').click();
  await link(page, 'Characters').click();
  await link(page, 'New type').click();
  await page.getByLabel('Type name').fill('Archivist');
}
async function create(page: Page) {
  await startType(page);
  await button(page, 'Save type').click();
  await expect(link(page, 'New type')).toBeVisible();
  await link(page, 'Back to characters').click();
  await link(page, 'New character').click();
  await page.getByLabel('Character name').fill('Aster Reed');
  await page.getByLabel('Type', { exact: true }).selectOption({ label: 'Archivist' });
  await page.getByLabel('Aliases (one per line)').fill('Starling');
  await page.getByLabel('Status', { exact: true }).selectOption('Canon');
  await page.getByLabel('Description').fill('Aster keeps the tidal charts at the ferry house.');
  await page.getByLabel('Birth', { exact: true }).fill('-14');
  await page.getByLabel('Death', { exact: true }).fill('-15');
  await expect(page.getByText('Death cannot precede birth.')).toBeVisible();
  await button(page, 'Review errors').click();
  await expect(page.getByLabel('Death', { exact: true })).toBeFocused();
  await page.getByLabel('Death', { exact: true }).clear();
  await page.getByLabel('Manual age').fill('0');
  await button(page, 'Save character').click();
  await expect(page.getByRole('article')).toContainText('Starling');
}
async function portraits(page: Page) {
  await link(page, 'Edit character').click();
  await page.getByLabel('Manual age').fill('28');
  await page.getByLabel('Add portrait').setInputFiles(await rune(page));
  await check(page, 'crop-1440-dark');
  await button(page, 'Save picture').click();
  await button(page, 'Re-crop portrait').click();
  await button(page, 'Reset').click();
  await button(page, 'Save picture').click();
  await button(page, 'Remove portrait').click();
  await page.getByLabel('Add portrait').setInputFiles(await rune(page, 2));
  await button(page, 'Save picture').click();
  await page.getByLabel('Replace portrait').setInputFiles(await rune(page, 1));
  await button(page, 'Save picture').click();
  await expect(button(page, 'Re-crop portrait')).toBeEnabled();
  await expect(page.getByLabel('Manual age')).toHaveValue('28');
  await page.evaluate(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  await check(page, 'edit-1440-dark');
  await button(page, 'Save character').click();
  await expect(page.getByRole('article')).toContainText('28');
}
test('author, frame and find a character by alias and status', async ({ page }) => {
  test.setTimeout(150000);

  await page.setViewportSize({ width: 1440, height: 950 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await create(page);
  await portraits(page);
  await check(page, 'profile-1440-dark');
  await expectAgePair(page);
  const enlarge = button(page, 'Enlarge portrait');
  await enlarge.click();
  await expect(page.getByRole('dialog', { name: 'Aster Reed' }).locator('img')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(enlarge).toBeFocused();
  await page.setViewportSize({ width: 2560, height: 1240 });
  await expectWideLayout(page);
  await link(page, 'Edit character').click();
  await expect(link(page, 'Cancel')).toBeVisible();
  await expectWideLayout(page);
  await link(page, 'Cancel').click();
  await page.setViewportSize({ width: 1440, height: 950 });
  await link(page, 'Back to characters').click();
  const size = page.getByLabel('Items per page');
  await expect(size).toHaveValue('auto');
  await size.selectOption('48');
  await expect(page.getByLabel('Sort by name')).toHaveCount(0);
  const search = page.getByRole('searchbox', { name: 'Search characters' });
  await search.fill('starling');
  await button(page, 'Filters').click();
  await page.getByLabel('Sort by name').selectOption('desc');
  const status = page.getByLabel('Filter by status');
  await status.selectOption('Idea');
  const open = page.getByRole('button', { name: /Preview Aster Reed/ });
  await expect(open).toHaveCount(0);
  await status.selectOption('Canon');
  await expect(open).toBeVisible();
  await check(page, 'filters-1440-dark');
  await button(page, 'Reset filters').click();
  await expect(size).toHaveValue('48');
  await button(page, 'List').click();
  await open.press('Enter');
  await check(page, 'preview-1440-dark');
  await expectCenteredPreview(page);
  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();
  await button(page, 'Grid').click();
  for (const width of [1440, 768, 390, 320]) {
    const theme = width === 1440 ? 'dark' : 'light';
    await page.emulateMedia({ colorScheme: theme });
    await page.setViewportSize({ width, height: 860 });
    await check(page, 'characters-' + String(width) + '-' + theme);
  }
  await open.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expectCenteredPreview(page);
  await check(page, 'preview-320-light');
  await expectAgePair(page);
  await link(page, 'Open character').click();
  await link(page, 'Edit character').click();
  await expect(page.getByLabel('Manual age')).toHaveValue('28');
  await check(page, 'edit-320-light');
});

async function expectAgePair(page: Page) {
  const age = page.getByRole('article').locator('dl > div').filter({ hasText: 'Age' });
  await expect(age.locator('dd')).toHaveText('28');
  expect(
    await age.evaluate((el) => {
      const [label, value] = Array.from(el.children, (node) => node.getBoundingClientRect());
      return (
        !!label && !!value && label.bottom <= value.top && Math.abs(label.left - value.left) < 1
      );
    }),
  ).toBe(true);
}

async function expectWideLayout(page: Page) {
  const layout = page.locator('.entry-layout');
  await expect(layout).toBeVisible();
  const dimensions = await layout.evaluate((el) => ({
    width: el.clientWidth,
    columns: getComputedStyle(el).gridTemplateColumns.split(' ').length,
    overflow: document.documentElement.scrollWidth > innerWidth,
  }));
  expect(dimensions.width).toBeGreaterThan(960);
  expect(dimensions.width).toBeLessThanOrEqual(1100);
  expect(dimensions.columns).toBe(2);
  expect(dimensions.overflow).toBe(false);
}

async function expectCenteredPreview(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Quick preview' });
  await expect(dialog).toBeVisible();
  expect(
    await dialog.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return (
        el.matches(':modal') &&
        Math.abs(rect.left + rect.right - document.documentElement.clientWidth) <= 2 &&
        Math.abs(rect.top + rect.bottom - innerHeight) <= 2
      );
    }),
  ).toBe(true);
}

async function expectAlignedTypeRow(page: Page) {
  const row = await page
    .getByLabel('Field name')
    .first()
    .evaluate((el) => {
      const { top, bottom } = el.getBoundingClientRect();
      return { top, bottom };
    });
  expect((await page.getByLabel('Type name').boundingBox())?.y).toBe(row.top);
  expect((await page.getByLabel('Field kind').first().boundingBox())?.y).toBe(row.top);
  expect((await button(page, 'Remove field Guild').boundingBox())?.y).toBeLessThan(row.bottom);
}

test('type fields stay aligned across kinds and stack on phones', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1240 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await startType(page);
  const names = page.getByLabel('Field name');
  const kinds = page.getByLabel('Field kind');
  for (const name of ['Guild', 'Rank', 'District']) {
    await button(page, 'Add field').click();
    await expect(names.last()).toBeFocused();
    await names.last().fill(name);
  }
  await kinds.nth(1).selectOption('choice');
  await page.getByLabel('Choices, one per line').fill('Junior\nSenior');
  await button(page, 'Save type').click();
  await link(page, 'Archivist 3 fields').click();
  await expect(names).toHaveCount(3);
  await check(page, 'type-2560');
  const frame = page.locator('.entry-page');
  const content = await page.locator('#universe-content').evaluate((el) => {
    const { left, right } = el.getBoundingClientRect();
    return (left + right) / 2;
  });
  const dimensions = await frame.evaluate((el) => {
    const { left, right, width } = el.getBoundingClientRect();
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    return { center: (left + right) / 2, width: width / rem };
  });
  expect(dimensions.width).toBe(68);
  expect(Math.abs(dimensions.center - content)).toBeLessThan(1);
  await expect(frame.locator('.entry-editor .detail-section h2')).toHaveText([
    'Type details',
    'Fields',
  ]);
  await expectAlignedTypeRow(page);
  for (const controls of [
    names,
    kinds,
    page.getByRole('checkbox', { name: 'Required' }),
    page.getByRole('button', { name: /^Remove field / }),
  ]) {
    const positions = await controls.evaluateAll((items) =>
      items.map((item) => item.getBoundingClientRect().x),
    );
    expect(positions).toHaveLength(3);
    expect(new Set(positions).size).toBe(1);
  }
  for (const width of [1440, 1280, 768, 390, 320]) {
    await page.emulateMedia({ colorScheme: width === 1440 ? 'dark' : 'light' });
    await page.setViewportSize({ width, height: 820 });
    await check(page, 'type-' + String(width));
    if (width >= 1280) await expectAlignedTypeRow(page);
  }
  const nameBottom = await names.first().evaluate((el) => el.getBoundingClientRect().bottom);
  const kindTop = await kinds.first().evaluate((el) => el.getBoundingClientRect().top);
  expect(kindTop).toBeGreaterThan(nameBottom);
  await expect(page.getByLabel('Choices, one per line')).toHaveValue('Junior\nSenior');
  await names.last().scrollIntoViewIfNeeded();
  await expect(button(page, 'Save type')).toBeInViewport();
  await expect(link(page, 'Cancel')).toBeInViewport();
  await link(page, 'Cancel').click();
  await expect(link(page, 'Archivist 3 fields')).toBeVisible();
});

test('removing a saved character-only field keeps the rest of the draft', async ({ page }) => {
  await create(page);
  await link(page, 'Edit character').click();
  await button(page, 'Add field').click();
  await page.getByLabel('Field name').fill('test');
  await page.getByLabel('test', { exact: true }).fill('old value');
  await button(page, 'Save character').click();
  await expect(page.getByRole('article')).toContainText('old value');
  await link(page, 'Edit character').click();
  await page.getByText('Edit test field', { exact: true }).click();
  await button(page, 'Remove field test').click();
  page.once('dialog', (dialog) => dialog.accept());
  await link(page, 'Cancel').click();
  await expect(page.getByRole('article')).toContainText('old value');
  await link(page, 'Edit character').click();
  await page.getByLabel('Manual age').fill('17');
  await page.getByText('Edit test field', { exact: true }).click();
  await button(page, 'Remove field test').click();
  const save = button(page, 'Save character');
  await expect(save).toBeEnabled();
  await expect(page.locator('form').getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: '“test”' })).toBeVisible();
  await check(page, 'pending-field-removal');
  await save.click();
  await expect(link(page, 'Edit character')).toBeVisible();
  await page.reload();
  await link(page, 'Edit character').click();
  await expect(page.getByLabel('Manual age')).toHaveValue('17');
  await expect(page.getByLabel('test', { exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Field name')).toHaveCount(0);
});

for (const theme of ['light', 'dark'] as const) {
  test(`shared entry editor matches its desktop baseline (${theme})`, async ({ page }) => {
    test.skip(process.platform !== 'linux', 'visual baselines are Linux only');
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await create(page);
    await link(page, 'Edit character').click();
    await expect(page.getByLabel('Character name')).toHaveValue('Aster Reed');
    await editorSnapshot(page, `entry-${theme}-1440`);
  });

  test(`shared type editor matches its mobile baseline (${theme})`, async ({ page }) => {
    test.skip(process.platform !== 'linux', 'visual baselines are Linux only');
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await startType(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await button(page, 'Add field').click();
    await page.getByLabel('Field name').fill('Guild');
    await button(page, 'Save type').click();
    await page.getByRole('link', { name: /^Archivist 1 field/ }).click();
    await expect(page.getByLabel('Field name')).toHaveValue('Guild');
    await editorSnapshot(page, `type-${theme}-390`);
  });
}

async function editorSnapshot(page: Page, name: string) {
  const editor = page.locator('.entry-page');
  await page.evaluate(() => document.fonts.ready);
  await page.mouse.move(0, 0);
  await expect(editor).toHaveScreenshot(name + '.png', { animations: 'disabled' });
}
