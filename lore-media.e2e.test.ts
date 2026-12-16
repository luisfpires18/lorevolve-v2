import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { register } from './e2e.helpers';

import { rune } from './lore.helpers';
async function setup(page: Page) {
  await register(page);
  await page.goto('/workspace');
  await page.getByLabel('Universe name').fill('Weapons of Order');
  await page.getByRole('button', { name: 'Create universe' }).click();
  const link = (name: string) => page.getByRole('link', { name, exact: true });
  await link('Lore').click();
  await link('New type').click();
  await page.getByLabel('Type name').fill('Rune');
  await page.getByRole('button', { name: 'Save type' }).click();
  await expect(page.getByRole('heading', { name: 'Lore types' })).toBeVisible();
  await link('Back to lore').click();
  await link('New entry').click();
  await page.getByLabel('Entry name').fill('Seal of the ebb tide');
  await page.getByRole('combobox', { name: 'Type', exact: true }).selectOption({ label: 'Rune' });
  await page.getByRole('button', { name: 'Save entry' }).click();
  await link('Edit entry').click();
}

test('reframes a private Lore picture and preserves an unsaved entry draft', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await setup(page);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const add = page.getByLabel('Add picture');
  await page.getByLabel('Entry name').fill('Seal of the hidden tide');
  await add.setInputFiles(await rune(page));
  const zoom = page.getByLabel('Zoom');
  await zoom.press('ArrowRight');
  await page.getByRole('application', { name: 'Move picture' }).press('ArrowLeft');
  const initial = await zoom.inputValue();
  await expect(page.getByRole('dialog', { name: 'Crop picture' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('crop.png') });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await button('Save picture').click();
  const recrop = button('Re-crop picture');
  await expect(recrop).toBeVisible();
  await expect(page.getByLabel('Entry name')).toHaveValue('Seal of the hidden tide');
  await recrop.click();
  await expect(zoom).toHaveValue(initial);
  await page.setViewportSize({ width: 320, height: 820 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.screenshot({ path: info.outputPath('recrop.png') });
  await page.keyboard.press('Escape');
  await expect(recrop).toBeFocused();
  await button('Remove picture').click();
  await expect(add).toBeVisible();
  await expect(add).toBeFocused();
});
