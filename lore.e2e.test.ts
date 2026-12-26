import { rune, crossPage, insertMentionAndMoveFocus } from './lore.helpers';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { register } from './e2e.helpers';

const path = process.env.LORE_EVIDENCE;
test.use({
  viewport: { width: 1440, height: 940 },
  hasTouch: true,
  colorScheme: 'dark',
  video: path ? { mode: 'on', size: { width: 1280, height: 840 } } : 'off',
});
async function shot(page: Page, name: string) {
  if (!path) return;
  await page.locator('main img').evaluateAll(async (images) => {
    for (const element of images) {
      if (element instanceof HTMLImageElement) {
        element.loading = 'eager';
        await element.decode();
      }
    }
  });
  await page.screenshot({
    path: path + '/' + name + '.png',
    fullPage: !name.startsWith('preview'),
  });
}
const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: !name.startsWith('Preview ') });
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
async function field(page: Page, label: string, kind: string) {
  await button(page, 'Add field').click();
  await page.getByLabel('Field name').last().fill(label);
  await page.getByLabel('Field kind').last().selectOption(kind);
}

async function setup(page: Page) {
  await register(page, 'Mira');
  await page.goto('/workspace');
  await page.getByLabel('Universe name').fill('Weapons of Order');
  await button(page, 'Create universe').click();
  await link(page, 'Lore').click();
  await expect(link(page, 'New type')).toBeVisible();
  await shot(page, 'empty');
  await link(page, 'Types').click();
}

async function types(page: Page) {
  for (const [name, parent, label, kind] of [
    ['Weapon', '', 'Origin', 'text'],
    ['Sword', 'Weapon', 'Bound', 'boolean'],
    ['Greatsword', 'Sword', 'Runes', 'number'],
    ['Profession', '', 'Guild', 'text'],
    ['Rune', '', 'Script', 'text'],
  ] as const) {
    await link(page, parent ? 'Add subtype to ' + parent : 'New type').click();
    await page.getByLabel('Type name').fill(name);
    await field(page, label, kind);
    if (name === 'Greatsword') await shot(page, 'inheritance');
    await button(page, 'Save type').click();
    await expect(link(page, 'New type')).toBeVisible();
  }
  await button(page, 'Collapse Weapon').click();
  await page.reload();
  const findType = page.getByRole('searchbox', { name: 'Search types' });
  await findType.fill('great');
  await expect(page.getByRole('link', { name: /^Greatsword.*1 field.*2 inherited/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Weapon.*1 field/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Rune.*1 field/ })).toHaveCount(0);
  await button(page, 'Grid').click();
  await expect(findType).toHaveValue('great');
  await button(page, 'List').click();
  await findType.clear();
  await button(page, 'Expand Weapon').click();
  const edges = await page
    .getByText('1 field', { exact: true })
    .evaluateAll((counts) => counts.map((count) => count.getBoundingClientRect().right));
  expect(edges).toHaveLength(5);
  expect(new Set(edges).size).toBe(1);
  await shot(page, 'types');
  await link(page, 'Back to lore').click();
  await expect(page.getByText('No entries yet.', { exact: false })).toBeVisible();
}

async function start(page: Page, name: string, type: string, text: string) {
  await link(page, 'New entry').click();
  await page.getByLabel('Entry name').fill(name);
  await page.getByLabel('Type', { exact: true }).selectOption({ label: type });
  await page.getByLabel('Description').fill(text);
}

async function finish(page: Page, name: string) {
  await button(page, 'Save entry').click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
}

async function illustrate(page: Page, index: number) {
  if (!path) return;
  await link(page, 'Edit entry').click();
  await page.getByLabel('Add picture').setInputFiles(await rune(page, index));
  await button(page, 'Save picture').click();
  await expect(button(page, 'Re-crop picture')).toBeVisible();
  await link(page, 'Cancel').click();
  await expect(link(page, 'Edit entry')).toBeVisible();
}
async function populate(page: Page) {
  const examples = [
    [
      'Rune of Returning',
      'Rune',
      'A mark made on the eve of departure. One stroke for the traveller, one for the road, and one for the home they have promised to return to.',
    ],
    [
      'Order Archivist',
      'Profession',
      'Custodian of the oldest contracts in the library at Arkazia.',
    ],
    ['Ashen Seal', 'Rune', 'Seen above the floodline at the western gates.'],
    ['Court Engraver', 'Profession', 'Keeps the heraldic rolls of the Northern March.'],
    ['Silent Bell', 'Rune', 'The cloister sign for a vow kept.'],
    ['Glass Scribe', 'Profession', 'Inscribes the names of the lost on panes of amber glass.'],
    ['Luminous Thread', 'Rune', 'A line of light between the oldest stones of the citadel.'],
    ['Crown of Frost', 'Rune', 'A blue mark found on the winter contracts.'],
  ] as const;
  let index = 0;
  for (const [name, type, text] of examples) {
    await start(page, name, type, text);
    await finish(page, name);
    await illustrate(page, index++);
    await link(page, 'Back to lore').click();
  }
}

