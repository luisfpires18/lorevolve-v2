import { expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const button = (page, name) => page.getByRole('button', { name, exact: true });
const link = (page, name) => page.getByRole('link', { name, exact: true });

async function cancelDraft(page, discard) {
  const [dialogType] = await Promise.all([
    page.waitForEvent('dialog').then(async (dialog) => {
      if (discard) await dialog.accept();
      else await dialog.dismiss();
      return dialog.type();
    }),
    link(page, 'Cancel').press('Enter'),
  ]);
  expect(dialogType).toBe('confirm');
}

async function capture(page, view) {
  const editor = page.locator('.entry-page');
  await page.mouse.move(0, 0);
  await expect(editor).toBeVisible();
  for (const theme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await editor.screenshot({
      path: 'lore-evidence/' + view + '-' + theme + '.png',
      animations: 'disabled',
      caret: 'hide',
    });
  }
}

async function typeDraft(page, path, typeId) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(path + '/characters#type/' + typeId);
  const name = page.getByLabel('Type name');
  await expect(name).toHaveValue('Kind');
  await button(page, 'Add field').click();
  await page.getByLabel('Field name').fill('Guild');
  await capture(page, 'edit-type-390');
  await name.fill('Unsaved kind');
  await cancelDraft(page, false);
  await expect(name).toHaveValue('Unsaved kind');
  await expect(page.getByLabel('Field name')).toHaveValue('Guild');
  await cancelDraft(page, true);
  await expect(link(page, 'Kind 0 fields')).toBeVisible();
}

async function conflict(page, path, call, id) {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(path + '/characters#edit/' + id);
  const name = page.getByLabel('Character name');
  await expect(name).toHaveValue('Keeper');
  await capture(page, 'edit-character-1440');
  await name.fill('Unsaved keeper');
  const { version, typeId, profile, fields, values, description } = await call('character_detail', {
    id,
  });
  const result = await call('propose_character', {
    requestId: randomUUID(),
    version,
    change: {
      op: 'entry',
      id,
      typeId,
      name: 'Saved elsewhere',
      fields,
      values,
      description,
      profile,
    },
  });
  expect(result.status).toBe('automatic');
  await button(page, 'Save character').click();
  await expect(button(page, 'Reload latest version')).toBeVisible();
  await cancelDraft(page, false);
  await expect(name).toHaveValue('Unsaved keeper');
  await cancelDraft(page, true);
  await expect(page.getByRole('heading', { name: 'Saved elsewhere' })).toBeVisible();
  await link(page, 'Edit character').click();
  await expect(name).toHaveValue('Saved elsewhere');
  await name.fill('Keeper');
  await button(page, 'Save character').click();
  await expect(link(page, 'Edit character')).toBeVisible();
  expect((await call('character_detail', { id })).name).toBe('Keeper');
}

export async function checkEditors(page, path, call) {
  const initial = page.viewportSize();
  const { items } = await call('characters', {});
  expect(items).toHaveLength(1);
  const [{ id, typeId }] = items;
  await typeDraft(page, path, typeId);
  await conflict(page, path, call, id);
  expect((await call('location_detail', { id })).name).toBe('Tower');
  expect((await call('lore_detail', { id })).name).toBe('Beacon');
  await page.setViewportSize(initial);
  await page.emulateMedia({ colorScheme: null, reducedMotion: null });
  console.log(
    'Overlapping IDs, mention impact, editor themes, draft protection and conflict recovery passed.',
  );
}
