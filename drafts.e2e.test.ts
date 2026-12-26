import { randomUUID } from 'node:crypto';
import { test, expect, type Page } from '@playwright/test';
import { register } from './e2e.helpers';
import { connectMcp } from './mcp.helpers';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });

async function setup(page: Page) {
  await register(page, 'River');
  await page.goto('/workspace');
  await page.getByLabel('Universe name').fill('Reeds');
  await button(page, 'Create universe').click();
  await page.waitForURL(/\/workspace\/[^/]+$/);
  return new URL(page.url()).pathname;
}

async function promptFor(page: Page, navigate: () => Promise<unknown>, discard = false) {
  const [type] = await Promise.all([
    page.waitForEvent('dialog', { timeout: 5000 }).then(async (dialog) => {
      if (discard) await dialog.accept();
      else await dialog.dismiss();
      return dialog.type();
    }),
    navigate(),
  ]);
  return type;
}

for (const [section, subject] of [
  ['Characters', 'character'],
  ['Locations', 'location'],
  ['Lore', 'entry'],
] as const) {
  test(
    section + ' protects unsaved type and entry edits across history and conflicts',
    async ({ page }) => {
      test.setTimeout(90000);
      await setup(page);
      await link(page, section).click();
      await link(page, 'New type').click();
      const type = page.getByLabel('Type name');
      await type.fill('Original');
      await button(page, 'Save type').press('Enter');
      await link(page, 'Original 0 fields').click();
      await type.fill('Draft');
      const cancel = () => link(page, 'Cancel').press('Enter');
      expect(await promptFor(page, cancel)).toBe('confirm');
      await expect(type).toHaveValue('Draft');
      expect(await promptFor(page, () => page.goBack())).toBe('confirm');
      await expect(type).toHaveValue('Draft');
      expect(
        await promptFor(page, () =>
          page.evaluate(() => {
            location.reload();
          }),
        ),
      ).toBe('beforeunload');
      await expect(type).toHaveValue('Draft');
      expect(await promptFor(page, cancel, true)).toBe('confirm');
      await expect(link(page, 'Original 0 fields')).toBeVisible();
      await link(page, 'Back to ' + section.toLowerCase()).click();
      await link(page, 'New ' + subject).click();
      const name = page.getByRole('textbox', { name: subject + ' name', exact: false });
      await name.fill('Aster');
      await page.getByLabel('Type', { exact: true }).selectOption({ label: 'Original' });
      const save = 'Save ' + subject;
      const edit = 'Edit ' + subject;
      await button(page, save).click();
      await link(page, edit).click();
      await name.fill('Local draft');
      const other = await page.context().newPage();
      await other.goto(page.url());
      await other.getByRole('textbox', { name: subject + ' name' }).fill('Saved elsewhere');
      await button(other, save).click();
      await expect(link(other, edit)).toBeVisible();
      await other.close();
      await button(page, save).click();
      await expect(button(page, 'Reload latest version')).toBeVisible();
      expect(await promptFor(page, cancel)).toBe('confirm');
      expect(await promptFor(page, () => page.goBack())).toBe('confirm');
      await expect(name).toHaveValue('Local draft');
      expect(await promptFor(page, cancel, true)).toBe('confirm');
      await expect(page.getByRole('heading', { name: 'Saved elsewhere' })).toBeVisible();
      await link(page, edit).click();
      await expect(name).toHaveValue('Saved elsewhere');
      await name.fill('Final version');
      await button(page, save).click();
      await expect(page.getByRole('heading', { name: 'Final version' })).toBeVisible();
    },
  );
}

test('a Lore change from MCP leaves a conflicting Character type draft protected', async ({
  page,
}) => {
  test.setTimeout(90000);
  const path = await setup(page);
  const call = await connectMcp(page, path.split('/').pop() ?? '');
  await page.goto(path + '/changes');
  const approval = page.getByRole('checkbox', { name: /Automatically approve/ });
  await expect(approval).toBeEnabled();
  await approval.press('Space');
  await expect(approval).toBeChecked();
  await expect.poll(async () => (await call('current_universe', {})).autoApprove).toBe(true);
  await page.goto(path + '/characters#new-type');
  const type = page.getByLabel('Type name');
  await type.fill('Apprentice');
  const { version } = await call('lore_entries', {});
  const change = {
    op: 'type',
    create: true,
    id: randomUUID(),
    parentId: null,
    name: 'Rune',
    fields: [],
  };
  const result = await call('propose_lore', { requestId: randomUUID(), version, change });
  expect(result.status).toBe('automatic');
  await button(page, 'Save type').click();
  await expect(button(page, 'Reload latest version')).toBeVisible();
  expect(await promptFor(page, () => link(page, 'Cancel').click())).toBe('confirm');
  await expect(type).toHaveValue('Apprentice');
  const reload = () => button(page, 'Reload latest version').click();
  expect(await promptFor(page, reload, true)).toBe('beforeunload');
  await expect(type).toHaveValue('');
  await type.fill('Master');
  await button(page, 'Save type').press('Enter');
  await expect(link(page, 'Master 0 fields')).toBeVisible();
});