const blade = 'Oath of the Dawn';
async function create(page: Page) {
  await start(
    page,
    blade,
    'Weapon / Sword / Greatsword',
    'The last heirloom of the first Order. It appears in the inventory of the citadel twice, once in gold ink and once in ash.\n\nThe archivists say that the name is older than the Order itself. Its earliest appearance is beside the @Ru',
  );
  await shot(page, 'mentions');
  await insertMentionAndMoveFocus(page);
  await page.getByLabel('Bound').selectOption('false');
  await page.getByLabel('Runes', { exact: true }).fill('0');
  await field(page, 'Keeper', 'text');
  await page.getByLabel('Keeper', { exact: true }).fill('House Vermillion');
  await shot(page, 'edit');
  await finish(page, blade);
  await illustrate(page, 8);
  await expect(page.getByText('From Weapon', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Entry-only fields' })).toBeVisible();
  await expect(page.getByText('House Vermillion', { exact: true })).toBeVisible();
  await shot(page, 'entry');
  await page.setViewportSize({ width: 320, height: 800 });
  await shot(page, 'entry-mobile');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.setViewportSize({ width: 1440, height: 940 });
  await link(page, 'Rune of Returning').click();
  await expect(page.getByRole('heading', { name: 'Mentioned in' })).toBeVisible();
  await shot(page, 'backlinks');
  await link(page, 'Back to lore').click();
}

async function sizes(page: Page) {
  // The hash change replaces the article with the catalogue after the link click.
  await expect(button(page, 'Preview ' + blade)).toBeVisible();
  await crossPage(page);
  const grid = page.locator('#lore-page ul');
  for (const colorScheme of ['dark', 'light'] as const) {
    await page.emulateMedia({ colorScheme });
    for (const width of [1920, 1440, 1024, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 940 });
      await shot(page, 'catalogue-' + colorScheme + '-' + String(width));
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      const { available, columns } = await grid.evaluate((element) => ({
        available: element.clientWidth,
        columns: getComputedStyle(element).gridTemplateColumns.split(' ').length,
      }));
      expect(available).toBeGreaterThanOrEqual(width - (width >= 1024 ? 320 : 64));
      const minimum = width >= 1920 ? 6 : width >= 1440 ? 4 : width >= 768 ? 2 : 1;
      expect(columns).toBeGreaterThanOrEqual(minimum);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations).toEqual([]);
    }
  }
  await page.setViewportSize({ width: 1440, height: 940 });
  await button(page, 'List').click();
  await page.reload();
  await expect(button(page, 'List')).toHaveAttribute('aria-pressed', 'true');
  await shot(page, 'compact');
  const preview = button(page, 'Preview ' + blade);
  await preview.focus();
  await page.keyboard.press('Enter');
  await expect(button(page, 'Close preview')).toBeFocused();
  await shot(page, 'preview');
  const dialog = page.getByRole('dialog', { name: 'Quick preview' });
  await expect(dialog).toContainText(blade);
  expect(await dialog.evaluate((node) => node.matches(':modal'))).toBe(true);
  await expect(page.locator('button[aria-pressed=true][aria-haspopup=dialog]')).toHaveCount(1);
  await button(page, 'Next entry').click();
  await expect(dialog.getByRole('heading', { name: blade })).toHaveCount(0);
  await button(page, 'Previous entry').click();
  await expect(dialog.getByRole('heading', { name: blade })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(preview).toBeFocused();
  await button(page, 'Grid').click();
  await preview.click();
  await expect(dialog).toContainText(blade);
  await button(page, 'Close preview').click();
  await expect(preview).toBeFocused();
  await button(page, 'List').click();
  await button(page, 'Select entries').click();
  const selected = page.getByRole('checkbox', { name: 'Select ' + blade });
  await selected.check();
  await button(page, 'Grid').click();
  await expect(selected).toBeChecked();
  await button(page, 'List').click();
  await expect(selected).toBeChecked();
  await button(page, 'Cancel selection').click();
}

async function filters(page: Page) {
  await page.getByLabel('Search lore').fill('Missing entry');
  await expect(page.getByText('No matching entries.', { exact: false })).toBeVisible();
  await button(page, 'Reset filters').click();
  await button(page, 'Filters').click();
  await page.getByLabel('Search lore').fill('Dawn');
  await page.getByLabel('Filter by type').selectOption({ label: 'Weapon' });
  const picker = page.getByLabel('Add field filter');
  await picker.selectOption({ label: 'Weapon / Sword / Bound' });
  await page.getByLabel('Weapon / Sword / Bound').selectOption('false');
  await picker.selectOption({ label: 'Weapon / Sword / Greatsword / Runes' });
  await page.getByLabel('Weapon / Sword / Greatsword / Runes').fill('0');
  await shot(page, 'filters');
  await button(page, 'Preview ' + blade).click();
  await link(page, 'Edit entry').click();
  await finish(page, blade);
  await link(page, 'Back to lore').click();
  await expect(page.getByLabel('Search lore')).toHaveValue('Dawn');
  await button(page, 'Reset filters').click();
}

async function recover(page: Page) {
  await button(page, 'Preview ' + blade).click();
  await link(page, 'Open entry').click();
  const actions = button(page, 'Entry actions');
  await actions.press('Enter');
  const erase = button(page, 'Delete permanently');
  await expect(erase.locator('svg[aria-hidden="true"]')).toBeVisible();
  await expect(button(page, 'Move to Trash').locator('svg')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(actions).toBeFocused();
  await expect(button(page, 'Delete permanently')).toBeHidden();
  await actions.click();
  await button(page, 'Move to Trash').click();
  await button(page, 'Confirm move').click();
  await expect(link(page, 'New entry')).toBeVisible();
  await link(page, 'Types').click();
  await page
    .getByRole('link', { name: /Greatsword/ })
    .first()
    .click();
  await button(page, 'Move to Trash').click();
  await button(page, 'Confirm move').click();
  await expect(link(page, 'New type')).toBeVisible();
  await link(page, 'Trash').click();
  await shot(page, 'trash');
  await page
    .getByRole('listitem')
    .filter({ hasText: blade })
    .getByRole('link', { name: 'Restore' })
    .click();
  await button(page, 'Create a type from saved fields').click();
  await shot(page, 'restore');
  await button(page, 'Confirm restore').click();
  await expect(page.getByRole('heading', { name: 'Trash' })).toBeVisible();
  await button(page, 'Delete permanently').click();
  await expect(
    button(page, 'Confirm permanent deletion').locator('svg[aria-hidden="true"]'),
  ).toBeVisible();
  await shot(page, 'erase');
  await button(page, 'Cancel').click();
  await expect(erase).toBeFocused();
  await erase.click();
  await button(page, 'Confirm permanent deletion').click();
  await expect(page.getByText('Trash is empty.', { exact: false })).toBeVisible();
  await link(page, 'Back to lore').click();
  await button(page, 'Preview ' + blade).click();
  await expect(page.getByText('House Vermillion')).toBeVisible();
}

test('Lore catalogue, inherited fields, linked entries, filtering, preview and recovery', async ({
  page,
}) => {
  test.setTimeout(150000);
  await setup(page);
  await types(page);
  await populate(page);
  await create(page);
  await sizes(page);
  await filters(page);
  await recover(page);
  await conflict(page);
  await touch(page);
  await accent(page);
});

async function conflict(page: Page) {
  await link(page, 'Edit entry').click();
  const other = await page.context().newPage();
  await other.goto(page.url());
  await other.getByLabel('Origin').fill('Winter court');
  await finish(other, blade);
  await other.close();
  await page.getByLabel('Origin').fill('Glass court');
  await button(page, 'Save entry').click();
  await expect(button(page, 'Save entry')).toBeDisabled();
  await expect(page.getByLabel('Origin')).toHaveValue('Glass court');
  await shot(page, 'conflict');
  page.once('dialog', async (dialog) => dialog.accept());
  await button(page, 'Reload latest version').click();
  await expect(page.getByLabel('Origin')).toHaveValue('Winter court');
  await link(page, 'Back to lore').click();
}

async function touch(page: Page) {
  await page.setViewportSize({ width: 390, height: 820 });
  await button(page, 'Grid').tap();
  await button(page, 'Preview ' + blade).tap();
  await shot(page, 'preview-mobile');
  await link(page, 'Open entry').tap();
  await expect(link(page, 'Edit entry')).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Quick preview' })).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: blade })).toBeVisible();
  await page.goBack();
  await expect(button(page, 'Preview ' + blade)).toBeFocused();
  await page.setViewportSize({ width: 1440, height: 940 });
}

async function accent(page: Page) {
  await link(page, 'Universe settings').click();
  await button(page, 'Teal').click();
  await button(page, 'Save changes').click();
  await expect(button(page, 'Save changes')).toBeDisabled();
  await expect(button(page, 'Teal')).toHaveAttribute('aria-pressed', 'true');
  await link(page, 'Lore').click();
  await expect(button(page, 'Preview ' + blade)).toBeVisible();
  await shot(page, 'accent');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
}

test('keyboard drafting, cancelled navigation and inherited changes keep the saved record intact', async ({
  page,
}) => {
  test.setTimeout(90000);
  await setup(page);
  await types(page);
  await start(page, 'Crescent', 'Weapon / Sword / Greatsword', 'By moonlight');
  const description = page.getByLabel('Description', { exact: true });
  await description.press('Control+a');
  await button(page, 'Bold').click();
  await button(page, 'Preview').click();
  await expect(page.locator('strong').filter({ hasText: 'By moonlight' })).toBeVisible();
  await button(page, 'Write').click();
  page.once('dialog', async (dialog) => {
    await dialog.dismiss();
  });
  await link(page, 'Cancel').click();
  await expect(description).toHaveValue('By moonlight');
  page.once('dialog', async (dialog) => {
    await dialog.dismiss();
  });
  await page.goBack();
  await expect(page).toHaveURL(/#new-entry$/);
  await expect(description).toHaveValue('By moonlight');
  await page.getByLabel('Origin').fill('Northern sea');
  await page.getByLabel('Type', { exact: true }).selectOption({ label: 'Rune' });
  await expect(button(page, 'Save entry')).toBeDisabled();
  await page
    .getByLabel('Type', { exact: true })
    .selectOption({ label: 'Weapon / Sword / Greatsword' });
  await expect(page.getByLabel('Origin')).toHaveValue('Northern sea');
  await finish(page, 'Crescent');
  await link(page, 'Types').click();
  await page.setViewportSize({ width: 320, height: 820 });
  await page.getByRole('link', { name: /^Weapon.*1 field/ }).press('Enter');
  await expect(page.getByText('Changes apply to 2 subtypes and 1 active entry.')).toBeVisible();
  await page.getByLabel('Field kind').selectOption('number');
  await expect(page.getByText(/Crescent.*would be affected/)).toBeVisible();
  await expect(button(page, 'Save type')).toBeDisabled();
  await page.getByLabel('Field kind').selectOption('text');
  await page.getByLabel('Field name').fill('Bound');
  await expect(page.getByText(/Duplicate field/)).toBeVisible();
  await button(page, 'Review errors').press('Enter');
  await expect(page.getByText(/Duplicate field/)).toBeFocused();
  await page.getByLabel('Field name').fill('Place of origin');
  await button(page, 'Save type').click();
  await page.getByRole('link', { name: /^Greatsword.*1 field.*2 inherited/ }).click();
  await expect(page.getByText('From Weapon')).toBeVisible();
  await expect(page.getByText('From Sword')).toBeVisible();
  const actions = page.locator('.entry-page .entry-editor .entry-actions');
  await expect(actions).toHaveCSS('position', 'sticky');
  await shot(page, 'type-inherited-320');
  await page.getByLabel('Parent type').selectOption({ label: 'Profession' });
  await expect(button(page, 'Save type')).toBeDisabled();
  page.once('dialog', async (dialog) => dialog.accept());
  await link(page, 'Back to lore').click();
  await button(page, 'Preview Crescent').click();
  await expect(page.getByText('Northern sea')).toBeVisible();
});
